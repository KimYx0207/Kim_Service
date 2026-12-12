import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { review } from '../scripts/review.mjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../scripts/build.mjs', import.meta.url));
const sample = JSON.parse(fs.readFileSync(new URL('../example.json', import.meta.url), 'utf8'));

function run(t, records, existing) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a-share-review-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const input = path.join(dir, 'input.json');
  const output = path.join(dir, '研究 复盘.html');
  fs.writeFileSync(input, JSON.stringify({ records }));
  if (existing) fs.writeFileSync(output, existing);
  const result = spawnSync(process.execPath, [cli, input, output], { encoding: 'utf8' });
  const html = fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : null;
  return { ...result, html, output };
}

test('multi-day example creates an offline report, newest first, without endorsing disputed claims', t => {
  const { status, stdout, stderr, html, output } = run(t, sample.records);
  assert.equal(status, 0, stderr);
  assert.deepEqual(JSON.parse(stdout), { dashboard: output, verified: 2, unresolved: 1 });
  assert.match(html, /viewport/);
  assert.doesNotMatch(html, /<(?:script|iframe)|(?:src|href)=["']https?:/i);
  const [first, disputed, last] = sample.records;
  assert.ok(html.includes(first.date) && html.indexOf(last.date) < html.indexOf(first.date));
  for (const text of [first.support, first.counter, first.condition, first.unknown, last.metric, last.basis,
    last.subject, ...last.observations.map(item => item.source), '12.34', disputed.unknown]) {
    assert.ok(html.includes(text), text);
  }
  assert.ok(!html.includes(disputed.support));
  const anchors = Array.from(html.matchAll(/href="#([^"]+)"/g), match => match[1]);
  assert.ok(anchors.length >= 2);
  for (const id of anchors) assert.ok(html.includes('id="' + id + '"'), id);
});

test('source, date, subject, metric, basis, missing value and third-source disagreement keep claims out', t => {
  const changes = [
    obs => obs.splice(0),
    obs => obs.pop(),
    obs => { obs[1].source = '  ' + obs[0].source + ' '; },
    obs => { obs[1].date = '2026-04-07'; },
    obs => { obs[1].subject = '另一家样本'; },
    obs => { obs[1].metric = '开盘价'; },
    obs => { obs[1].basis = '前复权，元'; },
    obs => { obs[1].value = null; },
    obs => obs.push({ ...obs[0], source: '合成来源丙', value: 12.36 })
  ];
  const records = changes.map((change, i) => {
    const record = structuredClone(sample.records[2]);
    record.subject += i;
    for (const obs of record.observations) obs.subject = record.subject;
    change(record.observations);
    return record;
  });
  const { status, stderr, stdout, html } = run(t, records);
  assert.equal(status, 0, stderr);
  assert.equal(JSON.parse(stdout).unresolved, changes.length);
  assert.equal(JSON.parse(stdout).verified, 0);
  assert.ok(!html.includes(records[0].support));
  assert.match(html, /12\.36/);
});

test('respects the absolute tolerance boundary and renders user content as text', t => {
  const record = structuredClone(sample.records[2]);
  record.observations[0].value = 0.1;
  record.observations[1].value = 0.11;
  record.support = '<img src=x onerror=alert(1)>';
  record.observations[0].source = '</style><script>alert(1)</script>';
  const { status, stderr, stdout, html } = run(t, [record]);
  assert.equal(status, 0, stderr);
  assert.equal(JSON.parse(stdout).verified, 1);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img|<script/i);
});

test('invalid dates, duplicate records, malformed evidence and incomplete judgments fail before output', t => {
  const [record] = sample.records;
  for (const records of [[], [record, record], [{ ...record, date: '2026-02-30' }],
    [{ ...record, observations: [{ ...record.observations[0], value: '6' }] }],
    [{ ...record, tolerance: -1 }], [{ ...record, counter: ' ' }]]) {
    const result = run(t, records);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.trim());
    assert.equal(result.html, null);
  }
});

test('an existing hand-written report survives a rerun', t => {
  const result = run(t, sample.records, '人工记录');
  assert.notEqual(result.status, 0);
  assert.equal(result.html, '人工记录');
});

test('tolerance uses the full range in decimal units, including boundary and large integer cases', () => {
  const check = (values, tolerance) => {
    const row = sample.records[2];
    const observations = values.map((value, index) => ({ ...row.observations[0], value, source: String(index) }));
    return review({ records: [{ ...row, observations, tolerance }] })[0].verified;
  };
  assert.equal(check([1.11, 1.12], 0.01), true);
  assert.equal(check([1.11, 1.12, 1.101], 0.01), false);
  assert.equal(check([1, 1.01000000001], 0.01), false);
  assert.equal(check([-1e-7, 1e-7], 2e-7), true);
  assert.throws(() => check([Number.MAX_SAFE_INTEGER + 1, Number.MAX_SAFE_INTEGER + 2], 0), /value/);
  assert.throws(() => check([1, 1], Number.MAX_SAFE_INTEGER + 1), /tolerance/);
});

test('a missing output filename reports the command syntax', () => {
  const result = spawnSync(process.execPath, [cli], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /build.mjs/);
});
