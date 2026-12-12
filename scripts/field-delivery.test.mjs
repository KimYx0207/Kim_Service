import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildStartPageData } from './start-page.mjs';
import { createTaskBrowser } from '../src/application/task-browser/model.mjs';
import { skillRequest } from '../src/application/skill-discovery.mjs';
import { renderAgentEntry } from '../src/presentation/install-entry.mjs';
import { run } from '../skills/field-delivery/scripts/run.mjs';

const json = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const policy = json('skills/field-delivery/policy.json');
const catalog = json('catalog.json');
const components = new Map(catalog.components.map(c => [c.id, c]));
const { capabilities, ui } = buildStartPageData();

test('standalone field methods cover every industry and only name genuine components', () => {
  const {groups} = json('config/agent-taxonomy.json');
  const profiles = new Map(policy.profiles.map(p => [p.id, p]));
  assert.equal(profiles.size, policy.profiles.length);
  assert.ok(profiles.has('general'));
  for (const group of groups.filter(g => g.kind === 'industry')) {
    const profile = profiles.get(group.id);
    assert.ok(profile, group.id);
    assert.equal(profile.title, group.title['zh-CN']);
    assert.equal(profile.english, group.title.en);
    assert.ok(group.roles.some(r => r.componentId === profile.role), profile.role);
  }
  for (const p of profiles.values()) assert.equal(components.get(p.role)?.kind, 'agent', p.role);
  const stages = new Set(policy.stages.map(s => s.id));
  assert.equal(stages.size, policy.stages.length);
  for (const rule of Object.values(policy.measures)) assert.ok(stages.has(rule.stage), rule.stage);
  for (const stage of policy.stages) {
    for (const method of stage.methods) assert.ok(components.has(method), method);
  }
});

test('the installed agent links to its checks in the companion directory', () => {
  const text = readFileSync(new URL('../agents/forward-deployed-engineer/AGENT.md', import.meta.url), 'utf8');
  const agent = renderAgentEntry(text, {
    mode: 'markdown', destinationPath: '.claude/agents/forward-deployed-engineer.md',
    bundlePath: '.claude/kim-service/forward-deployed-engineer'
  }, {target: 'claude'});
  for (const file of ['method.json', 'references/professional-method.md']) {
    assert.ok(agent.includes('](../kim-service/forward-deployed-engineer/' + file + ')'), file);
  }
});

test('catalog exposes a field implementation role separately from its offline evidence checker', () => {
  for (const locale of ['zh-CN','en']) {
    const app = createTaskBrowser(ui, {locale});
    const selected = app.filterCapabilities(capabilities, 'FDE', 'all');
    for (const id of ['field-delivery', 'forward-deployed-engineer']) {
      assert.ok(selected.some(c => c.componentId === id), id);
    }
    const specialists = app.filterCapabilities(capabilities, '', 'agent',
      {groupId:'software', componentId:'forward-deployed-engineer'});
    assert.deepEqual(specialists.map(c => c.id), ['forward-deployed-engineer-deliver']);
    const checker = app.filterCapabilities(capabilities, 'field-delivery', 'skill');
    assert.ok(checker.some(c => c.id === 'field-delivery-deliver'));
  }
});

test('plain field delivery review requests are discoverable without accepting negations or approvals', () => {
  for (const goal of ['请帮我做现场交付核验。', 'FDE 交付核验', '核对试点结果', 'Field delivery readiness', 'Review a field deployment']) {
    assert.equal(skillRequest(capabilities, undefined, { goal }).id, 'field-delivery-deliver', goal);
  }
  for (const goal of ['不要做现场交付核验', '自动批准上线', 'FDE', 'Review a field deployment and approve it']) {
    assert.throws(() => skillRequest(capabilities, undefined, { goal }), /No matching skill/u, goal);
  }
});

test('the shipped example, review cases and handoff contract agree on the plan being evaluated', () => {
  const cases = json('skills/field-delivery/evals/professional-cases.json').cases;
  const example = json('skills/field-delivery/examples/input.json');
  assert.deepEqual(cases.find(c => c.category === 'worked_example').input, example);
  const delivery = run(example);
  assert.equal(delivery.result.state, 'hold');
  assert.equal(delivery.result.planSha256, run(json('skills/field-delivery/examples/plan.json')).result.planSha256);
  assert.equal(run(cases.find(c => c.id === 'failure-case').input).result.state, 'stale');
  assert.equal(delivery.claims.finalAcceptance, 'not_decided');
});
