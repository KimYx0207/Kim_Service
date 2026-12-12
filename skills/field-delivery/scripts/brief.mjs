import { existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { readJson, requireValue } from './runtime.mjs';
import { selectFieldProfile } from './industry.mjs';

const policy = readJson(new URL('../policy.json', import.meta.url));
const { profiles, stages } = policy;
const { properties } = readJson(new URL('../schemas/input.schema.json', import.meta.url));
const usage = '用法：node scripts/brief.mjs "一句现场需求" [--industry 行业] 或 node scripts/brief.mjs --list';

function singleLine(value, field, label) {
  const { maxLength } = properties[field];
  requireValue(typeof value === 'string' && value.length <= maxLength && value.trim() &&
    !value.trimStart().startsWith('-') && !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(value),
    label + '须为单行文字，最长 ' + maxLength + ' 个字符。');
  return value.trim();
}

// Keep the user's words in a single code span. Neutralize markup and auto-links in plain text too.
function quote(value) {
  return '`' + value.replace(/[`<>[\]&.:@*_~|#$\\]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0)) + '`';
}

function chooseProfile(goal, industry) {
  const { matches, profile, workflowsFound = [] } = selectFieldProfile(policy, goal, industry);
  const hint = workflowsFound.length > 1 ? '。' + workflowsFound.join('、') + '需分别走查，先选一条流程。'
    : workflowsFound.length ? ' · ' + workflowsFound[0] : '';
  if (matches.length === 1) {
    return { profile, note: (industry ? '指定行业' : '建议参考，行业待确认') + ' · ' + profile.title + '（' + profile.id + '）' + hint };
  }
  const note = matches.length
    ? '行业候选有' + matches.map(p => p.title + '（' + p.id + '）').join('、') + '。请用 `--industry` 指定本次走查的行业。'
    : industry ? '指定行业 ' + quote(industry) + ' 暂未收录。' : '行业待确认。';
  return { profile, note: note + '请现场负责人确认适用范围' + (hint || '。') };
}

/** Create a preliminary field checklist from CLI arguments, without creating a project or receipt.
 * @param {string[]} args
 * @returns {string} Simplified Chinese Markdown
 */
export function brief(args) {
  if (args.length === 1 && args[0] === '--list') {
    return ['# 可用行业', '', '用 `--industry` 指定行业名称或代号。未收录的行业可以直接填原名。', '',
      ...profiles.map(p => '- ' + p.title + ' · `' + p.id + '`')].join('\n');
  }
  const flag = args.indexOf('--industry');
  requireValue(args.length === 1 || (args.length === 3 && (flag === 0 || flag === 1)), usage);
  const goal = singleLine(args[flag === 0 ? 2 : 0], 'goal', '需求');
  const industry = flag === -1 ? undefined : singleLine(args[flag + 1], 'industry', '行业');
  const { profile, note } = chooseProfile(goal, industry);
  const { walkthrough, fields, exception, outcome, guardrail, boundary } = profile;
  const lines = [
    '# 现场交付初步清单', '',
    '需求描述（待核对） ' + quote(goal), '', note, '',
    '**先找一笔失败记录。** 请操作人用脱敏样例重现问题，指出从哪一步开始与预期不符。', '',
    '以下是参考情境，先核实是否适用。' + boundary, '',
    '本清单未连接客户系统，不代表操作授权或验收结论。客户、事项编号、版本和可用环境待确认。',
  ];
  const examples = {
    discover: walkthrough,
    design: '建议衡量「' + outcome + '」，同时检查「' + guardrail + '」。请业务方约定目标、样本量和观察期。',
    build: '先把现场失败样例写成测试，再实现正常流程和人工纠错，保留修复前后的运行结果。',
    connect: '逐项确认两端的' + fields + '，标明来源、去向和转换规则。',
    evaluate: '在获准的测试环境验证这个例外。' + exception,
    pilot: '比较试点前后同口径的成效和异常。样本不足时继续观察，出现风险先暂停扩大范围。',
  };
  for (const stage of stages) {
    lines.push('', '## ' + stage.title, '');
    if (examples[stage.id]) lines.push('- [ ] ' + examples[stage.id]);
    for (const check of stage.checks) lines.push('- [ ] ' + check.action);
  }
  return lines.join('\n');
}

const entry = process.argv[1];
if (entry && existsSync(entry) && pathToFileURL(realpathSync(entry)).href === import.meta.url) {
  try {
    process.stdout.write(brief(process.argv.slice(2)) + '\n');
  } catch (error) {
    process.stderr.write((error.message === usage ? '' : error.message + '\n') + usage + '\n');
    process.exitCode = 1;
  }
}
