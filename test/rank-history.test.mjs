import assert from 'node:assert/strict';
import test from 'node:test';
import { computeSnapshotDiff, buildAgentPayload } from '../scripts/lib/changes.mjs';
import {
  alignRankSnapshot, buildPrecomputedDiffContext, fastRankCrossings, selectRankDate,
  snapshotFromArchive, snapshotFromIndexes,
} from '../scripts/lib/rank-history.mjs';

const tasks = { mail: { axis: 'job', zh: '邮件' } };
const snapshotDate = '2026-12-21';
const previous = {
  schema: 1, date: '2026-12-19', catalogDate: '2026-12-18', window: ['2026-11-18', '2026-12-17'],
  rows: [['@one/p', 90, 500, 4], ['ahead', 100, 100, 8], ['gone', 99, 200, 0], ['tied', 90, 500, 0]],
  unranked: ['missing'], listings: ['old/p', 'dev/ahead', 'dev/gone', 'dev/tied', 'dev/missing', 'dev/gh-only'],
};
function sample() {
  const specs = [
    ['p', '@one/p', 110, 510],
    ['ahead', 'ahead', 101, 500],
    ['tied', 'tied', 110, 510],
    ['missing', 'missing', 331, 45],
    ['gh-only', 'converted', 300, 120],
    ['stale', 'unexplained', 60, 85],
    ...Array.from({ length: 9 }, (_, i) => ['new' + i, 'new' + i, i === 0 ? 140 : i + 60, 88, '261219']),
  ];
  const rows = specs.map(([name, npm, , , added]) => [name, 'dev', npm, 0, 0, 0, 0, 0, '', added || '261201']);
  const rankBase = alignRankSnapshot(previous, { rows, latest_date: snapshotDate }, '2026-12-19');
  const universe = specs.map(([name, npm, dlNpm, dlMirror], i) => ({
    name, npm, key: 'dev/' + name, npmLower: npm, status: 'ok', dlNpm, dlMirror, dlRaw: dlNpm + dlMirror,
    rankPoint: rankBase.points[i], primary: 'mail', tasks: ['mail'], stars: 5,
  }));
  return { universe, rankBase, tasks, snapshotDate };
}

test('full ranking accounts for exits and entries, while matched rank and crossings isolate the same packages', () => {
  const ctx = sample();
  const p = ctx.universe[0];
  const diff = computeSnapshotDiff(p, ctx);
  assert.deepEqual(diff.rank, {
    prev: 3, cur: 4, delta: -1, prevTotal: 4, curTotal: 15,
    pairedPrev: 2, pairedCur: 1, pairedDelta: 1, pairedTotal: 3, exitedAhead: 1, enteredAhead: 3, compositionDelta: -2,
  });
  assert.equal(diff.rank.delta, diff.rank.pairedDelta + diff.rank.exitedAhead - diff.rank.enteredAhead);
  assert.equal(diff.iPassed.length - diff.passedMe.length, diff.rank.pairedDelta);
  assert.deepEqual(diff.stars, [4, 5]);
  const { changes } = buildAgentPayload(p, { diff, tasks });
  assert.deepEqual(changes.rank, [3, 4]);
  assert.deepEqual(changes.paired_rank, [2, 1]);
  assert.equal(changes.composition_delta, -2);
  assert.equal(changes.new_in_track_count, 9);
  assert.equal(changes.new_in_track.length, 6);
  assert.equal(changes.recovered_in_track_count, 2);
  assert.equal(changes.unknown_in_track_count, 1);
  assert.deepEqual(changes.track_rank, [2, 1]);
  assert.equal(diff.track.curRank, 4);
  assert.deepEqual(changes.recovered_in_track, ['missing', 'converted']);
  assert.deepEqual(changes.unknown_in_track, ['unexplained']);
});

test('fast API and site agree on all three metrics, including ties, new listings and recovered data', () => {
  const ctx = sample();
  for (const metric of ['dlNpm', 'dlMirror', 'dlRaw']) {
    const pre = buildPrecomputedDiffContext(ctx.universe, ctx.rankBase, tasks, metric);
    for (const p of ctx.universe) {
      const web = computeSnapshotDiff(p, { ...ctx, metric });
      const api = computeSnapshotDiff(p, { ...ctx, metric }, { ...pre, paired: [] });
      Object.assign(api, fastRankCrossings(p, pre, tasks, metric));
      assert.deepEqual(api, web);
      if (web.rank) {
        const old = previous.rows.find(([name]) => name === p.npm);
        const val = ([, n, m]) => metric === 'dlNpm' ? n : metric === 'dlMirror' ? m : n + m;
        assert.equal(web.rank.prev, 1 + previous.rows.filter((r) => val(r) > val(old)).length);
      }
    }
  }
});

test('missing baselines do not produce synthetic changes or new listings from absent history', () => {
  const ctx = sample();
  const [p, , , recovered, , unknown, first] = ctx.universe;
  assert.equal(computeSnapshotDiff(recovered, ctx).rankStatus, 'recovered');
  assert.equal(computeSnapshotDiff(first, ctx).rankStatus, 'new');
  assert.equal(computeSnapshotDiff(unknown, ctx).rankStatus, 'unknown');
  for (const item of [recovered, unknown, first]) assert.equal(computeSnapshotDiff(item, ctx).rank, null);
  const noBase = computeSnapshotDiff(p, { ...ctx, rankBase: null, dates: ['2026-12-19', snapshotDate] });
  assert.equal(noBase.rankStatus, 'no_baseline');
  assert.equal(noBase.since, null);
  assert.equal(noBase.track.newCount, null);
  assert.equal(noBase.track.recoveredCount, null);
  assert.equal(noBase.rank, null);
  assert.equal(selectRankDate(['2026-12-10', snapshotDate], snapshotDate), null);
  assert.equal(selectRankDate(['2026-12-13', '2026-12-15'], snapshotDate), '2026-12-15');
  assert.equal(selectRankDate(['2026-12-13', '2026-12-14', '2026-12-15'], snapshotDate), '2026-12-14');
});

test('archive and published index use identical date, conflict and deduplication gates', () => {
  const downloads_window = { start: '2026-11-20', end: '2026-12-19' };
  const names = ['valid', 'valid', 'conflict', 'conflict', 'stale', 'missing'];
  const plugins = names.map((npm, i) => ({
    owner: 'dev', name: String(i), npm, stars: 2, downloadsNpm: i === 5 ? null : i === 3 ? 9 : 8,
    downloadsNpmmirror: 1, downloads: i === 3 ? 10 : 9, downloadsStart: downloads_window.start,
    downloadsEnd: i === 4 ? '2026-12-18' : downloads_window.end,
  }));
  const options = { date: snapshotDate, plugins_updated: '2026-12-19', downloads_window, has_npm_count: 6, community_total: 6 };
  const archive = snapshotFromArchive(options, { plugins, updated: '2026-12-19' });
  assert.deepEqual(archive.rows, [['valid', 8, 1, 2]]);
  const coord = { latest_date: snapshotDate, rows: plugins.map((p) => [p.name, p.owner, p.npm, 0, p.stars, 1]) };
  const research = {
    date: snapshotDate, window: downloads_window,
    extra: plugins.map((p, i) => [p.downloadsNpm, i === 5 ? 'missing' : i === 4 ? 'stale' : 'ok']),
  };
  const indexed = snapshotFromIndexes(coord, research, { ...options, snapshot_date: snapshotDate });
  assert.deepEqual(archive, indexed);
  assert.throws(() => snapshotFromArchive({ ...options, has_npm_count: 5 }, { plugins, updated: '2026-12-19' }));
});
