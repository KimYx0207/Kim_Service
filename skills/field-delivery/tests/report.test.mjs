import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { renderReport } from '../scripts/report.mjs';
import { run } from '../scripts/run.mjs';
import { readJson } from '../scripts/runtime.mjs';

const example = () => readJson(new URL('../examples/input.json', import.meta.url));
const cli = (args, input) => spawnSync(process.execPath,
  [fileURLToPath(new URL('../scripts/report.mjs', import.meta.url)), ...args],
  { input, encoding: 'utf8', timeout: 15000 });

test('the offline handout surfaces the next action, sample faults and both periods without exposing rows', () => {
  const input = example();
  const receipt = run(input);
  const html = renderReport(receipt);
  assert.equal(receipt.result.state, 'hold');
  assert.match(html, /<html lang="zh-CN">/);
  assert.ok(html.includes(receipt.result.next.action));
  assert.ok(html.includes(receipt.result.planSha256));
  assert.match(html, /主键重复/);
  assert.match(html, /未达目标/);
  assert.match(html, /样本不足/);
  assert.match(html, /\+2 个百分点/);
  assert.match(html, /对照周/);
  assert.match(html, /试点周/);
  for (const row of input.pilot.samples[0].rows) assert.ok(!html.includes(row.orderId));
  assert.match(html, /<th scope="col"/);
  assert.match(html, /prefers-color-scheme:\s*dark/);
  assert.match(html, /@media print/);
  assert.match(html, /@media [^{]*max-width/);
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /<script|<iframe|<img|<form|<link|\s(?:src|href)=|url\(|@import/i);
});

test('metadata stays inert, sample values and unrecognized receipt fields stay private', () => {
  const input = example();
  input.pilot.samples[0].rows[0].orderId = 'PRIVATE-SAMPLE-MARKER';
  input.pilot.checks[0].detail = 'PRIVATE-NOTE-MARKER';
  input.pilot.checks[0].ref = 'PRIVATE-REF-MARKER';
  input.pilot.checks[0].by = 'PRIVATE-NAME-MARKER';
  input.targets[0].label = 'A & B <script>alert("x")</script>';
  input.pilot.planSha256 = run(input).result.planSha256;
  const receipt = run(input);
  receipt.private = 'PRIVATE-UNEXPECTED-MARKER';
  const html = renderReport(receipt);
  assert.match(html, /A &amp; B &lt;script&gt;/);
  assert.doesNotMatch(html, /PRIVATE-|<script|<\/script>/);
});

test('English localizes the clean planning view and gives a concrete next field task', () => {
  const { context, goal, environment } = example();
  const receipt = run({ context, goal, environment, industry: 'general' });
  const html = renderReport(receipt, 'en');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /Other industries/);
  assert.match(html, /Walk through one/);
  assert.match(html, /No interface/);
  assert.match(html, /No metric/);
  assert.doesNotMatch(html, /\p{Script=Han}|undefined|NaN/u);
});

test('old evidence is set aside and documented checks never become acceptance', () => {
  const input = example();
  input.context.revision = 'new-revision';
  const stale = run(input);
  assert.equal(stale.result.state, 'stale');
  const old = renderReport(stale);
  assert.match(old, /方案已变/);
  assert.doesNotMatch(old, /主键重复|对照周|试点周/);

  input.pilot.planSha256 = stale.result.planSha256;
  input.pilot.checks = stale.result.stages.flatMap(stage => stage.checks.map(({ id }) => ({
    id, finding: 'pass', by: 'Fixture', ref: 'test/' + id, detail: 'Synthetic check.'
  })));
  input.pilot.samples[0].rows = input.pilot.samples[0].rows.slice(0, 1);
  input.pilot.samples[0].sourceRows = structuredClone(input.pilot.samples[0].rows);
  input.pilot.readings = input.targets.map(({ id, target }) => ({
    id, baseline: target, current: target, baselineCount: 80, count: 80,
    baselineWindow: 'W1', window: 'W2', ref: 'test/' + id
  }));
  const ready = run(input);
  assert.equal(ready.result.state, 'reviewable');
  assert.match(renderReport(ready), /可交人工复核/);
  assert.match(renderReport(ready), /不代表客户验收/);
  assert.match(renderReport(ready, 'en'), /not customer acceptance/i);
  assert.match(renderReport(ready), /0 个百分点/);
});

test('CLI renders the same validated input from the package or stdin and rejects private malformed input', () => {
  const input = example();
  const receipt = run(input);
  for (const [args, data, language] of [
    [['--example'], undefined, 'zh-CN'],
    [['--input-json', '-', '--en'], JSON.stringify(input), 'en']
  ]) {
    const result = cli(args, data);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), renderReport(receipt, language).trim());
  }
  for (const [args, data] of [
    [['--input-json', '-'], 'PRIVATE-MALFORMED'],
    [['--input-json', '-'], JSON.stringify({ unexpected: 'PRIVATE-FIELD' })],
    [['--example', '--input-json', '-'], '{}'],
    [['--input-json', '-'], Buffer.from([0xff, 0x7b, 0x7d])]
  ]) {
    const result = cli(args, data);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.length);
    assert.doesNotMatch(result.stderr, /PRIVATE-/);
  }
});

