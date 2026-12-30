import test from 'node:test';
import assert from 'node:assert/strict';
import { incompleteStage, withheld, deliveryState, validationReason } from '../scripts/lib/review-state.mjs';
import { validateDecisionCache } from '../scripts/validate.mjs';
import { policy } from '../scripts/lib/llm-tracks.mjs';
const id='a'.repeat(64), flash={a:[]},pro={a:[['remote',0]]},audit={a:[]};
test('a missing audit or required fact check cannot fall back to a preliminary label',()=>{
  assert.equal(incompleteStage({doc:true,flash,pro}), 'audit');
  assert.equal(incompleteStage({doc:true,flash,pro,audit}), 'facts');
  assert.equal(incompleteStage({doc:true,flash,pro,audit,facts:{work:'no'}}),null);
  assert.equal(incompleteStage({doc:true,flash,selected:true}),'pro');
  assert.equal(incompleteStage({doc:true,flash}),null);
});
test('budget exhaustion and missing documents preserve directory observations only',()=>{
  assert.equal(incompleteStage({doc:true}), 'flash');
  assert.equal(incompleteStage({doc:false,flash}), 'document');
  const research={extra:[[379,'ok',null,{},withheld(id)]],review:{mode:'partial',missing:{audit:1}},counts:{total:1,pending:1}};
  const cache={policy,declined:[],decisions:{}};
  assert.equal(validateDecisionCache(cache,research).decision_inputs,0);
  for(const field of [{tasks:['remote']},{reason:'unverified summary'},{evidence:['fake']},{proof:[]}]){
    const r=structuredClone(research);Object.assign(r.extra[0][4],field);
    assert.throws(()=>validateDecisionCache(cache,r),/withheld/);
  }
  assert.throws(()=>validateDecisionCache({...cache,decisions:{[id]:{flash}}},research));
});
test('a static snapshot can age in place, independent of the latest analysis status',()=>{
  const meta={snapshot_date:'2026-12-26',plugins_updated:'2026-12-25',downloads_window:{end:'2026-12-25'}};
  const state=deliveryState(meta,{pending:1,total:120},{mode:'partial',last_complete:'2026-12-21'},'2026-12-26');
  assert.equal(state.stale,false);assert.equal(state.last_complete,'2026-12-21');
  assert.equal(state.reviewed,119);
  assert.equal(deliveryState(meta,{pending:0,total:100},null,'2026-12-28').stale,true);
  assert.equal(deliveryState({...meta,downloads_window:{end:'2026-12-22'}},{pending:0,total:100},null,'2026-12-26').stale,true);
});
test('diagnostics only expose fixed reason codes',()=>{
  assert.equal(validationReason(new SyntaxError('raw model data')), 'json');
  assert.equal(validationReason(Error('evidence')), 'evidence');
  assert.equal(validationReason(Error('a private detail')), 'invalid');
});
import { mergeCheckpoints } from '../scripts/batch.mjs';
test('after several partial exports, prior approved ids return only under the same policy',()=>{
  const prior={policy,declined:['old'],decisions:{old:{flash},first:{flash}}};
  const next={policy,declined:[],decisions:{old:{flash,pro,audit}}};
  const merged=mergeCheckpoints(mergeCheckpoints(prior,{policy,decisions:{},declined:[]}),next);
  assert.deepEqual(merged.decisions,{old:{flash,pro,audit}, first:{flash}});
  assert.deepEqual(merged.declined,['old']);
  assert.deepEqual(mergeCheckpoints({...prior,policy:'obsolete'},next),next);
});

test('a personal-task retry asks for evidence first, without inventing a label or weakening validation',async()=>{
  const {auditRequest,auditDecode,clarifyAuditEvidence}=await import('../scripts/lib/focus.mjs');
  const packet={content:'[0] 标题\n[1] 学习训练\n[2] 本地提醒',lines:['标题','学习训练','本地提醒']};
  const payload=auditRequest(packet);
  const before=JSON.stringify(payload);
  const invalid=JSON.stringify({a:[['personal',1]],ab:[],c:'low',r:'信息不足'});
  assert.throws(()=>auditDecode(invalid,packet),/unsupported personal/);
  clarifyAuditEvidence(payload,packet);
  assert.notEqual(before,JSON.stringify(payload));
  assert.match(payload.messages.at(-1).content,/先.*ab/);
  assert.ok(payload.messages.at(-1).content.includes(packet.content));
  assert.doesNotMatch(payload.messages.at(-1).content,/信息不足/);
  assert.throws(()=>auditDecode(invalid,packet),/unsupported personal/);
  const job=JSON.stringify({ab:[],a:[['education',1]],c:'medium',r:'学习训练'});
  assert.deepEqual(auditDecode(job,packet).a,[['education',1]]);
});

test('dated prior labels survive repeated pending updates without entering current assignments',async()=>{
 const { retainHistory } = await import('../scripts/lib/increment.mjs');
 const prev=new Map([['demo/pkg',{date:'2026-12-28',tasks:['personal'],pending:false}]]);
 const pending=[0,null,null,{},withheld(id)];
 const rows=[['pkg','demo'],['other','demo']];
 const history=retainHistory(rows,[pending,pending],prev);
 assert.deepEqual(history,{'demo/pkg':{as_of:'2026-12-28',tasks:['personal']}});
 const next=new Map([['demo/pkg',{date:'2026-12-30',pending:true,tasks:[],history:history['demo/pkg']}]]);
 assert.deepEqual(retainHistory(rows,[pending,pending],next),history);
 assert.deepEqual(retainHistory(rows,[[0,null,null,{}, {method:'flash'}],pending],next),{});
 assert.deepEqual(pending[4],withheld(id));
});
