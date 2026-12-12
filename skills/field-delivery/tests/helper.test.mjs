import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { reviewDelivery } from '../scripts/review.mjs';
import { run } from '../scripts/run.mjs';

const read = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const policy = read('policy.json');
const example = () => read('examples/input.json');

test('CLI errors retain their category without echoing private input or arguments', () => {
  const entry = fileURLToPath(new URL('../scripts/run.mjs', import.meta.url));
  const unexpected = { ...example(), 'PRIVATE-FIELD': 'PRIVATE-VALUE' };
  const duplicate = example();
  duplicate.targets[0].id = duplicate.targets[1].id = 'private-duplicate';
  assert.throws(() => run(unexpected), /unsupported field PRIVATE-FIELD/);
  assert.throws(() => run(duplicate), /duplicate id private-duplicate/);
  for (const [input, category, args = ['--input-json', '-']] of [
    ['PRIVATE-MALFORMED', /JSON/],
    [Buffer.from([0xff]), /UTF-8/],
    [JSON.stringify(unexpected), /validation/i],
    [JSON.stringify(duplicate), /validation/i],
    ['x'.repeat(policy.maxInputBytes + 1), /byte budget/],
    ['', /^Usage: node scripts\/run\.mjs/, ['--PRIVATE-ARG']],
  ]) {
    const result = spawnSync(process.execPath, [entry, ...args], { input, encoding: 'utf8', timeout: 15000 });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /private-|node:internal/i);
    const error = JSON.parse(result.stderr);
    assert.equal(error.protocol, 'kim-service-helper-v1');
    assert.equal(error.status, 'invalid_input');
    assert.match(error.error, category);
  }
});

function complete() {
  const input = example();
  delete input.pilot;
  input.pilot = {
    planSha256: run(input).result.planSha256,
    checks: policy.stages.flatMap(stage => stage.checks.map(({id}) => ({
      id, finding: 'pass', by: '试点复核人', ref: 'demo/' + id, detail: '已按交付准则复核样本。'
    }))),
    samples: [{ id: input.interfaces[0].id, ref: 'fixture/orders', rows: [
      {orderId:'O01', pieces:4}, {orderId:'O02', pieces:0}
    ] }],
    readings: input.targets.map(({id, target}) => ({
      id, ref: 'fixture/' + id, baseline: target, current: target,
      baselineCount: 80, count: 80, baselineWindow:'W1', window:'W2'
    }))
  };
  const sample = input.pilot.samples[0];
  sample.sourceRows = structuredClone(sample.rows).reverse();
  return input;
}

test('an ordinary project starts with the next field question, without authorizing a deployment', () => {
  const {context, goal, environment} = example();
  const out = run({context, goal, environment, industry:'未建档的修复工坊'});
  assert.equal(out.status,'needs_review');
  assert.equal(out.result.state,'incomplete');
  assert.equal(out.result.profile.id, 'general');
  assert.equal(out.result.next.stage, 'discover');
  assert.match(out.result.next.action,/现场|当前|一线/);
  assert.equal(out.claims.finalAcceptance, 'not_decided');
  assert.equal(out.claims.networkAccessed, false);
  assert.equal(out.claims.businessStatePersisted,false);
  assert.equal(out.claims.modelCalled,false);
});

test('synthetic pilot shows both a quality regression and a broken interface rather than averaging them away', () => {
  const out = run(example());
  assert.equal(out.result.state,'hold');
  assert.equal(out.result.profile.id,'commerce');
  assert.deepEqual(out.result.metrics.map(m => m.state), ['met','missed','insufficient']);
  assert.equal(out.result.integrations[0].state,'failed');
  assert.ok(out.result.integrations[0].issues.includes('duplicate_key'));
  assert.deepEqual(out,run(example()));
});

test('only a complete dossier becomes reviewable and the caller still decides', () => {
  const input = complete();
  const out = run(input);
  assert.equal(out.result.state,'reviewable');
  assert.ok(out.result.stages.every(s=>s.state==='documented'));
  assert.ok(out.result.metrics.every(m=>m.state==='met'));
  assert.equal(out.result.integrations[0].rows,2);
  assert.equal(out.status,'completed');
  assert.equal(out.claims.finalAcceptance,'not_decided');
  assert.ok(!JSON.stringify(out).includes('O01'));
  input.pilot.checks.find(c=>c.id==='rollback').finding='fail';
  assert.equal(run(input).result.state,'hold');
});

