import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseReview,renderReleaseReview} from '../scripts/lib/release-review.mjs';

const rec = () => ({ first:'2026-10-01',end:'2026-11-30',series:Array.from({length:30},(_,i)=>({
  date:'2026-11-'+String(i+1).padStart(2,'0'),versions:[7,9,14,28].includes(i)?1:0,
  n:i===8?80:10
}))});
test('disjoint windows with peak, later publications and peer baseline',()=>{
  const v=rec();
  const report=releaseReview(v,v.end,[{npm:'foo',record:v},{npm:'foo',record:v},{npm:'new',record:{...v,first:'2026-11-02'}}]);
  assert.deepEqual(report.groups.map(g=>g.publications),[1,1,2]);
  const [partial,next,first]=report.groups;
  assert.equal(partial.n_days,2);
  assert.equal(partial.pct_change,null);
  assert.equal(next.prior_publications,2);
  assert.equal(first.current,140);
  assert.equal(first.peak.requests,80);
  assert.equal(first.pct_change,100);
  assert.deepEqual(first.peers.names,['foo']);
  assert.equal(first.follow_up.requests,70);
  assert.equal(first.follow_up.publications,1);
  assert.match(renderReleaseReview(report,z=>z,String,String),/发版复盘/);
});
test('release review rejects bad dates, unavailable counts and pre-publication baselines',()=>{
  const v=rec();
  assert.equal(releaseReview(v,'2026-12-01'),null);
  v.first='2026-11-05';
  assert.equal(releaseReview(v,v.end).groups.at(-1).prior,null);
  v.series[28].versions=null;
  assert.equal(releaseReview(v,v.end),null);
});
test('a zero baseline never becomes infinity',()=>{
  const v=rec();
  v.series.slice(0,7).forEach(x=>x.n=0);
  assert.equal(releaseReview(v,v.end).groups.at(-1).pct_change,null);
});
