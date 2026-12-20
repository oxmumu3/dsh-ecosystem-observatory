import test from 'node:test';
import assert from 'node:assert/strict';
import { createTracks } from '../scripts/lib/tracks.mjs';
import { findPlugins } from '../scripts/lib/universe.mjs';

const tasks = {
  personal: { zh: '私人工作助理', en: 'Personal Agent' },
  mobile: { zh: '手机远程交办', en: 'Mobile Remote' },
  search: { zh: '联网搜索', en: 'Web Search' },
  pet: { zh: '桌宠互动', en: 'Virtual Pet' },
};
function plugin(name, ids = ['personal'], props = {}) {
  const key = 'reader/' + name;
  return {
    key,
    npm: '@reader/' + name,
    url: 'https://github.com/' + key,
    identity: key,
    nameLower: name,
    npmLower: '@reader/' + name,
    ownerLower: 'reader',
    cat: 'workflow',
    desc: '按项目记录摘要',
    descEn: 'Project summaries',
    tasks: ['pet'],
    verifiedTags: true,
    ai: { tasks: ids, evidence: ids.map((id) => tasks[id].zh), scores: ids.map(() => 60) },
    ...props,
  };
}
function memory() {
  const values = new Map();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
}

test('standalone embedded function uses only AI until corrected, keeping evidence immutable', () => {
  const make = Function('return (' + createTracks.toString() + ')')();
  const p = plugin('project');
  const before = structuredClone(p.ai);
  const layer = make({ items: [p], tasks });
  assert.deepEqual(p.tasks, ['personal']);
  const ids = ['mobile', 'search', 'personal'];
  assert.deepEqual(layer.save(p.key, ids), { ok: true, persisted: false, count: 1 });
  ids.pop();
  layer.override(p.key).reverse();
  layer.exportData().changes[0].tasks.pop();
  assert.deepEqual(p.tasks, ['mobile', 'search', 'personal']);
  assert.deepEqual(layer.override(p.key), p.tasks);
  assert.equal(layer.changes(), 1);
  assert.deepEqual(findPlugins([p], 'mobile remote'), [p]);
  assert.deepEqual(findPlugins([p], '手机远程交办'), [p]);
  assert.deepEqual(findPlugins([p], '桌宠互动'), []);
  layer.reset(p.key);
  assert.equal(layer.override(p.key), null);
  assert.deepEqual(findPlugins([p], 'mobile remote'), []);
  assert.deepEqual(p.tasks, ['personal']);
  assert.deepEqual(p.ai, before);
  assert.equal(p.cat, 'workflow');
});

test('explicit empty labels survive reload and can reset to a later automatic prediction', () => {
  const storage = memory();
  const p = plugin('a');
  const layer = createTracks({ items: [p], tasks, storage });
  assert.equal(layer.save(p.key, []).persisted, true);
  const refreshed = plugin('a', ['mobile']);
  const next = createTracks({ items: [refreshed], tasks, storage });
  assert.deepEqual(next.override(p.key), []);
  assert.deepEqual(refreshed.tasks, []);
  assert.equal(next.reset(p.key).persisted, true);
  assert.deepEqual(refreshed.tasks, ['mobile']);
  assert.equal(createTracks({ items: [p], tasks, storage }).changes(), 0);
});

test('corrections cannot leak to a renamed owner, different package, or moved repository', () => {
  const p = plugin('a');
  const storage = memory();
  createTracks({ items: [p], tasks, storage }).save(p.key, ['search']);
  for (const props of [{ npm: '@other/a' }, { key: 'other/a' }, { url: 'https://github.com/other/a' }]) {
    const altered = plugin('a', ['personal'], props);
    const layer = createTracks({ items: [altered], tasks, storage });
    assert.deepEqual(altered.tasks, ['personal']);
    assert.equal(layer.changes(), 0);
  }
  const updated = plugin('a', ['personal'], { url: 'https://github.com/Reader/A.git#pkg', version: '2.1.0' });
  createTracks({ items: [updated], tasks, storage });
  assert.deepEqual(updated.tasks, ['search']);
});