test('handover text keeps the decision and reasons for a long dossier without copying business details', () => {
  const input = example();
  const policy = readJson(new URL('../policy.json', import.meta.url));
  input.context.organizationId = 'HIDDEN-ORG';
  input.context.workId = 'HIDDEN-WORK';
  input.context.revision = 'HIDDEN-VERSION';
  input.targets[1].label = 'HIDDEN-METRIC';
  input.interfaces[0].source = 'HIDDEN-SOURCE';
  input.interfaces[0].id = input.pilot.samples[0].id = 'HIDDEN-INTERFACE';
  input.pilot.checks = policy.stages.flatMap(s => s.checks.map(({id}) => ({
    id, finding: id === 'training' ? 'fail' : 'pass', by: 'HIDDEN-PERSON', ref: 'HIDDEN-REF',
    detail: 'HIDDEN-FIELD-' + '密'.repeat(580)
  })));
  input.pilot.planSha256 = run(input).result.planSha256;
  const receipt = run(input);
  assert.ok(Buffer.byteLength(JSON.stringify(receipt)) > 30000);
  const text = cli(['--input-json', '-', '--summary'], JSON.stringify(input));
  assert.equal(text.status, 0, text.stderr);
  const summary = text.stdout.trim();
  assert.match(summary, /暂停推进/u);
  assert.match(summary, /主键重复/u);
  assert.match(summary, /未达目标/u);
  assert.match(summary, /样本不足/u);
  assert.ok(summary.includes(receipt.result.stages.find(s => s.id === 'handover').title));
  assert.match(summary, /原始|原件/u);
  assert.match(summary, /未授权|不代表.*授权/u);
  for (const hash of [receipt.inputSha256, receipt.result.planSha256]) assert.ok(summary.includes(hash));
  assert.doesNotMatch(summary, /HIDDEN-|密|<html|[{}]|undefined/);
  assert.ok(Buffer.byteLength(summary) < 3000);
  assert.ok(renderReport(receipt).includes(summary));
  const en = cli(['--summary', '--en', '--example']);
  assert.equal(en.status, 0, en.stderr);
  assert.match(en.stdout, /On hold/u);
  assert.match(en.stdout, /Duplicate key/);
  assert.doesNotMatch(en.stdout, /\p{Script=Han}|undefined/u);
  for (const flag of ['--summary', '--en']) {
    assert.equal(cli(['--example', flag, flag]).status, 1);
  }

  input.context.revision = 'next';
  const stale = cli(['--summary', '--input-json','-'], JSON.stringify(input));
  assert.equal(stale.status, 0, stale.stderr);
  assert.match(stale.stdout, /方案已变/u);
  assert.doesNotMatch(stale.stdout, /主键重复|未达目标|HIDDEN-/u);
});

test('the report shows differences without copying source values into the handout', () => {
  const input = example();
  const sample = input.pilot.samples[0];
  sample.rows = [{orderId:'hidden-1', pieces: 2},{orderId:'hidden-3', pieces: 2}];
  sample.sourceRows = [{orderId:'hidden-1', pieces: 3},{orderId:'hidden-2', pieces: 4}];
  const receipt = run(input);
  const html = renderReport(receipt);
  assert.match(html,/缺少 1/);
  assert.match(html,/多出 1/);
  assert.match(html,/不一致 1/);
  assert.doesNotMatch(html,/hidden-|undefined/);
  assert.match(renderReport(receipt, 'en'), /1 missing/);
});

test('both languages retain the quality warning and show normalized percentage points', () => {
  const input = example();
  input.targets.find(t => t.id === 'repeat').unit = ' ％ ';
  input.pilot.planSha256 = run(input).result.planSha256;
  input.pilot.samples[0].rows = structuredClone(input.pilot.samples[0].sourceRows);
  input.pilot.checks = [];
  const risk = input.pilot.readings.find(r => r.id === 'repeat');
  risk.window = risk.baselineWindow;
  const receipt = run(input);
  const zh = renderReport(receipt);
  const en = renderReport(receipt, 'en');
  assert.ok(zh.includes('+2 个百分点'));
  assert.ok(en.includes('+2 pp'));
  assert.doesNotMatch(zh + en, /％/);
  assert.match(zh, /暂停推进/);
  assert.match(zh, /两期不可比/);
  assert.match(en, /quality limit/i);
  assert.match(en, /Not comparable/);
  assert.doesNotMatch(en, /sample is small/i);
  for (const window of [risk.baselineWindow, 'independent']) {
    risk.window = window;
    risk.count = 1;
    const summary = cli(['--summary', '--input-json', '-'], JSON.stringify(input));
    assert.equal(summary.status, 0, summary.stderr);
    assert.match(summary.stdout, /质量指标超限/u);
    assert.match(summary.stdout, /样本不足/u);
  }
});
