import { hash, numericPrecisionError, requireValue, unique } from './runtime.mjs';
import { selectFieldProfile } from './industry.mjs';

// A decimal may be written in several equivalent forms (4, 4.00, 4e0).
// Compare its digits and place value to the shortest round-trip representation.
function decimalKey(text) {
  const [mantissa, exponent = '0'] = text.toLowerCase().split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const digits = (whole + fraction).replace(/^-?0*/u, '');
  if (!digits) return '0';
  const significant = digits.match(/^.*[1-9]/u)[0];
  const power = Number(exponent) - fraction.length + digits.length - significant.length;
  return (text.startsWith('-') ? '-' : '') + significant + 'e' + power;
}

// JSON syntax is checked first. Skip quoted values and keys, including escaped
// quotes. Also support runtimes that lack JSON.parse source context.
export function verifyNumericPrecision(text) {
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/gu)) {
    if (token.startsWith('"')) continue;
    const stored = String(Number(token));
    if (token === stored) continue;
    requireValue(Number.isFinite(Number(token)) && decimalKey(token) === decimalKey(stored),
      numericPrecisionError);
  }
}

// Compare labels only. Preserve the original keys, evidence and plan for reconciliation and hashing.
function comparisonText(value) {
  return value.replace(/[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}]/gu, '').trim();
}

function requireVisibleText(records) {
  for (const record of records) {
    for (const [field, value] of Object.entries(record)) {
      if (typeof value === 'string') requireValue(comparisonText(value), field + ': expected visible text');
    }
  }
}

function indexEvidence(items, definitions, name) {
  requireVisibleText(items);
  const byId = unique(items, name);
  for (const id of byId.keys()) requireValue(definitions.has(id), name + ': unrecognized item ' + id);
  return byId;
}

// Match masked snapshots after field mapping. Keep keys and row values out of the receipt.
function indexRows(rows, schema, key, issues) {
  const records = new Map();
  for (const row of rows) {
    for (const field of Object.keys(row)) if (!schema.has(field)) issues.add('extra_field');
    for (const [name, { type }] of schema) {
      if (!Object.hasOwn(row, name)) { issues.add('missing_field'); continue; }
      const value = row[name];
      if (type === 'integer' ? !Number.isSafeInteger(value) : typeof value !== type) {
        issues.add('wrong_type');
      } else if (name === key) {
        if (typeof value === 'string' && !comparisonText(value)) issues.add('empty_key');
        if (records.has(value)) issues.add('duplicate_key');
        records.set(value, row);
      }
    }
  }
  return records;
}

function checkInterface(spec, sample) {
  const { id, source, destination, version, key } = spec;
  const schema = unique(spec.fields, id + ' fields', 'name');
  requireValue(['string', 'integer'].includes(schema.get(key)?.type), id + ': key must name a string or integer field');
  const issues = new Set();
  const received = indexRows(sample?.rows ?? [], schema, key, issues);
  const sent = indexRows(sample?.sourceRows ?? [], schema, key, issues);
  let comparison;
  // A missing source is unknown. An explicitly empty source is evidence of zero rows.
  if (sample?.sourceRows && !issues.size) {
    let missing = 0, changed = 0;
    for (const [value, row] of sent) {
      if (!received.has(value)) missing++;
      else if (spec.fields.some(({name}) => received.get(value)[name] !== row[name])) changed++;
    }
    const unexpected = received.size - (sent.size - missing);
    comparison = { sourceRows: sent.size, missing, unexpected, changed };
    if (missing) issues.add('missing_record');
    if (unexpected) issues.add('unexpected_record');
    if (changed) issues.add('changed_record');
  }
  const state = issues.size ? 'failed' : comparison && sent.size ? 'matched' : 'missing';
  return { id, source, destination, version, state, rows: sample?.rows.length ?? 0, issues: [...issues].sort(),
    ...(sample && { ref: sample.ref }), ...(comparison && { comparison }) };
}

function misses(target, value, threshold = target.target) {
  return target.direction === 'lower' ? value > threshold : value < threshold;
}

export function breachedLimit(metric) {
  return metric.kind === 'guardrail' && metric.count > 0 && misses(metric, metric.current);
}

export function lacksSamples(reading, target = reading) {
  return Math.min(reading.baselineCount, reading.count) < target.minSamples;
}

