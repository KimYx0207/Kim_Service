import test from 'node:test';import assert from 'node:assert/strict';
import {scoreRetrieval,macroAverage,evaluateRuns}from '../scripts/score-retrieval.mjs';
test('duplicate result IDs do not inflate recall and still consume ranking slots',()=>{
 const q1=scoreRetrieval({relevantIds:['a','c'],retrievedIds:['b','a','a'],k:3});
 assert.equal(q1.hits,1);assert.equal(q1.precision,1/3);assert.equal(q1.recall,0.5);assert.equal(q1.reciprocalRank,0.5);
 const q2=scoreRetrieval({relevantIds:['z'],retrievedIds:[],k:3});
 assert.deepEqual(macroAverage([q1,q2],'recall'),{value:0.25,observed:2,excluded:0});
});
test('compare the same labeled queries, separating missing runs, empty rankings and unlabeled cases',()=>{
 const result=evaluateRuns({k:2,queries:[
  {id:'a',relevantIds:['doc']},{id:'b',relevantIds:[7]},{id:'c',relevantIds:[]},{id:'d',relevantIds:['d']}
 ],runs:[
  {id:'old',results:[{queryId:'a',retrievedIds:['doc']},{queryId:'b',retrievedIds:[7]},{queryId:'d',retrievedIds:[]}]},
  {id:'new',results:[{queryId:'d',retrievedIds:['d','d']},{queryId:'a',retrievedIds:[]},{queryId:'c',retrievedIds:[]}]}
 ]});
 const candidate=result.runs[1];
 assert.deepEqual(candidate.rows.map(r=>r.status),['scored','missing','unlabeled','scored']);
 assert.equal(candidate.rows[0].recall,0);
 assert.equal(candidate.rows[1].recall,null);
 assert.deepEqual(candidate.metrics.recall,{value:0.5,observed:2,excluded:2});
 assert.equal(candidate.metrics.precision.value,0.25);
 assert.equal(candidate.complete,false);
 assert.deepEqual(result.comparisons[0].regressions,['a']);
 assert.deepEqual(result.comparisons[0].missing,['b']);
 assert.equal(result.comparisons[0].pairedQueries,2);
 assert.equal(result.comparisons[0].recallDelta,0);
});
test('bad identifiers, unknown or duplicate results and empty comparisons cannot produce a score',()=>{
 const q={id:'q',relevantIds:['doc']},r={queryId:'q',retrievedIds:['doc']};
 const input={k:1,queries:[q],runs:[{id:'v1',results:[r]}]};
 assert.throws(()=>evaluateRuns({...input,queries:[q,q]}),/duplicate/);
 assert.throws(()=>evaluateRuns({...input,runs:[{id:'v1',results:[r,r]}]}),/duplicate/);
 assert.throws(()=>evaluateRuns({...input,runs:[{id:'v1',results:[{...r,queryId:'none'}]}]}),/unknown/);
 assert.throws(()=>evaluateRuns({...input,queries:[{...q,relevantIds:[' ']}]}),/IDs/);
 assert.throws(()=>evaluateRuns({...input,runs:[]}),/runs/);
 const gap=evaluateRuns({...input,runs:[...input.runs,{id:'v2',results:[]}]}).comparisons[0];
 assert.equal(gap.recallDelta,null);
 assert.equal(gap.pairedQueries,0);
});
test('missing relevance labels remain unknown instead of a perfect score',()=>{
 const unlabeled=scoreRetrieval({relevantIds:[],retrievedIds:[],k:3});
 assert.equal(unlabeled.recall,null);assert.equal(unlabeled.precision,null);
 assert.deepEqual(macroAverage([unlabeled],'recall'),{value:null,observed:0,excluded:1});
 assert.throws(()=>scoreRetrieval({relevantIds:['a'],retrievedIds:[],k:0}));
});
test('a ranking regression stays visible even at constant recall',()=>{
 const input={k:2,queries:[{id:'q',relevantIds:['a']}],runs:[
  {id:'first',results:[{queryId:'q',retrievedIds:['a','b']}]},
  {id:'second',results:[{queryId:'q',retrievedIds:['b','a']}]}
 ]};
 const diff=evaluateRuns(input).comparisons[0];
 assert.equal(diff.recallDelta,0);
 assert.equal(diff.reciprocalRankDelta,-0.5);
 assert.deepEqual(diff.rankRegressions,['q']);
});
