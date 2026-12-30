import { rate, cost, windowOpen, boundFor, openBook, scale, dispatch } from './lib/budget.mjs';
import { priorityOrder, previousIndex, remap, mixed, compactInput, committed } from './lib/increment.mjs';
import { incompleteStage } from './lib/review-state.mjs';
export { priorityOrder, remap, dispatch, mixed, compactInput };
// Background only. No credentials, raw documents or provider response IDs in public files.
import { gunzipSync, gzipSync } from 'node:zlib';
import { PROJECT_ROOT, atomicWriteBuffer } from './lib/utils.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { catalog, cached, save, folder } from './track-docs.mjs';
import { input, models, request, decode, priority, policy, snippet, tasks } from './lib/llm-tracks.mjs';

import { validationReason } from './lib/review-state.mjs';
import { auditPolicy, auditDecode, auditRequest, clarifyAuditEvidence } from './lib/focus.mjs';
import { featurePolicy, featureRequest, featureDecode, required } from './lib/features.mjs';
const modelFor = (phase) => (['facts', 'audit'].includes(phase) ? models.pro : models[phase]);
const answers = join(folder, 'answers');
export const answerPath = (phase, id) =>
  join(
    answers,
    phase +
      '-' +
      (phase === 'audit' ? auditPolicy + '-' : phase === 'facts' ? featurePolicy + '-' : '') +
      id +
      '.json',
  );
// Keep prior, already-public decisions available during a partial publish. If a
// README temporarily disappears its hash cannot be recomputed until it returns.
const recovery = join(answers, 'previous.json.gz');
let stored;
function publicCache() {
  if (stored) return stored;
  const path = join(PROJECT_ROOT, 'data/track-cache.json.gz');
  const current = existsSync(path) ? JSON.parse(gunzipSync(readFileSync(path))) : {};
  let last = {};
  if (existsSync(recovery)) {
    try {
      last = JSON.parse(gunzipSync(readFileSync(recovery)));
    } catch {
      console.warn('Ignoring unreadable decision checkpoint');
    }
  }
  // A cache eviction must not erase the last fully published decisions.
  let fallback = {};
  if (!last.decisions) {
    try {
      const prior = committed('HEAD', 'research-index').review;
      if (prior?.mode === 'partial') fallback = committed(prior.last_complete_revision, 'track-cache');
    } catch {
      console.warn('Prior complete snapshot unavailable in this checkout');
    }
  }
  stored = mergeCheckpoints(fallback, last, current);
  return stored;
}
export function mergeCheckpoints(...sources) {
  const valid = sources.filter((x) => x?.policy === policy && Array.isArray(x.declined) && x.decisions);
  return {
    policy,
    declined: [...new Set(valid.flatMap((x) => x.declined))],
    decisions: Object.assign({}, ...valid.map((x) => x.decisions)),
  };
}
export async function checkpointDecisions(pending) {
  if (!pending) return; // prune only after a successful publication
  await mkdir(answers, { recursive: true });
  await atomicWriteBuffer(recovery, gzipSync(JSON.stringify(publicCache())));
}
const warned = new Set();
export const readAnswer = (phase, packet) => {
  const path = answerPath(phase, packet.id);
  const decodeStage = phase === 'facts' ? featureDecode : phase === 'audit' ? auditDecode : decode;
  for (const source of ['file', 'published']) {
    try {
      const r =
        source === 'file'
          ? existsSync(path)
            ? JSON.parse(readFileSync(path))
            : null
          : publicCache().decisions[packet.id]?.[phase];
      if (
        !r ||
        (phase === 'audit' && r.policy !== auditPolicy) ||
        (phase === 'facts' && r.policy !== featurePolicy)
      )
        continue;
      if (r.id !== packet.id || r.phase !== phase || r.model !== modelFor(phase))
        throw Error('Invalid cached provenance');
      return { ...decodeStage(JSON.stringify(r), packet), id: r.id, phase, model: r.model };
    } catch (e) {
      if (source === 'published' && !stored) throw e; // a broken published archive is a structural failure
      if (!warned.has(path))
        console.warn('Ignored invalid stage', phase, packet.id.slice(0, 12), validationReason(e));
      warned.add(path);
    }
  }
  return null;
};
// If the provider declined a README, set that source aside. Classify only the public directory field.
export function permittedInput(p, doc) {
  const packet = input(p, doc);
  if (!doc?.body) return { doc, packet };
  const log = join(folder, 'rejected', 'flash-' + packet.id + '.json');
  const blocked =
    publicCache().declined?.includes(packet.id) ||
    (existsSync(log) && JSON.parse(readFileSync(log)).detail?.includes('Content Exists Risk'));
  if (!blocked) return { doc, packet };
  return { doc: { source: 'catalog', why: 'declined' }, packet: input(p, null), declined: packet.id };
}

