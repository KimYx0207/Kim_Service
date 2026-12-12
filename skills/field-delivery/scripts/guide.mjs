import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { brief } from './brief.mjs';
import { selectFieldProfile } from './industry.mjs';
import { readJson } from './runtime.mjs';

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function examples(policy) {
  const goals = ['现场走查', ...policy.workflows.map(w => w.title)];
  // The same checklist lines recur across industries. Store each line once, including blank lines.
  const lines = new Map();
  const cards = policy.profiles.map(({ id }) => goals.map(goal => {
    const { profile } = selectFieldProfile(policy, goal, id);
    const { walkthrough, fields, exception, outcome, guardrail } = profile;
    const markdown = brief([goal, '--industry', id]).split('\n').map(line => {
      if (!lines.has(line)) lines.set(line, lines.size);
      return lines.get(line);
    });
    return { values: [walkthrough, fields, exception, outcome, guardrail], markdown };
  }));
  return JSON.stringify({ cards, lines: [...lines.keys()] })
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function useGuide() {
  const query = document.querySelector('#query');
  const workflow = document.querySelector('#workflow');
  const items = [...document.querySelectorAll('#profiles details')];
  const count = document.querySelector('#count');
  const general = document.querySelector('#general');
  const { cards, lines } = JSON.parse(document.querySelector('#examples').textContent);
  function filter() {
    const text = query.value.trim().toLowerCase();
    const terms = text.split(/\s+/u);
    const visible = items.filter(item => {
      const context = (item.dataset.terms + ' ' + item.textContent).toLowerCase();
      item.hidden = !terms.every(term => context.includes(term));
      if (item.hidden) item.open = false;
      return !item.hidden;
    });
    document.querySelector('#empty').hidden = visible.length > 0;
    count.textContent = text ? '找到 ' + visible.length + ' 项' : (items.length - 1) + ' 个行业 · 1 份通用参考';
    if (!visible.length) {
      general.hidden = false;
      general.open = true;
    } else if (!visible.some(item => item.open)) visible[0].open = true;
  }
  function refresh() {
    items.forEach((item, i) => {
      const { values } = cards[i][workflow.selectedIndex];
      item.querySelectorAll('summary span, dd').forEach((field, j) => { field.textContent = values[j]; });
    });
    filter();
  }
  items.forEach((item, i) => {
    item.addEventListener('toggle', () => {
      if (item.open) for (const other of items) if (other !== item) other.open = false;
    });
    const save = item.querySelector('button');
    save.hidden = false;
    save.addEventListener('click', () => {
      const card = cards[i][workflow.selectedIndex];
      const text = card.markdown.map(index => lines[index]).join('\n');
      const link = document.createElement('a');
      link.download = [item.id, workflow.value, '现场走查'].filter(Boolean).join('-') + '.md';
      link.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
  });
  const stages = [...document.querySelectorAll('#stages details')];
  let collapsed = [];
  window.addEventListener('beforeprint', () => {
    collapsed = stages.filter(stage => !stage.open);
    for (const stage of collapsed) stage.open = true;
  });
  window.addEventListener('afterprint', () => {
    for (const stage of collapsed) stage.open = false;
  });
  document.querySelector('.search').hidden = false;
  query.addEventListener('input', filter);
  workflow.addEventListener('change', refresh);
  refresh();
}

function industryCard(profile, aliases) {
  const { id, title, english, walkthrough, fields, exception, outcome, guardrail, boundary } = profile;
  const terms = [id, title, english, ...(aliases[id] ?? [])].join(' ');
  return `<details name="industry" id="${escape(id)}" data-terms="${escape(terms)}">
<summary><strong>${escape(title)}</strong><span>${escape(walkthrough)}</span></summary>
<div class="case"><dl><dt>先核对</dt><dd>${escape(fields)}</dd><dt>再试一次</dt><dd>${escape(exception)}</dd>
<dt>成效指标</dt><dd>${escape(outcome)}</dd><dt>同时看</dt><dd>${escape(guardrail)}</dd></dl>
<div class="scope"><strong>需要人来判断</strong><p>${escape(boundary)}</p><small>行业代号 <code>${escape(id)}</code></small>
<button type="button" hidden>保存现场走查提纲 (.md)</button></div></div></details>`;
}

export function renderGuide() {
  const policy = readJson(new URL('../policy.json', import.meta.url));
  const aliases = readJson(new URL('../industry-aliases.json', import.meta.url));
  const script = '(' + useGuide.toString().replace(/\r\n?/g, '\n') + ')();';
  const digest = createHash('sha256').update(script).digest('base64');
  const options = policy.workflows.map(w => `<option value="${escape(w.id)}">${escape(w.title)}</option>`);
  const stages = policy.stages.map(stage => `<li><details>
<summary><strong>${escape(stage.title)}</strong><span>${escape(stage.deliverable)}</span></summary>
<ul>${stage.checks.map(check => '<li>' + escape(check.action) + '</li>').join('')}</ul></details></li>`);
  return `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${digest}'; base-uri 'none'; form-action 'none'">
<title>现场交付速查 · Kim Service</title>
<style>${styles}</style></head>
<body><main>
<header><b>Kim Service　 /　现场交付</b><a href="#stages">交付流程</a></header>
<div class="intro"><h1>从一笔出错的业务开始</h1>
<p>请一线人员用脱敏样例重现问题，找到第一次出错的位置。实际流程、目标和验收人由项目现场确认。</p></div>
<div class="search" hidden>
<label>找行业<input type="search" id="query" autocomplete="off" spellcheck="false" placeholder="搜行业、现场问题或指标" aria-controls="profiles"></label>
<label>要核对的流程<select id="workflow" aria-controls="profiles"><option value="">各行业原例</option>${options.join('')}</select></label>
<output id="count" aria-live="polite"></output></div>
<p id="empty" hidden>没找到匹配的行业。可先参照通用走查方式，由现场负责人补全术语和判断标准。</p>
<div class="list" id="profiles">${policy.profiles.map(p => industryCard(p, aliases)).join('\n')}</div>
<section id="stages"><h2>从走查到交接，逐步留下哪些证据</h2><ol>${stages.join('\n')}</ol></section>
<footer>本页可离线查阅。搜索内容不上传、不保存。对照数据应使用相同统计口径，质量超限时先暂停扩大试点。真实操作与验收由获授权的负责人决定。</footer>
</main>
<script type="application/json" id="examples">${examples(policy)}</script>
<script>${script}</script></body></html>`;
}

const styles = `
:root{color-scheme:light dark;--bg:#f6f7f6;--fg:#1b2d30;--mid:#526569;--page:#fff;--sub:#eff5f4;--ink:#066654;--edge:#dde4e3;--rule:#b9ceca}
@media(prefers-color-scheme:dark){:root{--bg:#10181b;--fg:#f3f7f7;--page:#172328;--mid:#b8c8cc;--ink:#9fe4cf;--edge:#33474a;--sub:#1d3434;--rule:#547973}}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.58 system-ui,"Microsoft YaHei",sans-serif}
main{max-width:65rem;margin:auto;padding:2rem clamp(1rem,4vw,3.5rem) 4rem}
h1,h2,p,dl,dd,ol{margin:0}h1{font-size:clamp(1.6rem,4vw,2.15rem);font-weight:680;margin:.45rem 0}h2{font-size:1.16rem;margin:1.75rem 0 .65rem}
header,.search,label{display:flex;gap:.7rem;align-items:center}header,.search{justify-content:space-between;flex-wrap:wrap}
header,small,dt,button,footer,.search{font-size:.89rem}header b,a,details[open] summary strong{color:var(--ink)}
a,button{font-weight:600;text-underline-offset:.24em}:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
header{border-bottom:1px solid var(--rule);padding-bottom:1rem}p,summary span,small,dt,footer,.search{color:var(--mid)}
.intro{padding:1.3rem 0}.intro p{max-width:50rem}.search{margin-bottom:.7rem}label{flex:auto}
input,select,button{font:inherit;line-height:1.5;background:var(--page);border:1px solid var(--rule);border-radius:.5rem;padding:.6rem .75rem;min-width:0;flex:1;color:var(--fg)}
button{display:block;cursor:pointer;margin-top:.7rem;background:var(--sub);color:var(--ink);font-size:.9rem}
.list,ol{background:var(--page);border-radius:.85rem;border:1px solid var(--edge);overflow:hidden}
details+details,ol>li+li{border-top:1px solid var(--edge)}
summary{display:grid;grid-template-columns:minmax(11rem,27%) 1fr 1rem;align-items:center;padding:.87rem 1.2rem;outline-offset:-3px;gap:1rem;cursor:pointer;list-style:none}
summary::-webkit-details-marker{display:none}summary:hover,details[open] summary{background:var(--sub)}
summary:after{content:'＋';font-weight:600;color:var(--ink)}details[open] summary:after{content:'－'}
summary span,.case,ol{font-size:.94rem}
.case{display:grid;grid-template-columns:2fr 1fr;gap:1.4rem;padding:1.15rem 1.2rem 1.35rem}
dl{display:grid;grid-template-columns:max-content 1fr;gap:.54rem 1.3rem}
.scope{border-left:2px solid var(--rule);padding-left:1rem}.scope p{margin:.25rem 0 .55rem}code{overflow-wrap:anywhere}
ol{padding:0;counter-reset:step;list-style:none}ol>li{counter-increment:step}
ol strong:before{content:counter(step,decimal-leading-zero);font-variant-numeric:tabular-nums;color:var(--ink);margin-right:.8rem}
ul{padding:0 1.2rem 0 2.6rem;list-style:disc}ul li+li{margin-top:.4rem}footer{margin-top:1rem}#empty{background:var(--sub);padding:1rem}
@media (max-width:42rem){
  main{padding-top:1.05rem}summary{grid-template-columns:1fr auto;gap:.22rem .8rem}summary:after{grid-column:2;grid-row:1}summary span{grid-column:1/-1}
  summary,.case{padding:.85rem}dl{column-gap:.9rem}.case{grid-template-columns:1fr;gap:.8rem}
  .scope{border:0;border-top:1px solid var(--edge);padding:.7rem 0 0}label{flex-basis:100%}.search output{min-height:1.4rem}
}
@media print{
  .search label:first-child,output,a,button,summary:after,#profiles details:not([open]){display:none}
  :root{color-scheme:light;--fg:black;--mid:#222;--ink:#222;--page:white;--bg:white;--sub:white}
  main{padding:0}details,ol>li{break-inside:avoid}ol,.list{overflow:visible}select{appearance:none;border:none}
}
`;

const entry = process.argv[1];
if (entry && existsSync(entry) && pathToFileURL(realpathSync(entry)).href === import.meta.url) {
  if (process.argv.length === 2) process.stdout.write(renderGuide() + '\n');
  else {
    process.stderr.write('用法：node scripts/guide.mjs > 行业交付速查.html\n');
    process.exitCode = 1;
  }
}
