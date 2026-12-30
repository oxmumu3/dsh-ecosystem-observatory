import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import * as batch from '../scripts/batch.mjs';

const start = Date.parse('2026-12-30T18:00:00Z'); // Dec 31, 02:00 Beijing
const id = 'e'.repeat(64);
const sample = { id, phase: 'flash', bound: 100000000, prompt: 'private test text' };
const receipt = {
  result: 'ok',
  usage: { prompt_tokens: 10000, prompt_cache_hit_tokens: 1000, completion_tokens: 5, raw: 'private' },
  rid: 'private',
};

test('the running workflow has one credential boundary, one priority queue and a daily 3 yuan ceiling', () => {
  const config = readFileSync('.github/workflows/daily-observatory.yml', 'utf8');
  assert.match(config, /OBS_MAX_CNY: '3'/);
  assert.equal(config.match(/secrets\.DEEPSEEK_API_KEY/g)?.length, 1);
  assert.equal(config.match(/node scripts\/batch.mjs/g)?.length, 1);
  assert.match(config, /node scripts\/batch.mjs review --checkpoint/);
});
test('December 30 is spent, the Beijing day changes independently of the catalog and forbids crossing midnight', () => {
  const book = batch.seedBook(start - 86400000);
  assert.equal(batch.available(book, start - 86400000), 0);
  assert.equal(batch.available(book, start), 300000000);
  assert.equal(batch.available(book, Date.parse('2026-12-31T15:59:59Z')), 0);
  assert.equal(batch.available(book, Date.parse('2026-12-31T16:00:00Z')), 300000000);
  assert.throws(() => batch.available({}, start));
});
test('preflight uses actual payload including retry, maximum output, and conservative peak rate', () => {
  const payload = { model: 'deepseek-flash', messages: [{ role: 'user', content: '中文' }], max_tokens: 240 };
  assert.ok(batch.boundFor('pro', payload) > batch.boundFor('flash', payload));
  const large = { ...payload, messages: [{ role: 'system', content: '中'.repeat(11000) }] };
  assert.ok(batch.boundFor('flash', large) > 6600000);
  assert.throws(() => batch.boundFor('flash', {}));
});
test('two independent checkouts cannot double spend, crash forget holds or include raw responses', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'obs-budget-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '--bare', 'origin');
  for (const name of ['a', 'b']) git('clone', 'origin', name);
  const a = join(dir, 'a'),
    b = join(dir, 'b');
  assert.throws(() => batch.openBook(a, '1.1', start), /ledger/i);
  const seed = batch.seedCommit(a, start - 86400000);
  git('-C', a, 'push', 'origin', seed + ':refs/heads/observatory-usage');
  const first = batch.openBook(a, '1.1', start);
  const race = batch.openBook(b, '1.2', start);
  first.reserve([sample, sample], start);
  assert.throws(() => race.reserve([sample], start), /ledger/i);
  const afterCrash = batch.openBook(b, '2.1', start + 1);
  assert.equal(afterCrash.balance(start + 1), 100000000);
  assert.throws(() => afterCrash.reserve([sample, sample], start + 2));
  afterCrash.reserve([sample], start + 2);
  afterCrash.settle([receipt], start + 3);
  const after = batch.openBook(a, '3.1', start + 4);
  assert.equal(after.balance(start + 4), 100000000 - 904000);
  const raw = git('--git-dir=origin', 'show', 'observatory-usage:ledger.json');
  assert.doesNotMatch(raw, /private|rid|prompt"/);
  const rows = JSON.parse(raw).rows;
  assert.equal(rows.length, 3);
  assert.equal(rows[0].result, 'held');
  assert.equal(rows[2].hit, 1000);
  after.reserve([{ ...sample, bound: 1000000 }], start + 5);
  after.settle([{ result: 'transport-or-usage', reason: 'private' }], start + 6);
  assert.equal(batch.openBook(b, '4.2', start + 7).balance(start + 7), 100000000 - 904000 - 1000000);
  assert.equal(batch.openBook(b, '4.3', start + 86400000).balance(start + 86400000), 300000000);
});

test('a balanced but inconsistent token receipt cannot reopen headroom', () => {
  const row = {
    run: '1.1',
    at: start,
    phase: 'flash',
    id,
    model: 'deepseek-flash',
    result: 'ok',
    bound: 1000000,
    charge: 1,
    input: 10000,
    output: 5,
    hit: 1000,
    end: start + 2,
  };
  const book = { version: 1, day: '2026-12-31', closed: false, spent: 1, rows: [row] };
  assert.throws(() => batch.available(book, start), /ledger/i);
  assert.throws(
    () => batch.available({ ...book, rows: [{ ...row, result: 'transport-or-usage' }] }, start),
    /ledger/i,
  );
});
