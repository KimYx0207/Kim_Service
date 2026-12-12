import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { executeInstall, verifyInstall } from '../src/application/install.mjs';

function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-verify-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('verify-install CLI uses install targets and exit codes without changing the selected project', t => {
  const cwd = workspace(t);
  const project = path.join(cwd, '项目 A');
  const cli = fileURLToPath(new URL('../bin/kim-service.mjs', import.meta.url));
  const run = (command, ...args) => spawnSync(process.execPath, [cli, command, 'retrieval-evaluation', ...args, '--json'], {
    encoding: 'utf8', cwd
  });
  const selection = ['--target', 'codex', '--dir', project];
  const before = run('verify-install', ...selection);
  assert.equal(before.status, 2, before.stderr);
  const preview = run('install', ...selection, '--dry-run');
  assert.equal(preview.status, 0, preview.stderr);
  const expected = JSON.parse(preview.stdout);
  assert.equal(JSON.parse(before.stdout).missing.length, expected.changedFiles);
  assert.equal(fs.existsSync(project), false);
  const installation = run('install', '-t', 'codex', '-C', project);
  assert.equal(installation.status, 0, installation.stderr);
  assert.equal(JSON.parse(installation.stdout).changedFiles, expected.changedFiles);
  const clean = run('verify-install', ...selection);
  assert.equal(clean.status, 0, clean.stderr);
  assert.equal(JSON.parse(clean.stdout).ok, true);
  assert.deepEqual(JSON.parse(clean.stdout).differences, []);
  const differentTarget = run('verify-install', '-t', 'cursor', '-C', project);
  assert.equal(differentTarget.status, 2, differentTarget.stderr);
  assert.equal(JSON.parse(differentTarget.stdout).missing.length, expected.changedFiles);
  assert.equal(fs.existsSync(path.join(project, '.cursor')), false);
  const edited = path.join(expected.operations[0].destinationPath, 'SKILL.md');
  fs.writeFileSync(edited, 'local edit');
  const changed = run('verify-install', ...selection);
  assert.equal(changed.status, 2, changed.stderr);
  assert.deepEqual(JSON.parse(changed.stdout).changed, [edited]);
  const manifest = path.join(expected.operations[0].destinationPath, 'capability.json');
  const contract = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  const targetVersion = contract.componentVersion;
  assert.deepEqual(JSON.parse(changed.stdout).differences, [{
    componentId: 'retrieval-evaluation', installedVersion: targetVersion, targetVersion, missingFiles: 0, changedFiles: 1
  }]);
  const installedVersion = '0.0.1-legacy.1+local';
  fs.writeFileSync(manifest, JSON.stringify({ ...contract, componentVersion: installedVersion }));
  const versionDrift = run('verify-install', ...selection);
  assert.equal(versionDrift.status, 2, versionDrift.stderr);
  assert.deepEqual(JSON.parse(versionDrift.stdout).differences, [{
    componentId: 'retrieval-evaluation', installedVersion, targetVersion, missingFiles: 0, changedFiles: 2
  }]);
  const summary = spawnSync(process.execPath, [cli, 'verify-install', 'retrieval-evaluation', ...selection], { encoding: 'utf8', cwd });
  assert.equal(summary.status, 2, summary.stderr);
  assert.ok(summary.stdout.includes(`retrieval-evaluation · installed ${installedVersion} · source ${targetVersion} · missing 0 · changed 2`));
  assert.equal(JSON.parse(fs.readFileSync(manifest, 'utf8')).componentVersion, installedVersion);
  const forced = run('verify-install', ...selection, '--force');
  assert.equal(forced.status, 1);
  assert.match(forced.stderr, /--force/);
  assert.equal(fs.readFileSync(edited, 'utf8'), 'local edit');
  assert.deepEqual(fs.readdirSync(cwd), ['项目 A']);
});

test('verification of an absent installation matches the preview and creates no directories', t => {
  const projectDir = path.join(workspace(t), '未安装');
  const options = { projectDir, selectors: ['commerce-finance', 'a-share-review'], featuredOnly: true, target: 'codex' };
  const preview = executeInstall({ ...options, dryRun: true });
  const report = verifyInstall(options);
  assert.equal(report.ok, false);
  assert.equal(report.target, 'codex');
  assert.equal(report.scope, 'project');
  assert.equal(report.targetRoot, projectDir);
  assert.equal(report.count, preview.count);
  assert.equal(report.checkedFiles, preview.changedFiles);
  assert.equal(report.missing.length, report.checkedFiles);
  assert.equal(new Set(report.missing).size, report.checkedFiles);
  assert.ok(report.missing.every(file => path.isAbsolute(file) && file.startsWith(projectDir + path.sep)));
  assert.deepEqual(report.changed, []);
  assert.equal(report.differences.length, report.count);
  assert.ok(report.differences.every(item => item.installedVersion === null && item.missingFiles > 0 && item.changedFiles === 0));
  assert.equal(fs.existsSync(projectDir), false);
});