function compareMetric(target, reading) {
  // Keep the original plan and input hashes, but compare and display one percent unit.
  if (/^(?:[%％﹪٪]|百分[比数率]|per\s*cent|percentage|pct)$/iu.test(comparisonText(target.unit))) {
    const values = reading ? [target.target, reading.baseline, reading.current] : [target.target];
    requireValue(values.every(n => n >= 0 && n <= 100), target.id + ': invalid percentage');
    target = { ...target, unit: '%' };
  }
  if (!reading) return { ...target, state: 'missing' };
  const { baseline, current, baselineWindow, window } = reading;
  const state = comparisonText(baselineWindow) === comparisonText(window) ? 'incomparable'
    : lacksSamples(reading, target) ? 'insufficient'
    : misses(target, current) ? 'missed'
    : misses(target, current, baseline) ? 'regressed' : 'met';
  // Subtract in the reported unit. A zero baseline never becomes an invented growth rate.
  return { ...target, ...reading, state, delta: Number((current - baseline).toPrecision(12)) };
}

export function reviewDelivery(input, policy) {
  const { context, goal, industry, environment, interfaces = [], targets = [], pilot } = input;
  requireVisibleText([input, context, ...interfaces, ...targets]);
  const { profile } = selectFieldProfile(policy, goal, industry);
  const connections = unique(interfaces, 'interfaces');
  const definitions = unique(targets, 'targets');
  const checks = unique(policy.stages.flatMap(s => s.checks), 'checks');
  // Bind the evidence to the actual scope and evaluation plan, not the entire catalog.
  const planSha256 = hash({ context, goal, industry, environment, interfaces, targets, profile, stages: policy.stages, measures: policy.measures });
  const stale = Boolean(pilot && pilot.planSha256 !== planSha256);
  const current = stale ? {} : pilot ?? {};
  const findings = indexEvidence(current.checks ?? [], checks, 'checks');
  const samples = indexEvidence(current.samples ?? [], connections, 'samples');
  const readings = indexEvidence(current.readings ?? [], definitions, 'readings');
  const integrations = interfaces.map(spec => checkInterface(spec, samples.get(spec.id)));
  const metrics = targets.map(spec => compareMetric(spec, readings.get(spec.id)));
  let firstFailure;
  const stages = policy.stages.map(stage => {
    const rows = stage.checks.map(({id,action}) => {
      const record = findings.get(id);
      return record ? {id, action, state:record.finding, by:record.by, ref:record.ref, detail:record.detail}
        : {id,action,state:'missing'};
    });
    const issues = [];
    const failures = [];
    if (stage.id === 'connect') {
      if (!interfaces.length) issues.push('列出至少一处数据交接、来源、去向和字段约定。');
      for (const sample of integrations) {
        if (sample.state === 'missing') issues.push('补充同一批次的来源和接收端脱敏样本 · ' + sample.id);
        if (sample.state === 'failed') failures.push((sample.comparison
          ? '按业务编号复核两端差异，修复后重新对账'
          : '核对主键和字段，修正后重放脱敏样本') + ' · ' + sample.id);
      }
    }
    for (const [kind, rule] of Object.entries(policy.measures)) {
      const group = metrics.filter(m => m.kind === kind);
      if (stage.id === 'design' && !group.length) issues.push(rule.define);
      if (stage.id !== rule.stage) continue;
      for (const metric of group) {
        if (metric.state === 'met') continue;
        // A bad comparison window cannot erase an observed breach of an absolute limit.
        const breach = breachedLimit(metric);
        if (breach && metric.state === 'incomparable') {
          failures.push(metric.label + ' · ' + policy.actions.missed + policy.actions.incomparable);
          if (lacksSamples(metric)) {
            issues.push(metric.label + ' · ' + policy.actions.insufficient);
          }
          continue;
        }
        const earlyRisk = breach && metric.state === 'insufficient';
        const blocking = earlyRisk || ['missed', 'regressed'].includes(metric.state);
        const instruction = policy.actions[earlyRisk ? 'earlyRisk' : metric.state];
        (blocking ? failures : issues).push(metric.label + ' · ' + instruction);
      }
    }
    const failure = failures[0] ?? rows.find(check => check.state === 'fail')?.action;
    firstFailure ??= failure;
    const failed = Boolean(failure);
    const state = failed ? 'failed' : issues.length || rows.some(c => c.state === 'missing') ? 'missing' : 'documented';
    return { ...stage, checks: rows, issues: [...failures, ...issues], state };
  });
  const first = stages.find(s => s.state === 'failed') ?? stages.find(s => s.state === 'missing');
  const state = stale ? 'stale' : !first ? 'reviewable' : first.state === 'failed' ? 'hold' : 'incomplete';
  const next = stale ? {stage:'scope',action:'客户、版本或核验条件已变。保留原记录，为当前方案重新采样。'}
    : first ? {stage:first.id, action:firstFailure ?? first.issues[0] ?? first.checks.find(c=>c.state === 'missing').action}
    : {stage:'review',action:'把记录和原始证据交给客户负责人逐项复核，记录其决定。'};
  return { status: state === 'reviewable' ? 'completed' : 'needs_review',
    result: {planSha256, state, profile, stages, integrations, metrics, next} };
}
