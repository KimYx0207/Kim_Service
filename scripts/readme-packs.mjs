import fs from 'node:fs';
import { loadCatalogData } from '../src/data/install-catalog.mjs';
import { writeOutputAtomically } from '../src/data/capability-catalog.mjs';
import { fileURLToPath } from 'node:url';

const { packs, components } = loadCatalogData();
const { capabilityCount } = JSON.parse(fs.readFileSync(new URL('../generated/capabilities.json', import.meta.url)));
const count = kind => components.filter(component => component.kind === kind).length;

// Keep editorial introductions and example links, deriving the labels and numbers from the catalog.
for (const [file, locale] of [['README.md', 'zh-CN'], ['README_EN.md', 'en']]) {
  const zh = locale === 'zh-CN';
  const path = fileURLToPath(new URL('../' + file, import.meta.url));
  const text = fs.readFileSync(path, 'utf8');
  const rows = text.split('\n');
  for (const pack of packs) {
    const key = '| **`' + pack.id + '`**<br>';
    const index = rows.findIndex(row => row.startsWith(key));
    if (index < 0) throw new Error('Missing ' + pack.id + ' examples in ' + file);
    const columns = rows[index].split('|');
    columns[1] = key.slice(1) + pack.title[locale] + ' ';
    columns[3] = ' ' + pack.components.length + (zh ? ' 个<br>（' : ' pkgs<br>(') +
      pack.featured.length + (zh ? ' 精选） ' : ' featured) ');
    rows[index] = columns.join('|');
  }

  const next = rows.join('\n')
    .replace(/\d+ 个组件 · \d+ 项可检索能力/, components.length + ' 个组件 · ' + capabilityCount + ' 项可检索能力')
    .replace(/\d+ Packages · \d+ Searchable Capabilities/, components.length + ' Packages · ' + capabilityCount + ' Searchable Capabilities')
    .replace(/\d+(?= 个专业 Agent| specialist Agents)/, count('agent'))
    .replace(/\d+(?= 个工作流 Skill| workflow Skills)/, count('skill'))
    .replace(/\d+(?= 个 Hook| Hooks)/, count('hook'))
    .replace(/\d+(?= 个工程 Tool| engineering Tools)/, count('tool'));
  if (text !== next) writeOutputAtomically(path, next);
}
