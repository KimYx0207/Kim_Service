// These are minimum review dimensions. A human still decides whether the
// supplied cases capture all behavior, including differences between clients.
export const scenarios = Object.freeze(['normal', 'failure', 'recovery', 'permissions']);

function textFields(record, fields) {
  for (const field of fields) {
    if (typeof record?.[field] !== 'string' || !record[field].trim() || record[field] !== record[field].trim()) {
      throw new Error('Missing or invalid ' + field);
    }
  }
}

const identity = ({ kind, id }) => JSON.stringify([kind, id]);

export function review(inventory, observations) {
  textFields(inventory, ['source', 'revision', 'version']);
  if (!Array.isArray(inventory.items) || !inventory.items.length) throw new Error('Non-empty items required');
  const entries = new Map();
  for (const item of inventory.items) {
    textFields(item, ['kind', 'id', 'group']);
    const key = identity(item);
    if (entries.has(key)) throw new Error('Duplicate inventory entry: ' + key);
    entries.set(key, new Map());
  }
  if (observations !== undefined) {
    textFields(observations, ['source', 'revision', 'environment', 'implementationRevision']);
    for (const field of ['source', 'revision']) {
      if (inventory[field] !== observations[field]) throw new Error('Mismatched ' + field);
    }
    if (!Array.isArray(observations.checks)) throw new Error('checks must be an array');
    for (const check of observations.checks) {
      textFields(check, ['kind', 'id', 'scenario', 'implementationRevision', 'status', 'evidence', 'expected', 'observed']);
      if (check.detail !== undefined) textFields(check, ['detail']);
      const cases = entries.get(identity(check));
      if (!cases) throw new Error('Unknown entry: ' + identity(check));
      if (!scenarios.includes(check.scenario)) throw new Error('Unknown scenario: ' + check.scenario);
      if (!['pass', 'fail'].includes(check.status)) throw new Error('Unknown status: ' + check.status);
      const key = JSON.stringify([check.scenario, check.detail ?? '']);
      if (cases.has(key)) throw new Error('Duplicate check: ' + identity(check) + ' ' + key);
      cases.set(key, check);
    }
  }

  const implementationRevision = observations?.implementationRevision ?? null;
  const summary = { unobserved: 0, incomplete: 0, failed: 0, reviewable: 0 };
  const items = inventory.items.map(({ group, kind, id }) => {
    const checks = [...entries.get(identity({ kind, id })).values()];
    const missing = scenarios.filter(name => !checks.some(check => check.scenario === name));
    const stale = checks.filter(check => check.implementationRevision !== implementationRevision)
      .map(check => check.scenario);
    const failed = checks.filter(check => check.implementationRevision === implementationRevision && check.status === 'fail');
    const status = !checks.length ? 'unobserved' : failed.length ? 'failed'
      : stale.length || missing.length ? 'incomplete' : 'reviewable';
    summary[status]++;
    return { group, kind, id, status, missing, stale, checks };
  });
  return {
    source: inventory.source, version: inventory.version, revision: inventory.revision,
    implementationRevision,
    environment: observations?.environment ?? null, scenarios, summary, items,
    evidenceVerified: false, disposition: 'keep'
  };
}
