import test from 'node:test';
import assert from 'node:assert/strict';
import { authorWeek, checkWeekRows, renderAuthorWeek, weekPrompt } from '../scripts/lib/author-week.mjs';
import { weeklyEvidence } from '../scripts/lib/evidence.mjs';

const end = '2027-01-03';
const ago = n => new Date(Date.parse(end) - 86400000 * n).toISOString().slice(0,10);
const pack = (name, owner = 'Example') => ({ key: owner + '/' + name, owner, name, npm: name });
const daily = (a,b) => ({
  start: ago(29), end,
  series: Array.from({ length: 14 }, (_,i) => ({ date: ago(13-i), n: i < 7 ? a : b, versions: i === 13 ? 2 : 0 })),
});
const zh = (a,b) => a;
const en = (a,b) => b;
const props = { fmt:String, tr: zh, visible:12, canVerify:true, esc:s => String(s).replaceAll('<','&lt;') };

test('author reports use the same 14 UTC days, exact account and distinct full package names', () => {
  const items = [pack('@a/one'), pack('@b/one'), pack('@a/one'), pack('three','Example2'), {...pack('repo'),npm:''}];
  const raw = {'@a/one':daily(2,0), '@b/one':daily(1,2), three: daily(1000,1000)};
  const r = authorWeek(items,raw,end,{ owner:'@EXAMPLE' });
  assert.deepEqual(r.windows, {prior:['2026-12-21','2026-12-27'], current:['2026-12-28','2027-01-03']});
  assert.deepEqual(r.totals, { prior:21,current:14,delta:-7,pct_change:-33.3 });
  assert.equal(r.coverage.listings,4);
  assert.equal(r.coverage.npm,2);
  assert.equal(r.coverage.duplicates,1);
  assert.equal(r.coverage.github_only,1);
  assert.equal(r.coverage.covered,2);
  assert.equal(r.rows[0].npm,'@a/one');
  assert.equal(r.rows[0].releases.current,2);
  assert.equal(r.rows[0].driver.delta,-2);
  assert.equal(r.rows[2].current,null);
  const embedded = Function(weeklyEvidence.toString() + '\nreturn (' + authorWeek.toString() + ')')();
  assert.deepEqual(embedded(items,p=>raw[p.npm],end,{owner:'example'}),r);
});

test('no substitution of a 30-day snapshot or a shifted window, missing values remain null', () => {
  const items = ['old','new','hole','late','none','conflict'].map(name=>({...pack(name),dlNpm:5000}));
  const raw = {old:{...daily(1,1),end:ago(1)},new:{...daily(0,1),first:ago(12)},hole:daily(1,1),
    late:{...daily(1,1),start:ago(12)},conflict:daily(2,2)};
  raw.hole.series[2].date = ago(12);
  const r = authorWeek([...items,pack('conflict','Example2')],raw,end,{unresolved:2});
  assert.equal(r.coverage.covered,0);
  assert.equal(r.coverage.too_new,1);
  assert.equal(r.coverage.missing,4);
  assert.equal(r.coverage.conflict,1);
  assert.equal(r.coverage.unresolved,2);
  assert.equal(r.totals,null);
  assert.ok(r.rows.every(x=>x.current==null && x.delta==null));
  assert.throws(()=>authorWeek(items,{},'2026-02-29'), RangeError);
});

test('absolute changes remain visible with offsetting moves and zero baselines', () => {
  const raw = {a:daily(0,1),b:daily(1,0)};
  raw.a.series[4].versions = null;
  const r = authorWeek([pack('a'),pack('b'),pack('pending')],raw,end);
  assert.equal(r.totals.delta,0);
  assert.equal(r.rows[0].pct_change,null);
  assert.equal(r.rows[0].releases,null);
  assert.equal(r.rows[0].driver.delta,1);
  assert.equal(r.rows[1].driver.delta,-1);
  assert.equal(r.coverage.covered,2);
  assert.equal(r.coverage.missing,1);
  assert.equal(authorWeek([pack('a')],raw,end).totals.pct_change,null);
});

