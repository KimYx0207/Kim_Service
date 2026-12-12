import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isComponentVersion } from '../data/capability-catalog.mjs';
import { loadCatalogData } from '../data/install-catalog.mjs';
import { DEFAULT_TARGET, resolveTargetPaths } from '../data/install-targets.mjs';
import { renderAgentEntry } from '../presentation/install-entry.mjs';

export function planInstall({ selectors, target = DEFAULT_TARGET, scope = 'project', projectDir = process.cwd(), featuredOnly = false, env, userHome }) {
  const { packs, components } = loadCatalogData();
  const packMap = new Map(packs.map(pack => [pack.id, pack]));
  const compMap = new Map(components.map(comp => [comp.id, comp]));
  const selectedIds = new Set();

  for (const raw of selectors) {
    const id = String(raw || '').trim();
    if (!id) continue;
    if (id === 'all') {
      for (const comp of components) {
        if (!featuredOnly || comp.featured) selectedIds.add(comp.id);
      }
      continue;
    }
    if (packMap.has(id)) {
      const pack = packMap.get(id);
      const list = featuredOnly ? pack.featured : pack.components;
      for (const compId of list) selectedIds.add(compId);
      continue;
    }
    if (compMap.has(id)) {
      selectedIds.add(id);
      continue;
    }
    throw new Error(`Unknown pack or component "${id}". Run "kim-service packs" or "kim-service list" to browse.`);
  }

  if (!selectedIds.size) throw new Error('Specify at least one pack or component ID.');
  const paths = resolveTargetPaths({ target, scope, projectDir, env, userHome });
  const operations = [];

  for (const id of selectedIds) {
    const comp = compMap.get(id);
    const srcRoot = fileURLToPath(new URL('../../' + comp.path, import.meta.url));
    const mode = comp.kind === 'agent'
      ? ({ 'skill-bundle': 'agent-as-skill', markdown: 'markdown-agent', 'codex-toml': 'codex-agent' })[paths.agentFormat]
      : comp.kind === 'skill' ? 'skill-dir' : 'support-bundle';
    const operation = { componentId: id, kind: comp.kind, targetVersion: comp.version, mode, sourceDir: srcRoot };
    if (mode === 'codex-agent' || mode === 'markdown-agent') {
      operation.bundlePath = path.join(paths.bundleDir, id);
      operation.destinationPath = path.join(paths.agentsDir, id + (mode === 'codex-agent' ? '.toml' : '.md'));
    } else {
      operation.destinationPath = mode === 'support-bundle'
        ? path.join(paths.bundleDir, comp.kind + 's', id) : path.join(paths.skillsDir, id);
    }
    operations.push(operation);
  }

  return { target, scope, targetRoot: paths.root, count: operations.length, operations };
}

function* sourceFiles(source, destination) {
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const file = path.join(source, entry.name);
    const target = path.join(destination, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(file, target);
    else if (entry.isFile()) yield { target, source: file };
    else throw new Error('Expected a regular source file or directory: ' + file);
  }
}

function* installationFiles(plan, op) {
  yield* sourceFiles(op.sourceDir, op.bundlePath ?? op.destinationPath);
  if (op.kind !== 'agent') return;
  const agent = fs.readFileSync(path.join(op.sourceDir, 'AGENT.md'), 'utf8');
  const target = op.mode === 'agent-as-skill' ? path.join(op.destinationPath, 'SKILL.md') : op.destinationPath;
  yield { target, content: Buffer.from(renderAgentEntry(agent, op, plan)) };
}

// A size mismatch already proves drift. Bound any extra read for optional metadata.
const MAX_VERSION_MANIFEST_BYTES = 1024 * 1024;

function declaredVersion(bytes, op) {
  if (!bytes) return null;
  let contract;
  try {
    contract = JSON.parse(bytes.toString('utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  return contract?.id === op.componentId && contract.componentType === op.kind && isComponentVersion(contract.componentVersion)
    ? contract.componentVersion : null;
}

function inspectInstall(plan, { compareVersions = false } = {}) {
  const changes = [];
  const conflicts = [];
  const differences = [];
  let checkedFiles = 0;
  // Check all destinations before writing the first component of a multi-selection.
  const directories = new Set();
  for (const op of plan.operations) {
    const { componentId, targetVersion } = op;
    const manifest = path.join(op.sourceDir, 'capability.json');
    let installedVersion = targetVersion;
    let missingFiles = 0;
    let changedFiles = 0;
    for (const file of installationFiles(plan, op)) {
      checkedFiles++;
      for (let dir = path.dirname(file.target); !directories.has(dir); dir = path.dirname(dir)) {
        const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
        if (stat && !stat.isDirectory()) throw new Error('Invalid install directory (file, link or junction): ' + dir);
        directories.add(dir);
        if (dir === plan.targetRoot || dir === path.dirname(dir)) break;
      }
      const stat = fs.lstatSync(file.target, { throwIfNoEntry: false });
      const checkVersion = compareVersions && file.source === manifest;
      let installed;
      if (stat) {
        if (!stat.isFile() || stat.nlink !== 1) throw new Error('Refusing linked or non-file destination: ' + file.target);
        const content = file.content ?? fs.readFileSync(file.source);
        if (stat.size === content.length || (checkVersion && stat.size <= MAX_VERSION_MANIFEST_BYTES)) {
          installed = fs.readFileSync(file.target);
          if (installed.equals(content)) continue;
        }
        conflicts.push(file.target);
        changedFiles++;
      } else {
        missingFiles++;
      }
      if (checkVersion) installedVersion = declaredVersion(installed, op);
      changes.push({ ...file, replace: Boolean(stat) });
    }
    if (compareVersions && (missingFiles || changedFiles)) {
      differences.push({ componentId, installedVersion, targetVersion, missingFiles, changedFiles });
    }
  }
  return { changes, conflicts, checkedFiles, differences };
}

export function verifyInstall(options) {
  const plan = planInstall(options);
  const { target, scope, count, targetRoot } = plan;
  const { checkedFiles, changes, conflicts, differences } = inspectInstall(plan, { compareVersions: true });
  const missing = changes.filter(file => !file.replace).map(file => file.target);
  return { target, scope, count, targetRoot, checkedFiles, missing, changed: conflicts, differences, ok: changes.length === 0 };
}

export function executeInstall(options) {
  const plan = planInstall(options);
  const { changes, conflicts } = inspectInstall(plan);
  const result = { ...plan, conflicts, changedFiles: changes.length, applied: !options.dryRun };
  if (options.dryRun) return result;
  if (conflicts.length && !options.force) {
    throw new Error('Existing files differ. Back up your edits and use --force to replace them:\n' + conflicts.join('\n'));
  }
  for (const { target, source, content, replace } of changes) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (source) fs.copyFileSync(source, target, replace ? 0 : fs.constants.COPYFILE_EXCL);
    else fs.writeFileSync(target, content, { flag: replace ? 'w' : 'wx' });
  }
  return result;
}
