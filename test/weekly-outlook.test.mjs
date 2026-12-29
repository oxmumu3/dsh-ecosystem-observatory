import assert from 'node:assert/strict';
import test from 'node:test';
import { weeklyOutlook, renderOutlook } from '../scripts/lib/weekly-outlook.mjs';

const data = {
  meta: { snapshot_date: '2026-12-28', plugins_updated: '2026-12-27',
    downloads_window: { start: '2026-11-27', end: '2026-12-26' } },
  compatibility: { hosts: [{ version: '0.5.0-alpha.1', channel: 'alpha' }, { version: '0.4.0-rc.1', channel: 'rc' }] },
};
const base = { date: '2026-12-21', catalogDate: '2026-12-19', window: ['2026-11-20', '2026-12-19'] };
const tasks = {
  docs: { axis: 'job', zh: '文档', en: 'Documents' },
  mobile: { axis: 'channel', zh: '手机', en: 'Mobile' },
  test: { axis: 'job', zh: '测试', en: 'Testing' },
};
const plugin = (n, overrides) => ({
  key: 'dev/p-' + n, npm: 'p-' + n, owner: 'Dev', primary: 'docs', rankPoint: [20, 10],
  dlNpm: n === 0 ? 340 : 19, dlMirror: 3, added: '2026-10-26',
  host_declarations: [{ version: '0.4.0-rc.1', declaration: 'matches' }],
  ...overrides,
});
const activity = {
  ...data.meta.downloads_window,
  series: Array.from({ length: 14 }, (_, i) => ({ date: '2026-12-' + (i + 13), n: 17, versions: +(i % 7 === 2) })),
};

test('weekly outlook separates dated listings, rolling matched packages and exact release weeks', () => {
  const list = [
    ...Array.from({ length: 30 }, (_, i) => plugin(i)),
    plugin(41, { added: '2026-12-21', rankPoint: 'new' }),
    plugin(42, { added: '2026-12-20', rankPoint: 'new' }),
    plugin(43, { added: '2026-12-25', rankPoint: 'recovered' }),
    plugin(44, { added: '2026-12-28', rankPoint: 'new' }),
    plugin(45, { added: '2026-12-22', rankPoint: 'unknown', primary: 'mobile' }),
    plugin(46, { rankPoint: 'recovered', primary: 'test', ai: { method: 'pending' } }),
  ];
  const report = weeklyOutlook(list, base, data, tasks, {
    'p-0': activity, 'p-1': { ...activity, start: '2026-11-26' },
    'p-2': { ...activity, series: activity.series.slice(1) },
    'p-3': { ...activity, series: activity.series.map(d => ({ ...d, versions: null })) },
    'p-4': { ...activity, series: activity.series.map(d => ({ ...d, versions: 0 })) },
  });
  assert.equal(report.total, 36);
  assert.equal(report.new_listings.from, '2026-12-21');
  assert.equal(report.new_listings.count, 1);
  assert.equal(report.new_listings.example.npm, 'p-41');
  assert.equal(report.matched.paired, 30);
  assert.equal(report.matched.overlap_days, 23);
  assert.equal(report.breadth.eligible, 1);
  assert.equal(report.breadth.flips, 1);
  assert.equal(report.breadth.classified, 34);
  assert.equal(report.breadth.example.up, 1);
  assert.equal(report.releases.checked, 2);
  assert.equal(report.releases.repeated, 1);
  assert.equal(report.releases.from, '2026-12-13');
  assert.equal(report.releases.example.npm, 'p-0');
  assert.equal(report.coverage.tracks, 1);
});

test('alternatives require two distinct identifiable accounts with an exact host match', () => {
  const sample = [
    plugin(1), plugin(2, { owner: 'dev' }), plugin(3, { owner: 'unknown' }),
    plugin(4, { owner: 'other', host_declarations: [{ version: '0.3.0', declaration: 'matches' }] }),
    plugin(5, { owner: 'different', host_declarations: [{ version: '0.4.0-rc.1', declaration: 'undeclared' }] }),
  ];
  const { coverage } = weeklyOutlook(sample, base, data, tasks);
  assert.equal(coverage.version, '0.4.0-rc.1');
  assert.equal(coverage.alternatives, 0);
  assert.equal(coverage.runtime_verified, null);
  sample.push(plugin(6, { owner: 'second' }));
  assert.equal(weeklyOutlook(sample, base, data, tasks).coverage.alternatives, 1);
  const unavailable = { ...data, compatibility: { ...data.compatibility, missing_index: ['p-6'] } };
  assert.equal(weeklyOutlook(sample, base, unavailable, tasks).coverage.alternatives, 0);
});

test('missing baselines, release records and alpha-only hosts remain unknown', () => {
  const limited = { ...data, compatibility: { hosts: [data.compatibility.hosts[0]] } };
  const report = weeklyOutlook([], null, limited, tasks);
  assert.equal(report.coverage, null);
  assert.equal(report.new_listings, null);
  assert.equal(report.matched.pct, null);
  assert.equal(report.releases.repeated, null);
  const html = renderOutlook(report, (_, en) => en, s => s);
  assert.equal(html.match(/Insufficient evidence/g).length, 5);
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
});

test('serialized outlook is bilingual with safe track and package actions', () => {
  const unsafe = { ...tasks, docs: { ...tasks.docs, zh: '<script>' } };
  const report = weeklyOutlook([plugin(1, { npm: '<bad>', key: '"><bad>' })], base, data, unsafe);
  const render = Function('return (' + renderOutlook.toString() + ')')();
  const html = render(report, zh => zh, s => s.replaceAll('<', '&lt;').replaceAll('"', '&quot;'));
  assert.match(html, /data-outlook-track="docs"/);
  assert.match(html, /data-select-plugin=/);
  assert.match(html, /运行情况未测/);
  assert.doesNotMatch(html, /<script>|<bad>/);
  assert.equal(html.match(/<li>/g).length, 5);
});
