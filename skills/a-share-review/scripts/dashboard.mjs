import { review } from './review.mjs';

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const html = value => String(value).replace(/[&<>"']/gu, c => escapes[c]);

function card(row, index) {
  const sources = row.observations.map(o => `<li>${html(o.source)}
    <strong>${o.value ?? '缺失'}</strong>
    <small>${o.date} · ${html(o.subject)} · ${html(o.metric)} · ${html(o.basis)}</small></li>`).join('');
  const evidence = row.verified
    ? `<dt>支持依据</dt><dd>${html(row.support)}</dd><dt>反向证据</dt><dd>${html(row.counter)}</dd>
       <dt>观察条件</dt><dd>${html(row.condition)}</dd>`
    : '';
  return `<article id="record-${index}" data-status="${row.verified ? 'verified' : 'unresolved'}">
    <h3>${html(row.subject)} · ${html(row.metric)}
      <span class="status${row.verified ? '' : ' pending'}">${row.verified ? '已核对' : '待核对'}</span></h3>
    <p class="basis">${html(row.basis)} · 允许差值 ≤ ${row.tolerance}</p>
    ${sources ? '<ul>' + sources + '</ul>' : '<p>暂无来源记录</p>'}
    ${row.verified ? '' : '<aside>暂不用于判断。' + row.reasons.join('，') + '。</aside>'}
    <dl>${evidence}<dt>未知项</dt><dd>${html(row.unknown)}</dd></dl>
  </article>`;
}

export function compileDashboard(input, styles) {
  const records = review(input);
  const verified = records.filter(record => record.verified).length;
  const counts = { verified, unresolved: records.length - verified };
  return { ...counts, html: renderDashboard(records, counts, styles) };
}

export function renderDashboard(records, { verified, unresolved }, styles) {
  const dates = new Map();
  records.forEach((row, i) => {
    if (!dates.has(row.date)) dates.set(row.date, []);
    dates.get(row.date).push(card(row, i + 1));
  });
  const links = [...dates.keys()].map(date => `<a href="#day-${date}">${date}</a>`);
  const sections = [...dates].map(([date, rows]) =>
    `<section id="day-${date}"><h2><time>${date}</time></h2>${rows.join('\n')}</section>`);
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>A 股复盘 · ${records[0].date}</title><style>${styles}</style></head>
<body><header id="top"><div>
<p>数据核对　/　最新记录 ${records[0].date}</p><h1>A 股研究看板</h1>
<div class="counts"><span><b>${dates.size}</b>记录天数</span><span><b>${verified}</b>已核对</span><span><b>${unresolved}</b>待核对</span></div>
</div></header><main>
<nav aria-label="分析记录">${links.join(' ')}</nav>
<p class="basis">仅核对所提供的记录。请另行确认交易日已收盘、来源相互独立。记录中的判断来自输入材料，不构成投资建议。</p>
${sections.join('\n')}
<footer><a href="#top">返回顶部 ↑</a></footer></main></body></html>\n`;
}
