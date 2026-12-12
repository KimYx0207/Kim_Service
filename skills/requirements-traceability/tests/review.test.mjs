import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { review, scenarios } from '../scripts/review.mjs';

const target = {source:'local:checkout',version:'1.0',revision:'abc',items:[
  {group:'交付',kind:'cli',id:'verify'}, {group:'交付',kind:'tool',id:'verify'}
]};
const records = {
  source:target.source, revision:target.revision, implementationRevision:'rev2', environment:'local',
  checks:target.items.flatMap(item => scenarios.map(scenario => ({
    kind:item.kind, id:item.id, scenario, status:'pass', evidence:'runs/1#'+item.kind+'-'+scenario,
    implementationRevision:'rev2', observed:'Observed expected behavior', expected:'Specified behavior'
  })))
};

test('an inventory alone never claims matching functionality or authorizes removal', () => {
  const result=review(target);
  assert.equal(result.summary.unobserved,2);
  assert.equal(result.items[0].missing.length,scenarios.length);
  assert.equal(result.disposition,'keep');
  const supplied=review(target,records);
  assert.equal(supplied.summary.reviewable,2);
  assert.equal(supplied.disposition,'keep');
  assert.equal(supplied.evidenceVerified,false);
});
test('failure, missing checks and stale implementation evidence stay separate by interface', () => {
  const report=structuredClone(records);
  report.checks[0].status='fail';
  report.checks[1].implementationRevision='old';
  const last=report.checks.pop();
  const result=review(target,report);
  assert.equal(result.items[0].status,'failed');
  assert.deepEqual(result.items[0].stale,[report.checks[1].scenario]);
  assert.equal(result.items[1].status,'incomplete');
  assert.deepEqual(result.items[1].missing,[last.scenario]);
  assert.equal(result.summary.reviewable,0);
});
test('unknown scope, duplicate rows, empty evidence and cross-version claims fail explicitly', () => {
  assert.throws(()=>review({...target,items:[]}),/items/);
  assert.throws(()=>review({...target,items:[target.items[0],target.items[0]]}),/duplicate/i);
  assert.throws(()=>review(target,{...records,revision:'abc2'}),/revision/);
  assert.throws(()=>review(target,{...records,source:'another'}),/source/);
  assert.throws(()=>review(target,{...records,checks:[...records.checks,records.checks[0]]}),/duplicate/i);
  for (const patch of [{evidence:' '},{status:'ok'},{scenario:'made-up'},{id:'other'}]) {
    assert.throws(()=>review(target,{...records,checks:[{...records.checks[0],...patch}]}));
  }
});
test('a failing subcase blocks review even if the other checks in that scenario pass', () => {
  const failed={...records.checks[0],detail:'cancel while saving',status:'fail',evidence:'runs/2#cancel'};
  const result=review(target,{...records,checks:[...records.checks,failed]});
  assert.equal(result.summary.failed,1);
  assert.equal(result.summary.reviewable,1);
  assert.equal(result.items[0].checks.at(-1).detail,failed.detail);
  assert.equal(result.disposition,'keep');
});
test('offline CLI uses the installed sample and refuses bad arguments', () => {
  const cli=fileURLToPath(new URL('../scripts/run.mjs',import.meta.url));
  const result=spawnSync(process.execPath,[cli,'--example'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).disposition,'keep');
  assert.equal(spawnSync(process.execPath,[cli,'--example','extra']).status,1);
});
test('offline HTML leaves inventory and evidence strings inert and preserves multiple snapshots', async () => {
  const { renderReport } = await import('../scripts/report.mjs');
  const hostile = structuredClone(target);
  hostile.items[0].id = '</script><script>alert(1)</script>';
  const html = renderReport([review(hostile), review(target,records)]);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html,/candidate|rev2/);
  assert.match(html,/local:checkout/);
  assert.equal((html.match(/<script>/g) ?? []).length,1);
  const cli=fileURLToPath(new URL('../scripts/run.mjs',import.meta.url));
  const result=spawnSync(process.execPath,[cli,'--html','--example'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/<!doctype html>/i);
});
