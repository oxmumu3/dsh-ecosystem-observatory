import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { featurePolicy } from '../scripts/lib/features.mjs';
import { auditPolicy } from '../scripts/lib/focus.mjs';
import { policy } from '../scripts/lib/llm-tracks.mjs';
import { validateDecisionCache, validateTrackIndex } from '../scripts/validate.mjs';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const labels = [
  { id: 'docs', zh: '读文档', en: 'Read', axis: 'job' },
  { id: 'writing', zh: '写文档', en: 'Write', axis: 'job' },
  { id: 'remote', zh: '远程操作', en: 'Remote', axis: 'job' },
  { id: 'personal', zh: '私人工作助理', en: 'Personal', axis: 'job' },
  { id: 'mobile', zh: '手机远程交办', en: 'Handoff', axis: 'channel' },
  { id: 'messaging', zh: '手机端', en: 'Mobile', axis: 'channel' },
  { id: 'access', zh: '网页版', en: 'Web', axis: 'channel' },
];

function mock() {
  const profile = { desc: '阅读项目中的说明文档' };
  const body = '把内容整理成草稿并导出，可在手机查看';
  const ai = {
    id: hash([profile.desc, body]), method: 'pro', source: 'version',
    url: 'https://github.com/team/example/blob/v1.0.0/README.md', docHash: hash(body),
    tasks: ['writing', 'messaging'], firstPro: ['writing', 'messaging'], proof: [], flash: ['docs'], scores: [null, null],
    evidence: ['把内容整理成草稿并导出', '可在手机查看'], evidenceLines: [1, 1],
    confidence: 'high', reason: '支持写作和移动端查看。',
  };
  const counts = { total: 1, classified: 1, flash: 1, pro: 1, readmes: 1, versioned: 1, pending: 0 };
  const research = {
    date: '2026-12-20', taxonomy: hash(labels), model: 'deepseek-flash', counts,
    tasks: Object.fromEntries(labels.map(({ id, ...t }) => [id, t])),
    extra: [[10, 'ok', null, profile, ai]],
  };
  const row = ['example', 'team', '=', 0, 1, 7, 17, 1, '1.0.0', '', '', '', 0, '', 0];
  const inputs = { labels, rows: [row] };
  return { run: () => validateTrackIndex(research, inputs), inputs, row, research, counts, ai, profile };
}

test('Pro preserves the original Flash labels and counts a single reviewed product', () => {
  const f = mock();
  assert.deepEqual(f.run(), f.counts);
  f.ai.flash = []; // Flash can legitimately abstain.
  assert.equal(f.run().pro, 1);
  delete f.ai.flash;
  assert.throws(f.run, /Flash/);
  f.ai.method = 'flash';
  f.counts.pro = 0;
  assert.throws(f.run, /first Pro/);
  delete f.ai.firstPro;
  delete f.ai.proof;
  assert.equal(f.run().flash, 1);
  f.ai.flash = ['docs'];
  assert.throws(f.run, /Flash/);
});

test('a reviewed abstention counts as processed but never as a classified product', () => {
  const f = mock();
  Object.assign(f.ai, {
    tasks: [], scores: [], evidence: [], evidenceLines: [], confidence: 'low', reason: '没有明确的用途。',
  });
  f.counts.classified = 0;
  assert.deepEqual(f.run(), f.counts);
  f.counts.classified = 1;
  assert.throws(f.run, /coverage/);
});

test('unfinished work can appear only in explicitly allowed local previews', () => {
  const f = mock();
  delete f.ai.flash;
  delete f.ai.firstPro;
  delete f.ai.proof;
  Object.assign(f.ai, {
    method: 'pending', tasks: [], scores: [], evidence: [], evidenceLines: [], confidence: 'low', reason: '待分析',
  });
  Object.assign(f.counts, { classified: 0, flash: 0, pro: 0, pending: 1 });
  assert.throws(f.run, /pending/i);
  f.inputs.allowPending = true;
  assert.deepEqual(f.run(), f.counts);
  f.ai.tasks = ['docs'];
  assert.throws(f.run, /pending/i);
});

