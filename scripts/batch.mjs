// Background only. No credentials, raw documents or provider response IDs in public files.
import { gunzipSync, gzipSync } from 'node:zlib';
import { PROJECT_ROOT, atomicWriteBuffer } from './lib/utils.mjs';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { mkdir, open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { catalog, cached, save, folder, sha } from './track-docs.mjs';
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
const recovery = join(answers,'previous.json.gz');
let stored;
function publicCache() {
  if (stored) return stored;
  const path = join(PROJECT_ROOT, 'data/track-cache.json.gz');
  const current = existsSync(path) ? JSON.parse(gunzipSync(readFileSync(path))) : {};
  let last = {};
  if (existsSync(recovery)) {
    try { last = JSON.parse(gunzipSync(readFileSync(recovery))); }
    catch { console.warn('Ignoring unreadable decision checkpoint'); }
  }
  stored = mergeCheckpoints(last,current);
  return stored;
}
export function mergeCheckpoints(...sources) {
  const valid = sources.filter(x=>x?.policy === policy && Array.isArray(x.declined) && x.decisions);
  return { policy, declined: [...new Set(valid.flatMap(x=>x.declined))],
    decisions: Object.assign({}, ...valid.map(x=>x.decisions)) };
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
  for (const source of ['file','published']) {
    try {
      const r = source === 'file' ? (existsSync(path) ? JSON.parse(readFileSync(path)) : null)
        : publicCache().decisions[packet.id]?.[phase];
      if (!r || (phase === 'audit' && r.policy !== auditPolicy) || (phase === 'facts' && r.policy !== featurePolicy)) continue;
      if (r.id !== packet.id || r.phase !== phase || r.model !== modelFor(phase)) throw Error('Invalid cached provenance');
      return { ...decodeStage(JSON.stringify(r), packet), id:r.id, phase, model:r.model };
    } catch (e) {
      if (source === 'published' && !stored) throw e; // a broken published archive is a structural failure
      if (!warned.has(path)) console.warn('Ignored invalid stage', phase, packet.id.slice(0,12), validationReason(e));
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
export function rate(when) {
  const time = new Date(when + 8 * 3600000);
  const hr = time.getUTCHours(),
    day = time.getUTCDay();
  return day > 0 && day < 6 && ((hr >= 9 && hr < 12) || (hr >= 14 && hr < 18)) ? 2 : 1;
}
export function assertOffPeak(when = Date.now(), env = process.env) {
  if (rate(when) > 1 && env.OBS_ALLOW_PEAK !== '1') {
    throw Error('Peak pricing window (CST weekday 09:00-12:00 / 14:00-18:00). Set OBS_ALLOW_PEAK=1 to override.');
  }
}
export function cost(phase, u, ts) {
  const { prompt_tokens: i, completion_tokens: o, prompt_cache_hit_tokens: h = 0 } = u;
  if (![i, o, h].every((n) => Number.isSafeInteger(n) && n >= 0) || i < h) throw Error('Unknown token usage');
  const [miss, hit, out] = phase === 'flash' ? [1, 0.02, 4] : [4.5, 0.15, 13.5];
  return (rate(ts) * ((i - h) * miss + h * hit + o * out)) / 1e6;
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
export async function run(phase) {
  const model = modelFor(phase);
  const prepare = phase === 'facts' ? featureRequest : phase === 'audit' ? auditRequest : request;
  const parse = phase === 'facts' ? featureDecode : phase === 'audit' ? auditDecode : decode;
  if (!model) throw Error('Specify flash, pro or audit');
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  const budget = Number(process.env.OBS_MAX_CNY);
  const dry = process.argv.includes('--dry');
  if (!dry && (!apiKey || !(budget > 0 && Number.isFinite(budget))))
    throw Error('Set DEEPSEEK_API_KEY and OBS_MAX_CNY for inference.');
  if (!dry) assertOffPeak();
  const { plugins, meta } = await catalog();
  const sorted = plugins.slice().sort((a, b) => (b.downloadsNpm ?? -1) - (a.downloadsNpm ?? -1));
  const threshold = sorted[Math.min(299, sorted.length - 1)]?.downloadsNpm ?? Infinity;
  const scope = sha(meta.snapshot_date + policy).slice(0, 20);
  const ledger = join(folder, 'ledger-' + scope + '.jsonl');
  const lock = join(folder, 'inference.lock');
  await mkdir(answers, { recursive: true });
  // A lock left by a killed batch can be reclaimed only if its process no longer exists.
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
  let total = 0,
    reserve = 0,
    stop = '',
    waiting = 0;
  const stats = {
    phase,
    threshold,
    checked: 0,
    eligible: 0,
    hit: 0,
    success: 0,
    failed: 0,
    missing: 0,
    attempts: 0,
    errors: {},
    input: 0,
    cached: 0,
    output: 0,
  };
  const start = Date.now();
  const snapshot = () =>
    console.log(
      JSON.stringify({
        ...stats,
        total: +total.toFixed(4),
        reserve: +reserve.toFixed(4),
        elapsed: Math.round((Date.now() - start) / 1000),
        stop,
      }),
    );
  const timer = setInterval(snapshot, 30000);
  const running = new Map();
  const rejects = join(folder, 'rejected');
  await mkdir(rejects, { recursive: true });
  async function call(packet) {
    const diagnostic = join(rejects, phase + '-' + packet.id + '.json');
    const previous = existsSync(diagnostic);
    let proofRejected = false;
    const body = JSON.stringify(prepare(packet, phase));
    const estimate =
      ((Buffer.byteLength(body) + 2300) * (phase === 'flash' ? 1 : 4.5) * 2) / 1e6 +
      (240 * (phase === 'flash' ? 8 : 27)) / 1e6;
    for (let attempt = 0; attempt < 3; attempt++) {
      while (!stop && (waiting > Date.now() || (reserve > 0 && total + reserve + estimate > budget)))
        await pause(180);
      if (stop) return false;
      if (rate(Date.now())>1 && process.env.OBS_ALLOW_PEAK!=='1') {
        stop='peak';
        return false;
      }
      if (total + reserve + estimate > budget) {
        stop = 'budget';
        return false;
      }
      if (Buffer.byteLength(body) > 940000) {
        stats.errors.oversize = (stats.errors.oversize || 0) + 1;
        return false;
      }
      reserve += estimate;
      stats.attempts++;
      const ts = Date.now();
      const payload = prepare(packet, phase);
      if ((previous || attempt) && phase !== 'facts') {
        payload.messages[0].content +=
          '\n请检查 JSON，id 必须从枚举里选，a 是至多三个互不重复的 [字符串id,整数行号]。行号范围 0 到 ' +
          (packet.lines.length - 1) +
          '，对应每行开头的编号，简介为第0行。找不到适合的类别请输出空数组。';
        payload.messages[0].content +=
          '\n有效分类id：' + Object.keys(tasks).join(',') + '。无法匹配时可少选，不要输出不存在的id。';
        if (phase === 'audit') payload.messages[0].content +=
          '\n仅返回一个对象，四个字段 a、ab、c、r 都必填。c 严格为 high、medium 或 low，r 必须是字符串。a 最多三项，多余标签舍弃。若选择 personal，ab 必须是两个均能引用有效原文的整数行号。证据不全则不选 personal，ab 返回空数组。不要引用空行或代码。';
        if (phase === 'audit' && proofRejected) clarifyAuditEvidence(payload,packet);
        payload.temperature = 0.15 * (1 + attempt);
      }
      if (phase === 'facts' && (previous || attempt)) {
        payload.messages[0].content += '\n请核对证据行号，仅限输入中真实存在的行号。';
        payload.temperature = 0.15 * (attempt + 1);
      }
      let error = '',
        usage = null,
        charge = 0,
        rid = '',
        answer;
      try {
        const r = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
          redirect: 'error',
          credentials: 'omit',
          signal: AbortSignal.timeout(150000),
          body: JSON.stringify(payload),
        });
        if (!r.ok) {
          error = 'http-' + r.status;
          const issue = await r.json().catch(() => ({}));
          await save(diagnostic, {
            error,
            code: String(issue.error?.code || '').slice(0, 50),
            detail: snippet(issue.error?.message || '').replace(/sk-[^ ]+/g, '[removed]'),
          });
          if ([401, 402, 403].includes(r.status)) stop = error;
          if (r.status === 429) waiting = Date.now() + Math.max(2000, (+r.headers.get('retry-after') || 3) * 1000);
        } else {
          const rj = await r.json();
          rid = rj.id;
          usage = rj.usage;
          charge = cost(phase, usage, ts);
          stats.input += usage.prompt_tokens;
          stats.output += usage.completion_tokens;
          stats.cached += usage.prompt_cache_hit_tokens || 0;
          if (!rid || rj.model !== model) stop = 'unrecognized-model';
          else if (rj.choices?.[0]?.finish_reason !== 'stop') error = 'incomplete';
          else {
            try {
              answer = parse(rj.choices[0].message.content, packet);
            } catch (e) {
              error = 'invalid-answer';
              proofRejected ||= e.message === 'unsupported personal track';
              console.warn('Rejected', phase, packet.id.slice(0,12), validationReason(e), 'attempt', attempt+1);
              await save(diagnostic, {
                type: e.message.slice(0, 40),
                reply: rj.choices[0].message.content?.slice(0, 900),
              });
            }
          }
        }
      } catch (e) {
        error = 'transport-or-usage';
        charge = estimate;
      }
      reserve = Math.max(0, reserve - estimate);
      if (reserve < 1e-7) reserve = 0;
      total += charge;
      appendFileSync(
        ledger,
        JSON.stringify({ ts, id: packet.id, phase, model, rid, usage, charge, error }) + '\n',
        { mode: 0o600 },
      );
      if (answer) {
        // Only the reusable decision may enter the CI recovery cache.
        const result = { ...answer, id: packet.id, phase, model };
        if (process.env.GITHUB_ACTIONS !== 'true') Object.assign(result, { usage, ts, rid });
        await save(answerPath(phase, packet.id), result);
        stats.success++;
        if (stats.success % 500 === 0) snapshot();
        return true;
      }
      stats.errors[error] = (stats.errors[error] || 0) + 1;
      if (stop || error === 'http-400') break;
      await pause((attempt + 1) * 900 + Math.random() * 400);
    }
    return false;
  }
  let current = 0;
  const worker = async () => {
    while (!stop && current < sorted.length) {
      const p = sorted[current++];
      const doc = await cached(p);
      stats.checked++;
      if (!doc) {
        stats.missing++;
        continue;
      }
      const { packet } = permittedInput(p, doc);
      if (phase !== 'flash') {
        const flash = readAnswer('flash', packet);
        if (!flash) {
          if (!dry) stats.missing++;
          else stats.upstream = (stats.upstream || 0) + 1;
          continue;
        }
        const previousPro = readAnswer('pro', packet);
        if (!previousPro && !selected(p, flash, threshold, packet)) continue;
        if (phase !== 'pro' && !previousPro) {
          if (!dry) stats.missing++;
          else stats.upstream = (stats.upstream || 0) + 1;
          continue;
        }
        if (phase === 'facts') {
          const audit = readAnswer('audit', packet);
          if (!audit) {
            if (!dry) stats.missing++;
            else stats.upstream = (stats.upstream || 0) + 1;
            continue;
          }
          if (!required(flash, previousPro, audit)) continue;
        }
      }
      stats.eligible++;
      if (readAnswer(phase, packet)) {
        stats.hit++;
        continue;
      }
      if (dry) continue;
      const submit = async (data) => {
        if (readAnswer(phase, data)) return true;
        if (!running.has(data.id)) running.set(data.id, call(data));
        return running.get(data.id);
      };
      if (!(await submit(packet))) {
        const fallback = phase === 'flash' ? permittedInput(p, doc) : null;
        if (!fallback?.declined || fallback.packet.id === packet.id || !(await submit(fallback.packet)))
          stats.failed++;
      }
    }
  };
  try {
    if (existsSync(ledger))
      for (const line of readFileSync(ledger, 'utf8').trim().split('\n').filter(Boolean))
        total += JSON.parse(line).charge;
    const concurrency = Math.trunc(Math.max(1, Math.min(100, Number(process.env.OBS_CONCURRENCY) || 16)));
    const all = await Promise.allSettled(Array.from({ length: concurrency }, worker));
    snapshot();
    for (const r of all) if (r.status === 'rejected') throw r.reason;
    if (stats.failed || stats.missing)
      console.warn('::warning::Review incomplete, phase='+phase+' failed='+stats.failed+' missing='+stats.missing);
    if (stop || ((stats.failed || stats.missing) && !process.argv.includes('--checkpoint'))) throw Error('Incomplete batch. Resume with the same command.');
  } finally {
    clearInterval(timer);
    await unlink(lock);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run(process.argv[2]);
