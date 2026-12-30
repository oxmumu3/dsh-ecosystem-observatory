// Public, append-only Git history. A request can start only after a fast-forward
// push of its worst-case reservation. Unknown usage keeps the entire hold.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { models } from './llm-tracks.mjs';

const branch = 'refs/heads/observatory-usage';
export const scale = 100000000; // integer hundred-millionths of CNY
const limit = 3 * scale;
const local = (ts) => new Date(ts + 8 * 3600000);
const day = (ts) => local(ts).toISOString().slice(0, 10);
const phases = new Set(['flash', 'pro', 'audit', 'facts']);
const statuses =
  /^(?:held|ok|invalid-answer|incomplete|unrecognized-model|transport-or-usage|deferred|http-[45]\d\d)$/;
const uint = (n) => Number.isSafeInteger(n) && n >= 0;
const validRun = (s) => /^(?:local|\d+)[.]\d+$/.test(s);
export function rate(ts) {
  const t = local(ts),
    h = t.getUTCHours(),
    w = t.getUTCDay();
  return w > 0 && w < 6 && ((h >= 9 && h < 12) || (h >= 14 && h < 18)) ? 2 : 1;
}
export function windowOpen(ts) {
  // 150s fetch timeout plus margin before midnight or a higher tariff.
  const end = ts + 180000;
  return day(end) === day(ts) && rate(ts) === 1 && rate(end) === 1;
}
function units(phase, { prompt_tokens: i, completion_tokens: o, prompt_cache_hit_tokens: h = 0 }, ts) {
  if (!phases.has(phase) || ![i, o, h].every(uint) || h > i) throw Error('Unknown token usage');
  const [miss, hit, out] = phase === 'flash' ? [100, 2, 400] : [450, 15, 1350];
  const value = rate(ts) * ((i - h) * miss + h * hit + o * out);
  if (!uint(value)) throw Error('Unknown cost');
  return value;
}
export const cost = (phase, usage, ts) => units(phase, usage, ts) / scale;
export function boundFor(phase, payload) {
  if (!uint(payload.max_tokens) || !payload.max_tokens || !phases.has(phase)) throw Error('Unknown payload');
  // Overestimate even for non-Latin inputs: all serialized UTF-8 bytes plus
  // formatting overhead, no cache credit, all allowed output, full peak rate.
  const bytes = Buffer.byteLength(JSON.stringify(payload)) + 1024;
  return (
    2 * (phase === 'flash' ? 100 * bytes + 400 * payload.max_tokens : 450 * bytes + 1350 * payload.max_tokens)
  );
}

export function seedBook(ts) {
  // Conservatively close the installation day, including any pre-upgrade spend.
  return { version: 1, day: day(ts), closed: true, rows: [], spent: limit };
}
function validate(book) {
  if (
    book?.version !== 1 ||
    typeof book.closed !== 'boolean' ||
    !/^\d{4}-\d\d-\d\d$/.test(book.day) ||
    !Array.isArray(book.rows) ||
    !uint(book.spent) ||
    book.spent > limit
  )
    throw Error('Invalid ledger');
  let sum = book.closed ? limit : 0;
  for (const r of book.rows) {
    if (
      !uint(r.at) ||
      day(r.at) !== book.day ||
      !validRun(r.run) ||
      !phases.has(r.phase) ||
      !/^[0-9a-f]{64}$/.test(r.id) ||
      !statuses.test(r.result) ||
      !uint(r.charge) ||
      !uint(r.bound) ||
      !r.bound ||
      r.charge > r.bound ||
      (r.result === 'held' && r.charge !== r.bound)
    )
      throw Error('Invalid ledger row');
    const priced = ['ok', 'invalid-answer', 'incomplete'].includes(r.result);
    const expected = priced
      ? units(
          r.phase,
          { prompt_tokens: r.input, completion_tokens: r.output, prompt_cache_hit_tokens: r.hit },
          r.at,
        )
      : r.result === 'deferred'
        ? 0
        : r.bound;
    if (r.charge !== expected || (priced && !r.input) || (r.result !== 'held' && (!uint(r.end) || r.end < r.at)))
      throw Error('Invalid ledger receipt');
    sum += r.charge;
  }
  if (sum !== book.spent) throw Error('Invalid ledger total');
}
export function available(book, ts) {
  validate(book);
  if (!windowOpen(ts) || day(ts) < book.day) return 0;
  return day(ts) > book.day ? limit : limit - book.spent;
}

