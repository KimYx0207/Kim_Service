import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPacksConfig } from './task-browser.mjs';
import { listComponentFiles } from './capability-catalog.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relativePath), 'utf8'));
}

export function readComponentPreview(component) {
  const root = path.join(ROOT, component.path);
  const files = listComponentFiles(root);
  const document = ({ skill: 'SKILL.md', agent: 'AGENT.md' })[component.kind] ?? 'README.md';
  if (!files.includes(document)) throw new Error(`Missing ${component.path}/${document}`);
  const instructions = fs.readFileSync(path.join(root, document), 'utf8');
  return { document, instructions, files };
}

export function loadCatalogData() {
  const catalog = readJson('catalog.json');
  const { packs, componentExtras } = readPacksConfig(ROOT, catalog.components.map(item => item.id));
  const capabilitiesIndex = readJson('generated/capabilities.json');
  const summaries = new Map();
  for (const cap of capabilitiesIndex.capabilities) {
    if (!summaries.has(cap.componentId)) summaries.set(cap.componentId, cap.summary);
  }
  const components = catalog.components.map(item => {
    return {
      ...item,
      ...componentExtras[item.id],
      summary: summaries.get(item.id) ?? '',
      hasScripts: fs.existsSync(path.join(ROOT, item.path, 'scripts')),
      hasExamples: ['examples', 'example.json'].some(entry => fs.existsSync(path.join(ROOT, item.path, entry)))
    };
  });
  return { catalog, packs, components, capabilities: capabilitiesIndex.capabilities };
}