test('invalid actions and malformed or untrusted imports have no side effects', () => {
  const p = plugin('a');
  const layer = createTracks({ items: [p], tasks, storage: memory() });
  layer.save(p.key, ['search']);
  const original = layer.exportData();
  const row = { ...original.changes[0], tasks: ['personal'] };
  assert.equal(layer.reset('other/a').ok, false);
  assert.equal(layer.save('other/a', []).ok, false);
  for (const value of [
    null,
    false,
    ['mobile', 'mobile'],
    ['mobile', 'pet', 'personal', 'search'],
    [null],
    ['__proto__'],
    ['toString'],
    ['<script>'],
    new Array(1),
    { mobile: true },
  ]) {
    assert.equal(layer.save(p.key, value).ok, false);
  }
  for (const data of [
    null,
    [],
    false,
    { schema: 2, changes: [row] },
    { ...original, injected: 1 },
    JSON.parse('{"schema":1,"changes":[],"__proto__":{"polluted":1}}'),
    ...[
      row,
      { ...row, key: 'unknown' },
      { ...row, repo: 'github.com/elsewhere/a' },
      { ...row, npm: 'rogue' },
      { ...row, injected: true },
      null,
    ].map((value) => ({ schema: 1, changes: [row, value] })),
    ...[
      { ...row, tasks: ['<script>'] },
      { ...row, key: 'another/b' },
      { ...row, script: 'test' },
    ].map((value) => ({ schema: 1, changes: [value] })),
  ]) {
    const reply = layer.importData(data);
    assert.equal(reply.ok, false);
    assert.deepEqual(layer.exportData(), original);
    assert.deepEqual(p.tasks, ['search']);
  }
  assert.equal({}.polluted, undefined);
});

test('JSON import replaces named overrides only, preserving all other local edits', () => {
  const p = plugin('a'),
    q = plugin('b');
  const external = createTracks({ items: [plugin('a')], tasks });
  external.save(p.key, ['mobile', 'personal']);
  const data = JSON.parse(JSON.stringify(external.exportData()));
  const storage = memory();
  const local = createTracks({ items: [p, q], tasks, storage });
  local.save(q.key, ['search']);
  local.save(p.key, ['pet']);
  assert.deepEqual(local.importData(data), { ok: true, persisted: true, count: 1 });
  data.changes[0].tasks.length = 0;
  assert.deepEqual(p.tasks, ['mobile', 'personal']);
  assert.deepEqual(q.tasks, ['search']);
  assert.equal(local.changes(), 2);
  assert.equal(createTracks({ items: [p, q], tasks, storage }).changes(), 2);
});

test('unavailable or full storage retains session changes and later retries without clobbering another tab', () => {
  const a = plugin('a'),
    b = plugin('b');
  const storage = memory();
  const layer = createTracks({ items: [a, b], tasks, storage });
  const tab = createTracks({ items: [plugin('a'), plugin('b')], tasks, storage });
  const get = storage.getItem,
    set = storage.setItem;
  storage.getItem = () => {
    throw Error('denied');
  };
  assert.equal(layer.save(a.key, ['search']).persisted, false);
  assert.deepEqual(a.tasks, ['search']);
  storage.getItem = get;
  tab.save(b.key, ['pet']);
  layer.save(a.key, ['mobile']);
  assert.deepEqual(b.tasks, ['pet']);
  storage.setItem = () => {
    throw Error('full');
  };
  assert.equal(layer.reset(a.key).persisted, false);
  assert.deepEqual(a.tasks, ['personal']);
  storage.setItem = set;
  assert.equal(layer.save(b.key, ['mobile']).persisted, true);
  const next = createTracks({ items: [a, b], tasks, storage });
  assert.equal(next.override(a.key), null);
  assert.deepEqual(next.override(b.key), ['mobile']);
});

