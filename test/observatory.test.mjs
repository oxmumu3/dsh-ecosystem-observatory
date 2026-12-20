import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDshEngine, satisfiesRange } from '../scripts/lib/semver.mjs';
import { analyzePluginRedLines } from '../scripts/lib/redlines.mjs';
import { classifyScenario } from '../scripts/lib/scenarios.mjs';
import { buildCoordIndex, classifyCategoryOcean, computeRankStats, computeStepUpLadder, updateHistoryRing } from '../scripts/lib/coords.mjs';
import { assertCleanBranding, assertPublicText, daysBetween, extractShortName, normalizeRepoBase } from '../scripts/lib/utils.mjs';

test('semver classifies real DSH engines.dsh edge cases accurately', () => {
  assert.equal(classifyDshEngine(''), 'undeclared');
  assert.equal(classifyDshEngine(null), 'undeclared');
  assert.equal(classifyDshEngine('^0.3.0-rc.1'), 'explicit_03x');
  assert.equal(classifyDshEngine('^0.3.0-rc.2'), 'explicit_03x');
  assert.equal(classifyDshEngine('>=0.2.2-rc.1 <0.4.0-0'), 'explicit_03x');
  assert.equal(classifyDshEngine('>=0.2.1-0 <0.4.0-0 || >=0.2.2-0 <0.4.0-0 || >=0.2.3-0 <0.4.0-0'), 'explicit_03x');
  assert.equal(classifyDshEngine('>=0.2.2-rc.1 <0.3.0'), 'capped_below_03');
  assert.equal(classifyDshEngine('>=0.2.2-rc.1 <0.3.0-0'), 'capped_below_03');
  assert.equal(classifyDshEngine('^0.2.0'), 'capped_below_03');
  assert.equal(classifyDshEngine('>=0.2.0-rc.2'), 'open_legacy');
  assert.equal(classifyDshEngine('>=0.2.0'), 'open_legacy');
  assert.equal(satisfiesRange('0.3.0-rc.4', '>=0.3.0-rc.1 <0.4.0-0'), true);
  assert.equal(satisfiesRange('0.3.0-rc.4', '>=0.2.2-rc.1 <0.3.0-0'), false);
});

test('redlines filters known XML schema false positives while keeping real risks', () => {
  const schemaOnly = analyzePluginRedLines({
    capabilityRedLines: [
      'uses plaintext http:// to schemas.openxmlformats.org',
      'uses plaintext http:// to schemas.microsoft.com',
    ],
  });
  assert.equal(schemaOnly.hasRaw, true);
  assert.equal(schemaOnly.hasReal, false);
  assert.equal(schemaOnly.falsePositiveCount, 2);

  const realMixed = analyzePluginRedLines({
    capabilityRedLines: [
      'uses plaintext http:// to schemas.openxmlformats.org',
      'runs code at install time (postinstall)',
      'uses literal IP 169.254.169.254 for network access',
      'reads credentials/secrets AND has network access',
    ],
  });
  assert.equal(realMixed.hasReal, true);
  assert.equal(realMixed.falsePositiveCount, 1);
  assert.deepEqual(realMixed.groups.sort(), ['cloud_metadata_ssrf', 'cred_plus_network', 'postinstall']);
});

test('scenarios maps real-world domains and keeps dev tooling in dev_infra', () => {
  assert.equal(
    classifyScenario({ name: 'dsh-invoice-helper', category: 'workflow', description: { zh: '自动开具发票与财税记账', en: 'Invoice & accounting' } }),
    'finance_tax'
  );
  assert.equal(
    classifyScenario({ name: 'dsh-arxiv-reader', category: 'docs', description: { zh: '论文阅读与文献综述', en: 'ArXiv paper summaries' } }),
    'study_research'
  );
  assert.equal(
    classifyScenario({ name: 'dsh-better-sidebar', category: 'ui', description: { zh: '增强侧边栏布局', en: 'Better sidebar UI' } }),
    'dev_infra'
  );
  assert.equal(
    classifyScenario({ name: 'dsh-pet', category: 'fun', description: { zh: '桌面桌宠鲸鱼动画', en: 'Desktop pet sprite' } }),
    'dev_infra'
  );
  assert.equal(
    classifyScenario({ name: 'dsh-mystery-box', category: 'other', description: { zh: '随机抽签小组件', en: 'Random draw helper' } }),
    'unclassified'
  );
});

