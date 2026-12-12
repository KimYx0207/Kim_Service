import { readJson } from './runtime.mjs';

const aliases = readJson(new URL('../industry-aliases.json', import.meta.url));

function termMatcher(text) {
  const query = text.trim().toLowerCase();
  const words = ' ' + query.replace(/[^a-z0-9_-]+/g, ' ') + ' ';
  return name => {
    const term = name.toLowerCase();
    return /\p{Script=Han}/u.test(term) ? query.includes(term) : words.includes(' ' + term + ' ');
  };
}

// A supplied industry must match exactly. A system mentioned only as an
// integration endpoint is neither the target sector nor a second requested workflow.
export function selectFieldProfile({ profiles, workflows = [] }, goal, industry) {
  const background = /不用|不要|无需|不需要|不做|不涉及|不是|排除|文档里写|文档提到|\b(?:without|excluding)\b|(?:接通|对接|连接|接入)(?:现有|已有|原有)|(?:与|和)(?=.{1,20}(?:系统|平台)(?:对接|联调|集成))|\b(?:not|no|(?:connect to|integrate with) (?:(?:the|an|our|their) )?existing)\b/iu;
  const requested = goal.normalize('NFKC').split(/[，。；,;!?！？\n]|而是|只做|改做|同时|并且|\b(?:but|instead)\b/iu)
    .map(part => termMatcher(part.split(background, 1)[0]));
  const names = p => [p.id, p.title, p.english, ...(aliases[p.id] ?? [])];
  const mentioned = profiles.filter(p => p.id !== 'general' && requested.some(match => names(p).some(match)));
  const selectedName = industry?.trim().toLowerCase();
  const matches = industry ? profiles.filter(p => names(p).some(name => name.toLowerCase() === selectedName)) : mentioned;
  const general = profiles.find(p => p.id === 'general');
  const profile = matches.length === 1 ? matches[0] : general;
  // An explicit override may deliberately reject the sector named in a sample request.
  if (!workflows.length || matches.length > 1 || (industry && mentioned.length && !mentioned.includes(profile))) {
    return { matches, profile };
  }

  const hits = workflows.filter(flow => requested.some(match => flow.terms.some(match)));
  if (!hits.length) return { matches, profile };
  const workflowsFound = hits.map(flow => flow.title);
  const fields = ['walkthrough', 'fields', 'exception', 'outcome', 'guardrail'];
  if (hits.length === 1 && fields.some(key => hits[0].terms.some(termMatcher(profile[key])))) {
    return { matches, profile, workflowsFound };
  }
  const example = hits.length === 1 ? hits[0] : general;
  const selected = { ...profile };
  for (const key of fields) selected[key] = example[key];
  return { matches, profile: selected, workflowsFound };
}