export { rate, cost, boundFor, openBook, seedCommit, seedBook, available } from './lib/budget.mjs';
export function assertOffPeak(when = Date.now()) {
  if (rate(when) > 1) {
    throw Error('Peak pricing window (CST weekday 09:00-12:00 / 14:00-18:00).');
  }
}
export function selected(p, f, threshold, packet) {
  if (packet) {
    if (packet.lines.length === 1 || !f.a.length || f.a.some(([, n]) => snippet(packet.lines[n]).length < 6))
      return true;
    // Read the opening positioning too: an omitted feature in the catalog is not negative evidence.
    const lead = packet.lines.slice(1, 31).join(' ').slice(0, 2500);
    if (
      /私人工作助理|私[人有]助理|私人秘书|个人助理|个人工作助理|随身助理|个人智能体|跨项目.{0,8}(?:派活|交办|跟进)|手机.{0,8}(?:远程|交办|派活|审批)|personal (?:agent|assistant)/i.test(
        lead,
      )
    )
      return true;
  }
  const desc = typeof p.description === 'string' ? p.description : p.description?.zh || p.description?.en || '';
  return (
    priority(p, f, threshold) ||
    /(?:私人|个人|随身|私人工作|个人工作)(?:智能体|助理|助手|管家|秘书|参谋|\s*agent)|\bpersonal (?:agent|assistant)|手机.{0,10}(?:远程|审批|交办|派活)|手机端.{0,10}会话/i.test(
      desc,
    )
  );
}

function buildPayload({ packet, phase, attempt = 0, proofRejected = false, previousFailure: previous }) {
  const prepare = phase === 'facts' ? featureRequest : phase === 'audit' ? auditRequest : request;
  packet = compactInput(packet);
  const payload = prepare(packet, phase);
  if ((previous || attempt) && phase !== 'facts') {
    payload.messages[0].content +=
      '\n请检查 JSON，id 必须从枚举里选，a 是至多三个互不重复的 [字符串id,整数行号]。行号范围 0 到 ' +
      (packet.lines.length - 1) +
      '，对应每行开头的编号，简介为第0行。找不到适合的类别请输出空数组。';
    payload.messages[0].content +=
      '\n有效分类id：' + Object.keys(tasks).join(',') + '。无法匹配时可少选，不要输出不存在的id。';
    if (phase === 'audit')
      payload.messages[0].content +=
        '\n仅返回一个对象，四个字段 a、ab、c、r 都必填。c 严格为 high、medium 或 low，r 必须是字符串。a 最多三项，多余标签舍弃。若选择 personal，ab 必须是两个均能引用有效原文的整数行号。证据不全则不选 personal，ab 返回空数组。不要引用空行或代码。';
    if (phase === 'audit' && proofRejected) clarifyAuditEvidence(payload, packet);
    payload.temperature = 0.15 * (1 + attempt);
  }
  if (phase === 'facts' && (previous || attempt)) {
    payload.messages[0].content += '\n请核对证据行号，仅限输入中真实存在的行号。';
    payload.temperature = 0.15 * (attempt + 1);
  }
  return payload;
}
const phases = ['flash', 'pro', 'audit', 'facts'];
const diagnosticPath = (phase, id) => join(folder, 'rejected', phase + '-' + id + '.json');
function decisions(packet) {
  const flash = readAnswer('flash', packet);
  const pro = flash && readAnswer('pro', packet);
  const audit = pro && readAnswer('audit', packet);
  const facts = required(flash, pro, audit) && readAnswer('facts', packet);
  return { flash, pro, audit, facts };
}
async function restoreCosmetic(p, packet, previous) {
  if (!previous?.docHash || previous.id === packet.id || previous.version === p.version) return null;
  const prior = await cached({ ...p, version: previous.version });
  if (!prior?.body || prior.sha !== previous.docHash) return null;
  const original = input(p, prior);
  if (original.id !== previous.id) return null;
  return remap(original, packet, decisions(original));
}

