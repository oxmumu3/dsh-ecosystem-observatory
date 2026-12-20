import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMacro } from '../scripts/lib/macro.mjs';
import { createTracks } from '../scripts/lib/tracks.mjs';

const labels = {
  office: { axis: 'job', zh: '日常办公', en: 'Office' },
  chat: { axis: 'job', zh: '聊天', en: 'Chat' },
  mobile: { axis: 'channel', zh: '手机接入', en: 'Phone' },
};
const row = (name, tasks, count, method = 'flash', source = 'branch') => ({
  owner: name,
  key: name + '/' + name,
  npm: '@' + name + '/' + name,
  cat: 'workflow',
  dlNpm: count,
  dlMirror: 200 - count,
  dlRaw: 200,
  stars: 2,
  ai: { tasks, method, source, evidence: tasks.map((t) => labels[t].zh), scores: tasks.map(() => null) },
});
function setup() {
  const items = [
    row('selected', ['office', 'mobile'], 50, 'pro', 'version'),
    row('leader', ['office'], 80, 'pro', 'root'),
    row('second', ['chat', 'office', 'mobile'], 100, 'flash', 'npm'),
    row('tied', ['office'], 50),
    row('channel', ['mobile'], 49),
    row('missing', [], 120, 'pending', 'catalog'),
    row('reviewed', [], 119, 'pro', 'catalog'),
    row('slow', [], 105, 'pending', 'branch'),
  ];
  const source = items[0];
  const machine = Function('return (' + createTracks.toString() + ')')()({ items, tasks: labels });
  const sample = (options = {}) =>
    machine.sample({ source, universe: items, id: 'office', metric: 'dlNpm', ...options });
  return { machine, items, source, sample };
}
test('primary task and channel are independent, and tied package ranks share a denominator', () => {
  const { machine, source, sample } = setup();
  const direct = sample();
  assert.equal(direct.mode, 'primary');
  assert.equal(direct.primaryCount, 3);
  assert.equal(direct.allCount, 4);
  assert.deepEqual(direct.rank, { rank: 2, total: 3 });
  assert.deepEqual(
    direct.list.map((r) => [r.key, r.rank]),
    [
      ['leader/leader', 1],
      ['tied/tied', 2],
    ],
  );
  assert.deepEqual(sample({ preference: 'all' }).rank, { rank: 3, total: 4 });
  assert.deepEqual(sample({ metric: 'dlMirror' }).rank, { rank: 1, total: 3 });
  const phone = sample({ id: 'mobile', preference: 'primary' });
  assert.equal(phone.mode, 'channel');
  assert.equal(phone.primaryCount, 0);
  assert.deepEqual(phone.rank, { rank: 2, total: 3 });
  machine.save(source.key, ['mobile', 'chat', 'office']);
  assert.equal(source.primary, 'chat');
  assert.equal(sample().mode, 'all');
  assert.equal(sample({ preference: 'primary' }).rank, null);
  assert.equal(sample().group.edits, 1);
  machine.reset(source.key);
  assert.equal(source.primary, 'office');
  assert.deepEqual(sample().rank, direct.rank);
});

test('coverage distinguishes missing documents, pending analysis and empty classifications', () => {
  const { source, sample, items } = setup();
  const { pool, higher } = sample();
  assert.equal(pool.total, 8);
  assert.equal(pool.reviewed, 3);
  assert.equal(pool.unassigned, 4);
  assert.deepEqual(higher, {
    total: 5,
    analyzed: 3,
    pending: 2,
    reviewed: 2,
    readmes: 3,
    versioned: 0,
    noDoc: 2,
    unassigned: 3,
    edits: 0,
  });
  const excluded = sample({ universe: items.filter((p) => p !== source) });
  assert.equal(excluded.rank, null);
  assert.equal(excluded.higher, null);
});

test('ranking table uses the same primary and combined samples as the plugin panel', () => {
  const { items, source, sample } = setup();
  const results = { innerHTML: '', querySelector: () => null };
  const root = { dataset: {}, querySelector: () => results };
  const state = { task: 'office', scope: 'primary' };
  const renderer = Function('return (' + renderMacro.toString() + ')')();
  renderer({
    items,
    root,
    state,
    activeKey: source.key,
    tasks: labels,
    metric: 'dlNpm',
    tr: (zh) => zh,
    esc: String,
    fmt: String,
    start: '2026-11-19',
    end: '2026-12-18',
  });
  const keys = () => [...results.innerHTML.matchAll(/data-open-coord="([^"]+)"/g)].map((m) => m[1]);
  const peers = () => keys().filter((k) => k !== source.key);
  assert.equal(keys().length, sample().rank.total);
  assert.deepEqual(
    peers(),
    sample().list.map((r) => r.key),
  );
  root.onclick({ target: { closest: () => ({ dataset: { mxScope: 'all' } }) } });
  assert.equal(keys().length, sample({ preference: 'all' }).rank.total);
  assert.deepEqual(
    peers(),
    sample({ preference: 'all' }).list.map((r) => r.key),
  );
  assert.match(results.innerHTML, /次赛道/);
  root.onchange({ target: { id: 'mx-task', value: 'mobile' } });
  assert.match(results.innerHTML, /同使用方式/);
  assert.deepEqual(
    peers(),
    sample({ id: 'mobile' }).list.map((r) => r.key),
  );
});
