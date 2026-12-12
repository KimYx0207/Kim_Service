import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildValidationInvocation, runComponentChecks } from './check-components.mjs';

function temporaryRepository(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-service-component-runner-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function addComponent(root, validationPath = 'tests/check.mjs', kind = 'tool', id = 'runner-test') {
  const componentRoot = path.join(root, kind + 's', id);
  fs.mkdirSync(path.dirname(path.join(componentRoot, validationPath)), { recursive: true });
  fs.writeFileSync(path.join(componentRoot, 'index.mjs'), 'export default true;\n');
  fs.writeFileSync(path.join(componentRoot, validationPath), 'process.exitCode = 0;\n');
  fs.writeFileSync(path.join(componentRoot, 'capability.json'), JSON.stringify({
    schemaVersion: 1,
    id,
    componentType: kind,
    componentVersion: '1.0.0',
    entrypoint: 'index.mjs',
    capabilities: [{
      id: id + '-run',
      summary: 'Exercise the restricted component validation runner.',
      useWhen: ['The component runner is under test.'],
      doNotUseWhen: ['The test is outside the runner contract.'],
      input: { type: 'object', required: [] },
      output: { type: 'object', required: [] },
      permissions: [],
      sideEffects: [],
      humanGate: { required: false, when: [] },
      validation: [validationPath]
    }]
  }, null, 2) + '\n');
  return componentRoot;
}

test('maps JavaScript and Python files to argv invocations without a shell', (t) => {
  const root = temporaryRepository(t);
  const componentRoot = addComponent(root, 'tests/check;still-one-argument.mjs');
  const javascript = buildValidationInvocation(componentRoot, 'tests/check;still-one-argument.mjs');
  assert.equal(javascript.command, process.execPath);
  assert.equal(javascript.args.length, 1);
  assert.match(javascript.args[0], /check;still-one-argument\.mjs$/);

  fs.writeFileSync(path.join(componentRoot, 'tests', 'check.py'), 'raise SystemExit(0)\n');
  const python = buildValidationInvocation(componentRoot, 'tests/check.py');
  assert.equal(python.command, process.platform === 'win32' ? 'python.exe' : 'python3');
  assert.deepEqual(python.args, [path.join(componentRoot, 'tests', 'check.py')]);
});

test('runs discovered validation files with shell false', (t) => {
  const root = temporaryRepository(t);
  addComponent(root);
  const calls = [];
  const result = runComponentChecks(root, {
    log: () => {},
    spawn: (command, args, options) => {
      calls.push({ command, args, options });
      return { status: 0, error: null };
    }
  });

  assert.deepEqual(result, { componentCount: 1, validationCount: 1 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].command, process.execPath);
  assert.equal(calls[0].options.shell, false);
  assert.equal(calls[0].options.env.PYTHONDONTWRITEBYTECODE, '1');
  assert.equal(fs.existsSync(calls[0].options.env.PYTHONPYCACHEPREFIX), false);
  assert.deepEqual(calls[0].args, [path.join(root, 'tools', 'runner-test', 'tests', 'check.mjs')]);
});

test('reports changed, removed and new components when an earlier result goes stale', (t) => {
  const root = temporaryRepository(t);
  const first = addComponent(root);
  const removed = addComponent(root, 'tests/check.mjs', 'tool', 'second');
  const last = addComponent(root, 'tests/check.mjs', 'tool', 'third');
  const calls = [];
  const logs = [];
  assert.throws(() => runComponentChecks(root, {
    log: line => logs.push(line),
    spawn: (_command, _args, { cwd }) => {
      calls.push(cwd);
      if (cwd === last) {
        fs.writeFileSync(path.join(first, 'index.mjs'), 'export default false;\n');
        fs.renameSync(removed, path.join(root, 'outside-components'));
        addComponent(root, 'tests/check.mjs', 'tool', 'new-tool');
      }
      return { status: 0 };
    }
  }), error => {
    assert.match(error.message, /changed: runner-test/);
    assert.match(error.message, /removed: second/);
    assert.match(error.message, /added: new-tool/);
    assert.doesNotMatch(error.message, /third/);
    return true;
  });
  assert.deepEqual(calls, [first, removed, last]);
  assert.ok(!logs.some(line => line.includes('execution completed')));
});

test('timestamps and logs outside component trees do not invalidate results', (t) => {
  const root = temporaryRepository(t);
  const componentRoot = addComponent(root);
  const result = runComponentChecks(root, {
    log: () => {},
    spawn: () => {
      fs.utimesSync(path.join(componentRoot, 'index.mjs'), 1, 1);
      fs.writeFileSync(path.join(root, 'run.log'), 'checked\n');
      return { status: 0 };
    }
  });
  assert.deepEqual(result, { componentCount: 1, validationCount: 1 });
});

test('a real validation failure takes precedence over concurrent source changes', (t) => {
  const root = temporaryRepository(t);
  const componentRoot = addComponent(root);
  assert.throws(() => runComponentChecks(root, {
    log: () => {},
    spawn: () => {
      fs.writeFileSync(path.join(componentRoot, 'capability.json'), '{');
      return { status: 3 };
    }
  }), /Component validation failed \(3\): runner-test: tests\/check\.mjs/);
});

test('an authored non-Agent method must meet professional standards before declared validation can run', (t) => {
  const root = temporaryRepository(t);
  const componentRoot = addComponent(root);
  fs.writeFileSync(path.join(componentRoot, 'method.json'), JSON.stringify({ schemaVersion: 1, roleId: 'runner-test',
    protocol: 'host-bound-task-method-v1', runtimeStatus: 'needs_probe', automaticInvocation: false,
    steps: ['Inspect the input'], acceptance: ['Review the actual result'], coordinationOwner: 'caller', finalAcceptance: 'caller_only' }));
  let spawned = false;
  assert.throws(() => runComponentChecks(root, { log: () => {}, spawn: () => { spawned = true; return { status: 0 }; } }),
    /professional method is invalid: .*require expertise/);
  assert.equal(spawned, false);
});

test('rejects validation extensions outside the allowlist before spawn', (t) => {
  const root = temporaryRepository(t);
  addComponent(root, 'tests/check.sh');
  let spawned = false;
  assert.throws(
    () => runComponentChecks(root, {
      log: () => {},
      spawn: () => {
        spawned = true;
        return { status: 0, error: null };
      }
    }),
    /Unsupported validation file type \.sh/
  );
  assert.equal(spawned, false);
});

test('the component check requires publishable methods for skills and agents before running their scripts', t => {
  for (const kind of ['skill', 'agent']) {
    const root = temporaryRepository(t);
    addComponent(root, 'tests/check.mjs', kind);
    assert.throws(() => runComponentChecks(root, { log: () => {}, spawn: () => assert.fail('must not spawn') }),
      /runner-test professional method is invalid: .*require method.json/);
  }
});