test('a recorded failure takes priority over a missing measurement or source in its stage', () => {
  for (const [check, evidence] of [['rollout', 'time'], ['training', 'use'], ['reconcile', null]]) {
    const input = complete();
    input.pilot.checks.find(c => c.id === check).finding = 'fail';
    if (evidence) input.pilot.readings.find(m => m.id === evidence).count = 0;
    else delete input.pilot.samples[0].sourceRows;
    const { result } = run(input);
    const stage = result.stages.find(s => s.id === result.next.stage);
    assert.equal(result.state, 'hold');
    assert.ok(stage.issues.length > 0);
    assert.equal(result.next.action, stage.checks.find(item => item.id === check).action, check);
  }
  const input = complete();
  input.pilot.checks.find(c => c.id === 'reconcile').finding = 'fail';
  input.pilot.samples[0].rows[0].pieces++;
  assert.match(run(input).result.next.action, /按业务编号复核/u);
});

test('row and metric comparisons never accept rounded JSON as matching evidence', () => {
  const check = (script, input) => spawnSync(process.execPath, [
    fileURLToPath(new URL('../scripts/' + script + '.mjs', import.meta.url)), '--input-json', '-'
  ], { input, encoding: 'utf8', timeout: 15000 });
  const input = complete();
  input.interfaces[0].fields[1].type = 'number';
  input.targets[1].unit = '元';
  input.targets[1].target = 100000000000000.02;
  input.pilot.planSha256 = run(input).result.planSha256;
  const sample = input.pilot.samples[0];
  const raw = JSON.stringify(input);
  const amount = '"pieces":100000000000000.';
  const oneCent = raw.replace('"pieces":4', amount + '01').replace('"pieces":4', amount + '02');
  const roundedLimit = raw.replace('"target":100000000000000.02', '"target":100000000000000.01');
  for (const script of ['run', 'report']) {
    for (const request of [oneCent, roundedLimit, raw.replace('"pieces":4', '"pieces":1e-400')]) {
      const result = check(script, request);
      assert.equal(result.status, 1, script);
      assert.equal(result.stdout, '');
      assert.doesNotMatch(result.stderr, /1000000000|O01|1e-400/);
      assert.match(result.stderr, /precision|精度/iu);
    }
    const valid = raw.replace('"pieces":4', '"pieces":4.000e+0').replace('O01', '1e-400');
    assert.equal(check(script, valid).status, 0, script);
  }
  input.interfaces[0].fields[1].type = 'string';
  sample.sourceRows.forEach(row => { row.pieces = '100000000000000.01'; });
  sample.rows.forEach(row => { row.pieces = '100000000000000.02'; });
  input.pilot.planSha256 = run(input).result.planSha256;
  assert.equal(run(input).result.integrations[0].comparison.changed, 2);
});

test('same-named plans across companies, versions, environments and target changes never inherit receipts', () => {
  for (const edit of [x=>x.context.organizationId+='b',x=>x.context.workId+='b',x=>x.context.revision+='b',
    x=>x.environment+='b',x=>x.targets[0].target++, x=>x.goal+='b', x=>x.interfaces[0].version+='b',
    x=>x.industry='education']) {
    const input = complete();
    edit(input);
    const {result} = run(input);
    assert.equal(result.state,'stale');
    assert.ok(result.metrics.every(m=>m.state==='missing'));
    assert.equal(result.integrations[0].rows,0);
    assert.ok(!JSON.stringify(result).includes('fixture/'));
  }
});

test('missing, stale and failing observations stay distinct, with no automatic closeout', () => {
  const input = complete();
  input.pilot.checks = input.pilot.checks.filter(c=>c.id!=='rollback');
  assert.equal(run(input).result.state,'incomplete');
  input.pilot.readings[0].count = 0;
  assert.equal(run(input).result.metrics[0].state,'insufficient');
  input.pilot.readings[0].baselineWindow = input.pilot.readings[0].window;
  input.pilot.readings[0].count = 80;
  assert.equal(run(input).result.metrics[0].state,'incomparable');
  input.pilot.readings[1].current = input.targets[1].target+1;
  assert.equal(run(input).result.state,'hold');
  assert.equal(run(input).result.metrics[1].state,'missed');
});

