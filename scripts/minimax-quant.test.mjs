import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runCli } from '../bin/kim-service.mjs';
import { loadCatalogData } from '../src/data/install-catalog.mjs';

function cli(t) {
  const log = t.mock.method(console, 'log', () => {});
  return (...args) => {
    assert.equal(runCli([...args, '--json']), 0);
    return JSON.parse(log.mock.calls.at(-1).arguments[0]);
  };
}

test('MiniMax Quant is a single directly usable skill with the full reference set', t => {
  const run = cli(t);
  const { packs, capabilities } = loadCatalogData();
  const finance = packs.find(pack => pack.id === 'commerce-finance');
  assert.ok(finance.components.includes('minimax-quant'));
  assert.ok(finance.components.includes('a-share-review'));
  const [research] = capabilities.filter(item => item.componentId === 'minimax-quant');
  assert.equal(research.componentType, 'skill');
  const goal = '帮我做一轮A股收盘复盘';
  const draft = run('use', 'minimax-quant', '--goal', goal);
  assert.equal(draft.id, research.id);
  assert.ok(draft.request.includes(goal));
  assert.match(draft.request, /skills\/minimax-quant\/SKILL\.md/);
  assert.match(run('use', 'a-share-review').request, /skills\/a-share-review\/SKILL\.md/);
  const method = readFileSync(new URL('../skills/minimax-quant/SKILL.md', import.meta.url), 'utf8');
  assert.match(method, /^name: minimax-quant$/m);
  assert.equal(method.match(/^### \d+\. /gm)?.length, 9);
  for (const file of ['references/data-discipline.md', 'references/dashboard-spec.md',
    'references/trigger-and-eval.md', 'references/sizing-and-backtest.md',
    'scripts/position_sizing.py', 'scripts/check_dashboard.py']) {
    assert.ok(method.includes(file), file);
    assert.ok(readFileSync(new URL('../skills/minimax-quant/' + file, import.meta.url)).length > 0, file);
  }
});
