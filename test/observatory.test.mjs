import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDshEngine, satisfiesRange } from '../scripts/lib/semver.mjs';
import { analyzePluginRedLines } from '../scripts/lib/redlines.mjs';
import { classifyScenario } from '../scripts/lib/scenarios.mjs';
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