test('coverage requires benefit, guardrail and adoption, plus at least one interface', () => {
  for(const edit of [x=>x.targets.splice(1,1),x=>x.targets.splice(0),x=>x.interfaces.splice(0)]) {
    const input=complete(); edit(input);
    const {pilot,...plan}=input;
    pilot.planSha256=run(plan).result.planSha256;
    pilot.readings=pilot.readings.filter(r=>plan.targets.some(t=>t.id===r.id));
    pilot.samples=pilot.samples.filter(r=>plan.interfaces.some(t=>t.id===r.id));
    assert.equal(run(input).result.state,'incomplete');
  }
});

test('duplicate, foreign and malformed evidence cannot silently overwrite a result', () => {
  for(const edit of [x=>x.pilot.checks.push(x.pilot.checks[0]),x=>x.pilot.checks[0].id='unknown',
    x=>x.pilot.readings.push(x.pilot.readings[0]), x=>x.pilot.samples[0].id='foreign',
    x=>x.targets[0].minSamples=0, x=>x.interfaces[0].key='absent',x=>x.context.workId=' ',
    x=>x.goal=' ',x=>x.pilot.checks[0].ref='  ',x=>x.pilot.checks[0].url='untrusted',
    x=>x.targets[0].target=Infinity,x=>x.pilot.samples[0].rows[0]=[]]) {
    const input=complete(); edit(input); assert.throws(()=>run(input));
  }
});

test('interface replay flags extra, missing and wrong types without reproducing row values', () => {
  const input=complete();
  input.pilot.samples[0].rows=[{orderId:'private-row',extra:12},{pieces:'wrong'}];
  const integration=run(input).result.integrations[0];
  assert.equal(integration.state,'failed');
  assert.deepEqual([...integration.issues].sort(), ['extra_field','missing_field','wrong_type']);
  assert.ok(!JSON.stringify(integration).includes('private-row'));
});

test('review and the field checklist recognize the same explicit industry aliases', () => {
  const {context, goal, environment} = example();
  for (const [industry, id] of [[' 医院 ', 'healthcare'], ['小学', 'education'], ['RETAIL', 'commerce'],
    ['社区自有流程', 'general'], ['医院和餐馆', 'general']]) {
    assert.equal(run({context, goal, environment, industry}).result.profile.id, id, industry);
  }
});

test('workflow review keeps the original profile shape and binds only the chosen example to the plan', () => {
  const { context, environment } = example();
  const input = { context, environment, industry: '医院', goal: '给医院建一个耗材库存系统' };
  const hospital = policy.profiles.find(p => p.id === 'healthcare');
  const inventory = policy.workflows.find(w => w.id === 'inventory');
  const before = structuredClone({ input, policy });
  const actual = run(input).result;
  const { walkthrough, fields, exception, outcome, guardrail } = inventory;
  assert.deepEqual(actual.profile, { ...hospital, walkthrough, fields, exception, outcome, guardrail });
  assert.deepEqual({ input, policy }, before);

  const { workflows, ...legacy } = policy;
  const old = reviewDelivery(input, legacy).result;
  assert.deepEqual(old.profile, hospital);
  const observed = { ...input, pilot: { planSha256: old.planSha256 } };
  assert.equal(reviewDelivery(observed, policy).result.state, 'stale');
  const other = structuredClone(policy);
  other.workflows.find(w => w.id === 'scheduling').exception += '补充';
  assert.equal(reviewDelivery(input, other).result.planSha256, actual.planSha256);
  other.workflows.find(w => w.id === 'inventory').fields += '补充';
  assert.notEqual(reviewDelivery(input, other).result.planSha256, actual.planSha256);
  assert.equal(reviewDelivery(example(), legacy).result.planSha256, run(example()).result.planSha256);
});

test('only the five original example fields can keep a matching industry example', () => {
  const { context, environment } = example();
  const data = structuredClone(policy);
  const hospital = data.profiles.find(p => p.id === 'healthcare');
  const inventory = data.workflows.find(w => w.id === 'inventory');
  const input = { context, environment, industry: hospital.id, goal: '建立耗材库存系统' };
  hospital.boundary += '库存系统';
  hospital.title += '耗材库存';
  assert.equal(reviewDelivery(input, data).result.profile.walkthrough, inventory.walkthrough);
  hospital.fields += '、库存管理';
  assert.deepEqual(reviewDelivery(input, data).result.profile, hospital);
  const mixed = reviewDelivery({ ...input, goal: '耗材库存与生产排程' }, data).result.profile;
  assert.equal(mixed.boundary, hospital.boundary);
  assert.equal(mixed.walkthrough, data.profiles.find(p => p.id === 'general').walkthrough);
});

