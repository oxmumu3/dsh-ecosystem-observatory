import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { key, sha } from '../scripts/track-docs.mjs';
import { seedCommit } from '../scripts/lib/budget.mjs';

test('a real two-run workflow using a synthetic catalog and offline provider resumes all four validated stages', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'obs-chain-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = {
    PATH: process.env.PATH,
    HOME: cwd,
    DSH_OBS_ARCHIVE_DIR: join(cwd, 'archive'),
    DEEPSEEK_API_KEY: 'test-only',
    OBS_MAX_CNY: '3',
    OBS_CONCURRENCY: '1',
    GITHUB_ACTIONS: 'true',
    GITHUB_RUN_ID: '53',
    GITHUB_RUN_ATTEMPT: '1',
  };
  const cmd = (name, ...args) => execFileSync(name, args, { cwd, env, encoding: 'utf8', stdio: 'pipe' }).trim();
  const git = (...args) => cmd('git', ...args);
  const put = (rel, x) =>
    writeFileSync(join(cwd, rel), rel.endsWith('.gz') ? gzipSync(JSON.stringify(x)) : JSON.stringify(x));
  git('init', '--bare', 'remote');
  git('init');
  git('remote', 'add', 'origin', join(cwd, 'remote'));
  cpSync('scripts', join(cwd, 'scripts'), { recursive: true });
  for (const dir of ['data', '.local/v11/docs', 'archive/2026-12-24'])
    mkdirSync(join(cwd, dir), { recursive: true });
  const p = {
    owner: 'demo',
    name: 'demo',
    version: '1.1.0',
    url: 'https://github.com/demo/demo',
    description: '个人助理',
    downloadsNpm: 100,
  };
  const body = '可以交办多个项目的任务。\n助理长期跟进并汇报。';
  put('.local/v11/docs/' + key(p) + '.json', {
    key: key(p),
    source: 'version',
    url: p.url + '/blob/v1.1.0/README.md',
    body,
    sha: sha(body),
    at: 1,
  });
  put('data/observatory-latest.json', { meta: { snapshot_date: '2026-12-24' } });
  put('archive/2026-12-24/plugins.json.gz', { plugins: [p] });
  put('data/coord-index.json.gz', { rows: [] });
  put('data/research-index.json.gz', { extra: [] });
  git('add', 'data');
  git(
    '-c',
    'user.name=牛村木木山',
    '-c',
    'user.email=157776623+oxmumu3@users.noreply.github.com',
    'commit',
    '-m',
    'fixture',
  );
  const day = Date.parse('2026-12-30T18:00:00Z');
  git('push', 'origin', seedCommit(cwd, day - 86400000) + ':refs/heads/observatory-usage');
  const source = `
    Date.now=()=>${day};
    let calls=0;
    globalThis.fetch=async(_,o)=>{
      const b=JSON.parse(o.body);calls++;
      const response=b.max_tokens===135 ? {work:'main',ab:[1,2],phone:[]} : {a:[['personal',1]],ab:[1,2],c:'high',r:'用户长期交办任务'};
      return Response.json({id:'not-public',model:b.model,usage:{prompt_tokens:5000,completion_tokens:40},
        choices:[{finish_reason:'stop',message:{content:JSON.stringify(response)}}]});
    };
    const { run }=await import('./scripts/batch.mjs');await run('review');console.log('calls',calls);
  `;
  const run = () => cmd(process.execPath, '--input-type=module', '-e', source);
  assert.match(run(), /calls 4/);
  env.GITHUB_RUN_ATTEMPT = '2';
  assert.match(run(), /calls 0/);
  const ledger = JSON.parse(git('--git-dir=remote', 'show', 'observatory-usage:ledger.json'));
  assert.deepEqual(
    ledger.rows.map((x) => x.phase),
    ['flash', 'pro', 'audit', 'facts'],
  );
  assert.ok(ledger.rows.every((x) => x.result === 'ok' && x.run === '53.1'));
  assert.doesNotMatch(JSON.stringify(ledger), /not-public|test-only|交办|demo/);
});