function git(cwd, args, input = '') {
  // Do not pass the provider key, prompts or credential-bearing diagnostics to subprocesses.
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' };
  try {
    return execFileSync('git', args, {
      cwd,
      env,
      input,
      stdio: 'pipe',
      encoding: 'utf8',
      timeout: 45000,
      maxBuffer: 32 * 1024 * 1024,
    }).trim();
  } catch {
    throw Error('Ledger operation failed. Inference suspended.');
  }
}
function commit(cwd, book, parent) {
  validate(book);
  const text = JSON.stringify(book, null, 2) + '\n';
  const blob = git(cwd, ['hash-object', '-w', '--stdin'], text);
  const tree = git(cwd, ['mktree'], '100644 blob ' + blob + '\tledger.json\n');
  return git(cwd, [
    '-c',
    'user.name=牛村木木山',
    '-c',
    'user.email=157776623+oxmumu3@users.noreply.github.com',
    'commit-tree',
    tree,
    ...(parent ? ['-p', parent] : []),
    '-m',
    'usage ' + book.day + ' ' + randomUUID(),
  ]);
}
// Explicit one-time deployment only. Missing history during a run always blocks inference.
export function seedCommit(cwd, ts = Date.now()) {
  return commit(cwd, seedBook(ts));
}
export function openBook(cwd, run, ts = Date.now()) {
  if (!validRun(run)) throw Error('Invalid ledger run');
  git(cwd, ['fetch', '--quiet', '--no-tags', '--depth=1', 'origin', branch]);
  let head = git(cwd, ['rev-parse', 'FETCH_HEAD']);
  let book = JSON.parse(git(cwd, ['show', head + ':ledger.json']));
  validate(book);
  if (day(ts) < book.day) throw Error('Ledger date ahead of clock');
  if (day(ts) > book.day) book = { version: 1, day: day(ts), closed: false, rows: [], spent: 0 };
  let held = [],
    failed = false;
  const balance = (when) => (failed || day(when) !== book.day || !windowOpen(when) ? 0 : limit - book.spent);
  function persist() {
    failed = true;
    const revision = commit(cwd, book, head);
    // Normal fast-forward only. A racing writer invalidates this checkout.
    git(cwd, ['push', '--quiet', 'origin', revision + ':' + branch]);
    head = revision;
    failed = false;
  }
  return {
    balance,
    reserve(entries, when) {
      const amount = entries.reduce((n, e) => n + e.bound, 0);
      if (held.length || !entries.length || !uint(amount) || !amount || amount > balance(when))
        throw Error('Ledger reservation denied');
      held = entries.map(({ phase, id, bound }) => ({
        run,
        at: when,
        phase,
        id,
        model: phase === 'flash' ? models.flash : models.pro,
        bound,
        charge: bound,
        result: 'held',
      }));
      book.rows.push(...held);
      book.spent += amount;
      persist();
    },
    settle(replies, when) {
      if (failed || !held.length || replies.length !== held.length) throw Error('Ledger settlement denied');
      failed = true;
      for (const [i, r] of held.entries()) {
        const { result, usage } = replies[i];
        if (!statuses.test(result) || result === 'held') throw Error('Invalid ledger status');
        r.result = result;
        r.end = when;
        if (usage) {
          const charge = units(r.phase, usage, r.at);
          if (charge > r.bound || !usage.prompt_tokens) throw Error('Ledger bound exceeded');
          Object.assign(r, {
            input: usage.prompt_tokens,
            hit: usage.prompt_cache_hit_tokens ?? 0,
            output: usage.completion_tokens,
            charge,
          });
        } else if (result === 'deferred') r.charge = 0; // confirmed unsent after the window changed
        book.spent -= r.bound - r.charge;
      }
      persist();
      held = [];
    },
  };
}

// Batch the Git writes, never the provider requests. Each request has its own
// durable row before sending, including retries and responses rejected locally.
export async function dispatch(book, items, infer, clock = Date.now) {
  const now = clock();
  let left = book.balance(now);
  const accepted = [];
  for (const x of items)
    if (x.bound <= left) {
      left -= x.bound;
      accepted.push(x);
    }
  if (!accepted.length) return [];
  book.reserve(accepted, now);
  const settled = await Promise.allSettled(
    accepted.map(async (x) => {
      const ts = clock();
      if (day(ts) !== day(now) || !windowOpen(ts)) return { result: 'deferred' };
      return infer(x);
    }),
  );
  const replies = settled.map((x) => (x.status === 'fulfilled' ? x.value : { result: 'transport-or-usage' }));
  book.settle(replies, clock());
  if (settled.some((x) => x.status === 'rejected')) throw Error('Worker interrupted, reservation retained');
  return accepted.map((item, i) => ({ item, reply: replies[i] }));
}
