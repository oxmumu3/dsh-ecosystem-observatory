import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGrowthWeeks, trackGrowth, growthSummary, renderGrowth } from '../scripts/lib/track-growth.mjs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';

const base = { date: '2026-12-21', window: ['2026-11-20', '2026-12-19'] };
const current = { start: '2026-11-27', end: '2026-12-26' };
const pkg = (npm, before, dlNpm, mirror = 1, dlMirror = 1) =>
  ({ npm, key: 'dev/' + npm, rankPoint: [before, mirror], dlNpm, dlMirror });
const rows = [
  pkg('@one/a', 10, 70, 15, 15), pkg('@two/a', 80, 20, 10, 15), pkg('b', 50, 66, 10, 5),
  ...Array.from({ length: 27 }, (_, i) => pkg('p' + i, 10, 10)),
];
const npm = (list, rank = base) => trackGrowth(list, rank, current, 'npm3k');

test('growth uses matched full names, every package and separate sources', () => {
  const g = npm([...rows, rows[0], { ...rows[1], npm: '@TWO/a' }, { npm: 'entered', rankPoint: 'new', dlNpm: 1000 },
    pkg('bad', 2, null), pkg('missing-mirror', 0, 1, null)]);
  assert.equal(g.paired, 30);
  assert.equal(g.overlap_days, 23);
  assert.deepEqual([g.before, g.after, g.delta, g.pct], [410, 426, 16, 3.9]);
  assert.deepEqual([g.up, g.down, g.flat, g.up_pct], [2, 1, 27, 6.7]);
  assert.equal(g.leader.npm, '@one/a');
  assert.equal(g.leader.share_of_gains_pct, 78.9);
  assert.equal(g.without_leader_delta, -44);
  assert.equal(g.without_leader_pct, -11);
  assert.ok(g.flips);
  const mirror = trackGrowth(rows, base, current, 'mirror500');
  assert.deepEqual([mirror.up, mirror.down, mirror.flat], [1, 1, 28]);
  assert.equal(mirror.source, 'npmmirror');
  assert.equal(mirror.delta, 0);
  assert.equal(mirror.leader.npm, '@two/a');
  assert.equal(mirror.flips, false);
  const summary = growthSummary([g, npm(rows.slice(0, 29)), npm([])]);
  assert.deepEqual([summary.eligible, summary.growing, summary.minority, summary.flips, summary.steady],
    [1, 1, 1, 1, null]);
});

test('no synthetic growth from missing, reversed, invalid or identical windows', () => {
  assert.equal(npm(rows, null).status, 'missing_baseline');
  assert.equal(npm(rows, { window: ['2026-11-31', '2026-12-30'] }).status, 'invalid_window');
  assert.equal(npm(rows, { window: ['2026-11-10', '2026-12-19'] }).status, 'invalid_window');
  for (const window of [['2026-11-27', '2026-12-26'], ['2026-11-28', '2026-12-27']]) {
    const g = npm(rows, { window });
    assert.equal(g.status, 'unchanged_or_older_window');
    assert.equal(g.delta, null);
  }
  assert.equal(npm([]).status, 'no_paired_packages');
  assert.equal(npm([pkg('x', 0, 3)]).pct, null);
  assert.equal(npm([pkg('x', 0, 3)]).without_leader_delta, null);
  assert.equal(npm([pkg('x', 1, 0)]).leader, null);
  assert.equal(npm([pkg('z', 1, 2), pkg('x', 0, 1)]).leader.npm, 'x');
  assert.equal(npm([pkg('a', 10, 12), pkg('b', 10, 10)]).flips, false);
  const rounded = npm([pkg('a', 100000, 100002), pkg('b', 100000, 99999)]);
  assert.ok(rounded.flips); // both percentages round to zero
});

test('weekly comparison requires actual 7-day cutoffs, newest matching archived window and a fixed cohort', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-growth-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const list = Array.from({ length: 31 }, (_, i) => pkg('a' + i, 2, 3, 9, 2));
  const coord = { latest_date: '2026-12-28', rows: list.map(p => [p.npm, 'dev', '=']) };
  const save = async (date, start, end, amount, size = 31) => {
    const snapshot = { schema: 1, date, window: [start, end], rows: list.slice(0, size).map(p => [p.npm, amount, 9]) };
    await writeFile(join(dir, date + '.json.gz'), gzipSync(JSON.stringify(snapshot)));
  };
  await save('2026-12-14', '2026-11-13', '2026-12-12', 1, 30);
  await save('2026-12-20', '2026-11-19', '2026-12-18', 2);
  assert.equal(await loadGrowthWeeks(coord, current, dir), null);
  await save('2026-12-21', '2026-11-20', '2026-12-19', 5);
  await save('2026-12-22', '2026-11-20', '2026-12-19', 2);
  const growthWeeks = await loadGrowthWeeks(coord, current, dir);
  const rank = { ...base, growthWeeks };
  const g = npm(list, rank);
  assert.equal(g.paired, 31);
  assert.deepEqual(g.streak, { status: 'ok', paired: 30,
    ends: ['2026-12-12', '2026-12-19', '2026-12-26'], totals: [30, 60, 90], consecutive_up: 2 });
  assert.equal(growthSummary([g]).steady, 1);
  assert.equal(trackGrowth(list, rank, current, 'mirror500').streak.consecutive_up, 0);
  assert.equal(npm(list.slice(1), rank).streak.status, 'insufficient_sample');
  assert.equal(npm(list, { ...base, growthWeeks: { ...growthWeeks, ends: ['2026-12-11', '2026-12-19'] } })
    .streak.status, 'insufficient_history');
});

test('self-contained browser functions render escaped bilingual evidence and disclose insufficient history', () => {
  const embed = fn => Function('return (' + fn.toString() + ')')();
  const g = embed(trackGrowth)(rows, base, current, 'npm3k');
  const summary = embed(growthSummary)([g]);
  const draw = embed(renderGrowth);
  const cn = a => a, en = (_, b) => b;
  const esc = s => String(s).replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  assert.match(draw(summary, cn, esc, 'summary'), /1 个转为下降/);
  assert.match(draw(g, en, esc, 'row'), /2\/30 up/);
  assert.match(draw(g, cn, esc), /-11.0%/);
  assert.match(draw(g, cn, esc), /当前不足/);
  g.leader.key = '"><test>';
  g.leader.npm = '<malformed>';
  assert.doesNotMatch(draw(g, en, esc), /<test>|<malformed>/);
});
