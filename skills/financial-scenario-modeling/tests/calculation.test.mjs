import test from 'node:test';import assert from 'node:assert/strict';
import {npv,cashTimeline,compareScenarios} from '../scripts/calculate.mjs';
test('positive closing cash does not hide an earlier funding gap',()=>{
 const r=cashTimeline(1000000,[{at:'5日',amountMinor:-1200000},{at:'10日',amountMinor:800000}]);
 assert.equal(r.closingMinor,600000);assert.equal(r.minimumMinor,-200000);assert.deepEqual(r.firstShortfall,{index:0,at:'5日',shortfallMinor:200000});
});
test('compare reserves before opening, during the day and after recovery in the same minor units',()=>{
 const request={currency:'CNY',reserveMinor:50,openingMinor:100,scenarios:[
  {id:'base',events:[{at:'2026-06-01',amountMinor:10}]},
  {id:'late',events:[{at:'2026-06-01',amountMinor:-65},{at:'2026-06-01',amountMinor:80}]}
 ]};
 const result=compareScenarios(request);
 assert.equal(result.scenarios[0].firstShortfall,null);
 assert.equal(result.scenarios[0].requiredTopUpMinor,0);
 const late=result.scenarios[1];
 assert.equal(late.closingMinor,115);
 assert.equal(late.minimumMinor,35);
 assert.equal(late.requiredTopUpMinor,15);
 assert.deepEqual(late.firstShortfall,{index:0,at:'2026-06-01',shortfallMinor:15});
 const early=compareScenarios({...request,openingMinor:45}).scenarios[1];
 assert.equal(early.firstShortfall.index,-1);
 assert.equal(early.firstShortfall.shortfallMinor,5);
 assert.equal(early.requiredTopUpMinor,70);
});
test('scenario comparisons reject duplicate names, ambiguous money, bad dates, reversed order and unsafe gaps',()=>{
 const one={id:'base',events:[{at:'2026-05-01',amountMinor:-1}]};
 const data={currency:'CNY',reserveMinor:0,openingMinor:100,scenarios:[one]};
 assert.throws(()=>compareScenarios({...data,scenarios:[one,one]}),/id/);
 assert.throws(()=>compareScenarios({...data,reserveMinor:0.5}),/reserveMinor/);
 assert.throws(()=>compareScenarios({...data,reserveMinor:Number.MAX_SAFE_INTEGER,openingMinor:0}),/range/);
 assert.throws(()=>compareScenarios({...data,scenarios:[{...one,currency:'USD'}]}),/currency/);
 for (const field of ['openingMinor','reserveMinor']) {
  assert.throws(()=>compareScenarios({...data,scenarios:[{...one,[field]:500}]}),new RegExp(field));
 }
 for(const date of ['2026-04-30','2026-02-30','bad']) {
  assert.throws(()=>compareScenarios({...data,scenarios:[{...one,events:[...one.events,{at:date,amountMinor:2}]}]}),/date/);
 }
});
test('NPV leaves t0 investment undiscounted and uses explicit end-of-period timing',()=>{
 assert.ok(Math.abs(npv([-100,60,60],0.1)-4.132231404958674)<1e-10);
 assert.equal(npv([-100,60,60],0),20);
 assert.throws(()=>npv([100],-1));assert.throws(()=>cashTimeline(100,[{at:'now',amountMinor:0.5}]));
});
