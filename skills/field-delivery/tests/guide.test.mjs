import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { readJson } from '../scripts/runtime.mjs';
import { brief } from '../scripts/brief.mjs';
import { selectFieldProfile } from '../scripts/industry.mjs';
import { renderGuide } from '../scripts/guide.mjs';

const policy = readJson(new URL('../policy.json', import.meta.url));
const aliases = readJson(new URL('../industry-aliases.json', import.meta.url));
const html = renderGuide();
const script = html.match(/<script>([\s\S]*?)<\/script>/u)[1];
const data = html.match(/<script type="application\/json" id="examples">([\s\S]*?)<\/script>/u)[1];
const cli = (...args) => spawnSync(process.execPath, args, {
  cwd: new URL('../..', import.meta.url), encoding: 'utf8', timeout: 15000,
});

test('guide exports a standalone page from another directory and stays quiet on import', () => {
  const file = new URL('../scripts/guide.mjs', import.meta.url);
  const exported = cli(fileURLToPath(file));
  assert.equal(exported.status, 0, exported.stderr);
  assert.equal(exported.stdout, html + '\n');
  const imported = cli('--input-type=module', '--eval', 'await import(' + JSON.stringify(file.href) + ')');
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stdout + imported.stderr, '');
  const rejected = cli(fileURLToPath(file), 'PRIVATE-SEARCH');
  assert.equal(rejected.status, 1);
  assert.equal(rejected.stdout, '');
  assert.match(rejected.stderr, /node scripts\/guide\.mjs/u);
  assert.doesNotMatch(rejected.stderr, /PRIVATE-SEARCH/u);
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes("script-src 'sha256-" + createHash('sha256').update(script).digest('base64') + "'"));
  assert.doesNotMatch(html, /<iframe|<form|<link|\ssrc=|href="(?!#)|\bfetch\(|localStorage|sessionStorage|innerHTML|@import/iu);
  assert.doesNotMatch(data, /[<>&]/u);
  assert.match(html, /prefers-color-scheme:\s*dark/u);
  assert.match(html, /@media print/u);
  assert.match(html, /@media [^{]*max-width/u);
});

test('every industry and workflow uses the same profile, boundary and checklist as the CLI', () => {
  const { cards, lines } = JSON.parse(data);
  assert.equal(cards.length, policy.profiles.length);
  const goals = ['现场走查', ...policy.workflows.map(w => w.title)];
  assert.equal(html.match(/<option\b/gu).length, goals.length);
  for (const workflow of policy.workflows) assert.ok(html.includes('>' + workflow.title + '</option>'));
  for (const [i, industry] of policy.profiles.entries()) {
    assert.equal(cards[i].length, goals.length);
    for (const [j, goal] of goals.entries()) {
      const { profile, workflowsFound } = selectFieldProfile(policy, goal, industry.id);
      if (j) assert.deepEqual(workflowsFound, [goal]);
      const { walkthrough, fields, exception, outcome, guardrail } = profile;
      assert.deepEqual(cards[i][j].values, [walkthrough, fields, exception, outcome, guardrail]);
      const md = cards[i][j].markdown.map(n => lines[n]).join('\n');
      assert.equal(md, brief([goal, '--industry', industry.id]));
      assert.ok(md.includes(industry.boundary));
      assert.doesNotMatch(md, /已验收|已授权|\[x\]|planSha256/u);
    }
  }
  const stages = html.split('<section id="stages">')[1].split('</section>')[0];
  assert.equal(stages.match(/<details>/gu).length, policy.stages.length);
  for (const stage of policy.stages) {
    for (const item of stage.checks) assert.ok(stages.includes(item.action));
  }
});

// Exercise the exported page's own handlers without a browser or filesystem writes.
test('local filtering, workflow changes, print and download stay scoped to the open case', async () => {
  function element(extra = {}) {
    return { open: false, textContent: '', addEventListener(type, fn) { this[type] = fn; }, ...extra };
  }
  const query = element({ value: '' }), workflow = element({ selectedIndex: 0 }), empty = element();
  const sections = policy.stages.map(() => element());
  const items = [...html.matchAll(/<details name="industry" id="([^"]+)" data-terms="([^"]+)">/gu)].map(([, id, terms]) => {
    const button = element(), values = Array.from({ length: 5 }, () => element());
    return element({ id, dataset: { terms }, button, values,
      querySelector: () => button, querySelectorAll: () => values });
  });
  assert.equal(items.length, policy.profiles.length);
  const general = items.find(item => item.id === 'general');
  const controls = { '#query': query, '#workflow': workflow, '#empty': empty, '#general': general,
    '#examples': { textContent: data }, '#count': element(), '.search': element() };
  const document = { querySelector: key => controls[key],
    querySelectorAll: key => key === '#profiles details' ? items : sections,
    createElement: () => ({ click() { download = this.download; } }) };
  let blob, download;
  const window = element();
  runInNewContext(script, { document, window, Blob, setTimeout: fn => fn(),
    URL: { createObjectURL(value) { blob = value; return 'blob:local'; }, revokeObjectURL() {} } });
  for (const item of items) {
    for (const alias of aliases[item.id] ?? []) {
      query.value = alias.toUpperCase();
      query.input();
      assert.equal(item.hidden, false, alias);
    }
  }
  query.value = '医院';
  query.input();
  const selected = items.find(item => item.id === 'healthcare');
  assert.deepEqual(items.filter(item => item.open), [selected]);
  workflow.selectedIndex = policy.workflows.findIndex(w => w.id === 'inventory') + 1;
  workflow.change();
  const goal = policy.workflows[workflow.selectedIndex - 1].title;
  const profile = selectFieldProfile(policy, goal, selected.id).profile;
  assert.equal(selected.values[1].textContent, profile.fields);
  assert.equal(selected.values[2].textContent, profile.exception);
  selected.button.click();
  assert.match(download, /\.md$/u);
  assert.equal(await blob.text(), brief([goal, '--industry', selected.id]));
  query.value = 'PRIVATE-UNKNOWN';
  query.input();
  assert.equal(empty.hidden, false);
  assert.deepEqual(items.filter(item => !item.hidden || item.open), [general]);
  general.button.click();
  assert.equal(await blob.text(), brief([goal, '--industry', general.id]));
  assert.ok(!download.includes(query.value));
  workflow.selectedIndex = 0;
  workflow.change();
  assert.equal(general.values[0].textContent, policy.profiles.find(p => p.id === 'general').walkthrough);
  sections[0].open = true;
  window.beforeprint();
  assert.ok(sections.every(stage => stage.open));
  window.afterprint();
  assert.deepEqual(sections.filter(stage => stage.open), [sections[0]]);
});
