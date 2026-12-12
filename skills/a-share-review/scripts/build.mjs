import fs from 'node:fs';
import path from 'node:path';
import { review } from './review.mjs';
import { renderDashboard } from './dashboard.mjs';

function build(input, output) {
  if (process.argv.length !== 4 || !/\.html$/i.test(output)) {
    throw new Error('用法：node scripts/build.mjs <输入.json> <新看板.html>');
  }
  const records = review(JSON.parse(fs.readFileSync(input, 'utf8').replace(/^\uFEFF/, '')));
  const verified = records.filter(record => record.verified).length;
  const result = { dashboard: path.resolve(output), verified, unresolved: records.length - verified };
  const css = fs.readFileSync(new URL('./dashboard.css', import.meta.url), 'utf8');
  fs.writeFileSync(result.dashboard, renderDashboard(records, result, css), { flag: 'wx' });
  return result;
}

try {
  console.log(JSON.stringify(build(...process.argv.slice(2))));
} catch (error) {
  console.error(error.code === 'EEXIST' ? '文件已存在，请使用新的看板文件名。' : error.message);
  process.exitCode = 1;
}
