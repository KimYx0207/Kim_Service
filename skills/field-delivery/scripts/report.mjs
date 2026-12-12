import { createReadStream, existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { numericPrecisionError, readJson } from './runtime.mjs';
import { run } from './run.mjs';
import { breachedLimit, lacksSamples, verifyNumericPrecision } from './review.mjs';

const policy = readJson(new URL('../policy.json', import.meta.url));
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

const states = {
  hold: ['暂停推进', 'On hold'],
  incomplete: ['材料待补', 'More evidence needed'],
  stale: ['方案已变', 'Plan changed'],
  reviewable: ['可交人工复核', 'Ready for human review'],
  documented: ['已记录', 'Documented'],
  missing: ['待补充', 'Missing'],
  pass: ['填报通过', 'Reported pass'],
  fail: ['填报失败', 'Reported failure'],
  failed: ['发现问题', 'Issue found'],
  matched: ['样本符合约定', 'Sample matched'],
  met: ['读数达标', 'Target met'],
  missed: ['未达目标', 'Target missed'],
  insufficient: ['样本不足', 'Too few samples'],
  regressed: ['达标但有退步', 'Met but worse'],
  incomparable: ['两期不可比', 'Not comparable']
};

const faults = {
  duplicate_key: ['主键重复', 'Duplicate key'],
  changed_record: ['字段值不一致', 'Changed records'],
  missing_record: ['漏记', 'Missing records'],
  unexpected_record: ['多记', 'Extra records'],
  empty_key: ['主键为空', 'Blank key'],
  wrong_type: ['字段类型不符', 'Wrong field type'],
  missing_field: ['缺少字段', 'Missing field'],
  extra_field: ['有未约定字段', 'Unexpected field']
};

const stageNames = {
  discover: 'Field walkthrough', design: 'Scope and measures', build: 'Working build',
  connect: 'Data integration', evaluate: 'Testing and recovery', pilot: 'Limited pilot',
  handover: 'Training and handover', improve: 'Follow-up'
};

const checks = {
  workflow: 'Walk through one case with an operator. Note the trigger, manual steps, delays and rework.',
  domain: 'Confirm terminology, users, decisions reserved for people and who signs off.',
  scope: 'Agree on the smallest usable task, exclusions, budget and stop conditions.',
  design: 'Compare keeping or changing the process with building software. Set boundaries and points for human takeover.',
  privacy: 'Confirm data sources, minimum access, masking, retention and who can see results.',
  build: 'Run a clean build. Record the entry point, dependencies, build ID and output of one task.',
  contract: 'Check system boundaries, keys, units, version changes and how invalid data is isolated.',
  reconcile: 'Replay masked samples in an approved environment. Reconcile records and totals after retries and out-of-order delivery.',
  evaluation: 'Compare like-for-like cases covering normal use, exceptions, permissions and manual corrections.',
  rollback: 'Rehearse pausing, switching back and reconciling data. Record triggers, owners and recovery time.',
  pilot: 'Confirm the approved scope, initial users, comparison period, monitoring and escalation contacts.',
  rollout: 'Record the business owner’s decision to expand, pause or roll back and the evidence of what happened.',
  training: 'Have the new operator finish one task and handle an exception unaided. Note any blockers.',
  support: 'Confirm on-call coverage, alert rules, costs, escalation contacts and owners of open issues.',
  adoption: 'Compare active users with eligible users. Document why people stopped using the service.',
  feedback: 'Compare outcomes and side effects. Assign outstanding issues and agree on a review date.'
};

const metricGuidance = {
  missing: 'Add readings for both periods and cite their source.',
  missed: 'Investigate the missed target before another pilot.',
  insufficient: 'Meet the minimum sample count in each period.',
  incomparable: 'Supply a distinct comparison period.',
  regressed: 'Ask the business owner to review the decline despite meeting the target.'
};

// Localize the helper’s selected action. Never choose a different stage or recalculate its verdict.
function englishAction({ next, stages, metrics, integrations }) {
  if (next.stage === 'scope') return 'Keep earlier evidence separate. Collect new samples for the current plan.';
  if (next.stage === 'review') return 'Ask the customer owner to review each record against the original evidence and record the decision.';
  const stage = stages.find(item => item.id === next.stage);
  const check = stage.checks.find(item => item.action === next.action);
  if (check) return checks[check.id];
  const connection = integrations.find(item => next.action.endsWith(' · ' + item.id));
  if (next.stage === 'connect' && connection) return connection.state === 'missing'
    ? 'Provide a masked sample for ' + connection.id + '.'
    : 'Correct the sample errors for ' + connection.id + ' and replay in an approved environment.';
  if (next.action.endsWith(' · ' + policy.actions.earlyRisk)) return 'The sample is small, but a quality limit was breached. Review the incident before continuing.';
  if (next.action.endsWith(' · ' + policy.actions.missed + policy.actions.incomparable)) {
    return 'A quality limit was breached. Pause the pilot, investigate the breach and supply a distinct comparison period.';
  }
  const metric = metrics.find(item => next.action === item.label + ' · ' + policy.actions[item.state]);
  if (metric) return metric.label + ' · ' + metricGuidance[metric.state];
  if (next.stage === 'design') return 'Define outcome, quality and adoption targets, periods and minimum sample sizes.';
  return 'Document the data source, destination and field definitions for at least one handoff.';
}

// Only use policy labels, enumerated results and fingerprints. In particular,
// next.action may embed a customer-defined metric or an interface identifier.
function handoverSummary({ result, inputSha256 }, en) {
  const t = (zh, english) => en ? english : zh;
  const { state, stages, next, metrics, integrations, planSha256 } = result;
  const title = id => en ? stageNames[id] : policy.stages.find(stage => stage.id === id)?.title;
  const combine = values => [...new Set(values)].join(t('、', ', '));
  const lines = [t('现场核验摘要', 'Field review summary') + ' · ' + t(...states[state])];
  if (state === 'stale') {
    lines.push(t('另存旧记录，按当前方案重新采样。', 'Keep earlier evidence separate. Collect samples for the current plan.'));
  } else if (state === 'reviewable') {
    lines.push(t('请负责人对照原件复核。', 'Ask the owner to verify the original evidence.'));
  } else {
    lines.push(t('先核对', 'Review first') + ' · ' + title(next.stage));
    const failed = stages.filter(s => s.state === 'failed').map(s => title(s.id));
    if (failed.length) lines.push(t('发现问题', 'Issues') + ' · ' + combine(failed));
    const gaps = integrations.flatMap(item => item.state === 'missing'
      ? [t(...states.missing)] : item.issues.map(code => t(...faults[code])));
    if (gaps.length) lines.push(t('接口样本', 'Interface samples') + ' · ' + combine(gaps));
    const kinds = { outcome: t('业务成效', 'Outcomes'), guardrail: t('质量底线', 'Guardrails'), adoption: t('实际使用', 'Adoption') };
    for (const [kind, label] of Object.entries(kinds)) {
      const findings = metrics.filter(m => m.kind === kind && m.state !== 'met');
      const notes = findings.map(m => t(...states[m.state]));
      if (findings.some(breachedLimit)) notes.push(t('质量指标超限', 'Quality limit exceeded'));
      if (findings.some(m => m.state === 'incomparable' && lacksSamples(m))) notes.push(t(...states.insufficient));
      if (notes.length) lines.push(label + ' · ' + combine(notes));
    }
  }
  lines.push('', t('请用原始材料核实项目、版本和异常。摘要不代表验收或上线授权。',
    'Verify scope, revision and issues against the originals. This is not acceptance or deployment approval.'),
    t('方案指纹', 'Plan') + ' · SHA-256 ' + planSha256,
    t('输入指纹', 'Input') + ' · SHA-256 ' + inputSha256);
  return lines.join('\n');
}

/** Render a self-contained review copy from a validated field-delivery receipt. */
export function renderReport(receipt, locale = 'zh-CN') {
  const en = locale === 'en';
  const t = (zh, english) => en ? english : zh;
  const { context, result } = receipt;
  const { stages, state, next, profile, integrations, metrics, planSha256 } = result;
  const title = t('现场交付核对单', 'Field delivery review');
  const name = stage => en ? stageNames[stage.id] : stage.title;
  const focus = stages.find(item => item.id === next.stage);
  const flag = code => `<span class="flag ${escape(code)}">${t(...states[code])}</span>`;
  const caption = text => `<small>${escape(text)}</small>`;
  const tally = (items, match) => items.filter(match).length + ' / ' + items.length;
  const stat = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const statistics = [
    stat(t('已记录阶段', 'Stages documented'), tally(stages, s => s.state === 'documented')),
    stat(t('样本符合约定的接口', 'Interfaces with matching samples'),
      integrations.length ? tally(integrations, item => item.state === 'matched') : t('未定义', 'Not defined')),
    stat(t('达标且未退步的指标', 'Targets met without decline'),
      metrics.length ? tally(metrics, item => item.state === 'met') : t('未定义', 'Not defined'))
  ].join('');

  // Only pass formatted cells, never arbitrary receipt objects, into the document.
  function table(label, headers, rows) {
    const head = headers.map(header => `<th scope="col">${header}</th>`).join('');
    const body = rows.map(([key, ...cells]) => `<tr><th scope="row">${key}</th>${cells.map((cell, i) =>
      `<td data-label="${headers[i + 1]}">${cell}</td>`).join('')}</tr>`).join('');
    return `<table aria-label="${label}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  const metricTitle = t('试点指标', 'Pilot measures');
  const categories = {
    outcome: t('业务成效', 'Outcome'), guardrail: t('质量与风险', 'Quality and risk'),
    adoption: t('实际使用', 'Adoption')
  };
  const metricRows = metrics.map(m => {
    const unit = m.unit === '%' ? '%' : ' ' + m.unit;
    const reading = (value, count, window) => value === undefined ? '—'
      : `<b>${escape(value + unit)}</b>${caption(window + ' · n=' + count)}`;
    const difference = m.delta === undefined ? '—' : escape((m.delta > 0 ? '+' : '') + m.delta +
      (m.unit === '%' ? t(' 个百分点', ' pp') : unit));
    return [
      escape(m.label) + caption(categories[m.kind] + ' · ' + m.id),
      escape((m.direction === 'lower' ? '≤ ' : '≥ ') + m.target + unit) +
        caption(t('每期至少 ', 'Min. per period ') + m.minSamples),
      reading(m.baseline, m.baselineCount, m.baselineWindow), reading(m.current, m.count, m.window),
      difference, flag(m.state)
    ];
  });
  const comparison = metrics.length ? table(metricTitle, [
    t('指标', 'Measure'), t('目标', 'Target'), t('基线', 'Baseline'), t('本期', 'Current'),
    t('变化', 'Change'), t('核对结果', 'Result')
  ], metricRows) : `<p>${t('尚未定义指标。请补充业务成效、风险和实际使用目标。',
    'No metrics defined. Specify outcomes, risk limits and adoption targets.')}</p>`;

  const integrationTitle = t('接口样本', 'Interface samples');
  const pairSummary = item => {
    if (!item.comparison) return item.issues.map(key => t(...faults[key])).join(t('、', ', ')) || '—';
    const { missing, unexpected, changed } = item.comparison;
    return t('缺少 ' + missing + '，多出 ' + unexpected + '，值不一致 ' + changed,
      missing + ' missing, ' + unexpected + ' extra, ' + changed + ' changed');
  };
  const samples = integrations.length ? table(integrationTitle, [
    t('接口与版本', 'Interface and version'), t('来源与去向', 'Data flow'), t('来源 / 接收', 'Sent / received'),
    t('核对结果', 'Result'), t('异常类型', 'Issues')
  ], integrations.map(item => [
    escape(item.id) + caption(item.version), escape(item.source) + ' → ' + escape(item.destination),
    escape((item.comparison?.sourceRows ?? '—') + ' / ' + item.rows), flag(item.state), pairSummary(item)
  ])) : `<p>${t('尚未定义接口。请列出来源、去向和字段约定。', 'No interfaces defined. Document the source, destination and fields.')}</p>`;

  const stageList = stages.map(stage => {
    const tasks = stage.checks.map(check =>
      `<li>${flag(check.state)}<span>${escape(en ? checks[check.id] : check.action)}</span></li>`).join('');
    const notes = !stage.issues.length ? '' : en
      ? caption('Open issues: ' + stage.issues.length)
      : stage.issues.map(caption).join('');
    return `<li><h3>${escape(name(stage))} ${flag(stage.state)}</h3><ul>${tasks}</ul>${notes}</li>`;
  }).join('');
  const scope = [context.organizationId, context.workId, context.revision].map(escape).join(' / ');
  return `<!doctype html>
<html lang="${t('zh-CN', 'en')}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · ${escape(context.workId)}</title>
<style>${style}</style>
</head>
<body>
<main>
<header>
<div class="line"><b>${escape(en ? profile.english : profile.title)}</b><span>${scope}</span></div>
<h1>${title} ${flag(state)}</h1>
<p>${t('仅核对填报材料和样本，不代表客户验收或上线授权。原始凭证须由负责人另行核实。',
  'This review covers submitted records and samples only. It is not customer acceptance or deployment approval. The owner must verify original evidence.')}</p>
<div class="next"><b>${t('下一步', 'Next step')}${focus ? ' · ' + escape(name(focus)) : ''}</b>
<p>${escape(en ? englishAction(result) : next.action)}</p></div>
<dl>${statistics}</dl>
<details><summary>${t('交接摘要', 'Handover summary')}</summary>
<pre tabindex="0">${escape(handoverSummary(receipt, en))}</pre></details>
</header>
<section class="measures"><h2>${metricTitle}</h2>
${comparison}
${metrics.length ? caption(t('n 为各期样本数。变化按本期减基线计算，百分比之差用百分点表示。缺失的读数以“—”标记。',
  'n is the sample count per period. Change is current minus baseline. Percentage differences use percentage points (pp). A dash marks a missing reading.')) : ''}
</section>
<section class="samples"><h2>${integrationTitle}</h2>${samples}</section>
<section><h2>${t('分阶段核对', 'Stage checklist')}</h2><ol>${stageList}</ol></section>
<footer>${t('方案指纹', 'Plan fingerprint')} · SHA-256 <code>${escape(planSha256)}</code>
${caption(t('本页不含样本原文和人员记录。请使用相同版本的原始材料复核。', 'Sample rows and personnel records are omitted. Review the original evidence for the same revision.'))}</footer>
</main>
</body>
</html>`;
}

const style = `
:root {
  color-scheme: light dark;
  --page: #eef3f4; --paper: #fff; --ink: #182b35; --sub: #4a626e;
  --rule: #d2dfe3; --soft: #f3f7f8; --accent: #006c60; --tint: #e8f6f1;
  --warning: #8b4c00; --error: #a22b35;
}
@media (prefers-color-scheme: dark) {
  :root {
    --page: #0e181d; --paper: #15242c; --ink: #f0f6f8; --sub: #b6c8cf;
    --rule: #39505d; --soft: #1e323d; --accent: #85dfc8; --tint: #163b38;
    --warning: #ffd28e; --error: #ffa6a6;
  }
}
* { box-sizing: border-box }
body { margin: 0; background: var(--page); color: var(--ink); font: 1rem/1.6 system-ui, "Microsoft YaHei", sans-serif }
main { max-width: 68rem; margin: 2rem auto; padding: clamp(1rem,4vw,3rem); background: var(--paper); overflow-wrap: anywhere; border-top: .32rem solid var(--accent) }
h1,h2,h3,p,dl,dd,ol,ul { margin: 0 }
h1 { margin: .6rem 0; font-size: clamp(1.6rem,4vw,2.25rem); line-height: 1.3 }
h2 { margin: 2rem 0 .7rem; font-size: 1.28rem }
h3 { font-size: 1.03rem }
small,footer,.line,dt,header > p { color: var(--sub) }
small { display: block; margin-top: .25rem; font-weight: 400; font-size: .84rem }
.line { display: flex; justify-content: space-between; gap: .25rem 1rem; flex-wrap: wrap; font-size: .91rem }
.line b,.next b { color: var(--accent) }
.next { margin: 1.35rem 0; padding: .85rem 1rem; background: var(--tint); border-left: .22rem solid var(--accent) }
.next p { margin-top: .25rem }
summary { width: fit-content; padding-block: .6rem; cursor: pointer; color: var(--accent); font-weight: 600 }
pre { margin: 0; padding: .85rem; background: var(--soft); font: inherit; font-size: .92rem; white-space: pre-wrap; user-select: all }
dl { display: grid; grid-template-columns: repeat(3,1fr); gap: .8rem; padding: .25rem 0 1rem; border-bottom: 1px solid var(--rule) }
dt { font-size: .9rem }
dd { font-size: 1.28rem; font-weight: 650 }
.flag { display: inline-block; padding: .12rem .46rem; background: var(--soft); border: 1px solid currentColor; border-radius: .3rem; font-size: .82rem; font-weight: 600; line-height: 1.4; vertical-align: middle; color: var(--accent) }
h1 .flag, h3 .flag { margin-inline-start: .4rem }
.hold,.failed,.fail,.missed,.regressed { color: var(--error) }
.missing,.incomplete,.stale,.insufficient,.incomparable { color: var(--warning) }
table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: .93rem }
table,dd { font-variant-numeric: tabular-nums }
th,td { padding: .65rem .55rem; text-align: left; vertical-align: top; border-bottom: 1px solid var(--rule) }
thead th { background: var(--soft); font-weight: 600 }
.measures th:first-child { width: 21% }
.measures :is(th,td):nth-child(n+2):nth-child(-n+5),.samples :is(th,td):nth-child(3) { text-align: right }
.samples th:nth-child(3) { width: 12% }
.samples th:nth-child(2) { width: 28% }
ol { padding: 0; list-style: none; display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: .8rem 1.6rem }
ol > li { padding: .8rem 0; border-top: 1px solid var(--rule) }
ul { list-style: none; padding: 0 }
ul li { display: grid; grid-template-columns: auto 1fr; align-items: start; gap: .6rem; margin-top: .65rem; font-size: .91rem }
footer { padding-top: 1rem; margin-top: 1.6rem; border-top: 1px solid var(--rule); font-size: .85rem }
@media screen and (max-width: 49rem) {
  main { margin: 0 }
  ol,dl { grid-template-columns: 1fr }
  dl { gap: .4rem }
  dl div { display: flex; justify-content: space-between; align-items: baseline; gap: .6rem }
  dd { font-size: 1rem }
  table,tbody,tr,th[scope="row"] { display: block }
  thead { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden }
  tr { margin-top: .75rem; border: 1px solid var(--rule) }
  table th[scope="row"]:first-child { width: auto; background: var(--soft) }
  td { display: grid; grid-template-columns: minmax(5rem,34%) 1fr; gap: .1rem .5rem; text-align: right }
  td::before { content: attr(data-label); text-align: left; color: var(--sub); grid-row: span 2 }
  td .flag { justify-self: end }
  td:last-child { border: 0 }
}
@page { size: A4; margin: 14mm }
@media print {
  details { display: none }
  :root { color-scheme: light; --page: white; --paper: white; --ink: #111; --sub: #333; --soft: white; --rule: #aaa; --accent: #154a45; --tint: white; --error: #791f28; --warning: #673e00 }
  html { font-size: 10pt }
  main { margin: 0; padding: 0; max-width: none }
  thead { display: table-header-group }
  ol { display: block }
  h2,h3 { break-after: avoid }
  tr,li,.next,dl,footer { break-inside: avoid }
  th,td { padding: .4rem }
}
`;

async function command(args) {
  const en = args.includes('--en');
  const summary = args.includes('--summary');
  const flags = args.filter(arg => arg !== '--en' && arg !== '--summary');
  const example = flags.length === 1 && flags[0] === '--example';
  const stdin = flags.length === 2 && flags[0] === '--input-json' && flags[1] === '-';
  if ((!example && !stdin) || args.length !== flags.length + Number(en) + Number(summary)) {
    throw new Error('node scripts/report.mjs (--example | --input-json -) [--en] [--summary]');
  }
  const stream = example ? createReadStream(new URL('../examples/input.json', import.meta.url)) : process.stdin;
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > policy.maxInputBytes) throw new Error('Input exceeds byte limit');
    chunks.push(chunk);
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  const input = JSON.parse(text);
  verifyNumericPrecision(text);
  const receipt = run(input);
  return summary ? handoverSummary(receipt, en) : renderReport(receipt, en ? 'en' : 'zh-CN');
}

const entry = process.argv[1];
if (entry && existsSync(entry) && pathToFileURL(realpathSync(entry)).href === import.meta.url) {
  try {
    process.stdout.write(await command(process.argv.slice(2)) + '\n');
  } catch (error) {
    // Parser and validator errors can include private values from the input.
    const en = process.argv.includes('--en');
    const message = error.message === numericPrecisionError
      ? (en ? 'Check numeric precision. Use integer minor units or normalized strings.'
        : '数值精度不足。金额请用分等最小单位的整数，精确对账字段可以改用统一格式的字符串。')
      : en
      ? 'Check the input against the field-delivery schema and byte limit.'
      : '请核对输入格式、字段和大小限制。';
    process.stderr.write((error.message.startsWith('node scripts/report.mjs') ? error.message : message) + '\n');
    process.exitCode = 1;
  }
}
