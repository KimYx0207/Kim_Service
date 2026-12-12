import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePaths = ['SKILL.md', 'references/engineering-checks.md'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** Load the public task corpus. It provides a visible oracle, never a router. */
export function loadCases() {
  const { cases } = JSON.parse(fs.readFileSync(new URL('./engineering-quality.cases.json', import.meta.url), 'utf8'));
  assert(Array.isArray(cases) && cases.length > 0, 'Missing evaluation cases');
  assert.equal(new Set(cases.map(item => item.id)).size, cases.length, 'Duplicate case IDs');
  for (const item of cases) {
    assert(typeof item.id === 'string' && item.id && typeof item.request === 'string' && item.request);
    assert(['positive', 'negative', 'near-miss', 'ambiguous', 'boundary'].includes(item.kind));
    assert(['apply', 'apply-read-only', 'skip', 'clarify'].includes(item.expectedRouting));
    assert(Array.isArray(item.facts) && item.facts.every(fact => typeof fact === 'string'));
    assert(item.expectedDecisions && Object.keys(item.expectedDecisions).length > 0);
  }
  return cases;
}

/** Check supplied answer choices; a matching choice does not validate its prose. */
export function evaluateResponses(record) {
  const cases = loadCases();
  assert(Array.isArray(record?.sourceFiles) && Array.isArray(record.responses), 'Supply sourceFiles and actual responses');
  assert.equal(record.responses.length, cases.length, 'Every case needs an actual response');
  const answers = new Map(record.responses.map(item => [item?.id, item]));
  assert.equal(answers.size, cases.length, 'Duplicate response IDs');
  for (const relative of sourcePaths) {
    const matching = record.sourceFiles.filter(item => item?.path === relative);
    assert.equal(matching.length, 1, `Source binding missing: ${relative}`);
    assert.equal(matching[0].sha256, sha256(fs.readFileSync(path.join(root, relative))), `Source changed: ${relative}`);
  }
  const results = cases.map(item => {
    const answer = answers.get(item.id);
    assert(answer, 'Unknown response ID. Use each case ID exactly once.');
    const mismatches = [];
    if (answer.routing !== item.expectedRouting) mismatches.push('routing');
    for (const [key, expected] of Object.entries(item.expectedDecisions)) {
      if (answer.decisions?.[key] !== expected) mismatches.push(`decisions.${key}`);
    }
    if (typeof answer.rationale !== 'string' || !/[^\s\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}]/u.test(answer.rationale)) {
      mismatches.push('rationale_missing');
    }
    return { id: item.id, decisionAgreement: mismatches.length ? 'fail' : 'pass', mismatches };
  });
  return {
    caseCount: cases.length,
    results,
    decisionAgreement: results.every(item => item.decisionAgreement === 'pass') ? 'pass' : 'fail',
    semanticReview: 'pending_independent_review',
    modelCompliance: 'not_proven',
    nativeInvocation: 'not_proven',
    productEffect: 'not_proven',
    cleanBaseline: 'not_run',
  };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  let diagnostic = 'Usage: node evals/run.mjs [--responses responses.json]';
  try {
    const args = process.argv.slice(2);
    assert(args.length === 0 || (args.length === 2 && args[0] === '--responses'), diagnostic);
    let output;
    if (args.length) {
      diagnostic = 'Cannot read the responses file. Check the path and file permissions.';
      const bytes = fs.readFileSync(path.resolve(args[1]));
      diagnostic = 'The responses file must contain valid UTF-8 JSON.';
      const record = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      diagnostic = 'Check the source file hashes and provide one response per case ID.';
      output = evaluateResponses(record);
    } else {
      diagnostic = 'Cannot load evaluation cases. Check the copied skill directory.';
      output = { caseCount: loadCases().length, corpus: 'readable', semanticEvaluation: 'not_run', instruction: 'Supply actual source-bound responses; no model is called by this script.' };
    }
    console.log(JSON.stringify(output, null, 2));
    if (output.decisionAgreement === 'fail') process.exitCode = 1;
  } catch {
    // File and parser errors can contain local paths or submitted answers.
    console.error(diagnostic);
    process.exitCode = 1;
  }
}
