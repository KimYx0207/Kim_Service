import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { executeInstall, loadCatalogData, planInstall, runCli } from '../bin/kim-service.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('workflows piped through Node stdin can import the CLI without triggering it', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '-'], {
    cwd: ROOT, encoding: 'utf8',
    input: "import { loadCatalogData } from './bin/kim-service.mjs'; console.log(loadCatalogData().components.some(c => c.kind === 'skill'));"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), 'true');
});

test('skill info exposes every supported workflow, its inputs and boundaries without loading a model', t => {
  const { capabilities, components } = loadCatalogData();
  const log = t.mock.method(console, 'log', () => {});
  for (const skill of components.filter(item => item.kind === 'skill')) {
    assert.equal(runCli(['info', skill.id, '--json']), 0);
    const info = JSON.parse(log.mock.calls.at(-1).arguments[0]);
    const tasks = capabilities.filter(item => item.componentId === skill.id);
    assert.deepEqual(info.workflows.map(task => task.id), tasks.map(task => task.id));
    for (const [i, task] of tasks.entries()) {
      const view = info.workflows[i];
      assert.deepEqual(view.requiredInputs, task.input.required ?? []);
      assert.deepEqual(view.useWhen, task.useWhen);
      assert.deepEqual(view.doNotUseWhen, task.doNotUseWhen);
      assert.deepEqual(view.humanGate, task.humanGate);
      assert.deepEqual(view.outputs, Object.keys(task.output.properties ?? {}));
      assert.equal(view.entrypoint, skill.path + '/' + task.entrypoint);
    }
  }
});

test('punctuation cannot select a pack through the CLI fallback', t => {
  const log = t.mock.method(console, 'log', () => {});
  for (const query of ['-', '，；、']) {
    assert.equal(runCli(['list', '--search=' + query, '--json']), 0);
    assert.equal(JSON.parse(log.mock.calls.at(-1).arguments[0]).length, 0);
  }
  assert.equal(runCli(['list', '--search=commerce-finance', '--json']), 0);
  assert.ok(JSON.parse(log.mock.calls.at(-1).arguments[0]).some(item => item.id === 'a-share-review'));
});

function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-service-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('preflight covers the entire selection before writing and reports only changed files', t => {
  const projectDir = workspace(t);
  const options = { projectDir, selectors: ['financial-modeler'], target: 'codex' };
  const first = executeInstall(options);
  const agent = first.operations[0].destinationPath;
  const bundle = path.join(first.operations[0].bundlePath, 'method.json');
  const original = fs.readFileSync(bundle);
  const repeated = executeInstall(options);
  assert.equal(repeated.changedFiles, 0);
  fs.writeFileSync(agent, 'custom agent');
  fs.writeFileSync(bundle, 'custom rule');
  const both = { ...options, selectors: ['api-contract-review', ...options.selectors] };
  const preview = executeInstall({ ...both, dryRun: true });
  assert.deepEqual(preview.conflicts.sort(), [agent, bundle].sort());
  assert.throws(() => executeInstall(both), /--force/);
  assert.equal(fs.existsSync(preview.operations[0].destinationPath), false);
  assert.equal(fs.readFileSync(agent, 'utf8'), 'custom agent');
  assert.equal(fs.readFileSync(bundle, 'utf8'), 'custom rule');
  executeInstall({ ...both, force: true });
  assert.deepEqual(fs.readFileSync(bundle), original);
  assert.match(fs.readFileSync(agent, 'utf8'), /financial-modeler/);
});