test('live recommendations use matching evidence, respond to both sides, and ignore popularity', () => {
  const source = plugin('source', ['mobile']);
  const close = plugin('close', ['mobile'], {
    ai: { tasks: ['mobile'], scores: [50], evidence: ['手机远程交办审批'] },
  });
  const remote = plugin('far', ['mobile'], {
    ai: { tasks: ['mobile'], scores: [99], evidence: ['消息会话'] },
    stars: 9999,
  });
  const added = plugin('new', []);
  const layer = createTracks({ items: [remote, close, added, source], tasks });
  const peers = () => layer.peers(source.key, 'mobile');
  assert.deepEqual(
    peers().map((v) => v.key),
    [close.key, remote.key],
  );
  assert.equal(peers()[0].reason, '手机远程交办审批');
  layer.save(close.key, ['pet']);
  layer.save(added.key, ['mobile']);
  assert.equal(
    peers().some((v) => v.key === close.key),
    false,
  );
  assert.match(peers().find((v) => v.key === added.key).reason, /^个人调整/);
  layer.save(source.key, []);
  assert.deepEqual(peers(), []);
  layer.reset(source.key);
  assert.equal(peers().length, 2);
  assert.deepEqual(layer.peers(source.key, 'pet'), []);
});

test('recommendations exclude self, repository siblings and npm duplicates and stop at five', () => {
  const source = plugin('root');
  const others = [
    plugin('same-source', ['personal'], { url: 'https://github.com/Reader/root/tree/main/client' }),
    plugin('same-npm', ['personal'], { npm: '@READER/root' }),
    plugin('a'),
    plugin('b', ['personal'], { url: 'https://github.com/reader/a#another' }),
    plugin('c', ['personal'], { npm: '@reader/a' }),
    ...['d', 'e', 'f', 'g', 'h', 'i'].map((name) => plugin(name, ['personal'], { npm: '' })),
  ];
  const expected = ['reader/a', 'reader/d', 'reader/e', 'reader/f', 'reader/g'];
  for (const group of [others, [...others].reverse()]) {
    const layer = createTracks({ items: [...group, source], tasks });
    assert.deepEqual(
      layer.peers(source.key, 'personal').map((v) => v.key),
      expected,
    );
  }
});

test('unscored blind reviews are treated neutrally and only comparable scores break ties', () => {
  const query = plugin('source');
  const a = plugin('a'),
    b = plugin('b'),
    c = plugin('c');
  a.ai.scores = [null];
  b.ai.scores = [40];
  c.ai.scores = [95];
  const layer = createTracks({ items: [query, c, b, a], tasks });
  const order = () => layer.peers(query.key, 'personal').map((r) => r.key);
  assert.deepEqual(order(), [a.key, b.key, c.key]);
  layer.save(a.key, []);
  assert.deepEqual(order(), [c.key, b.key]);
});

test('no model verdict stays unclassified by default and newly assigned tasks work without AI data', () => {
  const source = plugin('source', ['mobile']);
  const p = plugin('project', [], { ai: null });
  const layer = createTracks({ items: [source, p], tasks });
  assert.deepEqual(p.tasks, []);
  assert.deepEqual(layer.peers(source.key, 'mobile'), []);
  layer.save(p.key, ['mobile']);
  assert.equal(layer.peers(source.key, 'mobile')[0].key, p.key);
  layer.reset(p.key);
  assert.deepEqual(layer.peers(source.key, 'mobile'), []);
});

test('local storage with stale or malformed records does not inject unknown tasks', () => {
  const a = plugin('a'),
    b = plugin('b');
  const storage = memory();
  const first = createTracks({ items: [a, b], tasks, storage });
  first.save(a.key, []);
  first.save(b.key, ['mobile']);
  const data = first.exportData();
  data.changes[0].tasks = ['__proto__'];
  const layer = createTracks({ items: [a, b], tasks, storage: { getItem: () => JSON.stringify(data) } });
  assert.equal(layer.changes(), 1);
  assert.deepEqual(a.tasks, ['personal']);
  assert.deepEqual(b.tasks, ['mobile']);
  const damaged = createTracks({ items: [a, b], tasks, storage: { getItem: () => '{' } });
  assert.equal(damaged.changes(), 0);
  assert.equal(damaged.save(b.key, ['pet']).persisted, false);
  assert.deepEqual(b.tasks, ['pet']);
});