test('industry profiles resolve in both languages and preserve a field-specific exception', () => {
  const {context, goal, environment}=example();
  for (const profile of policy.profiles) {
    for (const industry of [profile.id, profile.title, profile.english]) {
      const out=run({context, goal, environment, industry});
      assert.equal(out.result.profile.id,profile.id);
      assert.ok(out.result.profile.exception.length>6);
    }
  }
});

test('a one-sided file or an empty pair cannot vouch for a completed handoff', () => {
  const input = complete();
  const sample = input.pilot.samples[0];
  delete sample.sourceRows;
  for (const rows of [undefined, []]) {
    if (rows) { sample.rows = []; sample.sourceRows = rows; }
    const {result} = run(input);
    assert.equal(result.state, 'incomplete');
    assert.equal(result.integrations[0].state, 'missing');
    assert.equal(result.next.stage, 'connect');
  }
});

test('reconciliation uses typed keys, ignores order, separates discrepancies and exposes no records', () => {
  const input = complete();
  const sample = input.pilot.samples[0];
  assert.deepEqual(run(input).result.integrations[0].comparison,
    {sourceRows:2, missing:0, unexpected:0, changed:0});
  sample.rows[0].pieces = 5;
  sample.rows[1].orderId = 'private-key';
  const {result} = run(input);
  assert.equal(result.state,'hold');
  assert.deepEqual(result.integrations[0].comparison,
    {sourceRows:2, missing:1, unexpected:1, changed:1});
  assert.deepEqual(result.integrations[0].issues, ['changed_record','missing_record','unexpected_record']);
  assert.match(result.next.action, /差异|对账/);
  assert.doesNotMatch(JSON.stringify(result), /private-key|O01|O02/);
  sample.rows = [];
  assert.equal(run(input).result.integrations[0].comparison.missing, 2);
  sample.sourceRows[0].pieces = null;
  assert.equal(run(input).result.integrations[0].state, 'failed');
  assert.equal(run(input).result.integrations[0].comparison, undefined);
  sample.sourceRows = [{orderId:'A',pieces:0},{orderId:'A',pieces:0}];
  assert.ok(run(input).result.integrations[0].issues.includes('duplicate_key'));
});

test('a quality limit violation on a small pilot is visible without claiming conclusive statistics', () => {
  const input = complete();
  const risk = input.pilot.readings.find(r => r.id === 'repeat');
  risk.current = 10; risk.count = 10;
  const {result} = run(input);
  assert.equal(result.state,'hold');
  assert.equal(result.metrics.find(m=>m.id==='repeat').state,'insufficient');
  assert.match(result.next.action,/样本.+(越界|超限|突破|底线)/);
  risk.count = 0;
  assert.equal(run(input).result.state,'incomplete');
});

test('an absolute quality breach still blocks when comparison periods coincide', () => {
  const input = complete();
  const risk = input.pilot.readings.find(r => r.id === 'repeat');
  risk.window = ' ' + risk.baselineWindow + ' ';
  risk.current = 1;
  for (const count of [1, 80]) {
    risk.count = count;
    const {result} = run(input);
    assert.equal(result.state, 'hold');
    assert.equal(result.next.stage, 'pilot');
    assert.equal(result.metrics.find(m => m.id === risk.id).state, 'incomparable');
    assert.match(result.next.action, /超限|未达目标/);
    assert.match(result.next.action, /观察窗口/);
    const issues = result.stages.find(stage => stage.id === 'pilot').issues.join(' ');
    assert.equal(/样本/.test(issues), count === 1);
  }
  risk.count = 0;
  assert.equal(run(input).result.state, 'incomplete');
  risk.count = 80;
  risk.current = 0;
  assert.equal(run(input).result.state, 'incomplete');
});

