import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareOwners, declaration, ecosystemInsights, halfRequests, hostTargets, rankedVisibility,
  releaseWindow, repeatPublishers, summarizeHosts, updateContinuity,
} from '../scripts/lib/continuity.mjs';
import { classifyDshEngine } from '../scripts/lib/semver.mjs';
import { renderContinuity, renderHostCoverage } from '../scripts/lib/continuity-view.mjs';

const date = d => new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
const pkg = (name, owner, engine, pub = 0) =>
  ({ key: owner + '/' + name, name, owner, npm: name, npmLower: name, version: '1.0.' + pub, engine, pubDate: date(pub), stars: 0 });
const rc = '0.3.0-rc.5';
const releases = [{ tag_name: 'dsh-v' + rc, published_at: date(2) + 'T12:00:00Z' },
  { tag_name: 'dsh-v0.4.0-alpha.2', published_at: date(4) + 'T00:00:00Z' }];

test('exact RC evaluation differs from stable classification and experimental channel', () => {
  assert.deepEqual(hostTargets(releases).map(t => t.channel), ['rc', 'alpha']);
  assert.equal(declaration('>=0.3.0', rc), 'excludes');
  assert.equal(declaration('>=0.2.2-rc.1 <0.3.0', rc), 'matches');
  assert.equal(declaration('>=0.2.2-rc.1 <0.3', rc), 'excludes');
  assert.equal(declaration('0.3.x', rc), 'matches');
  assert.equal(declaration('>=0.3.0-rc.1 <0.4.0-0', '0.4.0-alpha.2'), 'excludes');
  assert.equal(declaration('>=0.3.0-rc.1 <0.4.0-0', rc), 'matches');
  assert.equal(declaration('latest', rc), 'unparsed');
  assert.equal(declaration('>=0.03.0', rc), 'unparsed');
  assert.equal(declaration('', rc), 'undeclared');
  assert.equal(classifyDshEngine('0.3.0-rc.5', rc), 'explicit_03x');
  assert.equal(classifyDshEngine('0.3.0-rc.5', '0.3.0-rc.4'), 'other_or_unparsed');
});

test('freeze pre-release names, keep removed packages, replace only the rerun day', () => {
  let h = updateContinuity(null, date(0), [pkg('a', 'a', '<0.3'), pkg('b', 'b', '*')]);
  h = updateContinuity(h, date(3), [pkg('a', 'a', '*'), pkg('c', 'c', '*')]);
  h = updateContinuity(h, date(3), [pkg('a', 'a', '*'), pkg('new', 'd', '')]);
  const serialized = JSON.stringify(h);
  h = updateContinuity(h, date(3), [pkg('a', 'a', '*'), pkg('new', 'd', '')]);
  assert.equal(JSON.stringify(h), serialized);
  assert.equal(h.changes.some(([name]) => name === 'c'), false);
  const host = summarizeHosts(h, [releases[0]])[0];
  assert.equal(host.now.undeclared, 1);
  assert.equal(host.now.total, 2);
  assert.equal(host.now.runtime_passed, null);
  assert.equal(host.baseline, date(0));
  assert.deepEqual(host.frozen.map(p => [p.total, p.matches, p.missing]), [[2, 1, 0], [2, 1, 1]]);
  assert.throws(() => updateContinuity(h, date(2), []), /date order/);
});

test('repeat publication needs complete follow-up and excludes day 7, day 31 and incomplete windows', () => {
  let h = null, g = null;
  for (let d = 0; d <= 31; d++) {
    const entries = [7, 8, 30, 31].map(n => pkg('plugin' + n, 'owner' + n, '*', d >= n ? n : 0));
    h = updateContinuity(h, date(d), entries);
    if (d !== 18) g = updateContinuity(g, date(d), entries);
    if (d === 30) assert.equal(repeatPublishers(h).months[0].pending, 4);
  }
  assert.deepEqual(repeatPublishers(h).months[0], { month: '2026-01', eligible: 4, repeated: 2, pending: 0, incomplete: 0, repeated_pct: 50 });
  assert.equal(repeatPublishers(g).months[0].incomplete, 4);
  assert.equal(repeatPublishers(g).months[0].repeated_pct, null);
});

test('same scoped package and same owner required, a rename is not net growth', () => {
  const base = { date: date(0), owners: { a: [['a/old', '@org/a', '1']], b: [['b/b', 'b', '1']], c: [['c/x', 'x', '']] } };
  const c = compareOwners(base, [
    { owner: 'A', name: 'renamed', npm: '@org/a', version: '2' },
    { owner: 'z', name: 'b', npm: 'b', version: '2' },
    { owner: 'c', name: 'x', npm: 'x', version: '1' },
  ], date(10));
  assert.equal(c.still_present_owners, 2);
  assert.equal(c.net_growth_owners, 0);
  assert.equal(c.new_key_owners, 1);
  assert.equal(c.comparable_version_owners, 1);
  assert.equal(c.bumped_version_owners, 1);
});

