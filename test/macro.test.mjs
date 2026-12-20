import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMacro } from '../scripts/lib/macro.mjs';

// The browser build embeds the serialized function and supplies a local state
// object. Mock only its small output surface, keeping tests dependency-free.
const renderer = Function('return (' + renderMacro.toString() + ')')();
function display(items, { state = {}, metric = 'dlNpm', activeKey, lang = 'zh' } = {}) {
  const selectors = new Map();
  const root = {
    dataset: {},
    querySelector(selector) {
      if (!selectors.has(selector))
        selectors.set(selector, {
          innerHTML: '',
          focus() {},
          scrollIntoView() {},
          querySelector() {
            return null;
          },
        });
      return selectors.get(selector);
    },
  };
  renderer({
    root,
    items,
    metric,
    activeKey,
    state,
    start: '2026-11-19',
    end: '2026-12-18',
    tasks: { personal: { zh: '私人助理', en: 'Personal assistant' } },
    tr: (zh, en) => (lang === 'zh' ? zh : en),
    fmt: (n) => n.toLocaleString('en-US'),
    esc: (s) =>
      String(s ?? '')
        .replaceAll('<', '&lt;')
        .replaceAll('"', '&quot;'),
  });
  return {
    root,
    state,
    get results() {
      return root.querySelector('#mx-results').innerHTML;
    },
    change: (id, value) => root.onchange({ target: { id, value } }),
    input: (value) => root.oninput({ target: { id: 'mx-search', value } }),
    click: (dataset) => root.onclick({ target: { closest: () => ({ dataset }) } }),
  };
}

const row = (name, owner, dlNpm, dlMirror, cat = 'workflow') => ({
  key: owner + '/' + name,
  owner,
  npm: '@' + owner + '/' + name,
  cat,
  dlNpm,
  dlMirror,
  dlRaw: dlNpm + dlMirror,
  stars: 7,
  tasks: [],
});
const items = [
  row('copy', 'b', 1200, 99),
  { ...row('companion', 'a', 500, 500), title: 'Demo Assistant', tasks: ['personal'] },
  row('copy', 'a', 500, 120, 'remote'),
  row('last', 'c', 497, 1900),
];
const keys = (html) => Array.from(html.matchAll(/data-open-coord="([^"]+)"/g), (m) => m[1]);
const ranks = (html) => Array.from(html.matchAll(/<span class="mx-pos">([^<]+)<\/span>/g), (m) => m[1]);

test('macro compares the selected registry throughout, keeps ties and computes owner sums', () => {
  for (const [metric, first, ownerTotal] of [
    ['dlNpm', 'b/copy', '1,000'],
    ['dlMirror', 'c/last', '620'],
    ['dlRaw', 'c/last', '1,620'],
  ]) {
    const m = display(items, { metric, activeKey: 'a/companion' });
    assert.equal(keys(m.results)[0], first);
    assert.ok(m.root.innerHTML.includes('<strong>' + ownerTotal + '</strong>'));
    assert.equal(m.root.dataset.source, metric);
    assert.ok(m.root.innerHTML.includes('2026-11-19 – 2026-12-18'));
    assert.ok(m.root.innerHTML.includes('data-v9-metric="' + metric + '" aria-pressed="true"'));
  }
  assert.deepEqual(ranks(display(items).results), ['1', '2', '2', '4']);
});

test('search preserves ranks, category/owner drilldowns reset incompatible filters', () => {
  const m = display(items);
  m.input('demo assistant');
  assert.deepEqual(keys(m.results), ['a/companion']);
  assert.deepEqual(ranks(m.results), ['2']);
  m.input('@a/companion');
  assert.deepEqual(ranks(m.results), ['2']);
  m.change('mx-task', 'personal');
  assert.deepEqual(ranks(m.results), ['1']);
  m.click({ mxCat: 'workflow' });
  assert.deepEqual(keys(m.results), ['b/copy', 'a/companion', 'c/last']);
  m.click({ mxOwner: 'a' });
  assert.deepEqual(keys(m.results), ['a/companion', 'a/copy']);
  m.click({ mxAction: 'reset' });
  m.change('mx-filter', 'names');
  assert.deepEqual(keys(m.results), ['b/copy', 'a/copy']);
  m.change('mx-filter', 'threshold');
  assert.deepEqual(keys(m.results), ['b/copy', 'a/companion', 'a/copy']);
});

test('category tail removes top three, median averages the two center observations', () => {
  const m = display(items.map((p) => ({ ...p, cat: 'workflow' })));
  assert.match(m.root.innerHTML, /中位数<\/small>500</);
  assert.match(m.root.innerHTML, /去前三均值<\/small>497</);
  assert.match(m.root.innerHTML, /单包均值<\/small>674.3</);
  assert.match(display(items).root.innerHTML, /去前三均值<\/small>—</);
  m.change('mx-cat-sort', 'tail');
  assert.ok(m.root.querySelector('#mx-category-rows').innerHTML.includes('workflow'));
});

test('empty, zero and conflicting observations render honestly, labels stay escaped', () => {
  const empty = display([]);
  assert.ok(empty.root.innerHTML.includes('暂无'));
  const m = display([{ ...row('safe', 'one', 0, 0), title: '<script>', ambiguous: true }], { lang: 'en' });
  assert.ok(m.root.innerHTML.includes('Conflicting'));
  assert.ok(m.root.innerHTML.includes('No downloads'));
  assert.ok(m.results.includes('&lt;script>'));
  assert.doesNotMatch(m.root.innerHTML + m.results, /<script>|NaN|Infinity/);
  m.input('nothing');
  assert.ok(m.results.includes('No matches'));
});

test('rank pages preserve the selected package and clamp the final page', () => {
  const cohort = Array.from({ length: 23 }, (_, i) => row('p' + i, 'u' + i, 100 - i, 0));
  const m = display(cohort, { activeKey: 'u20/p20' });
  assert.match(m.results, /data-mx-page="2">定位当前插件/);
  m.click({ mxPage: '99' });
  assert.deepEqual(ranks(m.results), ['21', '22', '23']);
  assert.ok(m.results.includes('mx-row mx-picked'));
  assert.ok(m.root.innerHTML.includes('data-mx-owner="u20"'));
});
