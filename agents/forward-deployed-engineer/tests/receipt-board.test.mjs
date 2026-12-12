import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { receiptBoard } from '../examples/receipt-board.mjs';

const cases = JSON.parse(readFileSync(new URL('../evals/professional-cases.json', import.meta.url), 'utf8')).cases;
const { input, candidateOutputExcerpt } = cases.find(item => item.id === 'receipts-offline');
const { site, expectedIds, events } = input.systems;

test('the teaching build preserves the assigned denominator, accepts replay and cannot revive a withdrawal', () => {
  const original = structuredClone(input.systems);
  const report = receiptBoard(site, expectedIds, events);
  assert.deepEqual(input.systems, original);
  assert.deepEqual(report, candidateOutputExcerpt.integration);
  assert.deepEqual(report.rows.map(row => row.status), input.evidence.reference);
  assert.deepEqual(report, receiptBoard(site, expectedIds, [...events].reverse()));
  assert.deepEqual(report.rows, receiptBoard(site, expectedIds, events.concat(events)).rows);
  assert.deepEqual(report.rows.map(row => row.id), expectedIds);
  assert.equal(report.rows.find(row => row.id === 'N2').status, 'withdrawn');
  assert.equal(report.rows.find(row => row.id === 'N3').status, 'needs_review');
  assert.equal(report.rows.find(row => row.id === 'N4').status, 'missing');
});

test('invalid assignments are rejected and an unknown state holds only its own row', () => {
  assert.throws(() => receiptBoard(site, [...expectedIds, expectedIds[0]], events), /assignment/u);
  assert.throws(() => receiptBoard('', expectedIds, events), /site/u);
  assert.throws(() => receiptBoard(site, expectedIds, [null]), /event/u);
  const event = { site, id: 'N1', revision: 3, status: 'unmapped' };
  const rows = receiptBoard(site, expectedIds, [...events, event]).rows;
  assert.equal(rows[0].status, 'needs_review');
  assert.deepEqual(rows.slice(1), receiptBoard(site, expectedIds, events).rows.slice(1));
  assert.equal(receiptBoard(site, ['N1'], [{ ...event, status: 'received', revision: 0 }]).rows[0].status, 'needs_review');
  assert.deepEqual(receiptBoard(site, [], []).rows, []);
});

test('a correct projection and an overall gain cannot erase a night-shift regression', () => {
  const { reference, shifts } = input.evidence;
  const baseline = expectedIds.map(id => events.some(record => record.site === site && record.id === id && record.status === 'received') ? 'received' : 'missing');
  const matches = values => values.filter((value, i) => value === reference[i]).length;
  const scores = { baseline: matches(baseline), candidate: matches(receiptBoard(site, expectedIds, events).rows.map(row => row.status)), total: reference.length };
  assert.deepEqual(scores, candidateOutputExcerpt.evaluation.replay);
  const sum = key => shifts.reduce((total, shift) => total + shift[key], 0);
  const points = (candidate, baseline, total) => 100 * (candidate - baseline) / total;
  assert.equal(points(sum('candidate'), sum('baseline'), sum('eligible')), candidateOutputExcerpt.evaluation.overallPoints);
  const failures = shifts.filter(row => points(row.candidate, row.baseline, row.eligible) < input.workflow.minimumChangePoints);
  assert.deepEqual(failures.map(row => row.shift), candidateOutputExcerpt.pilot.hold);
  assert.equal(candidateOutputExcerpt.pilot.expand, false);
  assert.equal(candidateOutputExcerpt.handoff.finalAcceptance, 'not_decided');
});
