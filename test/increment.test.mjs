import test from 'node:test';
import assert from 'node:assert/strict';
import * as batch from '../scripts/batch.mjs';
import { input } from '../scripts/lib/llm-tracks.mjs';
import { auditPolicy } from '../scripts/lib/focus.mjs';
import { featurePolicy } from '../scripts/lib/features.mjs';
const p = { name: 'demo', owner: 'sample', description: '用户的个人助理' };
const old = input(p, {
  body: '版本：v1.2.0\n用户可向同一助理交办多个项目。\n长期跟进并汇报任务。\n手机端远程交办。',
});
const changed = input(p, {
  body: '版本：v1.3.0\n![version](https://img.shields.io/npm/v/example)\n用户可向同一助理交办多个项目。\n长期跟进并汇报任务。\n手机端远程交办。',
});
const r = { a: [['personal', 2]], c: 'high', r: '协调多个项目的任务' };
const stages = {
  flash: r,
  pro: r,
  audit: { ...r, ab: [2, 3], policy: auditPolicy },
  facts: { work: 'main', ab: [2, 3], phone: [4, 4], policy: featurePolicy },
};
test('pure release metadata can shift current evidence, never carrying over old line numbers', () => {
  const x = batch.remap(old, changed, stages);
  assert.deepEqual(x.flash.a, [['personal', 3]]);
  assert.deepEqual(x.audit.ab, [3, 4]);
  assert.deepEqual(x.facts.phone, [5, 5]);
  assert.equal(x.facts.id, changed.id);
  assert.equal(stages.flash.a[0][1], 2);
});
test('functional changes, changes of evidence, unavailable proof or version claims force classification', () => {
  const modifications = [
    input(p, { body: changed.lines.slice(1).join('\n') + '\n不再支持手机端远程交办' }),
    input(p, { body: changed.lines.slice(1).join('\n').replace('跟进', '终止') }),
    input({ ...p, description: '原助理已停用' }, { body: changed.lines.slice(1).join('\n') }),
    input(p, { body: changed.lines.slice(1).join('\n').replace('版本：v1.3.0', '版本：v1.3.0 新增聊天') }),
  ];
  for (const next of modifications) assert.equal(batch.remap(old, next, stages), null);
  assert.equal(batch.remap(old, changed, { flash: { ...r, a: [['personal', 1]] } }), null);
  assert.equal(batch.remap(old, changed, { flash: { ...r, r: '新版 v1.2.0' } }), null);
});
test('already started target reviews precede bulk screening, including newly detected targets', () => {
  const jobs = [
    { p: { downloadsNpm: 3 }, packet: input({ description: '普通插件' }, {}), phase: 'flash' },
    { p: { downloadsNpm: 400 }, packet: input({ description: '普通热门插件' }, {}), phase: 'flash' },
    { p, packet: changed, phase: 'flash' },
    { p, packet: changed, phase: 'audit' },
    { p: { downloadsNpm: 2 }, packet: input({ description: '普通插件' }, {}), phase: 'facts', flash: r },
  ];
  jobs.sort(batch.priorityOrder(300));
  assert.deepEqual(
    jobs.map((x) => x.phase),
    ['facts', 'audit', 'flash', 'flash', 'flash'],
  );
  assert.equal(jobs[2].p, p);
  assert.equal(jobs[3].p.downloadsNpm, 400);
});
test('a skipped or interrupted reservation cannot lead to unrecorded calls', async () => {
  const calls = [];
  const inference = async () => {
    calls.push('api');
    return { result: 'ok' };
  };
  const items = [{ bound: 80 }, { bound: 80 }, { bound: 20 }];
  const fake = {
    balance: () => 100,
    reserve(xs) {
      calls.push('reserved:' + xs.length);
    },
    settle(xs) {
      calls.push('settled:' + xs.length);
    },
  };
  await batch.dispatch(fake, items, inference, () => Date.parse('2026-12-30T19:00:00Z'));
  assert.deepEqual(calls, ['reserved:2', 'api', 'api', 'settled:2']);
  fake.reserve = () => {
    throw Error('reservation failure');
  };
  await assert.rejects(batch.dispatch(fake, items, inference, () => Date.parse('2026-12-30T19:00:00Z')));
  assert.equal(calls.length, 4);
});

test('a mixed wave handles the highest priority proof and keeps ordinary changes moving', () => {
  const make = (phase, n) => ({ phase, packet: changed, p: { downloadsNpm: n } });
  const jobs = [make('facts', 20), make('audit', 19), make('flash', 3), make('flash', 2)];
  const mixed = batch.mixed(jobs, 10, 3);
  assert.deepEqual(
    mixed.map((x) => x.phase),
    ['facts', 'flash', 'flash', 'audit'],
  );
  assert.equal(new Set(mixed).size, jobs.length);
});
test('inline raster bytes are omitted from paid text without changing any evidence line number', () => {
  const full = input(p, { body: '![手机端](data:image/png;base64,' + 'a'.repeat(4096) + ')\n暂不支持异地交办。' });
  const small = batch.compactInput(full);
  assert.equal(small.lines, full.lines);
  assert.ok(small.content.length < full.content.length / 8);
  assert.match(small.content, /手机端/);
  assert.match(small.content, /\[2\] 暂不支持异地交办。/);
  assert.equal(batch.compactInput(changed).content, changed.content);
});
