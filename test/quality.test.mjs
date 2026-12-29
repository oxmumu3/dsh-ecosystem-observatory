import test from 'node:test';
import assert from 'node:assert/strict';
import { rangeQuality, validateRanges, rankPercent, windowQuality } from '../scripts/lib/quality.mjs';
import { classifyDshEngine } from '../scripts/lib/semver.mjs';

test('valid newer ranges do not halt updates, genuinely malformed ranges still do', () => {
  const entries = Array.from({length:100}, (_,i)=>({engine:i<80?'^0.4.0-rc.1':'0.2.0-rc.2'}));
  const validate = () => {
    const q = rangeQuality(entries.map(e=>({...e,compat:classifyDshEngine(e.engine)})));
    return validateRanges({range_quality:q,all_installable:{other_or_unparsed:q.other_valid+q.unparsed}},100);
  };
  assert.equal(validate().unparsed,0);
  entries.slice(0,5).forEach(e=>e.engine='broken');
  assert.equal(validate().unparsedPct,5);
  entries[5].engine='also broken';
  assert.throws(validate,/Too many unparsed/);
  assert.throws(()=>validateRanges({all_installable:{}},100),/Invalid/);
});
test('no false percentile attainment near a tier',()=>{
  assert.equal(rankPercent(274,9096),3.02);
  for(const threshold of [1,3,5,10,25,50]) for(const total of [9096,9381,10000]) {
    const edge = Math.floor(threshold*total/100);
    assert.ok(rankPercent(edge,total)<=threshold && rankPercent(edge+1,total)>threshold);
  }
});
test('a missing final day is a sample warning, not a correction to ranks',()=>{
  const start='2026-11-27',end='2026-12-26';
  const series=Array.from({length:30},(_,i)=>({n:5,date:new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10)}));
  const row = {npm:'a',dlNpm:145}, v={start,end,series,npm:150};
  const check=()=>windowQuality([row],{a:v},start,end);
  assert.equal(check().status,'possible_backfill');
  assert.equal(row.dlNpm,145);
  row.dlNpm=150;
  assert.equal(check().status,'sample_agrees');
  v.series[2].date=end;
  assert.equal(check().status,'unknown');
});
