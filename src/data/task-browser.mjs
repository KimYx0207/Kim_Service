import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCapabilityIndex } from './capability-catalog.mjs';
import { validateAgentTaxonomy } from './agent-taxonomy.mjs';
import { DEFAULT_TARGET, SUPPORTED_TARGETS } from './install-targets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EXAMPLE_FILES = ['example.json', 'examples/example-input.md', 'examples/example-output.md', 'docs/examples.md', 'assets/case-study.md'];

function regularFile(root, relative, { optional = false } = {}) {
  if (typeof relative !== 'string' || /[\\:#?\u0000-\u001f]/u.test(relative) ||
      relative.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error(`Invalid task-browser file reference: ${relative}`);
  }
  let current = root;
  for (const [index, part] of relative.split('/').entries()) {
    current = path.join(current, part);
    if (!fs.existsSync(current) && optional) return null;
    const stat = fs.lstatSync(current);
    const last = index === relative.split('/').length - 1;
    if (stat.isSymbolicLink() || (last ? !stat.isFile() : !stat.isDirectory())) {
      throw new Error(`Task-browser source must be a regular file: ${relative}`);
    }
  }
  return current;
}

export function readBrowserConfig(root = ROOT) {
  const readConfig = relative => JSON.parse(fs.readFileSync(
    regularFile(fs.existsSync(path.join(root, relative)) ? root : ROOT, relative), 'utf8'));
  const ui = readConfig('config/task-browser.json');
  if (ui.schemaVersion !== 1 || !Array.isArray(ui.hosts) || !ui.hosts.length ||
      !Array.isArray(ui.synonyms) || !Array.isArray(ui.typeOrder) ||
      !Array.isArray(ui.commonFields) || !Array.isArray(ui.suggestions) ||
      !ui.typeNames || !ui.fieldNames || !ui.repository?.ref ||
      typeof ui.drafts?.storageKeyPrefix !== 'string' || !ui.drafts.storageKeyPrefix ||
      ['inlineGoalBytes','inlineMaterialBytes','maxDraftBytes'].some(key =>
        !Number.isSafeInteger(ui.contentPolicy?.[key]) || ui.contentPolicy[key] < 1) ||
      ui.contentPolicy.inlineGoalBytes > ui.contentPolicy.maxDraftBytes ||
      ui.contentPolicy.inlineMaterialBytes > ui.contentPolicy.maxDraftBytes) throw new Error('Invalid task-browser configuration');
  const manifest = readConfig('package.json');
  const repository = manifest.repository?.url;
  const github = typeof repository === 'string' && repository.match(/^https:\/\/github\.com\/([a-z0-9_-]+\/[a-z0-9_.-]+?)(?:\.git)?$/iu);
  if (!github) throw new Error('Expected a GitHub HTTPS repository in package.json');
  const homepage = new URL(manifest.homepage);
  if (homepage.protocol !== 'https:' || homepage.username || homepage.password || homepage.search || homepage.hash) {
    throw new Error('Task-browser homepage must use HTTPS without credentials or queries');
  }
  ui.repository.url = repository.replace(/\.git$/iu, '');
  ui.repository.publishedUrl = manifest.homepage;
  const ids = new Set();
  for (const host of ui.hosts) {
    if (!/^[a-z0-9-]+$/u.test(host.id) || ids.has(host.id) || !host.label || typeof host.prefix !== 'string') {
      throw new Error('Task-browser hosts must have unique IDs, labels and request prefixes');
    }
    ids.add(host.id);
  }
  const languagePack = readConfig('config/task-browser-locales.json');
  const translations = readConfig('config/task-browser-capabilities.en.json');
  if (languagePack.schemaVersion !== 1 || languagePack.defaultLocale !== 'zh-CN' ||
      !languagePack.locales?.['zh-CN']?.messages || !languagePack.locales?.en?.messages ||
      translations.schemaVersion !== 1 || translations.locale !== 'en' ||
      !translations.capabilities || typeof translations.capabilities !== 'object') {
    throw new Error('Invalid task-browser localization configuration');
  }
  const sourceKeys = Object.keys(languagePack.locales['zh-CN'].messages).sort();
  if (JSON.stringify(sourceKeys) !== JSON.stringify(Object.keys(languagePack.locales.en.messages).sort()) ||
      Object.values(languagePack.locales).some(locale => Object.values(locale.messages).some(value => typeof value !== 'string'))) {
    throw new Error('Task-browser languages must contain the same UI message keys');
  }
  if (SUPPORTED_TARGETS.some(id => !ids.has(id) && !languagePack.installTargetLabels?.[id])) {
    throw new Error('All installation targets need a display label');
  }
  return { ...ui, defaultLocale: languagePack.defaultLocale,
    installer: { source: 'github:' + github[1], targets: SUPPORTED_TARGETS, defaultTarget: DEFAULT_TARGET,
      labels: languagePack.installTargetLabels },
    locales: languagePack.locales, capabilityTranslations: translations.capabilities };
}

export function readShowcases(root, capabilities) {
  const filename = regularFile(root, 'samples/index.json', { optional: true });
  if (!filename) return [];
  const manifest = JSON.parse(fs.readFileSync(filename, 'utf8'));
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.samples)) throw new Error('Invalid showcase index');
  const ids = new Set();
  return manifest.samples.map((sample) => {
    const capability = capabilities.find((item) => item.id === sample.capabilityId);
    if (!/^[a-z0-9-]+$/u.test(sample.id) || ids.has(sample.id) || !sample.title || !sample.description ||
        !capability || typeof sample.entrypoint !== 'string' || !sample.entrypoint.startsWith(capability.componentPath + '/') ||
        !sample.entrypoint.endsWith('.html') || !Array.isArray(sample.inputs) || !Array.isArray(sample.outputs) ||
        typeof sample.exampleData !== 'boolean') throw new Error(`Invalid showcase: ${sample.id}`);
    regularFile(root, sample.entrypoint);
    ids.add(sample.id);
    return { ...sample, componentPath: capability.componentPath };
  });
}