async function infer({ phase, id, packet, payload }, apiKey) {
  const diagnostic = diagnosticPath(phase, id);
  const parse = phase === 'facts' ? featureDecode : phase === 'audit' ? auditDecode : decode;
  let reply;
  try {
    const r = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      redirect: 'error',
      credentials: 'omit',
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(150000),
    });
    if (!r.ok) {
      const problem = await r.json().catch(() => ({}));
      const result = 'http-' + r.status;
      // Keep only the one fixed code used by the existing fallback. Never store raw replies.
      const declined = r.status === 400 && String(problem.error?.message || '').includes('Content Exists Risk');
      await save(diagnostic, { result, ...(declined ? { detail: 'Content Exists Risk' } : {}) });
      return { result, declined };
    }
    reply = await r.json();
    cost(phase, reply.usage, Date.now());
    if (!reply.usage.prompt_tokens) throw Error('No usage');
  } catch {
    return { result: 'transport-or-usage' };
  }
  if (!reply.id || reply.model !== modelFor(phase)) return { result: 'unrecognized-model' };
  const { usage } = reply;
  if (reply.choices?.[0]?.finish_reason !== 'stop') return { result: 'incomplete', usage };
  let answer;
  try {
    answer = parse(reply.choices[0].message.content, packet);
  } catch (e) {
    await save(diagnostic, { type: validationReason(e) });
    return { result: 'invalid-answer', usage, proofRejected: e.message === 'unsupported personal track' };
  }
  await save(answerPath(phase, id), { ...answer, id, phase, model: modelFor(phase) });
  return { result: 'ok', usage };
}