test('repo normalization, short-name extraction, and gap math', () => {
  assert.equal(
    normalizeRepoBase('https://github.com/Foo/Bar/tree/main/packages/core'),
    'https://github.com/foo/bar'
  );
  assert.equal(extractShortName('@scope/dsh-foo'), 'dsh-foo');
  assert.equal(extractShortName('dsh-foo'), 'dsh-foo');
  assert.equal(daysBetween('2026-12-01', '2026-12-18'), 17);
});

test('public leakage and clean branding guards catch forbidden strings', () => {
  assert.throws(() => assertPublicText('path=/Users/' + 'alice/secret'));
  assert.throws(() => assertPublicText('see file://' + '/tmp/x'));
  assert.throws(() => assertCleanBranding('DSH 观测台 ' + '面' + '试 版'));
  assert.doesNotThrow(() => assertCleanBranding('DSH Ecosystem Observatory · 独立第三方观测台'));
});

test('coords percentile ranking handles top, ties, bottom, and missing values', () => {
  const sorted = [500, 100, 100, 20, 0];
  assert.deepEqual(computeRankStats(500, sorted), { rank: 1, total: 5, top_pct: 20 });
  assert.deepEqual(computeRankStats(100, sorted), { rank: 2, total: 5, top_pct: 40 });
  assert.deepEqual(computeRankStats(0, sorted), { rank: 5, total: 5, top_pct: 100 });
  assert.equal(computeRankStats(-1, sorted), null);
  assert.equal(computeRankStats(NaN, sorted), null);
});

test('coords history ring is idempotent, delta-compressed, and enforces rolling window', () => {
  const day1 = updateHistoryRing(null, '2026-12-19', new Map([['a/x', [10, 100, 200]]]), 3);
  assert.deepEqual(day1.dates, ['2026-12-19']);
  assert.deepEqual(day1.plugins['a/x'], [[0, 10, 100, 200]]);

  // Same-day rerun updates idempotently without duplicate points
  const day1Rerun = updateHistoryRing(day1, '2026-12-19', new Map([['a/x', [12, 110, 210]]]), 3);
  assert.deepEqual(day1Rerun.dates, ['2026-12-19']);
  assert.deepEqual(day1Rerun.plugins['a/x'], [[0, 12, 110, 210]]);

  // Day 2 unchanged keeps only anchor point
  const day2Same = updateHistoryRing(day1Rerun, '2026-12-20', new Map([['a/x', [12, 110, 210]]]), 3);
  assert.deepEqual(day2Same.dates, ['2026-12-19', '2026-12-20']);
  assert.deepEqual(day2Same.plugins['a/x'], [[0, 12, 110, 210]]);

  // Day 3 changed appends point; Day 4 drops Day 1 outside maxDates=3
  const day3 = updateHistoryRing(day2Same, '2026-12-21', new Map([['a/x', [15, 140, 250]]]), 3);
  assert.deepEqual(day3.plugins['a/x'], [[0, 12, 110, 210], [2, 15, 140, 250]]);
  const day4 = updateHistoryRing(day3, '2026-12-22', new Map([['a/x', [18, 160, 280]]]), 3);
  assert.deepEqual(day4.dates, ['2026-12-20', '2026-12-21', '2026-12-22']);
  assert.deepEqual(day4.plugins['a/x'], [[1, 15, 140, 250], [2, 18, 160, 280]]);
});

