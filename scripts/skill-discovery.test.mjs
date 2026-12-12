import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadCatalogData, runCli } from '../bin/kim-service.mjs';
import { skillRequest } from '../src/application/skill-discovery.mjs';

const binary = fileURLToPath(new URL('../bin/kim-service.mjs', import.meta.url));
const cli = (cwd, ...args) => spawnSync(process.execPath, [binary, ...args], { cwd, encoding: 'utf8' });

test('skill preview includes the full entry and packaged paths, but never installs or runs it', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-preview-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const result = cli(cwd, 'preview', 'feedback-to-requirements', '--json');
  assert.equal(result.status, 0, result.stderr);
  const view = JSON.parse(result.stdout);
  assert.equal(view.instructions, fs.readFileSync(new URL('../skills/feedback-to-requirements/SKILL.md', import.meta.url), 'utf8'));
  assert.ok(view.files.includes('method.json'));
  assert.ok(view.files.includes('examples/input.json'));
  assert.ok(view.workflows[0].permissions);
  assert.equal(view.exampleCommand, 'node scripts/run.mjs --example');
  assert.equal(cli(cwd, 'preview', '../skills').status, 1);
  assert.equal(cli(cwd, 'preview', 'evidence-pack', 'another').status, 1);
  assert.deepEqual(fs.readdirSync(cwd), []);
});

test('preview explains hook registration and MCP setup separately from file presence', t => {
  const log = t.mock.method(console, 'log', () => {});
  for (const [id, event] of [['hookprompt','UserPromptSubmit'],['evidence-receipt','PostToolUse'],['claudecode-codex-gemini',null]]) {
    assert.equal(runCli(['preview', id, '--json']), 0);
    const view = JSON.parse(log.mock.calls.at(-1).arguments[0]);
    assert.equal(view.hostRegistration, 'not_verified');
    if (event) assert.equal(view.event, event);
    else assert.deepEqual(view.workflows.find(row => row.id === 'bridge-codex-cli').requiredInputs, ['prompt']);
    assert.ok(view.files.includes('README.md'));
  }
  assert.equal(runCli(['preview', 'evidence-receipt']), 0);
  assert.match(log.mock.calls.at(-1).arguments[0], /PostToolUse/);
  assert.equal(runCli(['preview', 'mcp-contract-auditor', '--json']), 0);
  const auditor = JSON.parse(log.mock.calls.at(-1).arguments[0]);
  assert.equal(auditor.hostRegistration, undefined);
  assert.equal(auditor.exampleCommand, 'node scripts/run.mjs --example');
});

test('read-only commands explain selection mistakes without swallowing install flags', () => {
  assert.throws(() => runCli(['preview', 'engineering']), /info engineering/);
  assert.throws(() => runCli(['use', 'hookprompt']), /preview hookprompt/);
  assert.throws(() => runCli(['use', 'agent-evaluation', '--force']), /--force/);
  assert.throws(() => runCli(['preview', 'agent-evaluation', '--goal', 'test']), /--goal/);
  assert.throws(() => runCli(['use', 'agent-evaluation', '--lang', 'fr']), /--lang/);
  assert.throws(() => runCli(['install', 'agent-evaluation', '--goal', 'test', '--dry-run']), /--goal/);
  assert.throws(() => runCli(['verify-install', 'agent-evaluation', '--dry-run']), /--dry-run/);
});

test('engineering checks are discoverable by goal without claiming a vague or negated request', () => {
  const { capabilities, packs } = loadCatalogData();
  assert.ok(packs.find(pack => pack.id === 'engineering').components.includes('engineering-quality-baseline'));
  for (const goal of ['请帮我做工程质量检查', '工程质量基线', 'Review engineering quality']) {
    const draft = skillRequest(capabilities, undefined, { goal });
    assert.equal(draft.id, 'engineering-quality-method', goal);
    assert.match(draft.request, /skills\/engineering-quality-baseline\/SKILL\.md/);
  }
  for (const goal of ['数据来源', '不要做工程质量检查', '直接批准发布']) {
    assert.throws(() => skillRequest(capabilities, undefined, { goal }), /No matching skill/, goal);
  }
});

test('every skill workflow can render a request without installing or guessing a multi-purpose action', t => {
  const log = t.mock.method(console, 'log', () => {});
  const { capabilities } = loadCatalogData();
  for (const item of capabilities.filter(cap => cap.componentType === 'skill')) {
    assert.equal(runCli(['use', item.id, '--json']), 0);
    const { request } = JSON.parse(log.mock.calls.at(-1).arguments[0]);
    assert.ok(request.includes(item.componentPath + '/SKILL.md'), item.id);
    assert.ok(request.includes(item.id), item.id);
  }
  assert.throws(() => runCli(['use','memory-3layer']), /memory-3layer-read/);
  assert.throws(() => runCli(['use','hookprompt']), /skill/i);
  assert.throws(() => runCli(['use','retrieval-evaluation','--goal','x'.repeat(100000)]), /goal/);
  assert.equal(runCli(['use','retrieval-evaluation','--goal','比较两个版本','--lang','en']),0);
  assert.match(log.mock.calls.at(-1).arguments[0], /比较两个版本/);
});
