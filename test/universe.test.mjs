import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlugins, makeUniverse, observations } from '../scripts/lib/universe.mjs';

const window = { start: '2026-11-19', end: '2026-12-18' };
function observation(name, fields = {}) {
  return {
    name, owner: 'Reader', npm: '@reader/' + name,
    downloadsStart: window.start, downloadsEnd: window.end,
    downloadsNpm: 100, downloadsNpmmirror: 10, downloads: 110,
    ...fields,
  };
}

test('observations require both endpoints, two measured channels and an exact sum, preserving zero', () => {
  const result = observations([
    observation('full'),
    observation('zero', { downloads: 0, downloadsNpm: 0, downloadsNpmmirror: 0 }),
    observation('old', { downloadsStart: '2026-11-18', downloadsEnd: '2026-12-17' }),
    observation('wrong-start', { downloadsStart: '2026-11-18' }),
    observation('undated', { downloadsEnd: null }),
    observation('partial', { downloadsNpmmirror: null }),
    observation('unobserved', { downloadsNpm: -1 }),
    observation('invalid', { downloads: 109 }),
    observation('repo', { npm: '', downloads: null, downloadsNpm: null, downloadsNpmmirror: null }),
  ], window);
  assert.deepEqual(result.get('reader/full'), [100, 'ok', null]);
  assert.deepEqual(result.get('reader/zero'), [0, 'ok', null]);
  assert.deepEqual(result.get('reader/old'), [100, 'stale', '2026-12-17']);
  assert.deepEqual(result.get('reader/wrong-start'), [100, 'stale', window.end]);
  assert.deepEqual(result.get('reader/undated'), [100, 'stale', null]);
  assert.deepEqual(result.get('reader/partial'), [100, 'missing', null]);
  assert.deepEqual(result.get('reader/unobserved'), [null, 'missing', null]);
  assert.equal(result.get('reader/invalid')[1], 'invalid');
  assert.equal(result.get('reader/repo')[1], 'none');
});

function item(name, owner, npm, title = '', fields = {}) {
  const identity = [title, npm, name, owner].join(' ').toLowerCase();
  return {
    key: (owner + '/' + name).toLowerCase(), titleLower: title.toLowerCase(), identity,
    hay: identity + ' ' + (fields.desc || '').toLowerCase(), npmLower: npm.toLowerCase(),
    nameLower: name.toLowerCase(), ownerLower: owner.toLowerCase(), stars: 0, cat: 'workflow',
    dlNpm: 100, dlMirror: 10, status: 'ok', ...fields,
  };
}

test('one npm package counts once globally and cross-category duplicates leave category ranks', () => {
  const a = item('first', 'A', '@readers/pkg');
  const b = item('second', 'B', '@readers/pkg', '', { cat: 'memory' });
  const c = item('third', 'C', '@other/pkg');
  const d = item('fourth', 'D', '@other/pkg');
  const excluded = ['stale', 'missing', 'invalid', 'none'].map((status) =>
    item(status, 'test', status, '', { status }));
  const valid = makeUniverse([a, b, c, d, ...excluded]);
  assert.deepEqual(valid.map((x) => x.key), ['a/first', 'c/third']);
  assert.deepEqual(valid.filter((x) => !x.ambiguous), [c]);
  assert.ok(a.ambiguous && b.ambiguous);
  assert.equal(b.status, 'duplicate');
  assert.equal(d.status, 'duplicate');
});

test('disagreeing duplicate measurements exclude the entire package, not just its later row', () => {
  for (const field of ['dlMirror', 'dlNpm']) {
    const a = item('first', 'A', 'test');
    const b = item('second', 'B', 'test', '', { [field]: 999 });
    const c = item('third', 'C', 'test');
    assert.deepEqual(makeUniverse([a, b, c]), []);
    assert.deepEqual([a.status, b.status, c.status], ['conflict', 'conflict', 'conflict']);
  }
});

test('a full scoped package and a repository identifier beat popularity and author prefix search', () => {
  const exact = item('repo', 'Publisher', '@examples/scope');
  const similar = item('scope2', 'Examples', '@examples/scope-extras', '', { dlNpm: 500000 });
  const products = [similar, exact];
  assert.equal(findPlugins(products, ' @ExAmples/scope ')[0], exact);
  assert.equal(findPlugins(products, 'Publisher/Repo')[0], exact);
  assert.deepEqual(findPlugins(products, '@examples'), [similar]);
  assert.deepEqual(findPlugins(products, '@publisher scope'), [exact]);
  assert.deepEqual(findPlugins(products, '  '), []);
});

test('product names and task evidence remain searchable across npm names and same-name repositories', () => {
  const dot = item('dsh-project-companion', 'oxmumu3', '@oxmumu3/dsh-project-companion', 'DSH Dot · 随身参谋',
    { desc: '个人助理 Personal Agent' });
  const another = item('dsh-dot', 'Elsewhere', 'dsh-dot-life', '', { dlNpm: 99999 });
  const game = item('dota2.ai#dsh', 'Team', '@team/dsh-dota2ai', '', { dlNpm: 250000 });
  const products = [game, another, dot];
  assert.deepEqual(findPlugins(products, 'DSH Dot', 1), [dot]);
  assert.equal(findPlugins(products, 'dsh-dot')[0], another);
  assert.deepEqual(findPlugins(products, 'personal agent'), [dot]);
  assert.deepEqual(findPlugins(products, '个人助理'), [dot]);
  assert.deepEqual(findPlugins(products, '@oxmumu3 dot'), [dot]);
});

test('a third row with different measurements invalidates earlier duplicates in every order', () => {
  for (const odd of [0, 1, 2]) {
    const rows = [0, 1, 2].map((index) => item('pkg-' + index, 'pub', '@scope/same', '', {
      dlNpm: index === odd ? 4321 : 1234, cat: index === 2 ? 'memory' : 'workflow',
    }));
    assert.deepEqual(makeUniverse(rows), []);
    assert.deepEqual(rows.map(r => r.status), ['conflict', 'conflict', 'conflict']);
  }
});

test('when a third listing introduces a new category every matching row is marked ambiguous', () => {
  const rows = ['first', 'second', 'third'].map((name, index) =>
    item(name, 'pub', 'same', '', { cat: index === 2 ? 'remote' : 'workflow' }));
  assert.deepEqual(makeUniverse(rows), [rows[0]]);
  assert.ok(rows.every(r => r.ambiguous));
  assert.deepEqual(rows.map(r => r.status), ['ok', 'duplicate', 'duplicate']);
});