test('bilingual rendering keeps missing data distinct and offers package and Agent actions', () => {
  const r = authorWeek([{...pack('x'),title:'<example>'},pack('missing')],{x:daily(1,2)},end,{owner:'Example'});
  const render = Function('return (' + renderAuthorWeek.toString() + ')')();
  const html = render(r,props);
  assert.match(html,/作者周报/);
  assert.match(html,/1 \/ 2 个 npm 包/);
  assert.match(html,/data-week-verify/);
  assert.match(html,/data-week-pick="Example\/x"/);
  assert.match(html,/data-week-agent/);
  assert.doesNotMatch(html,/<example>/);
  const text = weekPrompt(r,zh);
  assert.doesNotMatch(text,/<example>/);
  assert.deepEqual(JSON.parse(text.split('\n').at(-1)).totals,r.totals);
  assert.match(render(r,{...props,tr:en,progress:'1 / 2'}),/data-week-stop/);
  const empty = render(authorWeek([pack('x')],{},end),{...props,tr:en,canVerify:false});
  assert.match(empty,/Watchlist week/);
  assert.match(empty,/No matched weeks/);
  assert.doesNotMatch(empty,/data-week-verify/);
});

test('verification is sequential, checks only missing rows, stops at a 429 and allows cancellation', async () => {
  const rows = ['covered','missing','github_only','missing','too_new','missing'].map((status,i)=>({status,key:i}));
  const calls = [];
  const hooks = {
    stopped:()=>false, progress:()=>{},
    sleep: async n => calls.push('delay:' + n),
    run: async p => { calls.push(p.key); return p.key===3 ? 'limited' : 'ok'; },
  };
  assert.equal(await checkWeekRows(rows,hooks),'limited');
  assert.deepEqual(calls,[1,'delay:650',3]);
  assert.equal(await checkWeekRows(rows,{...hooks, stopped:()=>true}),'cancelled');
  assert.equal(calls.length,3);
  assert.equal(await checkWeekRows(rows,{...hooks,run:async()=> 'failed'}),'unavailable');
  assert.equal(await checkWeekRows(rows,{...hooks,run:async()=> 'ok'}),'done');
});

test('top-three shares use gross moves only and the common weekday can differ from the single largest contributor', () => {
  const names = ['a','b','c','d','e','missing'];
  const checks = Object.fromEntries(names.slice(0,5).map(name => [name,daily(50,50)]));
  // Four weekly declines totalling 40, partially cancelled by a 10-request rise.
  // Wednesday has the largest shared decline by count, a different day has a larger total.
  for (const [i,n] of [16,12,8,4,-10].entries()) {
    const s = checks[names[i]].series;
    s[7].n -= n - (i < 3 ? 2 : 1);
    s[8].n -= 1;
    if (i < 3) s[9].n -= 1;
  }
  const r = authorWeek(names.map(n => pack(n)),checks,end);
  assert.equal(r.totals.delta,-30);
  assert.equal(r.contributors.gross_delta,-40);
  assert.equal(r.contributors.offset_delta,10);
  assert.equal(r.contributors.top_delta,-36);
  assert.equal(r.contributors.top_pct,90);
  assert.equal(r.common_day.same,5);
  assert.equal(r.common_day.covered,5);
  assert.equal(r.common_day.same_delta,-5);
  assert.equal(r.common_day.current,ago(5));
  assert.equal(r.common_day.prior,ago(12));
  assert.equal(r.common_day.packages.length,5);
  assert.match(renderAuthorWeek(r,props),/5 款中 5 款请求下降/);
  assert.match(renderAuthorWeek(r,props),/90%/);
  assert.match(weekPrompt(r,zh),/反向抵消/);
});

test('a common day requires a shared sign, with ties broken by their combined change', () => {
  const a = daily(0,1), b = daily(0,1);
  a.series[12].n = 10;
  const raw = {a,b};
  const shared = authorWeek([pack('a'),pack('b')],raw,end);
  assert.equal(shared.common_day.current,ago(1));
  assert.equal(shared.common_day.same_delta,11);
  assert.equal(shared.next_day.same,2);
  assert.notEqual(shared.common_day.current,shared.next_day.current);
  assert.match(renderAuthorWeek(shared,props),/优先核对的日期/);
  assert.equal(shared.contributors.top_pct,100);
  assert.doesNotMatch(renderAuthorWeek(shared,props),/100%/);
  assert.equal(authorWeek([pack('a')],raw,end).common_day,null);
  const flat = authorWeek([pack('a'),pack('b')],{a:daily(0,1),b:daily(1,0)},end);
  assert.equal(flat.common_day,null);
  assert.equal(flat.contributors,null);
});
