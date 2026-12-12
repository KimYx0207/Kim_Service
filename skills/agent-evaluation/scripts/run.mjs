import { createHelper, hash, equal, unique, requireValue as assert } from './runtime.mjs';

function pointer(value, path) {
  if (path === '') return { found: true, value };
  assert(path?.startsWith('/') && !/~(?:[^01]|$)/u.test(path), 'Invalid JSON pointer');
  for (const segment of path.slice(1).split('/').map(item => item.replaceAll('~1', '/').replaceAll('~0', '~'))) {
    if (Array.isArray(value) && !/^(0|[1-9]\d*)$/.test(segment)) return { found: false };
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, segment)) return { found: false };
    value = value[segment];
  }
  return { found: true, value };
}

// Compare supplied decimals before rounding the reported numeric total (0.1 + 0.2 at a 0.3 limit).
function sumCosts(costs, limit = 0) {
  const parts = [...costs, limit].map(value => {
    const [digits, exponent = '0'] = String(value).split('e');
    return { amount: BigInt(digits.replace('.', '')), power: Number(exponent) - (digits.split('.')[1]?.length ?? 0) };
  });
  const scale = Math.min(...parts.map(item => item.power));
  const amounts = parts.map(item => item.amount * 10n ** BigInt(item.power - scale));
  const cap = amounts.pop();
  const sum = amounts.reduce((a, b) => a + b, 0n);
  const digits = String(sum).padStart(1 - scale, '0');
  const exact = scale < 0
    ? (digits.slice(0, scale) + '.' + digits.slice(scale)).replace(/0+$/, '').replace(/\.$/, '')
    : digits + '0'.repeat(scale);
  const total = Number(exact);
  assert(Number.isFinite(total), 'Measured cost total exceeds numeric range');
  return { total, exact, overLimit: sum > cap };
}

function budgetStatus(limit, exceeded, complete) {
  if (limit === undefined) return 'not_requested';
  if (exceeded) return 'fail';
  return complete ? 'pass' : 'unknown';
}
function compareRows(baseline, candidate) {
  const regressions = [], improvements = [], restored = [], newlyMissing = [];
  const assertionRegressions = [], assertionImprovements = [];
  // Both runs follow the same dataset case and assertion order, including missing rows.
  for (const [index, before] of baseline.entries()) {
    const after = candidate[index];
    const { caseId } = before;
    if (before.status === 'passed' && after.status !== 'passed') regressions.push(caseId);
    if (before.status === 'failed' && after.status === 'passed') improvements.push(caseId);
    if (before.status === 'missing' || after.status === 'missing') {
      if (before.status !== 'missing') newlyMissing.push(caseId);
      if (after.status !== 'missing') restored.push(caseId);
      continue;
    }
    for (const [i, check] of before.checks.entries()) {
      if (check.pass === after.checks[i].pass) continue;
      const changes = check.pass ? assertionRegressions : assertionImprovements;
      changes.push({ caseId, assertionId: check.id, critical: check.critical });
    }
  }
  return { regressions, improvements, restored, newlyMissing, assertionRegressions, assertionImprovements };
}

