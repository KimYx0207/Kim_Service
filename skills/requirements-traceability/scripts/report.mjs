function showReview(reports) {
  const get = id => document.getElementById(id);
  const statuses = { unobserved: '未观察', incomplete: '需补证据', failed: '有失败', reviewable: '可人工复核' };
  const labels = { normal: '正常', failure: '异常', recovery: '恢复', permissions: '权限' };
  const source = get('source'), type = get('kind'), group = get('group'), search = get('filter'), state = get('state');
  function options(select, values, first) {
    select.replaceChildren(new Option(first, ''), ...[...new Set(values)].sort().map(value => new Option(value, value)));
  }
  function element(tag, text, className = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }
  function rows() {
    const report = reports[source.selectedIndex];
    const query = search.value.trim().toLowerCase();
    const matches = report.items.filter(item =>
      (!type.value || item.kind === type.value) && (!group.value || item.group === group.value) &&
      (!state.value || item.status === state.value) &&
      [item.id, item.group, item.kind, ...item.checks.map(c => c.detail)].some(v => v?.toLowerCase().includes(query)));
    get('count').textContent = '显示 ' + matches.length + ' / ' + report.items.length + ' 个入口';
    const results = get('results');
    results.replaceChildren();
    if (!matches.length) results.append(element('p', '没有匹配项。请修改关键词或清除筛选。', 'empty'));
    for (const item of matches) {
      const row = document.createElement('details');
      const title = document.createElement('summary');
      title.append(element('b', item.id), element('span', item.kind), element('span', item.group),
        element('strong', statuses[item.status], item.status));
      const body = element('section', '');
      if (item.missing.length) body.append(element('p', '缺少观察记录　' + item.missing.map(s => labels[s]).join('、')));
      for (const check of item.checks) {
        const stale = check.implementationRevision !== report.implementationRevision;
        const status = stale ? '版本已变，需复测' : check.status === 'pass' ? '报告通过' : '报告失败';
        body.append(element('b', [labels[check.scenario], check.detail, status].filter(Boolean).join(' · ')),
          element('p', '预期　' + check.expected), element('p', '实际　' + check.observed),
          element('code', check.evidence + ' · ' + check.implementationRevision));
      }
      row.append(title, body);
      results.append(row);
    }
  }
  function selectReport() {
    const report = reports[source.selectedIndex];
    get('ref').textContent = report.source;
    get('revision').textContent = '基准 ' + report.revision + (report.environment
      ? '　环境 ' + report.environment + '　实现 ' + report.implementationRevision : '　尚未提供实测记录');
    const cards = get('counts');
    cards.replaceChildren();
    for (const [key, label] of Object.entries(statuses)) {
      const card = element('div', '');
      card.append(element('span', label), element('b', String(report.summary[key])));
      cards.append(card);
    }
    options(type, report.items.map(item => item.kind), '所有接口');
    options(group, report.items.map(item => item.group), '所有类别');
    state.value = search.value = '';
    rows();
  }
  for (const [i, report] of reports.entries()) {
    const name = report.source.split('/tree/')[0].split('/').pop();
    source.add(new Option(name + ' · ' + report.version, String(i)));
  }
  for (const [key, label] of Object.entries(statuses)) state.add(new Option(label, key));
  source.onchange = selectReport;
  for (const control of [type, group, state]) control.onchange = rows;
  search.oninput = rows;
  get('reset').onclick = () => { selectReport(); search.focus(); };
  selectReport();
}

export function renderReport(reports) {
  const data = JSON.stringify(reports).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<title>功能对照与验收 · Kim Service</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f6f2;color:#172f31;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif}
main,header>div{max-width:1100px;margin:auto;padding:26px 24px}header{background:#123838;color:white}header small{color:#a6dfcc;font-weight:650;letter-spacing:2px}
h1{font-size:clamp(24px,4vw,34px);margin:5px 0 12px}h2{font-size:16px;margin:18px 0 10px}p{margin:5px 0}
#ref,#revision,code{font:13px/1.6 ui-monospace,monospace;overflow-wrap:anywhere;color:#426366}
#ref,#revision{color:#d1e8e0}header select{margin-bottom:10px;min-width:260px}
select,input,button{font:inherit;color:inherit;background:white;padding:9px 12px;border:1px solid #b2c5c0;border-radius:7px;max-width:100%;min-width:0}
select{color:#173735}button,select,summary{cursor:pointer}button{background:#10665c;color:white;border:0}
:focus-visible{outline:3px solid #e78a2e;outline-offset:2px}
#counts,.filters{display:grid;gap:12px;grid-template-columns:repeat(4,1fr)}#counts div{background:white;border:1px solid #dce5df;border-radius:10px;padding:14px 18px}
#counts b{display:block;font-size:29px;line-height:1.3}#counts span,summary span{color:#51696b}aside{padding:15px 0 22px}
.filters{grid-template-columns:1.5fr 1fr 1.2fr 1fr auto}details{background:#fff;border-bottom:1px solid #dfe7e0}
summary{padding:12px 16px;display:grid;grid-template-columns:minmax(0,1.6fr) 1fr 1fr .7fr;align-items:center;gap:8px;overflow-wrap:anywhere}
summary:hover,details[open] summary{background:#e5f1ed}summary b:before{content:'+';margin-right:12px;color:#12695c}
details[open] summary b:before{content:'−'}strong{font-size:13px;justify-self:end;border-radius:6px;padding:3px 9px;background:#eef1f1;color:#425459}
.failed{background:#fce2df;color:#9b271a}.incomplete{background:#fff1d2;color:#754500}.reviewable{background:#dcf3e5;color:#146342}
section,.empty{padding:15px 26px;overflow-wrap:anywhere}section code{display:block;margin-bottom:10px}section p{white-space:pre-wrap}
@media(max-width:720px){main,header>div{padding:20px 14px}#counts,.filters,summary{grid-template-columns:repeat(2,minmax(0,1fr))}
#counts div{padding:10px 12px}#filter,summary b{grid-column:1/-1}summary strong{grid-row:3;justify-self:start}summary{padding:10px 12px}}
</style></head><body><header><div><small>KIM SERVICE　/　验收记录</small><h1>功能对照与验收</h1>
<select id="source" aria-label="基准版本"></select><div id="ref"></div><div id="revision"></div></div></header>
<main><div id="counts"></div><aside>同名的不同接口分别核对。展开一行可查正常、异常、恢复和权限记录。汇总只反映提交的观察，未经独立验收，保留原能力。</aside>
<div class="filters"><input type="search" id="filter" aria-label="搜索入口" placeholder="搜索入口或类别"><select id="kind" aria-label="接口类型"></select>
<select id="group" aria-label="功能类别"></select><select id="state" aria-label="验收状态"><option value="">所有状态</option></select>
<button id="reset">清除筛选</button></div><h2 id="count" aria-live="polite"></h2><div id="results"></div></main>
<script>(${showReview.toString()})(${data})</script></body></html>\n`;
}
