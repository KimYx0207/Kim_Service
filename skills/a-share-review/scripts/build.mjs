import fs from 'node:fs';
import path from 'node:path';
import { compileDashboard } from './dashboard.mjs';

function build(input, output) {
  if (process.argv.length !== 4 || !/\.html$/i.test(output)) {
    throw new Error('用法：node scripts/build.mjs <输入.json> <新看板.html>');
  }
  const css = fs.readFileSync(new URL('./dashboard.css', import.meta.url), 'utf8');
  const { html, verified, unresolved } = compileDashboard(JSON.parse(fs.readFileSync(input, 'utf8').replace(/^\uFEFF/, '')), css);
  const dashboard = path.resolve(output);
  fs.writeFileSync(dashboard, html, { flag: 'wx' });
  return { dashboard, verified, unresolved };
}

try {
  console.log(JSON.stringify(build(...process.argv.slice(2))));
} catch (error) {
  console.error(error.code === 'EEXIST' ? '文件已存在，请使用新的看板文件名。' : error.message);
  process.exitCode = 1;
}
