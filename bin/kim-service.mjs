#!/usr/bin/env node

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { SUPPORTED_TARGETS, DEFAULT_TARGET } from '../src/data/install-targets.mjs';
import { loadCatalogData } from '../src/data/install-catalog.mjs';
import { createTaskBrowser } from '../src/application/task-browser/model.mjs';
import { readBrowserConfig } from '../src/data/task-browser.mjs';
import { executeInstall, verifyInstall } from '../src/application/install.mjs';
import { describeComponent, skillRequest } from '../src/application/skill-discovery.mjs';
import { renderComponentPreview } from '../src/presentation/component-preview.mjs';

export { loadCatalogData, executeInstall };
export { planInstall } from '../src/application/install.mjs';

function parseCliArgs(args) {
  const { positionals, values } = parseArgs({
    args, allowPositionals: true,
    options: {
      'dry-run': { type: 'boolean' }, force: { type: 'boolean' }, json: { type: 'boolean' },
      featured: { type: 'boolean' }, global: { type: 'boolean', short: 'g' }, help: { type: 'boolean', short: 'h' },
      target: { type: 'string', short: 't' }, dir: { type: 'string', short: 'C' }, scope: { type: 'string' },
      pack: { type: 'string' }, kind: { type: 'string' }, search: { type: 'string', short: 'q' },
      goal: { type: 'string' }, lang: { type: 'string' }
    }
  });
  const command = positionals[0];
  for (const [name, value] of Object.entries(values)) {
    if (typeof value === 'string' && !value.trim()) throw new Error('Missing value for --' + name);
    if (['goal', 'lang'].includes(name) && command !== 'use') throw new Error('--' + name + ' requires use');
    if (['use', 'preview'].includes(command) && !['goal', 'lang', 'json', 'help'].includes(name)) {
      throw new Error('--' + name + ' is not supported by ' + command);
    }
    if (command === 'verify-install' && ['force', 'dry-run'].includes(name)) {
      throw new Error('verify-install is read-only and does not support --' + name);
    }
    if (['install', 'add', 'verify-install'].includes(command) && ['pack', 'kind', 'search'].includes(name)) {
      throw new Error('--' + name + ' is a list filter. Install by pack or component ID.');
    }
  }
  if (values.global && values.scope && values.scope !== 'global') throw new Error('--global conflicts with --scope');
  return { positionals, flags: {
    ...values, target: values.target ?? DEFAULT_TARGET, scope: values.global ? 'global' : values.scope ?? 'project',
    projectDir: values.dir ?? process.cwd(), search: values.search ?? '', featuredOnly: values.featured, dryRun: values['dry-run']
  } };
}

function printHelp() {
  const npx = 'npx ' + readBrowserConfig().installer.source;
  console.log([
    'Kim Service CLI — Curated AI Agent & Skill Packs',
    '',
    'Usage:',
    '  ' + npx + ' packs',
    '  ' + npx + ' list [--pack <pack-id>] [--kind agent|skill|hook|tool] [--search <keyword>]',
    '  ' + npx + ' info <pack-or-component-id>',
    '  ' + npx + ' preview <component-id> [--json]',
    '  ' + npx + ' use <skill-or-workflow-id> [--goal <text>] [--lang zh-CN|en] [--json]  (print a request for a cloned repository)',
    '  ' + npx + ' use --goal <declared task phrase> [--lang zh-CN|en] [--json]  (draft only on a unique match)',
    '  ' + npx + ' verify-install <pack-or-component...> [--target <client>] [--dir <path>] [--scope project|global] [--featured] [--json]',
    '  ' + npx + ' install <pack-or-component...> [--target ' + SUPPORTED_TARGETS.join('|') + '] [--scope project|global] [--featured] [--dir <path>] [--dry-run] [--force]',
    '',
    'Examples:',
    '  ' + npx + ' install engineering --target claude --featured',
    '  ' + npx + ' install creator-growth --target antigravity --global',
    '  ' + npx + ' install financial-modeler api-contract-review --target codex'
  ].join('\n'));
}