test('14 days includes today and offset 13 only, no future or missing date counts as stale', () => {
  const a = [0, 13, 14, 15, -1].map(n => ({ pubDate: date(31 - n) })).concat([{}]);
  const w = releaseWindow(a, date(31));
  assert.equal(w.known, 4);
  assert.equal(w.older.length, 2);
  assert.equal(w.recent.length, 2);
  assert.equal(w.unknown.length, 2);
});

test('visibility uses the download cutoff and keeps future dates out', () => {
  const v = rankedVisibility([30, 31, 60, 61, -1].map(n => ({ added: date(70 - n), dlMirror: 500 })), date(70));
  assert.deepEqual(v.cohorts.map(c => c.total), [0, 1, 2, 1]);
  assert.equal(v.age_unknown_or_future, 1);
  assert.equal(v.cohorts[0].over_threshold_pct, null);
});

test('concentration groups case-insensitive owners and counts exactly half, source by source', () => {
  const rows = [{ owner: 'X', n: 2 }, { owner: 'x', n: 3 }, { owner: 'b', n: 3 }, { owner: 'c', n: 2 }];
  assert.deepEqual(halfRequests(rows, 'n'), { owners: 3, minimum: 1, requests: 5, total: 10, unknown_owner_requests: 0 });
  assert.equal(halfRequests([], 'n').minimum, null);
  assert.equal(halfRequests([{ owner: '', n: 10 }], 'n').minimum, null);
});

test('task supply ignores pending labels and channels, distinguishes unknown declarations, serializes bilingual UI', () => {
  const items = [
    pkg('a', 'u', '*'), pkg('b', 'u', '*'), pkg('x', 'v', '>=0.3.0'), pkg('c', 'w', ''), pkg('d', 't', '*'),
    { ...pkg('pending', 'o', '*'), ai: { method: 'pending' } },
    { ...pkg('excluded', 'p', '*'), primary: 'channel' },
    pkg('no-index', 'v', ''),
  ].map((p, i) => ({ cat: 'ui', primary: 'job', added: date(0), dlMirror: 600, dlNpm: i, ...p }));
  const h = updateContinuity(null, date(4), items), tasks = { job: {}, channel: { axis: 'channel' } };
  const hosts = summarizeHosts(h, releases);
  const data = { meta: { snapshot_date: date(35), downloads_window: { end: date(34) } },
    compatibility: { hosts, missing_index: ['no-index'] } };
  const insights = ecosystemInsights(items, data, tasks);
  assert.equal(insights.winners.undeclared.n, 1);
  assert.equal(insights.alternatives.tracks[0].matched_owners, 2);
  assert.equal(insights.alternatives.with_alternatives, 1);
  assert.equal(insights.alternatives.classified_packages, 6);
  assert.equal(insights.alternatives.runtime_verified_tracks, null);
  assert.equal(insights.concentration.categories[0].dlNpm.owners, 6);
  for (const zh of [true, false]) {
    const props = { tr: (x, y) => zh ? x : y, esc: s => String(s).replaceAll('<', '&lt;'),
      fmt: n => Number.isFinite(n) ? String(n) : '—', catLabel: s => s, taskName: s => s, items, start: date(5), end: date(34),
      insights, creators: { cohort_retention: compareOwners({ date: date(0), owners: {} }, items, date(35)), repeat_publishers: repeatPublishers(h) } };
    const output = Function('return (' + renderContinuity.toString() + ')')()(props) +
      Function('return (' + renderHostCoverage.toString() + ')')()(hosts, props);
    assert.match(output, zh ? /运行实测未知/ : /Runtime unverified/);
    assert.match(output, /0.3.0-rc.5/);
    assert.doesNotMatch(output, /undefined|NaN|null|Infinity/);
  }
});

test('a package can declare the RC without covering alpha, no runtime verdict inferred',async()=>{
  const {hostMatrix,packageDeclarations}=await import('../scripts/lib/continuity.mjs');
  const hosts=[{version:'0.3.0-rc.5',channel:'rc'},{version:'0.4.0-alpha.2',channel:'alpha'}];
  const rows=['>=0.3.0-rc.1 <0.4.0-0','', 'garbage'].map(engine=>Object.assign([],{10:engine}));
  const matrix=JSON.parse(JSON.stringify(hostMatrix(rows,hosts)));
  const [rc,alpha]=packageDeclarations(matrix,0);
  assert.equal(rc.declaration,'matches');
  assert.equal(alpha.declaration,'excludes');
  assert.equal(rc.runtime_passed,null);
  assert.equal(packageDeclarations(matrix,1)[1].declaration,'undeclared');
  assert.equal(packageDeclarations(matrix,2)[0].declaration,'unparsed');
  assert.deepEqual(packageDeclarations([],0),[]);
});
