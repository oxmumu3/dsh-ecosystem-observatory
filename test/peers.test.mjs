import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPeers } from './v9-peers-fixture.mjs';

function plugin(name, zh, extra = {}) {
  return { owner: 'Reader', name, npm: '@reader/' + name, description: { zh }, ...extra };
}

const dot = plugin('dsh-project-companion', '个人助理：整理项目，衔接原生对话、记忆、回顾与资讯。单包内置微信。', {
  owner: 'oxmumu3', npm: '@oxmumu3/dsh-project-companion', category: 'workflow',
});
const dotKey = 'oxmumu3/dsh-project-companion';
const assistant = plugin('a', '微信工作助理，记录任务账本，分派任务，到点提醒。');
const mobile = plugin('b', '在手机上给 DeepSeek Harness 派活、看进度、收通知、审批操作的远程控制台。', { category: 'remote' });

test('trusted identity is separate from namesakes and same-category best sellers', () => {
  const { profiles, matches, tasks } = buildPeers([
    dot, assistant, mobile,
    plugin('dsh-dot', '住在手机上的角色扮演与聊天。', { owner: 'Another' }),
    plugin('dsh-project-companion', '手机助手。', { npm: dot.npm }),
    plugin('art', '对话生图。', { category: 'workflow', downloadsNpmmirror: 99999 }),
    plugin('ssh', '远程 SSH 运维面板，控制服务器，提供 SFTP 与终端。', { category: 'remote' }),
    plugin('ios', '从对话操控 iOS 模拟器、USB 手机并查看进度。', { category: 'remote' }),
  ]);
  const target = profiles[dotKey];
  assert.match(target.title, /DSH Dot/);
  assert.equal(target.verifiedTags, true);
  assert.deepEqual(target.tasks, ['personal', 'mobile']);
  assert.equal(profiles['another/dsh-dot'].title, undefined);
  assert.equal(profiles['reader/dsh-project-companion'].title, undefined);
  assert.deepEqual(matches[dotKey].personal.map(p => p.key), ['reader/a']);
  assert.deepEqual(matches[dotKey].mobile.map(p => p.key), ['reader/b']);
  assert.match(matches[dotKey].mobile[0].reason, /派活/);
  assert.match(matches[dotKey].mobile[0].en, /delegation/i);
  assert.equal(tasks.personal.en, 'Personal Agent');
  assert.deepEqual(profiles['reader/ssh'].tasks, ['ssh']);
});

test('recognizes task evidence across categories and languages without a curated identity', () => {
  const english = plugin('Workspace', '', { description: { en: 'Personal assistant for project sessions, memory and reminders.' } });
  const { profiles, matches } = buildPeers([
    assistant, english, plugin('anon', '对话中整理日程、事务'), plugin('role', '个人助理，角色扮演、日历与记忆。'),
    plugin('remote', '', { description: { en: 'Mobile client to send work, approve actions and track progress.' } }),
    mobile,
  ]);
  assert.deepEqual(profiles['reader/workspace'].tasks, ['personal']);
  assert.equal(profiles['reader/workspace'].desc, english.description.en);
  assert.equal(profiles['reader/workspace'].verifiedTags, undefined);
  assert.deepEqual(matches['reader/workspace'].personal.map(p => p.key), ['reader/a']);
  assert.equal(matches['reader/b'].mobile[0].key, 'reader/remote');
});

test('unrelated categories, phone styling, and missing evidence never fill empty lists', () => {
  const { matches, profiles } = buildPeers([
    dot, plugin('n', '自由组件', { category: 'workflow' }),
    plugin('empty', '', { description: null, category: 'remote' }),
    plugin('narrow', '移动端布局修复，手机上查看会话和任务进度。'),
    plugin('a-bot', '个人助手'), plugin('generic', '一个 Agent 插件。'),
  ]);
  assert.deepEqual(matches[dotKey], { personal: [], mobile: [] });
  assert.deepEqual(profiles['reader/empty'], { desc: '', tasks: [] });
  assert.deepEqual(profiles['reader/a-bot'].tasks, []);
  assert.deepEqual(profiles['reader/narrow'].tasks, []);
});

test('same product, repository siblings and duplicate npm packages cannot pad a list', () => {
  const rows = [
    mobile,
    { ...mobile, name: 'b#client', npm: 'another-client' },
    { ...mobile, name: 'b-copy' },
    { ...mobile, name: 'c', npm: 'another' },
    { ...mobile, name: 'd', npm: 'ANOTHER' },
    { ...mobile, name: 'd', npm: 'ANOTHER' },
  ];
  const { matches } = buildPeers(rows);
  assert.deepEqual(matches['reader/b'].mobile.map(p => p.key), ['reader/c']);
});

test('recommendations are limited, deterministic and independent of popularity', () => {
  const rows = Array.from({ length: 9 }, (_, n) => ({ ...mobile, name: 'tool-' + n, npm: 'p-' + n }));
  const a = buildPeers([dot, ...rows]).matches[dotKey].mobile;
  const b = buildPeers([dot, ...rows.reverse().map((row, i) => ({ ...row, stars: i, downloads: i * i, downloadsNpmmirror: i }))]).matches[dotKey].mobile;
  assert.equal(a.length, 5);
  assert.deepEqual(a, b);
  for (const item of a) assert.ok(item.reason && item.en && item.key !== dotKey);
});

test('plugin discovery excludes generic web search and respects different IM channels', () => {
  const finder = plugin('dsh-plugin-finder', '从用户目标匹配社区插件并给出安装方案。', { owner: 'oxmumu3', npm: '@oxmumu3/dsh-plugin-finder' });
  const { profiles, matches } = buildPeers([
    finder, plugin('store', '按需求推荐社区插件，给出理由与安装命令。'),
    plugin('web', '联网搜索插件，聚合 10 个搜索引擎。'),
    plugin('tg', 'Telegram 机器人桥接 DSH。'), plugin('wx', '微信机器人桥接 DSH。'),
  ]);
  const key = 'oxmumu3/dsh-plugin-finder';
  assert.equal(profiles[key].title, '发现好插件');
  assert.deepEqual(matches[key].discovery.map(p => p.key), ['reader/store']);
  assert.deepEqual(profiles['reader/web'].tasks, ['search']);
  assert.deepEqual(matches['reader/tg'].messaging, []);
});

test('one excerpt per language, no partial Unicode or mutation, at most three tasks', () => {
  const source = plugin('X', '', { description: { zh: '语音转文字、文字转语音、任务看板、桌宠互动。'.repeat(6), en: 'This is a test. '.repeat(10) } });
  const original = structuredClone(source);
  const p = buildPeers([source]).profiles['reader/x'];
  assert.equal(p.tasks.length, 3);
  assert.ok(Array.from(p.desc).length <= 90 && p.descEn.length <= 90);
  assert.ok(source.description.zh.startsWith(p.desc.replace(/…$/, '')));
  assert.ok(source.description.en.startsWith(p.descEn.replace(/…$/, '')));
  assert.deepEqual(source, original);
});
