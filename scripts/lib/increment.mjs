import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { PROJECT_ROOT } from './utils.mjs';
import { decode, models } from './llm-tracks.mjs';
import { auditDecode } from './focus.mjs';
import { featureDecode } from './features.mjs';

const metadata =
  /^(?:(?:version|版本)\s*[:：]\s*v?\d+\.\d+\.\d+|!\[(?:npm|version|downloads|stars)\]\(https:\/\/img\.shields\.io\/(?:npm\/(?:v|dm)|github\/stars)\/[a-z0-9%_.@/-]+\))$/i;
function meaningful(lines) {
  const indices = [];
  let fence = '';
  for (const [i, line] of lines.entries()) {
    if (i && !fence && metadata.test(line)) continue;
    indices.push(i);
    if (i && /^(`{3,}|~{3,})/.test(line)) {
      if (!fence) fence = line[0];
      else if (fence === line[0]) fence = '';
    }
  }
  return indices;
}

// This shortcut is deliberately narrow. Compare the entire ordered document,
// including the description. Any changed claim or deleted proof invalidates it.
export function remap(before, after, stages) {
  if (!stages.flash || before.id === after.id) return null;
  const a = meaningful(before.lines),
    b = meaningful(after.lines);
  if (a.length !== b.length || a.some((n, i) => before.lines[n] !== after.lines[b[i]])) return null;
  const numbers = new Map(a.map((n, i) => [n, b[i]]));
  const move = (n) => {
    if (!numbers.has(n)) throw Error('Changed evidence');
    return numbers.get(n);
  };
  const out = {};
  try {
    for (const [phase, source] of Object.entries(stages)) {
      if (!source) continue;
      if (/\d+\.\d+/.test(source.r || '')) return null;
      const answer = {
        ...source,
        a: source.a?.map(([id, n]) => [id, move(n)]),
        ab: source.ab?.map(move),
        phone: source.phone?.map(move),
      };
      const check = phase === 'audit' ? auditDecode : phase === 'facts' ? featureDecode : decode;
      const validated = check(JSON.stringify(answer), after);
      out[phase] = { ...validated, id: after.id, phase, model: phase === 'flash' ? models.flash : models.pro };
    }
  } catch {
    return null;
  }
  return out;
}

// Analyze has already changed the working coordinate index. Join both previous
// indexes at the same committed revision, independent of current ordering.
export function committed(ref, name) {
  if (!/^(?:HEAD|[a-f0-9]{40})$/.test(ref)) throw Error('Invalid snapshot revision');
  const bytes = execFileSync('git', ['show', ref + ':data/' + name + '.json.gz'], {
    cwd: PROJECT_ROOT,
    env: { PATH: process.env.PATH },
    maxBuffer: 64 * 1024 * 1024,
    stdio: 'pipe',
  });
  return JSON.parse(gunzipSync(bytes));
}
export function previousIndex(ref = 'HEAD') {
  const read = (name) => committed(ref, name + '-index');
  const { rows } = read('coord'),
    { extra, date, review } = read('research');
  if (rows.length !== extra.length) throw Error('Prior indexes do not align');
  return new Map(
    rows.map(([name, owner, , , , , , , version], i) => {
      const { id, tasks, method, docHash } = extra[i].at(-1);
      const key = (owner + '/' + name).toLowerCase();
      return [
        key,
        { id, date, tasks, pending: method === 'pending', version, docHash, history: review?.previous?.[key] },
      ];
    }),
  );
}

const stage = { facts: 0, audit: 1, pro: 2, flash: 3 };
const target = (k) => ['personal', 'mobile', 'remote'].includes(k);
const focus =
  /个人(?:工作)?(?:智能体|助理|助手|管家|秘书|参谋)|私[人有](?:工作)?助理|随身助理|私人秘书|手机.{0,10}(?:远程|交办|派活|审批|续聊)|跨项目.{0,8}(?:派活|交办|跟进)|personal (?:agent|assistant)/i;
export function priorityOrder(threshold) {
  const tier = (j) => {
    if (
      j.phase === 'facts' ||
      j.previous?.tasks?.some(target) ||
      j.previous?.history?.tasks?.some(target) ||
      j.flash?.a.some(([k]) => target(k)) ||
      j.pro?.a.some(([k]) => target(k)) ||
      focus.test(j.packet.lines.slice(0, 31).join(' ').slice(0, 3000))
    )
      return 0;
    if ((j.p.downloadsNpm ?? -1) >= threshold) return 1;
    if (j.previous?.pending || j.phase !== 'flash') return 2;
    return 3;
  };
  const tiers = new WeakMap();
  function rank(j) {
    if (!tiers.has(j)) tiers.set(j, tier(j));
    return tiers.get(j);
  }
  return (a, b) =>
    rank(a) - rank(b) ||
    stage[a.phase] - stage[b.phase] ||
    (b.p.downloadsNpm ?? -1) - (a.p.downloadsNpm ?? -1) ||
    a.packet.id.localeCompare(b.packet.id);
}

// Always advance the highest-priority chain first. Use the other slots for
// ordinary changed listings so an endless sequence of audits cannot starve them.
export function mixed(ranked, threshold, width) {
  if (ranked.length < 2 || width < 2) return ranked;
  const head = ranked[0];
  const ordinary = ranked
    .filter((x) => x !== head && x.phase === 'flash' && (x.p.downloadsNpm ?? -1) < threshold)
    .slice(0, width - 1);
  const chosen = new Set([head, ...ordinary]);
  return [head, ...ordinary, ...ranked.filter((x) => !chosen.has(x))];
}

export function compactInput(packet) {
  // Omit only inline encoded raster data in image links. Keep the alt text,
  // surrounding claims, original digest and every line number for the decoder.
  const content = packet.content.replace(
    /(!\[[^\]\n]*\]\(data:image\/(?:png|gif|jpeg|webp);base64,)[a-zA-Z0-9+/]{256,}={0,2}(?=\))/g,
    '$1…',
  );
  return content === packet.content ? packet : { ...packet, content };
}
export function retainHistory(rows, extra, previous, baseline = new Map()) {
  const history = {};
  for (const [i, [name, owner]] of rows.entries()) {
    if (extra[i].at(-1).method !== 'pending') continue;
    const key = (owner + '/' + name).toLowerCase();
    const prior = previous.get(key);
    if (!prior) continue;
    const known = prior.pending ? baseline.get(key) : prior;
    const ref =
      prior.pending && prior.history
        ? prior.history
        : known && !known.pending && known.tasks.length
          ? { as_of: known.date, tasks: known.tasks }
          : null;
    if (ref) history[key] = ref;
  }
  return history;
}