test('buildCoordIndex compiles compact tuples with npm encoding and Oct-22 history', () => {
  const index = buildCoordIndex({
    plugins: [
      {
        name: 'dsh-alpha',
        owner: 'alice',
        npm: 'dsh-alpha',
        category: 'ui',
        stars: 42,
        downloadsNpmmirror: 1200,
        downloads: 3000,
        version: '1.2.0',
        added: '2026-10-20',
        url: 'https://github.com/alice/dsh-alpha',
      },
      {
        name: 'dsh-beta',
        owner: 'bob',
        npm: null,
        category: 'workflow',
        stars: 5,
        downloadsNpmmirror: null,
        downloads: null,
        version: '',
        added: '2026-12-18',
        url: 'https://github.com/bob/dsh-beta',
      },
    ],
    indexMetaByNpm: new Map([['dsh-alpha', { compat: 'explicit_03x', engine: '^0.3.0-rc.1', publishMs: Date.UTC(2026, 11, 18) }]]),
    repoCount: new Map([['https://github.com/alice/dsh-alpha', 1], ['https://github.com/bob/dsh-beta', 1]]),
    oct22ByKey: new Map([['alice/dsh-alpha', [10, 500]]]),
    historyRing: { dates: ['2026-12-19'], plugins: { 'alice/dsh-alpha': [[0, 42, 1200, 3000]] } },
    latestDay: '2026-12-19',
  });
  assert.equal(index.rows.length, 2);
  const [alpha, beta] = index.rows;
  assert.equal(alpha[2], '=');
  assert.equal(index.compats[alpha[7]], 'explicit_03x');
  assert.deepEqual(alpha[14], [[0, 10, -1, 500]]);
  assert.equal(beta[2], '');
  assert.equal(index.compats[beta[7]], 'gh_only');
  assert.equal(beta[14], 0);
});

test('classifyCategoryOcean separates red crowded, head monopoly, blue gap, and balanced tracks', () => {
  assert.equal(classifyCategoryOcean({ count: 3313, ratio_mirror: 0.5, ratio_mirror_ex_top3: 0.38 }), 'red_crowded');
  assert.equal(classifyCategoryOcean({ count: 865, ratio_mirror: 1.11, ratio_mirror_ex_top3: 0.25 }), 'red_crowded');
  assert.equal(classifyCategoryOcean({ count: 189, ratio_mirror: 13.24, ratio_mirror_ex_top3: 0.43 }), 'head_monopoly');
  assert.equal(classifyCategoryOcean({ count: 145, ratio_mirror: 1.76, ratio_mirror_ex_top3: 1.15 }), 'blue_gap');
  assert.equal(classifyCategoryOcean({ count: 448, ratio_mirror: 3.17, ratio_mirror_ex_top3: 0.92 }), 'blue_gap');
  assert.equal(classifyCategoryOcean({ count: 835, ratio_mirror: 1.0, ratio_mirror_ex_top3: 0.58 }), 'balanced');
});

test('computeStepUpLadder calculates exact gaps across Top 10%, Top 3, #1, leader, and invalid inputs', () => {
  const sorted = [1000, 700, 500, 400, 300, 200, 150, 100, 80, 60, 50, 40, 30, 20, 10, 5, 3, 2, 1, 0];
  // total=20 -> top10Idx = ceil(2)-1 = 1 (value 700, rank 2)
  assert.deepEqual(computeStepUpLadder(100, sorted), {
    rank: 8, total: 20, top_pct: 40, target_tier: 'top10', target_value: 700, gap: 600,
  });
  // Inside Top 10% aiming for Top 3 (if total larger)
  const big = [1000, 900, 800, 700, 600, 500, 400, 300, 200, 100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.deepEqual(computeStepUpLadder(700, big), {
    rank: 4, total: 40, top_pct: 10, target_tier: 'top3', target_value: 800, gap: 100,
  });
  assert.deepEqual(computeStepUpLadder(900, big), {
    rank: 2, total: 40, top_pct: 5, target_tier: 'top1', target_value: 1000, gap: 100,
  });
  assert.deepEqual(computeStepUpLadder(1000, big), {
    rank: 1, total: 40, top_pct: 2.5, target_tier: 'leader', target_value: 1000, gap: 0,
  });
  assert.equal(computeStepUpLadder(-1, big), null);
  assert.equal(computeStepUpLadder(NaN, big), null);
});