test('checks label IDs, dimensions, evidence, confidence and explicit coverage in a bare checkout', () => {
  for (const [change, message] of [
    [f => { f.research.taxonomy = 'old'; }, /taxonomy/],
    [f => { f.research.model = 'old'; }, /model/],
    [f => { f.research.tasks.messaging.axis = 'job'; }, /definitions/],
    [f => { f.research.tasks.writing.zh = 'Changed'; }, /definitions/],
    [f => { f.ai.id = 'untied'; }, /input ID/],
    [f => { f.ai.method = 'review'; }, /method/],
    [f => { f.ai.tasks = ['bad']; }, /tasks/],
    [f => { f.ai.tasks = ['writing', 'writing']; }, /tasks/],
    [f => { f.ai.tasks = labels.map(l => l.id); }, /tasks/],
    [f => { f.ai.flash = ['bad']; }, /Flash/],
    [f => { f.ai.scores[0] = 95; }, /scores/],
    [f => { f.ai.confidence = 0.95; }, /confidence/],
    [f => { f.ai.reason = {}; }, /reason/],
    [f => { f.ai.evidence.pop(); }, /evidence/],
    [f => { f.ai.evidence[0] = ' '; }, /evidence/],
    [f => { f.ai.evidenceLines = [0, 2]; }, /evidence/],
    [f => { f.ai.source = 'readme'; }, /source/],
    [f => { f.profile.tasks = ['docs']; }, /profile/],
    [f => { f.ai.override = ['docs']; }, /fields/],
    [f => { f.counts.pro = 0; }, /coverage/],
    [f => { f.counts.flash = 0; }, /coverage/],
    [f => { f.counts.versioned = 0; }, /coverage/],
    [f => { f.inputs.rows = []; }, /size/],
  ]) {
    const f = mock();
    change(f);
    assert.throws(f.run, message);
  }
});

test('delivery channels may stand alone but cannot precede a primary product task', () => {
  const f = mock();
  f.ai.tasks = ['messaging', 'access'];
  f.ai.flash = ['docs', 'writing', 'messaging'];
  assert.equal(f.run().classified, 1);
  f.ai.flash = ['messaging', 'docs'];
  assert.throws(f.run, /Flash/);
  f.ai.flash = ['docs'];
  f.ai.tasks = ['messaging', 'docs'];
  assert.throws(f.run, /tasks/);
});

test('a tagged README must match the same owner, repository, directory and release', () => {
  for (const bad of [
    'https://github.com.evil.example/team/example/blob/1.0.0/README.md',
    'https://github.com/team/example/blob/1.0.0/../README.md',
    'https://github.com/team/example/blob/1.0.0/%2e%2e/README.md',
    'https://github.com/team/example/blob/1.0.0/example.md',
    'https://github.com/team/example/blob/1.0.0/README.md?hidden',
    'https://github.com/team/example/blob/1.0.0/README.md#hidden',
    'https://github.com/someone/example/blob/1.0.0/README.md',
    'https://github.com/team/another/blob/1.0.0/README.md',
    'https://github.com/team/example/blob/main/README.md',
    'https://github.com/team/example/blob/v1.0.1/README.md',
  ]) {
    const f = mock();
    f.ai.url = bad;
    assert.throws(f.run, /README/);
  }
  const f = mock();
  f.ai.url = 'https://github.com/TEAM/Example/blob/1.0.0/README.md';
  assert.equal(f.run().versioned, 1);
  f.ai.docHash = 'abc';
  assert.throws(f.run, /README/);
});

test('a monorepo README can use a branch and URL-encoded directories but never a sibling subproject', () => {
  const f = mock();
  f.ai.source = 'branch';
  f.counts.versioned = 0;
  f.row[13] = 'https://github.com/team/suite/tree/dev/%E6%8F%92%E4%BB%B6/one';
  f.ai.url = 'https://github.com/team/suite/blob/dev/%E6%8F%92%E4%BB%B6/one/README.zh-CN.md';
  assert.deepEqual(f.run(), f.counts);
  for (const path of ['README.md', '插件/two/README.md', '插件/one%2fREADME.md']) {
    f.ai.url = 'https://github.com/team/suite/blob/dev/' + path;
    assert.throws(f.run, /README/);
  }
});

