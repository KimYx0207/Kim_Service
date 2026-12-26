/** Pure application model. Vocabulary, translations and host choices are injected. */
export function createTaskBrowser(config, { locale: requestedLocale = config.defaultLocale || 'zh-CN' } = {}) {
  const locale = requestedLocale === 'en' ? 'en' : 'zh-CN';
  const english = locale === 'en';
  const language = config.locales?.[locale] || {};
  const TYPE_NAMES = language.typeNames || config.typeNames;
  const normalize = value => value.normalize('NFKC').toLowerCase();
  const synonyms = config.synonyms.map(group => group.map(normalize));
  const FIELD_NAMES = language.fieldNames || config.fieldNames;
  const COMMON_FIELDS = new Set(config.commonFields);
  const hosts = config.hosts.map(host => ({ ...host, label: language.hostLabels?.[host.id] || host.label }));
  const suggestions = language.suggestions || config.suggestions;
  const packs = (config.packs || []).map(pack => ({
    id: pack.id,
    icon: pack.icon,
    title: pack.title?.[locale] || pack.id,
    tagline: pack.tagline?.[locale] || '',
    featuredCount: (pack.featured || []).length,
    componentCount: (pack.components || []).length,
    featured: pack.featured || [],
    components: pack.components || []
  }));
  const packById = new Map(packs.map(pack => [pack.id, pack]));
  const componentExtras = config.componentExtras || {};
  const text = (key, values = {}) => (language.messages?.[key] || key)
    .replace(/\{([a-zA-Z0-9_]+)\}/gu, (_, name) => String(values[name] ?? ''));
  const humanize = value => String(value).replace(/([a-z0-9])([A-Z])/gu, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/gu, '$1 $2').replace(/[_-]+/gu, ' ')
    .replace(/^./u, character => character.toUpperCase());
  const hasChinese = value => /[\u3400-\u9fff]/u.test(value);
  function translationOf(capability) {
    const translation = config.capabilityTranslations?.[capability.id];
    return translation?.sourceSummary === capability.summary ? translation : null;
  }
  function translatedDetail(capability) {
    const detail = translationOf(capability)?.detail;
    return detail?.sourceContractSha256 === capability.contractSha256 ? detail : null;
  }
  const detailOf = capability => english ? translatedDetail(capability) : null;
  function humanGateOf(capability) {
    if (!capability.humanGate?.required) return [];
    const conditions = capability.humanGate.when || [];
    if (!english) return conditions;
    const translated = detailOf(capability)?.humanGate;
    return conditions.map((condition, index) => {
      if (translated?.[index]) return translated[index];
      if (!hasChinese(condition)) return condition;
      // Match the exact wording. A changed condition must never inherit an old approval rule.
      return language.humanGateTerms?.[condition] || text('request.humanGateSource', {
        path: `${capability.componentPath}/capability.json`, id: capability.id, index
      });
    });
  }
  function summaryOf(capability) {
    if (!english) return capability.summary;
    return translationOf(capability)?.summary || (!hasChinese(capability.summary)
      ? capability.summary : 'Read the original package specification for this task.');
  }
  function fields(schema, { capability = null, original = false } = {}) {
    const required = new Set(schema.required || []);
    const names = [...required, ...Object.keys(schema.properties || {}).filter(key => !required.has(key))];
    const detail = capability && !original ? detailOf(capability) : null;
    return names.map(key => {
      const sourceDescription = schema.properties?.[key]?.description || '';
      const description = !english || original ? sourceDescription
        : detail?.fields?.[key] || (hasChinese(sourceDescription) ? '' : sourceDescription);
      const label = original ? config.fieldNames[key] || key
        : FIELD_NAMES[key] || (english ? humanize(key) : key);
      return { key, required: required.has(key), description, label };
    });
  }

  function briefLabel(field) {
    if (field.description) {
      const lead = field.description.split(/[：:；;。]/)[0];
      const limit = english ? 70 : 36;
      return lead.length <= limit ? lead : lead.slice(0, limit - 2) + '…';
    }
    return field.label;
  }

  function titleOf(capability) {
    if (english) return translationOf(capability)?.title || humanize(capability.id);
    const summary = capability.summary.trim();
    const colon = summary.search(/[：（]/);
    if (colon > 3 && colon < 22) return summary.slice(0, colon);
    const sentence = summary.split(/[。\n]/)[0];
    return sentence.length > 56 ? sentence.slice(0, 54) + '…' : sentence;
  }

  function classificationOf(capability) {
    const c = capability.classification;
    return c ? { group: c.groupTitle[locale], role: c.roleTitle[locale] } : null;
  }
  function packOf(capability) {
    const extra = componentExtras[capability.componentId];
    if (!extra) return null;
    const pack = packById.get(extra.packId);
    return {
      id: extra.packId || '',
      icon: pack?.icon || '',
      title: pack?.title || '',
      featured: Boolean(extra.featured),
      hasScripts: Boolean(extra.hasScripts)
    };
  }
  function installCommand({ selector = 'all', target = config.installer.defaultTarget, featured = false, dryRun = false } = {}) {
    const ids = Array.isArray(selector) ? selector : [selector];
    if (!ids.length || ids.some(id => id !== 'all' && !packById.has(id) && !Object.hasOwn(componentExtras,id))) {
      throw new Error('Unknown installation selector');
    }
    if (!config.installer.targets.includes(target)) throw new Error('Unknown installation target');
    return ['npx', config.installer.source, 'install', ...ids, '--target', target,
      ...(featured ? ['--featured'] : []), ...(dryRun ? ['--dry-run'] : [])].join(' ');
  }
  /** A component can provide several tasks. Use shorthand only for an exact set match. */
  function installSelection(visible, { packId = '', featuredOnly = false, target, dryRun } = {}) {
    const ids = new Set(visible.map(item => item.componentId));
    if (!ids.size) return { count: 0, command: '' };
    const scope = Object.keys(componentExtras).filter(id =>
      (!packId || componentExtras[id].packId === packId) && (!featuredOnly || componentExtras[id].featured));
    const complete = scope.length === ids.size && scope.every(id => ids.has(id));
    const selector = complete ? packId || 'all' : [...ids];
    return { count: ids.size, command: installCommand({ selector, target, featured: complete && featuredOnly, dryRun }) };
  }
  const searchIndex = new WeakMap();
  function searchableText(capability) {
    if (searchIndex.has(capability)) return searchIndex.get(capability);
    const translation = translationOf(capability);
    const detail = translatedDetail(capability);
    const content = normalize([capability.id, capability.componentId, capability.summary, translation?.summary, translation?.title,
      ...(capability.classification ? [...Object.values(capability.classification.groupTitle), ...Object.values(capability.classification.roleTitle)] : []),
      ...(capability.useWhen || []), ...(detail?.useWhen || []),
      ...[capability.input, capability.output].flatMap(schema => fields(schema, { original: true })
        .flatMap(field => [field.key, field.label, field.description, detail?.fields?.[field.key],
          config.locales.en.fieldNames[field.key] || humanize(field.key)]))
    ].join(' '));
    searchIndex.set(capability,content);
    return content;
  }

  function queryTerms(normalized) {
    const phrase = synonyms.find(group => group.includes(normalized));
    if (phrase) return [phrase];
    return normalized.split(/[\s，,、；;]+/u).filter(Boolean).map(token => {
      const exact = synonyms.find(group => group.includes(token));
      if (exact) return exact;
      // These are explicit aliases, not model-based recommendations.
      const stripped = token.replace(/^(?:我想|我需要|我要|帮我|请帮我|请)?(?:做一个|做一套|做|写|改|找)?/u, '');
      return synonyms.find(items => items.includes(stripped)) || [token];
    });
  }

  function filterCapabilities(capabilities, query = '', type = 'all', { groupId = '', componentId = '', packId = '', featuredOnly = false } = {}) {
    const normalized = normalize(query).trim();
    if (normalized && !/[\p{L}\p{N}]/u.test(normalized)) return [];
    const terms = queryTerms(normalized).map(alternatives => alternatives.map(word => {
      if (!/^[a-z0-9][a-z0-9 -]*$/u.test(word)) return value => value.includes(word);
      // Check whole words without compiling a possibly very long pasted token.
      const alphanumeric = /[a-z0-9]/u;
      return value => {
        for (let at = value.indexOf(word); at !== -1; at = value.indexOf(word, at + 1)) {
          if (!alphanumeric.test(value.charAt(at - 1)) && !alphanumeric.test(value.charAt(at + word.length))) return true;
          // No other position inside this run can start a whole word.
          while (alphanumeric.test(value.charAt(at + 1))) at++;
        }
        return false;
      };
    }));
    return capabilities.filter(capability => {
      if (type !== 'all' && capability.componentType !== type) return false;
      if (groupId && capability.classification?.groupId !== groupId) return false;
      if (componentId && capability.componentId !== componentId) return false;
      const extra = componentExtras[capability.componentId];
      if (packId && extra?.packId !== packId) return false;
      if (featuredOnly && !extra?.featured) return false;
      if (!terms.length) return true;
      const value = searchableText(capability);
      return terms.every(alternatives => alternatives.some(matches => matches(value)));
    });
  }

  function catalogResults(capabilities, query, type, { packId, featuredOnly, groupId, componentId }) {
    const matches = filterCapabilities(capabilities,query,'all',{ packId,featuredOnly });
    // Moving away from Agents clears its industry and role. Count exactly what each tab will open.
    const results = new Map([['all', matches]]);
    for (const kind of config.typeOrder) {
      results.set(kind,filterCapabilities(matches,'',kind,kind === 'agent' ? { groupId,componentId } : {}));
    }
    const visible = results.get(type);
    const canWiden = !visible.length && query.trim() !== '' && filterCapabilities(capabilities,query).length > 0;
    return { visible, canWiden, counts: new Map([...results].map(([kind,items]) => [kind,items.length])) };
  }

  function requestAttachments(capability, { goal = '', materials = '' } = {}) {
    return [['goal', goal, config.contentPolicy.inlineGoalBytes],
      ['materials', materials, config.contentPolicy.inlineMaterialBytes]].flatMap(([kind, content, budget]) => {
      const bytes = new TextEncoder().encode(content).byteLength;
      // Preserve the exact source in a downloadable file; never silently truncate it.
      return bytes > budget ? [{ kind, filename: `${capability.id}-${kind}.txt`, content, bytes }] : [];
    });
  }

  function buildRequest(capability, { goal = '', materials = '', host = 'existing' } = {}) {
    const entry = `${capability.componentPath}/${capability.entrypoint}`;
    const inputs = fields(capability.input, { capability }).filter(field => field.required);
    const outputs = fields(capability.output, { capability });
    const attachments = requestAttachments(capability, { goal, materials });
    const goalFile = attachments.find(file => file.kind === 'goal');
    const materialsFile = attachments.find(file => file.kind === 'materials');
    const fileReference = file => text('request.fileReference', { filename: file.filename, bytes: file.bytes });
    const fieldName = field => `${field.description || field.label}${english ? ' (' : '（'}${field.key}${english ? ')' : '）'}`;
    const lines = [
      text('request.repositoryIntro'), '', text('request.readFirst', { entry }),
      ...(capability.readme && capability.readme !== entry ? [text('request.readme', { readme: capability.readme })] : []),
      text('request.capability', { id: capability.id }), text('request.version', { version: capability.componentVersion }), '',
      text('request.declaration', { summary: summaryOf(capability) }), '',
      text('request.goal', { goal: goalFile ? fileReference(goalFile) : goal.trim() || text('request.goalPlaceholder') }), '',
      text('request.materials'), ...(materialsFile ? [fileReference(materialsFile), ''] : materials.trim() ? [materials.trim(), ''] : []),
      ...(attachments.length ? [text('request.readAttachments'), ''] : []),
      ...inputs.map(field => {
        const supplied = goal.trim() && inputs.length === 1 && field.key === 'question';
        return `- ${fieldName(field)}${english ? ': ' : '：'}${text(supplied ? 'request.goalReference' : 'request.requiredUnknown')}`;
      }),
      ...(inputs.length ? [] : [text('request.emptyMaterials')]), '',
      text('request.deliver'),
      ...(outputs.length ? outputs.map(field => `- ${field.description || field.label}${english ? ' (' : '（'}${field.key}${english ? ', ' : '，'}${text(field.required ? 'request.outputRequired' : 'request.outputOptional')}${english ? ')' : '）'}`) : [text('request.outputUnspecified')]),
      '', text('request.toolsAndScope'), text('request.permissions'),
      ...(capability.humanGate?.required ? [text('request.humanGate'),
        ...humanGateOf(capability).map(condition => `- ${condition}`)] : []),
      ...(capability.validation?.length ? ['', text('request.validationNote'),
        ...capability.validation.map(file => `- ${capability.componentPath}/${file}`)] : []),
      text('request.unexecuted')
    ];
    const selected = hosts.find(item => item.id === host) || hosts[0];
    return (selected.prefix || '') + lines.join('\n');
  }

  function requestForDraft(capability, draft) {
    if (draft.manual) return { request: draft.request, manual: true };
    const request = buildRequest(capability, draft);
    if (draft.requestMode === 'generated') return { request, manual: false };
    if (!draft.request || draft.request === request) return { request, manual: false };
    const otherLanguage = createTaskBrowser(config, { locale: english ? 'zh-CN' : 'en' });
    if (draft.request === otherLanguage.buildRequest(capability, draft)) return { request, manual: false };
    // Imported or older text may contain additions even without the manual flag.
    // Only a byte-identical authored template is safe to regenerate on a language change.
    return { request: draft.request, manual: true };
  }

  function sourceUrl(relative, protocol = 'https:') {
    const encoded = relative.split('/').map(encodeURIComponent).join('/');
    return protocol === 'file:' ? '../' + encoded : config.repository.url + '/blob/' + encodeURIComponent(config.repository.ref) + '/' + encoded;
  }
  function sampleUrl(relative, protocol = 'https:') {
    const encoded = relative.split('/').map(encodeURIComponent).join('/');
    return (protocol === 'file:' ? '../' : './') + encoded + (english ? '?lang=en' : '');
  }
  function showcaseOf(sample) {
    const translated = language.showcases?.[sample.id];
    return translated ? { ...sample, title: translated.title, description: translated.description,
      inputs: translated.inputs, outputs: translated.outputs } : sample;
  }
  return Object.freeze({ locale, text, hosts, suggestions, packs, packOf, installCommand, installSelection, detailOf, humanGateOf, summaryOf, showcaseOf, classificationOf,
    filterCapabilities, catalogResults, buildRequest, requestAttachments, requestForDraft, fields, titleOf, briefLabel, sourceUrl, sampleUrl,
    commonFields: COMMON_FIELDS, typeNames: TYPE_NAMES });
}
