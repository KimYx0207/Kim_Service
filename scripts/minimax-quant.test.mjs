import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runCli } from '../bin/kim-service.mjs';
import { loadCatalogData } from '../src/data/install-catalog.mjs';
import { skillRequest } from '../src/application/skill-discovery.mjs';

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
  assert.match(draft.request, /skills\/minimax-quant\/README\.md/);
  assert.doesNotMatch(draft.request, /（question）.*填写/);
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

test('a stated task can draft a request without knowing the skill ID', t => {
  const run = cli(t);
  for (const goal of ['做一轮收盘复盘', '帮我做一轮A股收盘复盘', '更新 A 股看板', '模拟仓位', '板块强弱分组',
    '帮我算仓位', '请帮我算仓位', '帮我做A股复盘', '请帮我做一轮 A 股收盘复盘。']) {
    const draft = run('use', '--goal', goal);
    assert.equal(draft.id, 'minimax-quant');
    assert.ok(draft.request.includes(goal));
  }
  assert.equal(run('use', '--goal', 'JSON 复盘').id, 'a-share-review-deliver');
  for (const goal of ['美股收盘复盘', '更新项目看板', '不要做收盘复盘', '，；']) {
    assert.throws(() => run('use', '--goal', goal), /No matching skill/);
  }
});

test('matching uses the source declarations and multiple valid choices never auto-select', () => {
  const { capabilities } = loadCatalogData();
  const base = capabilities.find(c => c.componentId === 'minimax-quant');
  const sample = { ...base, componentId: 'sample', id: 'sample-review', useWhen: ['处理「对照原始材料」。'] };
  const other = { ...sample, id: 'sample-report' };
  const goal = '请帮我对照原始材料';
  assert.equal(skillRequest([sample], undefined, { goal }).id, sample.id);
  assert.throws(() => skillRequest([sample, other], undefined, { goal }), /sample-review.*sample-report/);
  assert.throws(() => skillRequest([sample], 'unknown', { goal }), /Unknown skill/);
});