test('linked destination paths are refused even with --force', t => {
  const projectDir = workspace(t);
  const external = workspace(t);
  fs.symlinkSync(external, path.join(projectDir, '.claude'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => executeInstall({ projectDir, selectors: ['api-contract-review'], force: true }), /link|junction/i);
  assert.deepEqual(fs.readdirSync(external), []);
});

test('CLI rejects malformed options without silently installing into a different directory', t => {
  const cwd = workspace(t);
  for (const args of [['--dir', '--dry-run'], ['--target'], ['--dir='], ['--dri-run'], ['--pack', 'engineering']]) {
    const result = spawnSync(process.execPath, [path.join(ROOT, 'bin/kim-service.mjs'), 'install', 'api-contract-review', ...args], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1, JSON.stringify(args));
    assert.match(result.stderr, /--/);
  }
  assert.deepEqual(fs.readdirSync(cwd), []);
});

test('remaining client formats, global paths and repeat installs preserve the selected scope', t => {
  const projectDir = workspace(t);
  for (const target of ['gemini', 'cursor', 'openclaw', 'codex']) {
    const home = path.join(projectDir, target);
    const options = { selectors: ['financial-modeler'], scope: 'global', target,
      env: { ['META_KIM_' + target.toUpperCase() + '_HOME']: home } };
    const plan = executeInstall(options);
    assert.equal(plan.targetRoot, home);
    assert.equal(executeInstall(options).changedFiles, 0);
    const [{ destinationPath }] = plan.operations;
    if (target === 'openclaw') {
      assert.ok(fs.existsSync(path.join(destinationPath, 'SKILL.md')));
    } else {
      const entry = fs.readFileSync(destinationPath, 'utf8');
      assert.match(entry, /financial-modeler/);
      if (target === 'gemini') assert.match(entry, /kind: local/);
      if (target === 'codex') assert.ok(entry.includes(home.split(path.sep).join('/')));
    }
  }
});

test('the featured commerce pack includes the offline A-share skill and CLI search finds it', t => {
  const projectDir = workspace(t);
  const preview = executeInstall({ projectDir, selectors: ['commerce-finance'], featuredOnly: true, dryRun: true });
  assert.ok(preview.operations.some(item => item.componentId === 'a-share-review'));
  for (const query of ['股市', 'A股', 'stock market', 'a-share-review-deliver']) {
    const result = spawnSync(process.execPath, [path.join(ROOT, 'bin/kim-service.mjs'), 'list', '--search', query, '--json'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(JSON.parse(result.stdout).some(item => item.id === 'a-share-review'), query);
  }
  assert.deepEqual(fs.readdirSync(projectDir), []);
});

test('published pack summaries come from current selection data in both languages', () => {
  const { packs } = loadCatalogData();
  for (const [file, locale] of [['README.md', 'zh-CN'], ['README_EN.md', 'en']]) {
    const readme = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const pack of packs) {
      const row = readme.split('\n').find(line => line.startsWith('| **`' + pack.id + '`'));
      assert.ok(row?.includes(pack.title[locale]), pack.id);
      const size = row.split('|')[3].match(/\d+/g).map(Number);
      assert.deepEqual(size, [pack.components.length, pack.featured.length], pack.id);
    }
  }
});

test('curated domain packs partition all catalog components without duplicates or gaps', () => {
  const { catalog, packs, components } = loadCatalogData();
  assert.equal(packs.length, 6);
  assert.deepEqual(packs, JSON.parse(fs.readFileSync(path.join(ROOT, 'config/packs.json'), 'utf8')).packs);
  const seen = new Set();
  for (const pack of packs) {
    assert.ok(pack.id && pack.title['zh-CN'] && pack.title.en);
    assert.ok(pack.featured.length >= 3, `${pack.id} needs featured flagship components`);
    for (const featuredId of pack.featured) {
      assert.ok(pack.components.includes(featuredId), `${pack.id} featured ${featuredId} must belong to pack`);
    }
    for (const id of pack.components) {
      assert.equal(seen.has(id), false, `duplicate component across packs: ${id}`);
      seen.add(id);
    }
  }
  const catalogIds = new Set(catalog.components.map(item => item.id));
  assert.deepEqual([...seen].sort(), [...catalogIds].sort());
  assert.equal(components.filter(item => item.featured).length >= 30, true);
});

test('CLI installs featured packs and individual skills/agents natively across Claude, Codex, Cursor, and Antigravity', t => {
  const temp = workspace(t);

  const projectDir = path.join(temp, 'workspace');
  const userHome = path.join(temp, 'home');
  fs.mkdirSync(projectDir, { recursive: true });
  fs.mkdirSync(userHome, { recursive: true });

  const dry = planInstall({
    selectors: ['creator-growth'],
    target: 'antigravity',
    scope: 'global',
    featuredOnly: true,
    userHome,
    env: {}
  });
  assert.equal(dry.count, 7);
  assert.equal(fs.existsSync(path.join(userHome, '.gemini', 'config', 'skills')), false);

  const agyInstalled = executeInstall({
    selectors: ['topic-planner', 'kim-sticker-pack'],
    target: 'antigravity',
    scope: 'global',
    userHome,
    env: {}
  });
  assert.equal(agyInstalled.applied, true);
  assert.equal(fs.existsSync(path.join(userHome, '.gemini', 'config', 'skills', 'topic-planner', 'SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(userHome, '.gemini', 'config', 'skills', 'topic-planner', 'method.json')), true);
  assert.equal(fs.existsSync(path.join(userHome, '.gemini', 'config', 'skills', 'kim-sticker-pack', 'SKILL.md')), true);

  const claudeInstalled = executeInstall({
    selectors: ['financial-modeler', 'api-contract-review'],
    target: 'claude',
    scope: 'project',
    projectDir,
    userHome,
    env: {}
  });
  assert.equal(claudeInstalled.applied, true);
  const claudeAgentMd = fs.readFileSync(path.join(projectDir, '.claude', 'agents', 'financial-modeler.md'), 'utf8');
  assert.match(claudeAgentMd, /\.\.\/kim-service\/financial-modeler\/references\//);
  assert.equal(fs.existsSync(path.join(projectDir, '.claude', 'kim-service', 'financial-modeler', 'method.json')), true);
  assert.equal(fs.existsSync(path.join(projectDir, '.claude', 'skills', 'api-contract-review', 'SKILL.md')), true);

  const codexInstalled = executeInstall({
    selectors: ['frontend-engineer', 'database-migration'],
    target: 'codex',
    scope: 'project',
    projectDir,
    userHome,
    env: {}
  });
  assert.equal(codexInstalled.applied, true);
  const codexToml = fs.readFileSync(path.join(projectDir, '.codex', 'agents', 'frontend-engineer.toml'), 'utf8');
  assert.match(codexToml, /name = "frontend-engineer"/);
  assert.match(codexToml, /\.codex\/kim-service\/frontend-engineer\/AGENT\.md/);
  assert.equal(fs.existsSync(path.join(projectDir, '.agents', 'skills', 'database-migration', 'SKILL.md')), true);

  const cliList = spawnSync(process.execPath, [path.join(ROOT, 'bin/kim-service.mjs'), 'packs', '--json'], { encoding: 'utf8' });
  assert.equal(cliList.status, 0, cliList.stderr);
  assert.equal(JSON.parse(cliList.stdout).length, 6);
});

test('command-line dry run and real install deliver a runnable review skill', t => {
  const projectDir = workspace(t);
  const cli = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'bin/kim-service.mjs'), ...args], { cwd: projectDir, encoding: 'utf8' });
  assert.match(cli('--help').stdout, /--dry-run/);
  assert.match(cli('packs').stdout, /commerce-finance/);
  assert.match(cli('info', 'commerce-finance').stdout, /audience/);
  assert.match(cli('info', 'a-share-review').stdout, /a-share-review/);
  const command = ['install', 'a-share-review', '--target', 'codex'];
  const preview = cli(...command, '--dry-run', '--json');
  assert.equal(preview.status, 0, preview.stderr);
  assert.equal(JSON.parse(preview.stdout).applied, false);
  assert.deepEqual(fs.readdirSync(projectDir), []);
  assert.match(cli(...command).stdout, /Installed 1 component/);
  const base = path.join(projectDir, '.agents/skills/a-share-review');
  const result = spawnSync(process.execPath, [path.join(base, 'scripts/build.mjs'), path.join(base, 'example.json'), 'result.html'],
    { cwd: projectDir, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const { dashboard, verified, unresolved } = JSON.parse(result.stdout);
  assert.deepEqual([verified, unresolved], [2, 1]);
  assert.ok(fs.existsSync(dashboard));
});
