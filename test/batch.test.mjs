import test from 'node:test';
import assert from 'node:assert/strict';
import { input, decode, request, snippet, tasks } from '../scripts/lib/llm-tracks.mjs';
import { candidates, key } from '../scripts/track-docs.mjs';
import { selected, cost, rate, assertOffPeak } from '../scripts/batch.mjs';

const p = {
  name: 'demo',
  owner: 'sample',
  npm: 'demo',
  version: '1.0.0',
  url: 'https://github.com/sample/demo/tree/main/packages/app',
  description: { zh: '整理数据并展示趋势。' },
};
const doc = { body: '# 展示工具\n用数据表创建趋势报告。\n支持把表格导出成报告。' };
const packet = input(p, doc);
test('changing metadata without text preserves the inference while version bumps trigger document checks', () => {
  const next = { ...p, version: '2.0.0', category: 'other', stars: 500, downloadsNpm: 9000, tasks: ['mobile'] };
  assert.notEqual(key(p), key(next));
  assert.equal(input(next, doc).id, packet.id);
  assert.equal(input(p, { body: doc.body.replaceAll('\n', '\r\n') }).id, packet.id);
  assert.notEqual(input(p, { body: doc.body + '\n新增功能' }).id, packet.id);
  assert.notEqual(
    input({ ...p, description: 'a'.repeat(141) }, doc).id,
    input({ ...p, description: 'a'.repeat(140) }, doc).id,
  );
});
test('full text reaches both independent readers without model hints or old labels', () => {
  const long = input({ ...p, description: 'a'.repeat(145) + 'tail' }, { body: doc.body + '\n最后的功能' });
  const a = request(long, 'flash'),
    b = request(long, 'pro');
  assert.equal(a.model, 'deepseek-flash');
  assert.equal(b.model, 'deepseek-v4-pro');
  assert.deepEqual(a.messages, b.messages);
  assert.match(a.messages[1].content, /tail/);
  assert.match(a.messages[1].content, /最后的功能/);
  assert.ok(!a.tools && !b.tools && a.thinking.type === 'disabled');
});
test('only known IDs and bounded lines participate in the build', () => {
  const read = (a) => decode(JSON.stringify({ a, c: 'medium', r: '整理数据' }), packet);
  assert.deepEqual(
    read([
      ['mobile', 1],
      ['data', 2],
      ['data', 3],
    ]).a,
    [
      ['data', 2],
      ['mobile', 1],
    ],
  );
  for (const a of [
    [['bogus', 0]],
    [['data', -1]],
    [['data', 4]],
    [['data', null]],
    [['data', '1']],
    [['__proto__', 1]],
  ])
    assert.throws(() => read(a));
  assert.equal(snippet('<p>hello</p>'), 'hello');
  assert.equal(tasks.mobile.axis, 'channel');
});
test('the Pro pass covers the head, target groups, abstentions, uncertainty and gaps', () => {
  const f = { a: [['data', 2]], c: 'high' };
  assert.equal(selected(p, f, 500, packet), false);
  assert.equal(selected({ ...p, downloadsNpm: 500 }, f, 500, packet), true);
  for (const a of ['personal', 'mobile', 'remote'])
    assert.equal(selected(p, { ...f, a: [[a, 2]] }, 500, packet), true);
  assert.equal(selected(p, { ...f, c: 'low' }, 500, packet), true);
  assert.equal(selected(p, { ...f, a: [] }, 500, packet), true);
  assert.equal(selected(p, { ...f, a: [['data', 0]] }, 500, input(p, null)), true);
});
test('public README locations retain the declared package directory and prefer version tags', () => {
  const docs = candidates(p);
  assert.equal(docs[0].url, 'https://github.com/sample/demo/blob/v1.0.0/packages/app/README.md');
  assert.ok(docs.every((d) => d.raw.startsWith('https://raw.githubusercontent.com/sample/demo/')));
  assert.equal(candidates({ ...p, version: '' })[0].source, 'branch');
  for (const url of ['https://github.com.invalid/sample/demo', p.url + '/../secret', p.url + '/%2e%2e/x'])
    assert.equal(candidates({ ...p, url }).length, 0);
});
test('bill estimate accounts for cache hits and China peak times', () => {
  const day = Date.parse('2026-12-20T02:10:00Z');
  assert.equal(rate(day), 1);
  assert.equal(rate(day + 86400000), 2);
  const u = { prompt_tokens: 1e6, completion_tokens: 1e6, prompt_cache_hit_tokens: 5e5 };
  assert.equal(cost('flash', u, day), 4.51);
  assert.equal(cost('pro', u, day), 15.825);
  assert.throws(() => cost('flash', { ...u, prompt_tokens: 1 }, day));
});
test('off-peak guard blocks weekday CST peak runs including legacy overrides', () => {
  const mon0730Cst = Date.parse('2026-12-20T23:30:00Z');
  const mon0930Cst = Date.parse('2026-12-21T01:30:00Z');
  const mon2130Cst = Date.parse('2026-12-21T13:30:00Z');
  assert.equal(rate(mon0730Cst), 1);
  assert.equal(rate(mon2130Cst), 1);
  assert.equal(rate(mon0930Cst), 2);
  assert.doesNotThrow(() => assertOffPeak(mon0730Cst, {}));
  assert.doesNotThrow(() => assertOffPeak(mon2130Cst, {}));
  assert.throws(() => assertOffPeak(mon0930Cst, {}), /Peak pricing window/);
  assert.throws(() => assertOffPeak(mon0930Cst, { OBS_ALLOW_PEAK: '1' }));
});