/** Repository declarations remain the only capability source; the page is a view. */
export function readPacksConfig(root = ROOT, componentIds = []) {
  const packsFile = regularFile(root, 'config/packs.json', { optional: true });
  if (!packsFile) return { packs: [], componentExtras: {} };
  const raw = JSON.parse(fs.readFileSync(packsFile, 'utf8'));
  if (raw.schemaVersion !== 1 || !Array.isArray(raw.packs)) throw new Error('Invalid packs configuration');
  const knownIds = new Set(componentIds);
  const packIds = new Set();
  const componentExtras = {};
  for (const pack of raw.packs) {
    if (!/^[a-z0-9-]+$/u.test(pack.id) || packIds.has(pack.id) || typeof pack.icon !== 'string' ||
        !pack.title?.['zh-CN'] || !pack.title?.en || !pack.tagline?.['zh-CN'] || !pack.tagline?.en ||
        !Array.isArray(pack.components) || !Array.isArray(pack.featured)) {
      throw new Error(`Invalid pack definition: ${pack?.id}`);
    }
    packIds.add(pack.id);
    const featuredSet = new Set(pack.featured);
    if (featuredSet.size !== pack.featured.length || pack.featured.some(id => !pack.components.includes(id))) {
      throw new Error('Invalid featured selection in pack: ' + pack.id);
    }
    for (const componentId of pack.components) {
      if (Object.hasOwn(componentExtras, componentId)) throw new Error('Duplicate pack component: ' + componentId);
      if (knownIds.size && !knownIds.has(componentId)) {
        throw new Error(`Pack ${pack.id} references unknown component: ${componentId}`);
      }
      componentExtras[componentId] = {
        packId: pack.id,
        featured: featuredSet.has(componentId)
      };
    }
  }
  return { packs: raw.packs, componentExtras };
}

export function buildStartPageData(root = ROOT) {
  const index = buildCapabilityIndex(root);
  const agentIds = index.components.filter(component => component.componentType === 'agent').map(component => component.id);
  const taxonomyFile = regularFile(root, 'config/agent-taxonomy.json', { optional: true });
  const taxonomy = validateAgentTaxonomy(taxonomyFile ? JSON.parse(fs.readFileSync(taxonomyFile, 'utf8'))
    : { schemaVersion: 1, groups: [] }, agentIds);
  const { packs, componentExtras } = readPacksConfig(root, index.components.map(component => component.id));
  for (const component of index.components) {
    const scriptsDir = path.join(root, component.path, 'scripts');
    const hasScripts = fs.existsSync(scriptsDir) && !fs.lstatSync(scriptsDir).isSymbolicLink() && fs.lstatSync(scriptsDir).isDirectory();
    componentExtras[component.id] = {
      ...(componentExtras[component.id] || { packId: '', featured: false }),
      hasScripts
    };
  }
  const classification = new Map(taxonomy.groups.flatMap(group => group.roles.map(role => [role.componentId,
    { groupId: group.id, groupTitle: group.title, roleTitle: role.title }])));
  const capabilities = index.capabilities.map((capability) => {
    const base = capability.componentPath;
    const readme = `${base}/README.md`;
    return {
      ...capability,
      ...(classification.has(capability.componentId) ? { classification: classification.get(capability.componentId) } : {}),
      readme: regularFile(root, readme, { optional: true }) ? readme : null,
      examples: EXAMPLE_FILES.map((file) => `${base}/${file}`).filter((file) => regularFile(root, file, { optional: true }))
    };
  });
  return { componentCount: index.componentCount, capabilityCount: index.capabilityCount,
    ui: { ...readBrowserConfig(root), agentTaxonomy: taxonomy, packs, componentExtras },
    showcases: readShowcases(root, capabilities), capabilities };
}
