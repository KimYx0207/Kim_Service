import fs from 'node:fs';
import { compareScenarios } from './calculate.mjs';

try {
  const [arg] = process.argv.slice(2);
  if (process.argv.length !== 3 || !arg || (arg.startsWith('-') && arg !== '--example')) {
    throw new Error('Usage: node scripts/run.mjs --example | <input.json>');
  }
  const source = arg === '--example' ? new URL('../examples/input.json', import.meta.url) : arg;
  const data = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(source));
  process.stdout.write(JSON.stringify(compareScenarios(JSON.parse(data)), null, 2) + '\n');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
