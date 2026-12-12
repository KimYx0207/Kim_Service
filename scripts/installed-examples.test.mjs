import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { executeInstall, loadCatalogData } from '../bin/kim-service.mjs';

const helpers = loadCatalogData().components.filter(item =>
  fs.existsSync(new URL('../' + item.path + '/helper-contract.json', import.meta.url)));

test('installed comparison skills accept an editable file and produce the same results as --example', t => {
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-compare-'));
  t.after(() => fs.rmSync(projectDir, { recursive: true, force: true }));
  const selectors = ['financial-scenario-modeling', 'retrieval-evaluation'];
  const { operations } = executeInstall({ selectors, projectDir, target: 'codex' });
  for (const { destinationPath, componentId } of operations) {
    const script = path.join(destinationPath, 'scripts', 'run.mjs');
    const run = arg => spawnSync(process.execPath, [script, arg], { cwd: projectDir, encoding: 'utf8' });
    const sample = run('--example');
    assert.equal(sample.status, 0, sample.stderr);
    const file = path.join(projectDir, '合成数据 ' + componentId + '.json');
    fs.copyFileSync(path.join(destinationPath, 'examples', 'input.json'), file);
    const custom = run(path.basename(file));
    assert.equal(custom.status, 0, custom.stderr);
    assert.deepEqual(JSON.parse(custom.stdout), JSON.parse(sample.stdout));
    fs.writeFileSync(file, '{}');
    const invalid = run(file);
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, '');
    assert.ok(invalid.stderr.trim());
  }
});

test('installed helper CLI runs via a linked directory and stays silent on import', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-linked-helper-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const { operations: [installed] } = executeInstall({
    selectors: ['agent-evaluation'], projectDir: root, target: 'codex'
  });
  const alias = path.join(root, '技能入口');
  fs.symlinkSync(installed.destinationPath, alias, process.platform === 'win32' ? 'junction' : 'dir');
  const script = path.join(alias, 'scripts', 'run.mjs');
  const input = fs.readFileSync(path.join(alias, 'examples', 'input.json'), 'utf8');
  for (const args of [['--example'], ['--input-json', '-']]) {
    const result = spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8', input });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout, 'expected a receipt when invoked through a linked directory');
    assert.equal(JSON.parse(result.stdout).capabilityId, 'agent-evaluation-deliver');
  }
  const imported = spawnSync(process.execPath, ['--input-type=module', '-'], {
    cwd: root, encoding: 'utf8', input: "import './技能入口/scripts/run.mjs';"
  });
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stdout, '');
});

test('installed helper examples run offline from a different working directory', t => {
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-installed-examples-'));
  t.after(() => fs.rmSync(projectDir, { recursive: true, force: true }));
  const selectors = helpers.map(item => item.id);
  assert.ok(selectors.includes('agent-evaluation') && selectors.includes('mcp-contract-auditor'));
  const plan = executeInstall({ selectors, projectDir, target: 'codex' });
  const cwd = path.join(projectDir, '空白工作目录');
  fs.mkdirSync(cwd);
  for (const { destinationPath, componentId } of plan.operations) {
    const script = path.join(destinationPath, 'scripts', 'run.mjs');
    const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', input: '' });
    const sample = run('--example');
    assert.equal(sample.status, 0, componentId + ': ' + sample.stderr);
    const receipt = JSON.parse(sample.stdout);
    assert.equal(receipt.capabilityId, componentId + '-deliver');
    assert.equal(receipt.claims.networkAccessed, false);
    assert.equal(receipt.claims.businessStatePersisted, false);
    assert.equal(receipt.claims.modelCalled, false);
    assert.equal(receipt.claims.finalAcceptance, 'not_decided');
    assert.equal(run('--example', '--input-json', '-').status, 1);
  }
  assert.deepEqual(fs.readdirSync(cwd), []);
  assert.equal(executeInstall({ selectors, projectDir, target: 'codex', dryRun: true }).changedFiles, 0);
});
