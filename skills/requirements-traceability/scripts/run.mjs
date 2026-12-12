#!/usr/bin/env node
import fs from 'node:fs';
import { review } from './review.mjs';
import { renderReport } from './report.mjs';

function read(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

try {
  const args = process.argv.slice(2);
  const html = args[0] === '--html';
  if (html) args.shift();
  const example = args[0] === '--example';
  if (!args.length || args.length > 2 || (example && args.length !== 1) || (!example && args[0].startsWith('-'))) {
    throw new Error('Usage: node scripts/run.mjs [--html] (--example OR inventory.json [observations.json])');
  }
  const inventory = read(example ? new URL('../examples/inventory.json', import.meta.url) : args[0]);
  const records = example ? new URL('../examples/observations.json', import.meta.url) : args[1];
  const result = review(inventory, records ? read(records) : undefined);
  console.log(html ? renderReport([result]) : JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Invalid JSON. Check the inventory and observations.' : error.message);
  process.exitCode = 1;
}
