import assert from 'node:assert/strict';
import { lstatSync, readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const json = file => JSON.parse(read(file));
const id = 'forward-deployed-engineer';

test('the portable role provides a method and never activates a client or grants writes', () => {
  const contract = json('capability.json');
  const method = json('method.json');
  assert.equal(contract.id, id);
  assert.equal(contract.componentType, 'agent');
  assert.equal(contract.entrypoint, 'AGENT.md');
  assert.deepEqual(contract.capabilities.map(item => item.id), [id + '-deliver']);
  const [task] = contract.capabilities;
  assert.deepEqual(task.permissions, ['filesystem:read-user-materials']);
  assert.deepEqual(task.sideEffects, []);
  assert.equal(task.humanGate.required, true);
  assert.ok(task.humanGate.when.length);
  for (const key of ['invocation', 'helperContract', 'deliveryContract']) assert.ok(!Object.hasOwn(task, key));
  assert.equal(method.roleId, id);
  assert.equal(method.protocol, 'host-bound-task-method-v1');
  assert.equal(method.runtimeStatus, 'needs_probe');
  assert.equal(method.automaticInvocation, false);
  assert.equal(method.permissionSource, 'current_task_host_authorization');
  assert.equal(method.coordinationOwner, 'caller');
  assert.equal(method.finalAcceptance, 'caller_only');
  const agent = read(contract.entrypoint);
  assert.match(agent, /^name: forward-deployed-engineer$/m);
  assert.match(agent, /^tools: Read$/m);
  assert.match(agent, /field-delivery/u);
  for (const file of ['README.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md', ...task.validation]) assert.ok(read(file).trim());
});

test('every required deliverable has a rejection condition, evidence and a way to check it locally', () => {
  const [task] = json('capability.json').capabilities;
  const { knowledgeAssets, expertise } = json('method.json');
  const [guide] = expertise.contractGuidance;
  assert.equal(guide.capabilityId, task.id);
  assert.deepEqual(guide.inputGuidance.map(item => item.field), task.input.required);
  assert.deepEqual(guide.outputChecks.map(item => item.field), task.output.required);
  assert.equal(new Set(guide.outputChecks.map(item => item.id)).size, guide.outputChecks.length);
  assert.deepEqual(task.output.required, [
    'discovery', 'solution', 'buildEvidence', 'integration', 'evaluation', 'pilot',
    'enablement', 'recovery', 'facts', 'limitations', 'handoff',
  ]);
  for (const check of guide.outputChecks) {
    assert.ok(check.criterion && check.rejectWhen && check.evidenceRequired.length >= 2, check.field);
    assert.ok(['artifact_inspection', 'deterministic_recompute', 'behavior_probe', 'source_check', 'domain_review'].includes(check.verificationMethod));
    assert.ok(read('AGENT.md').includes(check.field), check.field);
    assert.ok(read('references/delivery-template.md').includes(check.field), check.field);
  }
  for (const field of ['buildEvidence', 'integration', 'evaluation', 'pilot', 'recovery']) {
    assert.equal(guide.outputChecks.find(item => item.field === field).blocking, true, field);
  }
  assert.deepEqual(knowledgeAssets.map(item => item.id), expertise.knowledgeAssetIds);
  for (const asset of knowledgeAssets) {
    assert.match(asset.path, /^references\/[a-z-]+\.md$/u);
    const file = new URL(asset.path, root);
    assert.ok(lstatSync(file).isFile());
    assert.ok(lstatSync(file).size <= 12288);
    for (const ref of asset.sourceRefs) assert.ok(read('PROVENANCE.md').includes('| ' + ref + ' |'), ref);
  }
});

test('synthetic industry cases exercise the actual decisions without awarding professional acceptance', () => {
  const [task] = json('capability.json').capabilities;
  const { expertise } = json('method.json');
  const examples = json(expertise.evaluation.casesPath);
  assert.equal(expertise.evaluation.professionalEffect, 'not_evaluated');
  assert.equal(examples.evaluationStatus, 'not_evaluated');
  assert.equal(examples.inputProvenance, 'synthetic');
  assert.equal(examples.roleId, id);
  const decisions = new Set();
  const diagnostics = new Set();
  const industries = new Set();
  const fields = new Set();
  for (const sample of examples.cases) {
    assert.equal(sample.capabilityId, task.id);
    for (const key of task.input.required) assert.ok(Object.hasOwn(sample.input, key), sample.id);
    assert.ok(sample.input.mission.industryId && sample.input.mission.roleId);
    industries.add(sample.input.mission.industryId);
    for (const key of Object.keys(sample.candidateOutputExcerpt)) {
      assert.ok(Object.hasOwn(task.output.properties, key), key);
      fields.add(key);
    }
    for (const ref of sample.decisionRuleRefs) decisions.add(ref);
    for (const ref of sample.diagnosticRefs) diagnostics.add(ref);
  }
  assert.equal(industries.size, 11);
  assert.deepEqual(new Set(task.output.required), fields);
  assert.deepEqual(new Set(expertise.decisionRules.map(rule => rule.id)), decisions);
  assert.deepEqual(new Set(expertise.diagnosticSequence.map(item => item.id)), diagnostics);
  assert.deepEqual(new Set(examples.cases.map(item => item.expectedAssessment)), new Set(['acceptable_example', 'reject_example']));
});