export function runCli(argv = process.argv.slice(2), options = {}) {
  const { positionals, flags } = parseCliArgs(argv);
  const command = positionals[0] || 'help';
  if (flags.help || command === 'help') {
    printHelp();
    return 0;
  }

  if (command === 'install' || command === 'add' || command === 'verify-install') {
    const selectors = positionals.slice(1);
    const verify = command === 'verify-install';
    const result = (verify ? verifyInstall : executeInstall)({
      selectors,
      target: flags.target,
      scope: flags.scope,
      projectDir: flags.projectDir,
      featuredOnly: flags.featuredOnly,
      dryRun: flags.dryRun,
      force: flags.force,
      env: options.env ?? process.env,
      userHome: options.userHome
    });
    if (verify) {
      if (flags.json) console.log(JSON.stringify(result, null, 2));
      else {
        console.log(`${result.target} (${result.scope}): ${result.checkedFiles} files checked, ${result.missing.length} missing, ${result.changed.length} changed.`);
        for (const diff of result.differences) {
          const installed = diff.installedVersion ?? 'unknown';
          console.log(`  ${diff.componentId} · installed ${installed} · source ${diff.targetVersion} · missing ${diff.missingFiles} · changed ${diff.changedFiles}`);
        }
        for (const file of result.missing) console.log('  Missing: ' + file);
        for (const file of result.changed) console.log('  Changed: ' + file);
      }
      return result.ok ? 0 : 2;
    }
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
      return 0;
    }
    console.log(`${result.applied ? 'Installed' : 'Dry-run preview:'} ${result.count} component(s) for ${result.target} (${result.scope} scope):`);
    console.log('  Files to write: ' + result.changedFiles + ' · Replacements: ' + result.conflicts.length);
    for (const file of result.conflicts) console.log('  ! ' + file);
    for (const op of result.operations) {
      console.log(`  - [${op.kind}] ${op.componentId} -> ${op.destinationPath}`);
    }
    return 0;
  }

  const { packs, components, capabilities } = loadCatalogData();

  if (command === 'packs') {
    if (flags.json) {
      console.log(JSON.stringify(packs, null, 2));
      return 0;
    }
    const npx = 'npx ' + readBrowserConfig().installer.source;
    console.log('Curated Domain Packs (' + packs.length + ' packs · ' + components.length + ' components):\n');
    for (const pack of packs) {
      console.log(`  ${pack.id.padEnd(18)} ${pack.title['zh-CN']} (${pack.components.length} items, ${pack.featured.length} featured)`);
      console.log(`  ${''.padEnd(18)} ${pack.tagline['zh-CN']}`);
      console.log(`  ${''.padEnd(18)} Install: ${npx} install ${pack.id} --featured\n`);
    }
    return 0;
  }

  if (command === 'list') {
    const query = flags.search.trim().normalize('NFKC').toLowerCase();
    const searchPackId = /[a-z0-9]/u.test(query);
    const matches = query && new Set(createTaskBrowser(readBrowserConfig())
      .filterCapabilities(capabilities, query).map(item => item.componentId));
    const filtered = components.filter(item => {
      if (flags.pack && item.packId !== flags.pack) return false;
      if (flags.kind && item.kind !== flags.kind) return false;
      if (flags.featuredOnly && !item.featured) return false;
      if (query && !matches.has(item.id) && !(searchPackId && item.packId?.includes(query))) return false;
      return true;
    });
    if (flags.json) {
      console.log(JSON.stringify(filtered, null, 2));
      return 0;
    }
    console.log(`Components (${filtered.length} / ${components.length}):\n`);
    for (const item of filtered) {
      const star = item.featured ? '★' : ' ';
      const extras = [item.hasScripts ? 'scripts' : '', item.hasExamples ? 'examples' : ''].filter(Boolean).join('+');
      const badge = extras ? ` [${extras}]` : '';
      console.log(` ${star} [${item.kind.padEnd(5)}] ${item.id.padEnd(36)} (${item.packId})${badge}`);
      if (item.summary) console.log(`           ${item.summary}`);
    }
    return 0;
  }

  if (command === 'use') {
    if (positionals.length > 2 || (!positionals[1] && !flags.goal)) {
      throw new Error('Usage: kim-service use <skill-or-workflow-id> or kim-service use --goal <declared task phrase>');
    }
    const result = skillRequest(capabilities, positionals[1], flags);
    console.log(flags.json ? JSON.stringify(result, null, 2) : result.request);
    return 0;
  }

  if (command === 'info' || command === 'preview') {
    const preview = command === 'preview';
    if (preview && positionals.length !== 2) throw new Error('Usage: kim-service preview <component-id>');
    const id = positionals[1];
    if (!id) throw new Error('Usage: kim-service info <pack-or-component-id>');
    const pack = packs.find(item => item.id === id);
    if (pack) {
      if (preview) throw new Error(`Preview one component at a time. List the pack with "kim-service info ${id}".`);
      console.log(JSON.stringify(pack, null, 2));
      return 0;
    }
    const comp = components.find(item => item.id === id);
    if (!comp) throw new Error(`Unknown pack or component: ${id}`);
    const view = describeComponent(comp, capabilities, preview);
    console.log(preview && !flags.json ? renderComponentPreview(view) : JSON.stringify(view, null, 2));
    return 0;
  }

  throw new Error(`Unknown command "${command}". Run "kim-service --help" for usage.`);
}

const entry = process.argv[1];
const isMain = entry && entry !== '-' && fs.realpathSync(entry) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    process.exitCode = runCli();
  } catch (error) {
    console.error('Error: ' + error.message);
    process.exitCode = 1;
  }
}