test('catalog-only evidence cannot claim document coverage, even without local archives', () => {
  const f = mock();
  f.ai.source = 'catalog';
  f.counts.versioned = f.counts.readmes = 0;
  assert.throws(f.run, /catalog/);
  delete f.ai.url;
  delete f.ai.docHash;
  assert.throws(f.run, /evidence/);
  Object.assign(f.ai, { tasks: ['docs'], scores: [null], evidence: [f.profile.desc], evidenceLines: [0] });
  assert.equal(f.run().readmes, 0);
  f.inputs.archive = [{ description: { zh: f.profile.desc } }];
  assert.deepEqual(f.run(), f.counts);
  f.profile.desc = 'altered';
  assert.throws(f.run, /catalog text/);
});

test('an archive, when available, must match public descriptions and translations', () => {
  const f = mock();
  f.inputs.archive = [{ description: { zh: f.profile.desc, en: 'Read documentation.' } }];
  assert.throws(f.run, /translation/);
  f.profile.descEn = 'Read documentation.';
  assert.deepEqual(f.run(), f.counts);
  f.inputs.archive = [];
  assert.throws(f.run, /size/);
});

test('a package README must match the public npm identifier and any claimed version exactly', () => {
  const f = mock();
  f.row[2] = '@team/tool';
  f.ai.source = 'npm-version';
  f.ai.url = 'https://www.npmjs.com/package/@team/tool/v/1.0.0';
  assert.equal(f.run().versioned, 1);
  for (const bad of ['@team/tool', '@team/tool/v/1.2.3', '@other/tool/v/1.0.0']) {
    f.ai.url = 'https://www.npmjs.com/package/' + bad;
    assert.throws(f.run, /README/);
  }
  f.ai.source = 'npm';
  f.ai.url = 'https://www.npmjs.com/package/@team/tool';
  f.counts.versioned = 0;
  assert.equal(f.run().versioned, 0);
});

test('a root README belongs to one subproject and cannot count as multiple documents', () => {
  const f = mock();
  f.ai.source = 'root';
  f.counts.versioned = 0;
  f.ai.url = 'https://github.com/team/suite/blob/main/README.md';
  assert.throws(f.run, /README/);
  f.row[13] = 'https://github.com/team/suite/tree/main/one';
  assert.equal(f.run().versioned, 0);
  const next = [...f.row];
  next[13] = 'https://github.com/team/suite/tree/main/two';
  f.inputs.rows.push(next);
  f.research.extra.push(structuredClone(f.research.extra[0]));
  assert.throws(f.run, /reused fallback/);
});

test('the incremental decision file cannot alter model outputs or expose private fields', () => {
  const f = mock();
  const id = f.ai.id;
  const flash = { phase: 'flash', id, model: 'deepseek-flash', a: [['docs', 0]], c: 'medium', r: '读文档' };
  const pro = { phase: 'pro', id, model: 'deepseek-v4-pro', a: [['writing', 3], ['messaging', 6]], c: 'high', r: f.ai.reason };
  const audit = { ...pro, phase: 'audit', a: [], ab: [], r: '无直接任务', policy: auditPolicy };
  const cache = { policy, decisions: { [id]: { flash, pro, audit } }, declined: [hash('declined')] };
  const run = data => validateDecisionCache(data, f.research);
  assert.deepEqual(run(cache), { decision_inputs: 1, declined_inputs: 1 });
  for (const [change, message] of [
    [a => { a.policy = 'old'; }, /policy/],
    [a => { a.declined.push('bad'); }, /declined/],
    [a => { a.decisions[hash('extra')] = {}; }, /Unreferenced/],
    [a => { delete a.decisions[id].audit; }, /stages/],
    [a => { a.decisions[id].audit.policy = 'old'; }, /policy/],
    [a => { a.decisions[id].audit.model = 'deepseek-flash'; }, /provenance/],
    [a => { a.decisions[id].audit.ab.push(1, 2); }, /proof/],
    [a => { a.decisions[id].audit.a = [['nonexistent', 1]]; }, /citations/],
    [a => { delete a.decisions[id].flash; }, /stages/],
    [a => { a.decisions[id].flash.a[0][0] = 'messaging'; }, /citations/],
    [a => { a.decisions[id].pro.a[1][1] = 0; }, /citations/],
    [a => { a.decisions[id].pro.model = 'deepseek-flash'; }, /provenance/],
    [a => { a.decisions[id].pro.r = 'changed'; }, /summary/],
    [a => { a.decisions[id].flash.rid = 'request'; }, /provenance/],
    [a => { a.decisions[id].pro.raw = 'raw response'; }, /provenance/],
  ]) {
    const modified = structuredClone(cache);
    change(modified);
    assert.throws(() => run(modified), message);
  }
});

