export function renderComponentPreview(view) {
  const lines = [`${view.id} · ${view.version} · ${view.path}`];
  if (view.hostRegistration) lines.push('Host registration has not been verified. Check the client before use.');
  for (const workflow of view.workflows) {
    lines.push('', workflow.id + (workflow.event ? ' · ' + workflow.event : ''), workflow.summary);
    if (workflow.requiredInputs.length) lines.push('  Inputs: ' + workflow.requiredInputs.join(', '));
    if (workflow.permissions.length) lines.push('  Permissions: ' + workflow.permissions.join(' · '));
    if (workflow.sideEffects.length) lines.push('  Effects: ' + workflow.sideEffects.join(' · '));
    if (workflow.humanGate.required) lines.push('  Approval: ' + workflow.humanGate.when.join(' · '));
  }
  if (view.exampleCommand) lines.push('', 'Example from the component directory: ' + view.exampleCommand);
  lines.push('', `Files (${view.files.length})`, ...view.files.map(file => '  ' + file), '', view.document, view.instructions);
  return lines.join('\n');
}
