import test from 'node:test';
import assert from 'node:assert/strict';
import { renderSeedWorkbench } from '../scripts/build-dashboard.mjs';

const seed = 'oxmumu3/dsh-project-companion';
function fixture(fields = {}, ranks = {}) {
  return {
    items: {
      [seed]: {
        key: seed, title: '示例标题', npm: '@test/example', stars: 0, version: '2.1',
        dlNpm: 1250, dlMirror: 2, dlRaw: 1252, status: 'ok',
        ai: { method: 'flash' }, primary: 'note', tasks: ['note'], ...fields,
      },
    },
    tasks: { note: { zh: '资料整理', axis: 'job' } },
    macro: { median: { dlNpm: 150 } },
    views: {
      [seed]: {
        ranks: { dlNpm: { global: { rank: 3, total: 36, topPct: 8.3 }, globalNext16: ['第 1 名', 1300, 1], ...ranks } },
        samples: { note: { primary: { dlNpm: { rank: { rank: 2, total: 12 } } } } },
      },
    },
  };
}

test('first paint uses actual seed, task label, denominators and next threshold', () => {
  const html = renderSeedWorkbench(fixture());
  assert.match(html, /示例标题/);
  assert.match(html, /★ 0/);
  assert.match(html, /@test\/example/);
  assert.match(html, /1,250<small>次/);
  assert.match(html, /同类「资料整理」第 2 \/ 12 · 样本少/);
  assert.match(html, /前 8.3%<small>全生态 #3 \/ 36/);
  assert.match(html, />50<small>次/);
  assert.doesNotMatch(html, /私人工作助理|#290|★ 8|已登顶/);
});

test('partial review withholds peer conclusions without dropping measured downloads or overall rank', () => {
  const html = renderSeedWorkbench(fixture({ ai: { method: 'pending' } }));
  assert.match(html, /赛道待核，暂不参与同类排名/);
  assert.match(html, /1,250<small>次/);
  assert.match(html, /全生态 #3 \/ 36/);
  assert.doesNotMatch(html, /资料整理|同类「|私人工作助理/);
});

test('missing or invalid observations never get zero-filled, ranked or promoted', () => {
  for (const fields of [
    { status: 'stale' }, { status: 'conflict' }, { status: 'none', npm: '' }, { status: 'missing' },
    { status: 'invalid' }, { dlNpm: null }, { dlMirror: null }, { dlRaw: 1 },
  ]) {
    const html = renderSeedWorkbench(fixture(fields));
    assert.match(html, /暂无同窗可比数据/);
    assert.doesNotMatch(html, /<small>次|全生态 #|已登顶|前 8.3%|同类「|中位数/);
  }
});

test('zero is an observation, missing rank or threshold is not a victory', () => {
  const boot = fixture({ dlNpm: 0, dlMirror: 0, dlRaw: 0, stars: null }, { global: null });
  delete boot.macro.median;
  const html = renderSeedWorkbench(boot);
  assert.match(html, />0<small>次/);
  assert.doesNotMatch(html, /已登顶|全生态 #|中位数|★|第 1 名/);
  assert.doesNotMatch(renderSeedWorkbench(fixture({}, { globalNext16: null })), /已登顶|第 1 名/);
  const first = renderSeedWorkbench(fixture({}, { global: { rank: 1, total: 36, topPct: 2.8 } }));
  assert.match(first, /已登顶/);
  assert.doesNotMatch(first, /再多这些下载/);
});

test('absent seed falls back to an available item; empty pools show only a search hint', () => {
  const boot = fixture({ title: '<test & "demo">', url: 'javascript:void(0)', ai: { method: 'pending' } });
  const other = 'wnluo/dsh-mobile-plugin';
  boot.items[other] = { ...boot.items[seed], key: other };
  delete boot.items[seed];
  const html = renderSeedWorkbench(boot);
  assert.match(html, /&lt;test &amp; &quot;demo&quot;&gt;/);
  assert.match(html, /mobile-plugin <small>赛道待核/);
  assert.doesNotMatch(html, /DSH Dot|远程交办|javascript:|全生态 #|已登顶/);
  assert.match(renderSeedWorkbench({ items: {} }), /请在上方搜索插件/);
});
