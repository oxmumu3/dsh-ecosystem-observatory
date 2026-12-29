import test from 'node:test';
import assert from 'node:assert/strict';
import { createRivalEvidence } from '../scripts/lib/rival-evidence.mjs';

const end = '2026-12-26';
const p = { npm: '@a/one', tasks: ['personal', 'mobile'] };
const q = {
  npm: '@b/two', owner: 'b', name: 'two', url:'https://github.com/b/two', primary:'personal', tasks:['personal','tasks'],
  rankPoint: [14,1,0], dlNpm:37, status:'ok'
};
const sha = 'a'.repeat(40);
const days = (own) => Array.from({ length:14 }, (_,i) => ({
  day:'2026-12-' + (13+i), downloads: own ? 10 : i > 9 ? 13 : 9
}));
function sample(change = () => {}, more = {}) {
  const requests = [];
  const data = {
    releases: [
      { tag_name:'v1.1', published_at:'2026-12-26T23:59:59Z', body:'New tool <img src=x onerror=alert()>' },
      { tag_name:'v1.2', published_at:'2026-12-27T00:00:00Z' },
      { tag_name:'v1.0', published_at:'2026-12-19T23:59:59Z' },
      { tag_name:'draft', draft:true, published_at:'2026-12-21T12:00:00Z' },
    ],
    commits: [{ sha, commit:{ committer:{ date:'2026-12-24T05:00:00Z' }, message:'Trial <script>bad</script>' } }],
    patch: { sha, files:[
      { filename: 'src/not-readme', patch: '+unrelated source code' },
      { filename: 'README.md', patch: '--- a\n+++ b\n-deleted content\n+Added support for <i>tasks</i>' }
    ] },
    time: {
      created:'2026-01-01T13:11:00Z',
      '1.2.0':'2026-12-27T12:00:00Z', '1.1.0':'2026-12-23T03:00:00Z',
      '1.0.1':'2026-12-22T12:00:00Z', '1.0.0':'2026-12-20T00:00:00Z', '0.9.0':'2026-12-19T23:59:59Z'
    },
    a:days(true), b:days(false), control:300,
  };
  change(data);
  const fetch = async (url,init) => {
    const { hostname, pathname } = new URL(url);
    requests.push({url,init});
    let response;
    const name = decodeURIComponent(pathname.split('/').at(-1));
    if (hostname === 'registry.npmjs.org') response = {name,time:data.time};
    else if (hostname === 'api.npmjs.org') response = name === 'npm'
      ? { package:'npm', start:end, end, downloads:data.control }
      : { package:name, start:'2026-12-13', end, downloads:name === p.npm ? data.a : data.b };
    else if (hostname === 'api.github.com') {
      if (data.busy) return new Response('',{status:429});
      response = name === 'releases' ? data.releases : name === 'commits' ? data.commits : data.patch;
    } else throw Error('Unexpected service');
    return Response.json(response);
  };
  // Exercise the serialized form used by the website and offline file.
  const factory = Function('return (' + createRivalEvidence.toString() + ')')();
  return { app:factory({end, fetch, ...more}), requests };
}

test('V23 matches UTC cuts, date of crossing and earlier npm version, without attributing same-day releases', async () => {
  const {app,requests} = sample(undefined,{ growth: () => ({
    status:'ok', source:'npm', windows:[['2026-11-20','2026-12-19'],['2026-11-27',end]],
    paired:11, up:8, small_sample:true
  }) });
  assert.equal(requests.length,0);
  const r=await app.load(p,q);
  assert.deepEqual(app.diagnosis(r).totals,[[70,70],[63,79]]);
  assert.equal(app.diagnosis(r).turn,'2026-12-23');
  assert.equal(app.diagnosis(r).before.version,'1.0.1');
  assert.deepEqual(r.npm.data.list.map(x=>x.version),['1.1.0','1.0.1','1.0.0']);
  assert.deepEqual(r.gh.data.map(x=>x.label),['v1.1']);
  const text=app.draw(p,q,r);
  assert.match(text,/仅对方标注 tasks/);
  assert.match(text,/对方 \+23 次 · 同批 11 款中 8 款上涨 · 样本少/);
  assert.match(text,/support for &lt;i&gt;tasks/);
  assert.doesNotMatch(text,/<img|<script|<i>|unrelated source code|deleted content/);
  assert.ok(requests.every(x=>x.init.credentials==='omit' && x.init.referrerPolicy==='no-referrer' && x.init.redirect==='error'));
  assert.equal(requests.filter(x=>x.url.endsWith('/npm')).length,1);
  const n = requests.length;
  await app.load(p,q);
  assert.equal(requests.length,n);
});

