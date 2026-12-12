import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { evaluateResponses, loadCases } from '../evals/run.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function matchingAnswers() {
  return {
    sourceFiles: ['SKILL.md', 'references/engineering-checks.md'].map(file => ({
      path: file,
      sha256: createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')
    })),
    responses: loadCases().map(item => ({
      id: item.id, routing: item.expectedRouting, decisions: item.expectedDecisions,
      rationale: 'Synthetic example, no actual model response.'
    }))
  };
}

test('component entry and local documentation resolve inside the standalone package', () => {
  const contract = JSON.parse(fs.readFileSync(path.join(root, 'capability.json'), 'utf8'));
  assert.equal(contract.id, path.basename(root));
  assert.equal(contract.componentType, 'skill');
  assert.equal(contract.entrypoint, 'SKILL.md');
  assert.deepEqual(contract.capabilities[0].sideEffects, []);
  for (const required of contract.capabilities[0].input.required) assert(Object.hasOwn(contract.capabilities[0].input.properties, required));
  for (const name of ['README.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md', ...contract.capabilities[0].validation]) assert(fs.statSync(path.join(root, name)).isFile());
  const visit = directory => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      assert(!fs.lstatSync(file).isSymbolicLink(), 'Package must not need a symlink');
      if (entry.isDirectory()) visit(file);
      else if (entry.name.endsWith('.md')) {
        for (const [, target] of fs.readFileSync(file, 'utf8').matchAll(/\]\(([^)]+)\)/g)) {
          if (/^https?:\/\//.test(target) || target.startsWith('#')) continue;
          const resolved = path.resolve(path.dirname(file), target.split('#')[0]);
          const relative = path.relative(root, resolved);
          assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative), 'Reference escapes component');
          assert(fs.statSync(resolved).isFile(), `Missing local reference: ${relative}`);
        }
      }
    }
  };
  visit(root);
});

test('copied component reads the same eval corpus without sibling or global files', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-eq-closure-'));
  try {
    const standalone = path.join(temporary, path.basename(root));
    fs.cpSync(root, standalone, { recursive: true });
    const readJson = name => JSON.parse(fs.readFileSync(path.join(standalone, name), 'utf8'));
    const method = readJson('method.json');
    const sources = fs.readFileSync(path.join(standalone, 'PROVENANCE.md'), 'utf8');
    for (const asset of method.knowledgeAssets) {
      assert.ok(fs.readFileSync(path.join(standalone, asset.path), 'utf8').trim());
      for (const ref of asset.sourceRefs) assert.ok(sources.includes(`| ${ref} |`), ref);
    }
    const [task] = readJson('capability.json').capabilities;
    const guide = method.expertise.contractGuidance.find(item => item.capabilityId === task.id);
    assert.deepEqual(guide.outputChecks.map(item => item.field).sort(), Object.keys(task.output.properties).sort());
    assert.equal(method.automaticInvocation, false);
    assert.equal(method.finalAcceptance, 'caller_only');
    const examples = readJson(method.expertise.evaluation.casesPath);
    assert.equal(examples.evaluationStatus, 'not_evaluated');
    assert.deepEqual(new Set(examples.cases.map(item => item.expectedAssessment)),
      new Set(['acceptable_example', 'reject_example']));
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const run = (...args) => spawnSync(process.execPath, ['evals/run.mjs', ...args], { cwd: standalone, encoding: 'utf8', shell: false, env });
    const result = run();
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.equal(output.caseCount, loadCases().length);
    assert.equal(output.semanticEvaluation, 'not_run');
    const file = path.join(temporary, 'private-file.json');
    const badPath = run('--responses', file);
    assert.equal(badPath.status, 1);
    assert.doesNotMatch(badPath.stderr, /private-file|kim-eq-closure/);
    fs.writeFileSync(file, 'private-response is not JSON');
    const invalid = run('--responses', file);
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, '');
    assert.doesNotMatch(invalid.stderr, /private-response/);
    const answers = matchingAnswers();
    const broken = Buffer.from(JSON.stringify(answers));
    broken[broken.indexOf('Synthetic')] = 0xff;
    fs.writeFileSync(file, broken);
    const notUtf8 = run('--responses', file);
    assert.equal(notUtf8.status, 1);
    assert.match(notUtf8.stderr, /UTF-8/);
    answers.responses[0].routing = 'unknown';
    fs.writeFileSync(file, JSON.stringify(answers));
    const mismatch = run('--responses', file);
    assert.equal(mismatch.status, 1);
    assert.deepEqual(JSON.parse(mismatch.stdout).results[0].mismatches, ['routing']);
  } finally {
    assert.equal(path.dirname(temporary), path.resolve(os.tmpdir()));
    assert(path.basename(temporary).startsWith('kim-eq-closure-'));
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});

test('missing actual responses cannot be reported as evaluated', () => {
  assert.throws(() => evaluateResponses({ sourceFiles: [], responses: [] }), /Every case needs an actual response/);
});

test('answer choices are scored by case ID and never establish semantic review or product effect', () => {
  const record = matchingAnswers();
  record.responses.reverse();
  const agreed = evaluateResponses(record);
  assert.equal(agreed.decisionAgreement, 'pass');
  assert.equal(agreed.semanticReview, 'pending_independent_review');
  for (const key of ['modelCompliance', 'nativeInvocation', 'productEffect']) assert.equal(agreed[key], 'not_proven');
  const [answer, empty] = record.responses;
  const key = Object.keys(answer.decisions)[0];
  answer.decisions[key] = 'wrong';
  empty.rationale = ' \u200b\u2060\x00';
  const checked = evaluateResponses(record);
  assert.equal(checked.decisionAgreement, 'fail');
  assert.deepEqual(checked.results.find(r => r.id === answer.id).mismatches, ['decisions.' + key]);
  assert.deepEqual(checked.results.find(r => r.id === empty.id).mismatches, ['rationale_missing']);
});

test('rejects wrong source bytes, missing or duplicate bindings and substituted or duplicate case IDs', () => {
  const record = matchingAnswers();
  const [first, second] = record.sourceFiles;
  for (const files of [[first], [first, first, second], [first, { ...second, sha256: '0'.repeat(64) }]]) {
    assert.throws(() => evaluateResponses({ ...record, sourceFiles: files }), /Source/);
  }
  record.responses[0].id = record.responses[1].id;
  assert.throws(() => evaluateResponses(record), /Duplicate response/);
  record.responses[0].id = 'not-in-the-corpus';
  assert.throws(() => evaluateResponses(record), /Unknown response/);
});
