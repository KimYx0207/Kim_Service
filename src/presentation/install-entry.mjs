import path from 'node:path';

function parseSimpleFrontmatter(raw) {
  const match = raw.replaceAll('\r\n', '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { fields: {}, body: raw };
  const fields = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx > 0) fields[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return { fields, body: match[2] };
}

function rewriteBundleLinks(markdown, relativePrefix) {
  const normalized = relativePrefix.split(path.sep).join('/');
  return markdown.replace(/\]\(((?:references|examples|evals|scripts|schemas)\/[^)]+|method\.json|capability\.json|PROVENANCE\.md)\)/g, `](${normalized}/$1)`);
}

function toSkillBundleMarkdown(agentRaw) {
  const { fields, body } = parseSimpleFrontmatter(agentRaw);
  const name = fields.name || 'kim-service-agent';
  const desc = (fields.description || 'Kim Service professional workflow').replace(/^["']|["']$/g, '');
  return `---\nname: ${name}\ndescription: ${JSON.stringify(desc)}\n---\n\n${body.trimStart()}`;
}

function escapeTomlBasic(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function toCodexAgentToml(agentRaw, bundleEntryRel) {
  const { fields } = parseSimpleFrontmatter(agentRaw);
  const name = fields.name || 'kim-service-agent';
  const desc = (fields.description || 'Kim Service professional workflow').replace(/^["']|["']$/g, '');
  const instructions = [
    `You are the specialized Kim Service role "${name}".`,
    `Before executing, read "${bundleEntryRel}/AGENT.md" and "${bundleEntryRel}/method.json" (plus its referenced files under "${bundleEntryRel}/references/").`,
    'Follow its diagnostic steps, output schema, and verification checks strictly.'
  ].join('\n');
  return `name = "${escapeTomlBasic(name)}"\ndescription = "${escapeTomlBasic(desc)}"\ndeveloper_instructions = "${escapeTomlBasic(instructions)}"\n`;
}

export function renderAgentEntry(agentMd, op, plan) {
  if (op.mode === 'agent-as-skill') return toSkillBundleMarkdown(agentMd);
  if (op.mode === 'codex-agent') {
    const rel = path.relative(plan.targetRoot, op.bundlePath).split(path.sep).join('/');
    return toCodexAgentToml(agentMd, plan.scope === 'global' ? op.bundlePath.split(path.sep).join('/') : rel);
  }
  const relPrefix = path.relative(path.dirname(op.destinationPath), op.bundlePath);
  const rendered = rewriteBundleLinks(agentMd, relPrefix);
  if (plan.target !== 'gemini') return rendered;
  const { fields, body } = parseSimpleFrontmatter(rendered);
  const desc = (fields.description || '').replace(/^["']|["']$/g, '');
  return ['---', 'name: ' + fields.name, 'description: ' + JSON.stringify(desc), 'kind: local', '---', '', body.trimStart()].join('\n');
}