test('an independent review may remove a false positive without changing unrelated product decisions', () => {
  const f = mock(), { ai } = f, { id } = ai;
  const flash = { phase: 'flash', id, model: 'deepseek-flash', a: [['docs',0]], c: 'medium', r: '读文档' };
  const pro = { phase: 'pro', id, model: 'deepseek-v4-pro', a: [['personal', 1]], c: 'high', r: '助理' };
  const audit = { ...pro, phase: 'audit', policy: auditPolicy, a: [['writing', 4], ['messaging', 7]], r: ai.reason, ab: [] };
  const facts = { id, phase: 'facts', model: 'deepseek-v4-pro', work: 'no', ab: [], phone: [], policy: featurePolicy };
  const cache = { policy, decisions: { [id]: { flash, pro, audit, facts } }, declined: [] };
  ai.phoneProof = [];
  const run = () => { f.run(); return validateDecisionCache(cache, f.research); };
  ai.firstPro = ['personal'];
  assert.equal(run().decision_inputs, 1);
  ai.firstPro = ['writing'];
  assert.throws(run, /first Pro/);
  ai.firstPro = ['personal'];
  ai.tasks = ['personal', 'messaging'];
  assert.throws(run, /proof/);
  ai.proof = ['支持交办', '持续跟进'];
  assert.throws(run, /citations/);
  ai.tasks = ['writing', 'messaging'];
  ai.proof = [];
  pro.a = [['docs', 1]];
  ai.firstPro = ['docs'];
  delete cache.decisions[id].facts;
  delete ai.phoneProof;
  assert.throws(run, /citations/);
  cache.decisions[id].facts = facts;
  facts.phone = [4,7];
  ai.phoneProof = ['手机', '远程交办'];
  ai.evidence = [...ai.phoneProof];
  audit.a = [['writing', 4], ['mobile', 7]];
  ai.tasks = ['writing', 'mobile'];
  assert.equal(run().decision_inputs, 1);
});

test('a new personal track requires both valid proof citations and displayable supporting text', () => {
  const f = mock(), { ai } = f, { id } = ai;
  const flash = { phase: 'flash', id, model: 'deepseek-flash', a: [['docs',0]], c: 'medium', r: '读文档' };
  const pro = { phase: 'pro', id, model: 'deepseek-v4-pro', a: [['writing', 1], ['messaging', 2]], c: 'high', r: '写作' };
  const audit = { ...pro, phase: 'audit', policy: auditPolicy, a: [['personal',4], ['messaging',7]], r: ai.reason, ab: [4,4] };
  const facts = { id, phase: 'facts', model: 'deepseek-v4-pro', work: 'no', ab: [], phone: [], policy: featurePolicy };
  const cache = { policy, decisions: { [id]: { flash, pro, audit, facts } }, declined: [] };
  ai.phoneProof = [];
  const run = () => { f.run(); return validateDecisionCache(cache, f.research); };
  ai.tasks = ['personal', 'messaging'];
  facts.work = 'main';
  facts.ab = [4,4];
  ai.proof = ['交办任务并持续跟进', '交办任务并持续跟进'];
  ai.evidence[0] = ai.proof[0];
  assert.equal(run().decision_inputs, 1);
  for (const bad of [null, [], [1], [1, -2], [1, 2.5], [1, 2, 3]]) {
    audit.ab = bad;
    assert.throws(run, /proof/);
  }
  audit.ab = [4,7];
  facts.ab = [4,7];
  ai.proof = ['交办任务', '   '];
  assert.throws(run, /proof/);
  ai.proof = ['交办任务', '持续跟进'];
  assert.throws(run, /proof text/);
  ai.evidence = [...ai.proof];
  assert.equal(run().decision_inputs, 1);
  delete ai.firstPro;
  assert.throws(run, /first Pro/);
});