test('verification separates missing and edited files without changing them or inspecting user extras', t => {
  const projectDir = workspace(t);
  const options = { selectors: ['financial-modeler', 'retrieval-evaluation', 'hookprompt', 'mcp-contract-auditor'], projectDir, target: 'codex' };
  const install = executeInstall(options);
  const [agent, skill] = install.operations;
  const extra = path.join(skill.destinationPath, 'user-notes.md');
  fs.writeFileSync(extra, 'private');
  const clean = verifyInstall(options);
  assert.equal(clean.ok, true);
  assert.equal(clean.checkedFiles, install.changedFiles);
  const missing = path.join(agent.bundlePath, 'method.json');
  const changed = path.join(skill.destinationPath, 'SKILL.md');
  const bytes = fs.readFileSync(changed);
  bytes[0] ^= 1;
  fs.writeFileSync(changed, bytes);
  fs.unlinkSync(missing);
  fs.writeFileSync(agent.destinationPath, 'local changes');
  const report = verifyInstall({ ...options, force: true });
  assert.equal(report.ok, false);
  assert.equal(report.checkedFiles, clean.checkedFiles);
  assert.deepEqual(report.missing, [missing]);
  assert.deepEqual(report.changed, [agent.destinationPath, changed]);
  assert.deepEqual(report.differences.map(({ componentId, missingFiles, changedFiles }) => [componentId, missingFiles, changedFiles]), [
    ['financial-modeler', 1, 1], ['retrieval-evaluation', 0, 1]
  ]);
  assert.deepEqual(verifyInstall({ ...options, selectors: ['hookprompt'] }).changed, []);
  assert.equal(fs.existsSync(missing), false);
  assert.equal(fs.readFileSync(agent.destinationPath, 'utf8'), 'local changes');
  assert.deepEqual(fs.readFileSync(changed), bytes);
  assert.equal(fs.readFileSync(extra, 'utf8'), 'private');
  assert.deepEqual(executeInstall({ ...options, dryRun: true }).conflicts, report.changed);
});

test('missing, invalid or unrelated version declarations stay unknown without changing any files', t => {
  const options = { selectors: ['api-contract-review'], projectDir: workspace(t), target: 'codex' };
  const { operations: [skill] } = executeInstall(options);
  const manifest = path.join(skill.destinationPath, 'capability.json');
  const contract = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  for (const raw of ['{', 'null', '{}', JSON.stringify({ ...contract, id: 'another-skill' }),
    JSON.stringify({ ...contract, componentType: 'hook' }), JSON.stringify({ ...contract, componentVersion: 3 }),
    JSON.stringify({ ...contract, componentVersion: 'unknown\nversion' }),
    JSON.stringify({ ...contract, padding: ' '.repeat(1024 * 1024) })]) {
    fs.writeFileSync(manifest, raw);
    const report = verifyInstall(options);
    assert.deepEqual(report.changed, [manifest]);
    assert.deepEqual(report.differences, [{
      componentId: skill.componentId, installedVersion: null, targetVersion: contract.componentVersion, missingFiles: 0, changedFiles: 1
    }]);
    assert.equal(fs.readFileSync(manifest, 'utf8'), raw);
  }
  fs.unlinkSync(manifest);
  const report = verifyInstall(options);
  assert.deepEqual(report.missing, [manifest]);
  assert.deepEqual(report.differences, [{
    componentId: skill.componentId, installedVersion: null, targetVersion: contract.componentVersion, missingFiles: 1, changedFiles: 0
  }]);
});

test('global overrides and rendered skill bundles use precisely the selected target', t => {
  const root = workspace(t);
  for (const target of ['claude', 'openclaw', 'gemini']) {
    const home = path.join(root, target);
    const options = { selectors: ['financial-modeler'], scope: 'global', target,
      env: { ['META_KIM_' + target.toUpperCase() + '_HOME']: home } };
    const { operations: [agent] } = executeInstall(options);
    const report = verifyInstall(options);
    assert.equal(report.targetRoot, home);
    assert.equal(report.scope, 'global');
    assert.equal(report.ok, true);
    const entry = target === 'openclaw' ? path.join(agent.destinationPath, 'SKILL.md') : agent.destinationPath;
    fs.appendFileSync(entry, 'user note');
    assert.deepEqual(verifyInstall(options).changed, [entry]);
  }
});

test('verification refuses linked directories and multiply linked files', t => {
  const projectDir = workspace(t);
  const outside = workspace(t);
  const options = { selectors: ['api-contract-review'], projectDir, target: 'claude' };
  fs.symlinkSync(outside, path.join(projectDir, '.claude'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => verifyInstall(options), /link|junction/i);
  assert.deepEqual(fs.readdirSync(outside), []);
  const installed = { ...options, target: 'codex' };
  const { operations: [skill] } = executeInstall(installed);
  fs.linkSync(path.join(skill.destinationPath, 'SKILL.md'), path.join(outside, 'copy'));
  assert.throws(() => verifyInstall(installed), /linked/i);
  fs.unlinkSync(path.join(outside, 'copy'));
  fs.linkSync(path.join(skill.destinationPath, 'capability.json'), path.join(outside, 'contract'));
  assert.throws(() => verifyInstall(installed), /linked/i);
});
