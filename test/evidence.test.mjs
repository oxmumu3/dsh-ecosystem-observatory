import test from 'node:test';
import assert from 'node:assert/strict';
import { trackEvidence, weeklyEvidence, downloadVerification } from '../scripts/lib/evidence.mjs';
import { computeSnapshotDiff, buildAgentPayload } from '../scripts/lib/changes.mjs';

const end = '2026-12-19', start = '2026-11-20';
const ago = (age) => new Date(Date.parse(end) - age * 86400000).toISOString().slice(0, 10);
const row = (i, m, n, age) => ({ npm: 'pkg-' + i, dlMirror: m, dlNpm: n, added: ago(age) });
const pkg = { key: 'sample/daily', npm: 'daily', status: 'ok', dlNpm: 9925, dlMirror: 1270 };

// Fixed historical figures from the 2026-12-21 snapshot, independent of rolling live data.
const counts = [490, 1309, 536, 464, 510, 265, 480, 275, 224, 467, 338, 332, 155, 408];
const versions = [3, 7, 2, 2, 2, 1, 2, 1, 1, 0, 1, 0, 0, 2];
function sample() {
  return {
    start, end, npm: 10333, mirror: 1270, status: 'ok',
    series: counts.map((n, i) => ({ date: ago(13 - i), n, versions: versions[i] })),
  };
}

test('same three packages, distinct denominators and a download-end age cohort', () => {
  const list = [2000, 1312, 1000, 622, 500, 500, ...Array(112).fill(100), 192]
    .map((n, i) => row(i, n, i === 10 ? 3000 : 2999, i < 2 || (i >= 6 && i < 55) ? 31 : 30));
  const mirror = trackEvidence(list, end, 'mirror500');
  assert.deepEqual([mirror.total, mirror.qualified, mirror.top3_requests, mirror.qualified_requests, mirror.requests],
    [119, 6, 4312, 5934, 17326]);
  assert.deepEqual([mirror.qualified_top3_pct, mirror.top3_pct, mirror.top_heavy, mirror.threshold_sensitive],
    [72.7, 24.9, false, true]);
  assert.equal(mirror.cohort_31_60.total, 51);
  assert.equal(mirror.cohort_31_60.qualified, 2);
  const official = trackEvidence(list, end, 'npm3k');
  assert.equal(official.qualified, 1);
  assert.equal(official.top3[0], 'pkg-10');
  assert.equal(official.qualified_top3_pct, null);
  assert.equal(official.source, 'npm');
});

test('31–60 inclusive, unknown ages excluded, exactly three qualifiers never trigger flags', () => {
  const list = [30, 31, 60, 61, ...Array(26).fill(7)].map((age, i) => row(i, i < 3 ? 1000 : 0, 0, age));
  list.push({ npm: 'no-date', dlNpm: 0, dlMirror: 0 });
  const g = trackEvidence(list, end, 'mirror500');
  assert.equal(g.cohort_31_60.total, 2);
  assert.equal(g.cohort_31_60.qualified, 2);
  assert.ok(g.cohort_31_60.small_sample);
  assert.deepEqual([g.qualified_top3_pct, g.top_heavy, g.threshold_sensitive], [100, false, false]);
  assert.equal(trackEvidence(list, end, 'npm3k').top3_pct, null);
  list[5].dlMirror = 500;
  assert.ok(trackEvidence(list, end, 'mirror500').top_heavy);
  assert.ok(!trackEvidence(list.slice(0, 29), end, 'mirror500').top_heavy);
});

test('weekly npm comparisons expose same-day contributions, release gaps, and independent 30d verification', () => {
  const v = sample();
  const diff = computeSnapshotDiff(pkg, { v, windowEnd: end, metric: 'dlMirror' });
  const { downloads } = buildAgentPayload(pkg, { v, diff, windowStart: start, windowEnd: end });
  const w = downloads.weekly;
  assert.deepEqual([w.prior, w.current, w.delta, w.pct_change], [4054, 2199, -1855, -45.8]);
  assert.deepEqual(w.largest_same_direction, {
    weekday_utc: 1, prior: '2026-12-07', current: '2026-12-14', delta: -1085, pct_of_net: 58.5,
  });
  assert.equal(w.pairs.length, 7);
  assert.equal(w.pairs.reduce((s, d) => s + d.delta, 0), w.delta);
  assert.deepEqual([w.releases.prior, w.releases.current, w.releases.matched_non_release_days, w.releases.matched_non_release_delta],
    [19, 5, 0, null]);
  assert.equal(downloads.npm_30d, 9925);
  assert.equal(downloads.verification.npm.checked, 10333);
  assert.equal(downloads.verification.npm.checked_minus_catalog, 408);
  assert.equal(downloads.verification.mirror.checked_minus_catalog, 0);
  assert.equal(downloads.verification.npm.source, w.source);
});

test('missing, duplicated, negative or pre-launch days cannot become a weekly trend', () => {
  const v = sample();
  for (const bad of [
    null, { ...v, series: v.series.slice(1) }, { ...v, first: ago(12) },
    { ...v, end: ago(1) }, { ...v, series: v.series.with(3, v.series[1]) },
    ...[null, -1, 1.5].map((n) => ({ ...v, series: v.series.with(1, { ...v.series[1], n }) })),
  ]) {
    const diff = computeSnapshotDiff(pkg, { v: bad, windowEnd: end });
    assert.equal(diff.weekly, null);
    assert.equal(diff.downloads7d, null);
    assert.equal(diff.releases7d, null);
  }
  assert.equal(weeklyEvidence(v, ago(1)), null);
  assert.equal(downloadVerification(pkg, v, start, ago(1)).npm.checked, null);
  assert.equal(downloadVerification({ ...pkg, status: 'stale' }, v, start, end).npm.checked_minus_catalog, null);
});

test('unavailable releases remain unknown, offsets and flat totals preserve net arithmetic', () => {
  const v = sample();
  v.series[0].versions = null;
  const diff = computeSnapshotDiff(pkg, { v, windowEnd: end });
  const payload = buildAgentPayload(pkg, { diff, v, windowStart: start, windowEnd: end });
  assert.equal(payload.downloads.weekly.releases, null);
  assert.equal(payload.daily[0].releases, null);
  assert.equal(payload.changes.releases_7d, null);
  for (const d of v.series) Object.assign(d, { n: 0, versions: 0 });
  assert.equal(weeklyEvidence(v).largest_same_direction, null);
  assert.equal(weeklyEvidence(v).pct_change, null);
  v.series[8].n = 10;
  v.series[0].n = 8;
  const mixed = weeklyEvidence(v);
  assert.equal(mixed.largest_same_direction.pct_of_net, 500);
  assert.equal(mixed.releases.matched_non_release_days, 7);
  assert.equal(mixed.releases.matched_non_release_delta, 2);
});
