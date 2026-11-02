import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { evaluateResponses, loadCases } from '../evals/run.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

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
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, ['evals/run.mjs'], { cwd: standalone, encoding: 'utf8', shell: false, env });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.equal(output.caseCount, loadCases().length);
    assert.equal(output.semanticEvaluation, 'not_run');
  } finally {
    assert.equal(path.dirname(temporary), path.resolve(os.tmpdir()));
    assert(path.basename(temporary).startsWith('kim-eq-closure-'));
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});

test('missing actual responses cannot be reported as evaluated', () => {
  assert.throws(() => evaluateResponses({ sourceFiles: [], responses: [] }), /Every case needs an actual response/);
});
