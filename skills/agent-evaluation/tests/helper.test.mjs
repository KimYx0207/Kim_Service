import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {run} from '../scripts/run.mjs';
import {hash} from '../scripts/runtime.mjs';
const example=()=>JSON.parse(fs.readFileSync(new URL('../examples/input.json',import.meta.url),'utf8'));
test('a higher average does not hide a critical regression or a missing baseline result',()=>{
 const result=run(example()).result;assert.equal(result.summaries[0].total,3);assert.equal(result.summaries[0].missing,1);assert.equal(result.summaries[0].passRate,1/3);
 assert.equal(result.summaries[1].passRate,2/3);assert.equal(result.summaries[1].gate,'blocked');assert.deepEqual(result.comparisons[0].regressions,['amount']);assert.equal(result.providerExecutionObserved,false);
});
test('restored outputs are separate from improvements, even when the restored answer fails',()=>{
 const input=example();
 const other=structuredClone(input.runs[1]);
 other.id='other';
 other.outputs.reverse();
 other.outputs[0].value='wrong';
 input.runs.push(other);
 const {comparisons}=run(input).result;
 assert.equal(comparisons.length,2);
 for(const comparison of comparisons){
   assert.deepEqual(comparison.improvements,['status']);
   assert.deepEqual(comparison.restored,['owner']);
   assert.deepEqual(comparison.newlyMissing,[]);
   assert.deepEqual(comparison.assertionImprovements,[{caseId:'status',assertionId:'claim',critical:true}]);
 }
 input.baselineRunId='candidate';
 const [reverse]=run(input).result.comparisons;
 assert.deepEqual(reverse.newlyMissing,['owner']);
 assert.deepEqual(reverse.regressions,['status','owner']);
 assert.deepEqual(reverse.assertionRegressions,[{caseId:'status',assertionId:'claim',critical:true}]);
});
test('a case that fails twice can lose a critical check while fixing another',()=>{
 const input=example();
 const item=input.dataset.cases[0];
 item.assertions.push({id:'currency',type:'json_pointer_equals',path:'/currency',value:'CNY',critical:false});
 input.runs[1].outputs[0].value.currency='CNY';
 for(const runInput of input.runs)runInput.datasetSha256=hash(input.dataset);
 const [comparison]=run(input).result.comparisons;
 assert.deepEqual(comparison.regressions,[]);
 assert.deepEqual(comparison.assertionRegressions,[{caseId:'amount',assertionId:'amount',critical:true}]);
 assert.deepEqual(comparison.assertionImprovements[0],{caseId:'amount',assertionId:'currency',critical:false});
 assert.equal(comparison.candidateGate,'blocked');
});
test('unknown measurements stay unknown; mixed currencies are never summed',()=>{
 const input=example();let result=run(input).result;assert.equal(result.summaries[1].budget.cost,'unknown');assert.equal(result.summaries[1].measuredTotalCost,null);
 delete input.budget;input.runs[1].outputs.forEach((output,index)=>{output.measurement={cost:1,currency:index?'CNY':'USD',latencyMs:10};});result=run(input).result;assert.equal(result.summaries[1].measuredTotalCost,null);
 input.budget={maxTotalCost:100};assert.throws(()=>run(input),/currency/);
});
test('dataset, input and output evidence mismatches reject independently',()=>{
 const x=example();x.runs[0].datasetSha256='0'.repeat(64);assert.throws(()=>run(x),/dataset/);
 const y=example();y.runs[0].outputs[0].caseInputSha256='0'.repeat(64);assert.throws(()=>run(y),/case input/);
 const z=example();z.runs[0].outputs[0].outputSha256='0'.repeat(64);assert.throws(()=>run(z),/output hash/);
});
test('a known budget breach survives missing measurements without inventing totals',()=>{
 const input=example();
 input.budget={currency:'CNY',maxTotalCost:1,maxCaseLatencyMs:500};
 input.runs[0].outputs[0].measurement={currency:'CNY',cost:2,latencyMs:800};
 const summary=run(input).result.summaries[0];
 assert.deepEqual(summary.budget,{cost:'fail',latency:'fail'});
 assert.equal(summary.measuredTotalCost,null);
 assert.equal(summary.measuredMaxLatencyMs,null);
 assert.equal(summary.gate,'blocked');
});
test('a decimal cost exactly at budget passes, but a higher cost fails',()=>{
 const input=example();
 input.budget={currency:'CNY',maxTotalCost:0.3};
 const candidate=input.runs[1];
 candidate.outputs.forEach((output,i)=>{output.measurement={cost:[0.1,0.2,0][i],currency:'CNY'};});
 const summary=run(input).result.summaries[1];
 assert.equal(summary.measuredTotalCost,0.3);
 assert.equal(summary.budget.cost,'pass');
 candidate.outputs[2].measurement.cost=1e-18;
 const over=run(input).result.summaries[1];
 assert.equal(over.budget.cost,'fail');
 assert.equal(over.measuredTotalCostExact,'0.300000000000000001');
});
test('JSON pointers cannot match JavaScript array properties and contains requires meaningful text',()=>{
 const input=example();
 const check=input.dataset.cases[0].assertions[0];
 check.path='/length';check.value=1;
 for(const item of input.runs){item.datasetSha256=hash(input.dataset);item.outputs[0].value=['a'];}
 assert.equal(run(input).result.rows[0].checks[0].pass,false);
 check.type='contains';check.value='';
 assert.throws(()=>run(input),/contains/);
});
test('unknown code assertions, duplicate case IDs and cross-company output are rejected',()=>{
 const x=example();x.dataset.cases[0].assertions[0].type='javascript';assert.throws(()=>run(x),/unsupported/);
 const y=example();y.runs[0].outputs.push(y.runs[0].outputs[0]);assert.throws(()=>run(y),/duplicate/);
 const z=example();z.runs[0].context.organizationId='another';assert.throws(()=>run(z),/mismatch/);
});
test('JSON pointer treats escaped slash keys correctly and budgets can fail a passing candidate',()=>{
 const input=example();input.dataset.cases=[{id:'pointer',input:{},tags:[],assertions:[{id:'slash',type:'json_pointer_equals',path:'/a~1b/~0key',value:2,critical:true}]}];input.runs=[{...input.runs[0],datasetSha256:hash(input.dataset),outputs:[{caseId:'pointer',caseInputSha256:hash({}),value:{'a/b':{'~key':2}},measurement:{cost:2,currency:'CNY',latencyMs:20}}]}];const result=run(input).result;assert.equal(result.summaries[0].passed,1);assert.equal(result.summaries[0].budget.cost,'fail');assert.equal(result.summaries[0].gate,'blocked');
});
test('documented CLI runs offline and emits one JSON receipt',()=>{
 const child=spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/run.mjs',import.meta.url)),'--input-json','-'],{input:JSON.stringify(example()),encoding:'utf8'});
 assert.equal(child.status,0,child.stderr);const result=JSON.parse(child.stdout);assert.equal(result.claims.modelCalled,false);assert.equal(result.context.workId,'work-onboarding');
});