function assertion(output, item) {
  if (item.type === 'equals') return equal(output, item.value);
  if (item.type === 'contains') return typeof output === 'string' && typeof item.value === 'string' && output.includes(item.value);
  if (item.type === 'json_pointer_equals') {
    let value = output;
    if (typeof output === 'string') { try { value = JSON.parse(output); } catch { return false; } }
    const actual = pointer(value, item.path); return actual.found && equal(actual.value, item.value);
  }
  throw new Error(`Unsupported assertion ${item.type}`);
}
export const run = createHelper(import.meta.url, 'agent-evaluation', (input, policy) => {
  const { dataset } = input;
  assert(equal(dataset.context, input.context), 'Dataset organization/Work/revision mismatch');
  assert(dataset.cases.length <= policy.maxCases && input.runs.length <= policy.maxRuns, 'Case/run budget exceeded');
  const cases = unique(dataset.cases, 'cases'); unique(input.runs, 'runs');
  for (const item of dataset.cases) {
    unique(item.assertions, 'assertions');
    assert(item.assertions.length <= policy.maxAssertionsPerCase, 'Assertion budget exceeded');
    for (const check of item.assertions) {
      assert(policy.assertionTypes.includes(check.type), 'Executable or unknown assertions are unsupported');
      if (check.type === 'contains') assert(typeof check.value === 'string' && check.value.trim(), 'contains requires nonempty text');
      if (check.type === 'json_pointer_equals') pointer({}, check.path);
    }
  }
  const datasetSha256 = hash(dataset); const rowsByRun = new Map(); const summaries = [];
  for (const candidate of input.runs) {
    assert(candidate.datasetSha256 === datasetSha256, 'Run binds a different dataset version/hash');
    assert(equal(candidate.context, input.context), 'Run organization/Work/revision mismatch');
    const outputs = unique(candidate.outputs, 'outputs', 'caseId');
    for (const output of candidate.outputs) {
      const item = cases.get(output.caseId); assert(item, 'Output names an unknown case');
      assert(output.caseInputSha256 === hash(item.input), 'Output is not bound to this case input');
      if (output.outputSha256) assert(output.outputSha256 === hash(output.value), 'Supplied output hash mismatch');
      if (output.measurement?.cost !== undefined) assert(output.measurement.currency, 'A cost measurement requires its currency');
    }
    const caseRows = dataset.cases.map(item => {
      const output = outputs.get(item.id);
      const checks = item.assertions.map(check => ({ id: check.id, type: check.type, critical: check.critical,
        pass: output ? assertion(output.value, check) : false }));
      return { runId: candidate.id, caseId: item.id, tags: item.tags, status: !output ? 'missing' : checks.every(check => check.pass) ? 'passed' : 'failed',
        inputSha256: hash(item.input), outputSha256: output ? hash(output.value) : null, checks,
        cost: output?.measurement?.cost ?? null, latencyMs: output?.measurement?.latencyMs ?? null,
        currency: output?.measurement?.currency ?? null };
    });
    const criticalFailures = caseRows.flatMap(row => row.checks.filter(item => item.critical && !item.pass).map(item => `${row.caseId}/${item.id}`));
    const currency = input.budget?.currency;
    if (input.budget?.maxTotalCost !== undefined) assert(currency, 'A cost budget requires its currency');
    const observedCurrencies = new Set(caseRows.filter(row => row.cost !== null).map(row => row.currency));
    const unit = currency ?? (observedCurrencies.size === 1 ? [...observedCurrencies][0] : null);
    const knownCosts = caseRows.filter(row => row.cost !== null && row.currency === unit).map(row => row.cost);
    const knownLatencies = caseRows.map(row => row.latencyMs).filter(value => value !== null);
    const { maxTotalCost, maxCaseLatencyMs } = input.budget ?? {};
    const costs = sumCosts(knownCosts, maxTotalCost);
    const maxLatency = Math.max(...knownLatencies);
    const total = caseRows.length; const passed = caseRows.filter(item => item.status === 'passed').length;
    const budget = {
      cost: budgetStatus(maxTotalCost, costs.overLimit, knownCosts.length === total),
      latency: budgetStatus(maxCaseLatencyMs, maxLatency > maxCaseLatencyMs, knownLatencies.length === total)
    };
    const slices = [...new Set(caseRows.flatMap(item => item.tags))].sort().map(tag => { const selected = caseRows.filter(item => item.tags.includes(tag)); return { tag, passed: selected.filter(item => item.status === 'passed').length, total: selected.length }; });
    summaries.push({ runId: candidate.id, client: candidate.client, provider: candidate.provider, model: candidate.model,
      passed, failed: caseRows.filter(item => item.status === 'failed').length, missing: caseRows.filter(item => item.status === 'missing').length, total, passRate: passed / total,
      criticalFailures, slices, measuredTotalCost: knownCosts.length === total ? costs.total : null,
      measuredTotalCostExact: knownCosts.length === total ? costs.exact : null,
      measuredMaxLatencyMs: knownLatencies.length === total ? maxLatency : null,
      currency: unit, measurementProvenance: 'supplied_not_independently_observed', budget,
      gate: criticalFailures.length || passed !== total || Object.values(budget).includes('fail') ? 'blocked' : Object.values(budget).includes('unknown') ? 'incomplete' : 'eligible_for_review' });
    rowsByRun.set(candidate.id, caseRows);
  }
  const baseline = input.baselineRunId ?? input.runs[0].id;
  const base = summaries.find(item => item.runId === baseline); assert(base, 'Unknown baseline run');
  const comparisons = summaries.filter(item => item !== base).map(item => ({
    baselineRunId: baseline, candidateRunId: item.runId, passRateDelta: item.passRate - base.passRate,
    ...compareRows(rowsByRun.get(baseline), rowsByRun.get(item.runId)), candidateGate: item.gate
  }));
  const rows = [...rowsByRun.values()].flat();
  return { result: { datasetSha256, rows, summaries, comparisons,
    semanticQuality: 'not_evaluated', generalization: 'not_evaluated', providerExecutionObserved: false } };
});