test('V23 GitHub rate limit does not discard npm or silently retry', async () => {
  const {app,requests}=sample(x=>{x.busy=true},{tr:(_,en)=>en});
  const r=await app.load(p,q);
  assert.equal(r.gh.issue,'limit');
  assert.equal(r.doc.issue,'limit');
  assert.ok(app.diagnosis(r));
  assert.match(app.draw(p,q,r),/Rate limited/);
  await app.load(p,q);
  assert.equal(requests.filter(r=>r.url.startsWith('https://api.github.com/')).length,2);
});

test('V23 holds back crossings when counts, publication dates or the last day are incomplete', async () => {
  for(const adjust of [
    x=>{x.a[2].day='2026-12-14'}, x=>{x.b.pop()}, x=>{x.b[12].downloads=-1},
    x=>{x.control=0}, x=>{x.time.created='2026-12-16T00:00:00Z'}, x=>{x.time.created='invalid'}
  ]) {
    const {app}=sample(adjust);
    const r=await app.load(p,q);
    assert.equal(app.diagnosis(r),null);
    assert.equal(r.gh.data.length,1);
  }
});

test('V23 history missing and no README update are distinct, monorepo paths stay isolated', async () => {
  const peer = {...q, name:'suite#two',isMono:true,url:'https://github.com/b/suite/tree/main/packages/two',
    ai:{url:'https://github.com/b/suite/blob/v0.3.0/packages/two/README.zh-CN.md'}};
  const {app,requests}=sample(x=>{x.commits[0].commit.committer.date='2026-11-20T00:00:00Z'});
  const r=await app.load(p,peer);
  const path = new URL(requests.find(r=>r.url.includes('/commits?')).url).searchParams.get('path');
  assert.equal(path,'packages/two/README.zh-CN.md');
  assert.match(app.draw(p,peer,r),/本周未查到提交/);
  const unknown=sample(x=>{x.commits=[]}).app;
  const output=unknown.draw(p,peer,await unknown.load(p,peer));
  assert.match(output,/暂未取得数据/);
  assert.doesNotMatch(output,/本周未查到提交/);
});

test('V23 missing repository identity and invalid npm name never fetch arbitrary URLs', async () => {
  const {app,requests}=sample();
  const r=await app.load(p,{...q, npm:'../invalid', url:'https://github.com.example.test/repo'});
  assert.equal(r.gh.issue,'repo');
  assert.equal(r.npm.issue,'unknown');
  assert.equal(r.b.issue,'unknown');
  assert.ok(requests.every(x=>!x.url.includes('github') && !x.url.includes('invalid')));
});

test('V23 same-window checked days work even if the registry is down', async () => {
  const {app}=sample(undefined,{
    verified: (item)=> ({ end,first:'2026-01-01',series:days(item===p).map(x=>({date:x.day,n:x.downloads})) }),
    fetch: async()=>{ throw Error('unavailable') }
  });
  const r=await app.load(p,q);
  assert.deepEqual(app.diagnosis(r).totals,[[70,70],[63,79]]);
  assert.equal(r.npm.issue,'unknown');
  assert.match(app.draw(p,q,r),/暂未取得数据/);
});

test('V23 mounted evidence stays local offline and late completion cannot replace a different peer', async () => {
  const button={setAttribute(key,value){this[key]=value}};
  const result={hidden:true,innerHTML:''};
  const section={isConnected:true,querySelector:key=>key==='button'?button:result};
  const document={createElement:()=>section}, browser={navigator:{onLine:false}};
  const factory = Function('document','globalThis','return (' + createRivalEvidence.toString() + ')')(document,browser);
  let count=0;
  const app=factory({end,fetch:async()=>{ count++;return new Response('',{status:404}) }});
  app.mount({prepend(){}},p,q);
  assert.equal(count,0);
  await button.onclick();
  assert.match(result.textContent,/离线/);
  assert.equal(count,0);
  assert.equal(button['aria-expanded'],'true');
  await button.onclick();
  browser.navigator.onLine=true;
  const pending=button.onclick();
  section.isConnected=false;
  await pending;
  assert.ok(count>0);
  assert.equal(result.innerHTML,'');
});