// No phone tag fit in the original product classification. Explicit mobile
// evidence should displace the last channel while retaining both product uses.
test('a targeted feature check restores a crowded-out channel and rejects stale or incomplete proof', () => {
  const f = mock(), { ai } = f, { id } = ai;
  const flash = { phase: 'flash', id, model: 'deepseek-flash', a: [['remote',0]], c: 'medium', r: '远控' };
  const pro = { phase: 'pro', id, model: 'deepseek-v4-pro',
    a: [['writing',1], ['docs',2], ['messaging',3]], c: 'high', r: ai.reason };
  const audit = { ...pro, phase: 'audit', a: [['docs',1]], ab: [], policy: auditPolicy };
  const facts = { id, phase: 'facts', model: 'deepseek-v4-pro', work: 'no', ab: [], phone: [3,7], policy: featurePolicy };
  const cache = { policy, decisions: { [id]: { flash, pro, audit, facts } }, declined: [] };
  const run = data => { f.run(); return validateDecisionCache(data, f.research); };
  Object.assign(ai, { flash: ['remote'], firstPro: ['writing', 'docs', 'messaging'], tasks: ['writing', 'docs', 'mobile'],
    evidence: ['草稿','阅读','远程审批'], scores: [null, null, null], evidenceLines: [1,1,1],
    phoneProof: ['手机端','远程审批'] });
  assert.equal(run(cache).decision_inputs, 1);
  for (const change of [
    a => { delete a.facts; },
    a => { a.facts.model = 'other'; },
    a => { a.facts.policy = 'old'; },
    a => { a.facts.phone = [3]; },
    a => { a.facts.phone = [3, -1]; },
    a => { a.facts.phone = []; },
    a => { a.facts.ab = [3,7]; },
    a => { a.facts.work = 'extra'; },
    a => { a.facts.work = 'invalid'; },
    a => { a.facts.raw = 'hidden'; },
  ]) {
    const copy = structuredClone(cache);
    change(copy.decisions[id]);
    assert.throws(() => run(copy));
  }
  ai.phoneProof[1] = '不同文本';
  assert.throws(() => run(cache), /proof text/);
  ai.phoneProof[0] = '';
  assert.throws(() => run(cache), /proof/);
  delete ai.phoneProof;
  assert.throws(() => run(cache), /proof/);
});

import { withheld } from '../scripts/lib/review-state.mjs';
test('partial refresh requires an exact stage breakdown and cannot leak preliminary classification', () => {
  const f = mock();
  f.research.extra[0][4]=withheld(f.ai.id);
  Object.assign(f.counts,{classified:0,flash:0,pro:0,pending:1,readmes:0,versioned:0});
  f.research.review={mode:'partial',missing:{audit:1},last_complete:'2026-12-18',last_complete_revision:'a'.repeat(40)};
  assert.deepEqual(f.run(),f.counts);
  for(const missing of [{},{audit:2},{audit:-1,pro:2},{bad:1}]){
    f.research.review.missing=missing;
    assert.throws(f.run,/pending/);
  }
  f.research.review.missing={audit:1};
  f.research.extra[0][4].reason='preliminary';
  assert.throws(f.run,/withheld/);
});