export async function run(mode) {
  if (mode !== 'review' && !phases.includes(mode)) throw Error('Specify review, flash, pro, audit or facts');
  const dry = process.argv.includes('--dry');
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  const budget = Number(process.env.OBS_MAX_CNY);
  if (!dry && (!apiKey || !(budget > 0 && budget <= 3)))
    throw Error('Set DEEPSEEK_API_KEY and OBS_MAX_CNY (0–3).');
  const start = Date.now();
  const runId = (process.env.GITHUB_RUN_ID || 'local') + '.' + (process.env.GITHUB_RUN_ATTEMPT || start);
  const concurrency = Math.max(1, Math.min(12, Math.floor(Number(process.env.OBS_CONCURRENCY) || 12)));
  const stats = {
    run: runId,
    checked: 0,
    complete: 0,
    remapped: 0,
    missing: 0,
    failed: 0,
    deferred: 0,
    requests: 0,
    omittedRasterBytes: 0,
    phases: Object.fromEntries(
      phases.map((x) => [x, { attempts: 0, success: 0, input: 0, hit: 0, output: 0, cny: 0 }]),
    ),
  };
  const { plugins } = await catalog();
  const previous = previousIndex();
  const threshold =
    plugins.map((p) => p.downloadsNpm ?? -1).sort((a, b) => b - a)[Math.min(299, plugins.length - 1)] ?? Infinity;
  const lock = join(folder, 'inference.lock');
  await mkdir(answers, { recursive: true });
  await mkdir(join(folder, 'rejected'), { recursive: true });
  if (existsSync(lock)) {
    const pid = Number(readFileSync(lock, 'utf8'));
    if (Number.isInteger(pid) && pid > 0)
      try {
        process.kill(pid, 0);
      } catch (e) {
        if (e.code === 'ESRCH') await unlink(lock);
      }
  }
  const handle = await open(lock, 'wx', 0o600);
  await handle.writeFile(String(process.pid));
  await handle.close();
  const queue = new Map();
  const rank = priorityOrder(threshold);
  let stop = '';
  function enqueue(p, doc, packet, prior, known = decisions(packet)) {
    const { flash, pro } = known;
    const phase = incompleteStage({ ...known, doc, selected: flash && selected(p, flash, threshold, packet) });
    if (!phase) {
      stats.complete++;
      return;
    }
    if (mode !== 'review' && phase !== mode) return;
    const item = { p, doc, packet, previous: prior, phase, flash, pro, id: packet.id, attempt: 0 };
    const saved = queue.get(packet.id);
    if (!saved || rank(item, saved) < 0) queue.set(packet.id, item);
  }
  async function plan(p) {
    const doc = await cached(p);
    stats.checked++;
    if (!doc) {
      stats.missing++;
      return;
    }
    const { packet, declined } = permittedInput(p, doc);
    const prior = previous.get((p.owner + '/' + p.name).toLowerCase());
    let known = decisions(packet);
    if (!known.flash && !declined && !dry) {
      const moved = await restoreCosmetic(p, packet, prior);
      if (moved) {
        for (const [phase, answer] of Object.entries(moved)) await save(answerPath(phase, packet.id), answer);
        known = decisions(packet);
        stats.remapped++;
      }
    }
    enqueue(p, doc, packet, prior, known);
  }
  try {
    for (let i = 0; i < plugins.length; i += 16) await Promise.all(plugins.slice(i, i + 16).map(plan));
    stats.planned = queue.size;
    if (dry || !queue.size) return;
    if (
      !windowOpen(Date.now()) ||
      new Date(Date.now() + 28800000).toISOString().slice(0, 10) !==
        new Date(start + 28800000).toISOString().slice(0, 10)
    ) {
      stop = 'window';
      return;
    }
    const ledger = openBook(PROJECT_ROOT, runId);
    const remaining = (now) => Math.max(0, ledger.balance(now) - (3 * scale - Math.floor(budget * scale)));
    const book = { ...ledger, balance: remaining };
    while (queue.size) {
      let left = book.balance(Date.now());
      if (!left) {
        stop = 'budget-or-window';
        break;
      }
      const group = [];
      for (const item of mixed([...queue.values()].sort(rank), threshold, concurrency)) {
        const { id, phase } = item;
        item.previousFailure = existsSync(diagnosticPath(phase, id));
        const payload = buildPayload(item);
        if (Buffer.byteLength(JSON.stringify(payload)) > 940000) {
          queue.delete(id);
          stats.deferred++;
          continue;
        }
        const bound = boundFor(phase, payload);
        if (bound > left) continue;
        group.push({ ...item, payload, bound });
        left -= bound;
        if (group.length >= concurrency) break;
      }
      if (!group.length) {
        stop = 'budget';
        break;
      }
      const results = await dispatch(book, group, (x) => infer(x, apiKey));
      if (!results.length) {
        stop = 'budget-or-window';
        break;
      }
      for (const { item, reply } of results) {
        const { p, doc, packet, previous: prior, phase, id } = item;
        const { result, usage } = reply;
        const tally = stats.phases[phase];
        queue.delete(id);
        if (result === 'deferred') {
          stats.deferred++;
          stop = 'window';
          continue;
        }
        stats.requests++;
        stats.omittedRasterBytes +=
          Buffer.byteLength(packet.content) - Buffer.byteLength(compactInput(packet).content);
        tally.attempts++;
        if (usage) {
          tally.input += usage.prompt_tokens;
          tally.hit += usage.prompt_cache_hit_tokens || 0;
          tally.output += usage.completion_tokens;
          tally.cny += cost(phase, usage, Date.now());
        }
        if (result === 'ok') {
          tally.success++;
          enqueue(p, doc, packet, prior);
        } else if (reply.declined && phase === 'flash') {
          const fallback = permittedInput(p, doc);
          if (fallback.declined && fallback.packet.id !== id) enqueue(p, doc, fallback.packet, prior);
          else stats.failed++;
        } else if (['invalid-answer', 'incomplete'].includes(result) && item.attempt < 2) {
          queue.set(id, {
            ...item,
            attempt: item.attempt + 1,
            proofRejected: item.proofRejected || reply.proofRejected,
          });
        } else {
          stats.failed++;
          if (!usage && result !== 'http-400') stop = result;
        }
      }
      if (stop) break;
    }
    stats.availableCny = book.balance(Date.now()) / scale;
    if (stop && !['budget', 'window', 'budget-or-window'].includes(stop)) throw Error('Inference paused: ' + stop);
    if ((stats.failed || stats.deferred || stats.missing || queue.size) && !process.argv.includes('--checkpoint'))
      throw Error('Incomplete batch. Resume with the same command.');
  } finally {
    console.log(JSON.stringify({ ...stats, waiting: queue.size, stop }));
    await unlink(lock);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run(process.argv[2]);
