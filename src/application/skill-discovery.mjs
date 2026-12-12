import { readComponentPreview } from '../data/install-catalog.mjs';
import { readBrowserConfig } from '../data/task-browser.mjs';
import { createTaskBrowser } from './task-browser/model.mjs';

export function describeComponent(component, capabilities, preview) {
  const tasks = capabilities.filter(item => item.componentId === component.id);
  const workflows = tasks.map(item => ({
    id: item.id, summary: item.summary, entrypoint: item.componentPath + '/' + item.entrypoint,
    useWhen: item.useWhen, doNotUseWhen: item.doNotUseWhen,
    requiredInputs: item.input.required ?? [], outputs: Object.keys(item.output.properties ?? {}),
    humanGate: item.humanGate, permissions: item.permissions, sideEffects: item.sideEffects
  }));
  const result = { ...component, workflows };
  if (!preview) return result;
  const contents = readComponentPreview(component);
  if (contents.files.includes('scripts/run.mjs') && contents.instructions.includes('--example')) {
    result.exampleCommand = 'node scripts/run.mjs --example';
  }
  if (component.kind === 'hook' || tasks.some(task => task.id === 'install-host-assets')) {
    result.hostRegistration = 'not_verified';
  }
  if (component.kind === 'hook') {
    for (const [index, task] of tasks.entries()) {
      const event = task.output.properties?.hookSpecificOutput?.properties?.hookEventName?.const;
      if (event) workflows[index].event = event;
    }
    const events = new Set(workflows.map(item => item.event).filter(Boolean));
    if (events.size === 1) result.event = [...events][0];
  }
  return { ...result, ...contents };
}

// Only whole phrases can replace an explicit selector. Substring matching
// here would also accept negated requests and unrelated markets.
function matchTaskPhrases(skills, goal) {
  const key = text => text.normalize('NFKC').toLowerCase().replace(/\s+/gu, '')
    .replace(/^(?:请)?(?:帮我|给我)?(?:做(?:一轮)?)?/u, '').replace(/[。.!?]$/u, '');
  const query = key(goal);
  if (!query) return [];
  return skills.filter(task => {
    if (task.id === query || task.componentId === query) return true;
    if (task.summary.split(/[，。；、]/u).some(name => key(name) === query)) return true;
    return task.useWhen.some(example => key(example) === query ||
      [...example.matchAll(/「([^」]+)」/gu)].some(([, phrase]) => key(phrase) === query));
  });
}

export function skillRequest(capabilities, selector, { lang, goal }) {
  const skills = capabilities.filter(item => item.componentType === 'skill');
  const implicit = selector === undefined && Boolean(goal);
  const matches = implicit
    ? matchTaskPhrases(skills, goal)
    : skills.filter(item => item.componentId === selector);
  if (implicit && !matches.length) {
    throw new Error('No matching skill. Run "kim-service list --kind skill --search <keyword>" and supply the workflow ID.');
  }
  if (matches.length > 1) {
    throw new Error('Choose a skill workflow: ' + matches.map(item => item.id).join(', '));
  }
  const task = matches[0] ?? skills.find(item => item.id === selector);
  if (!task) {
    const other = capabilities.find(item => item.componentId === selector || item.id === selector);
    if (other) throw new Error(`Use requires a skill. Inspect this ${other.componentType} with "kim-service preview ${other.componentId}".`);
    throw new Error('Unknown skill or workflow: ' + selector);
  }
  const config = readBrowserConfig();
  if (lang && !Object.hasOwn(config.locales, lang)) throw new Error('Unsupported --lang: ' + lang);
  const browser = createTaskBrowser(config, { locale: lang });
  if (browser.requestAttachments(task, { goal }).length) {
    throw new Error('Shorten --goal or use the workbench to include an attachment.');
  }
  // Every installable skill ships its own README with host and script requirements.
  const readme = task.componentPath + '/README.md';
  return { id: task.id, request: browser.buildRequest({ ...task, readme }, { goal }) };
}