test('invisible marks cannot supply a key or hide that two observations share a window', () => {
  const input = complete();
  const risk = input.pilot.readings.find(r => r.id === 'repeat');
  risk.window = '　W\u200b1\u2060 ';
  const same = run(input).result;
  assert.equal(same.state, 'incomplete');
  assert.equal(same.metrics.find(m => m.id === risk.id).state, 'incomparable');
  risk.current = 1;
  assert.equal(run(input).result.state, 'hold');
  risk.current = 0;
  risk.window = 'W2';
  const sample = input.pilot.samples[0];
  sample.rows[0].orderId = sample.sourceRows[1].orderId = '\u200b\u2060';
  const failed = run(input).result;
  assert.equal(failed.state, 'hold');
  assert.deepEqual(failed.integrations[0].issues, ['empty_key']);
  sample.rows[0].orderId = 'O01\u200b';
  sample.sourceRows[1].orderId = 'O01';
  assert.deepEqual(run(input).result.integrations[0].issues, ['missing_record', 'unexpected_record']);
});

test('required plan and evidence text cannot consist of invisible characters', () => {
  const input = complete();
  const { checks, readings, samples } = input.pilot;
  for (const [record, names] of [
    [input, ['goal', 'industry', 'environment']], [input.context, ['organizationId', 'workId', 'revision']],
    [input.interfaces[0], ['source', 'destination', 'version']], [input.targets[0], ['unit', 'label']],
    [checks[0], ['by', 'ref', 'detail']], [readings[0], ['baselineWindow', 'window', 'ref']], [samples[0], ['ref']],
  ]) {
    for (const name of names) {
      const before = record[name];
      record[name] = '　\u200b\u200d\u2060\ufe0f ';
      assert.throws(() => run(input), /visible text/, name);
      record[name] = before;
    }
  }
  checks[0].by = '👩‍💻';
  checks[0].detail = 'مرحبا　复核完毕';
  readings[0].baselineWindow = '第 1 期';
  readings[0].window = '第 2 期';
  const original = structuredClone(input);
  const {result} = run(input);
  assert.equal(result.state, 'reviewable');
  assert.equal(result.stages[0].checks[0].by, checks[0].by);
  assert.equal(result.planSha256, input.pilot.planSha256);
  assert.deepEqual(input, original);
});

test('percent signs share bounds for the plan and both observations without changing submitted data', () => {
  const units = ['％', ' % ', '　％　', '﹪', '٪', '百分比', '百分数', '百分率',
    'percent', 'Percentage', 'per cent', 'PCT', '%\u200b', 'per\u200bcent'];
  for (const unit of units) {
    const input = complete();
    const target = input.targets.find(t => t.id === 'use');
    const reading = input.pilot.readings.find(r => r.id === target.id);
    target.unit = unit;
    const {pilot, ...plan} = input;
    pilot.planSha256 = run(plan).result.planSha256;
    reading.current = 150;
    assert.throws(() => run(input), /invalid percentage/, unit);
    reading.current = 100;
    reading.baseline = -1;
    assert.throws(() => run(input), /invalid percentage/, unit);
    reading.baseline = 0;
    const {result} = run(input);
    assert.equal(result.state, 'reviewable');
    assert.equal(result.metrics.find(m => m.id === target.id).unit, '%');
    assert.equal(result.planSha256, pilot.planSha256);
    assert.equal(target.unit, unit);
    target.target = 101;
    assert.throws(() => run(plan), /invalid percentage/, unit);
  }
});

test('negative percentage guardrails cannot pass and percentage points remain a separate unit', () => {
  const input = complete();
  const target = input.targets.find(t => t.id === 'repeat');
  const {pilot, ...plan} = input;
  pilot.readings.find(r => r.id === target.id).current = -1;
  target.unit = '百分比';
  pilot.planSha256 = run(plan).result.planSha256;
  assert.throws(() => run(input), /invalid percentage/);
  target.unit = '百分点';
  assert.equal(run(input).result.state, 'stale');
  pilot.planSha256 = run(plan).result.planSha256;
  assert.equal(run(input).result.metrics.find(m => m.id === target.id).unit, '百分点');
});

test('changing how a guardrail is evaluated invalidates receipts, changing an unrelated industry does not', () => {
  const input = complete();
  const different = structuredClone(policy);
  different.profiles.find(p=>p.id==='education').boundary += '更新';
  assert.equal(reviewDelivery(input, different).result.state,'reviewable');
  different.measures.guardrail.stage = 'evaluate';
  assert.equal(reviewDelivery(input, different).result.state,'stale');
});
