# Changelog

[English](CHANGELOG.md) · [简体中文](CHANGELOG.zh-CN.md)

Kim Service collection releases use `V<major>.<minor>`. Each component keeps its own version and source history. Detailed past checks are in the [testing record](docs/verification-history.md).

## V1.23 - 2026-12-12

### Affected components

This release adds [MiniMax Quant](skills/minimax-quant/README.md) alongside the [offline A-share review](skills/a-share-review/README.md) and updates skill discovery, request drafts and installation checks.

### User-visible changes

- Ask your client to review an A-share close. The package includes the original nine-step workflow, four references, a position simulator and a dashboard checker. Market data and historical replay still require your authorized sources and tools.
- Check combined simulated positions against current holdings, sector limits, overall exposure and purchase costs. Existing JSON reviews keep their original command.
- Use `use --goal` to draft a request when a task phrase identifies one workflow. `verify-install` groups missing and changed files by component and shows source and installed versions when available.

### Breaking changes and migration

Install `minimax-quant` as needed. Existing components, records and external integrations stay in place. Client workflows do not require a web page. Users of the offline catalog can generate it with `npm run start:build` from the source root.

### Verification

Tests cover task selection, the original simulation example, damaged dashboards, shared limits and installation differences. Publication requires checks on the same main commit and a comparison against the V1.22 ZCode bundle. Synthetic examples verify calculation and workflow behavior only.

### Source revisions

Kim Service V1.23 and Meta_Kim v3.16.2. See SOURCE-REVISION.txt in the release for the exact revisions.

## V1.22 - 2026-12-12

### Affected components

This release updates skill previews, installation checks, session memory, MCP tools and hooks. It retains existing components and external integrations.

### User-visible changes

- Preview inputs, draft a request and run bundled examples offline. Use `verify-install` to compare installed files without changing them.
- Compare answers check by check, find passages with their sources and review requirements in an offline report.
- Session startup skips superseded facts in matching legacy topics and automatic daily entries. Handwritten history stays intact.
- Component checks identify sources that changed during validation. Hooks isolate prompt content and verify receipt file identity.

### Breaking changes and migration

No memory migration or dependency removal is required. Review file differences and preserve local edits before updating existing installations.

### Verification

Regressions cover offline examples, installation differences, superseded memory and concurrent edits. Publication requires CI on the same main commit and a comparison with the V1.21 ZCode bundle.

### Source revisions

Kim Service V1.22 and Meta_Kim v3.16.2. See SOURCE-REVISION.txt in the release for the exact commit.

## V1.21 - 2026-12-12

### Affected components

The release adds [A-share review](skills/a-share-review/SKILL.md) to Commerce & Finance. It includes the pack installer and workbench from main, plus the updated engineering, creator and business playbooks. Evidence Pack 0.1.1 covers Windows junctions when a file symlink cannot be created.

### User-visible changes

- Build an offline review dashboard from local observations. Conflicting evidence stays visible and separate from verified records.
- Search across both languages, preview installation and copy a command scoped to the filtered components.
- The installer checks all selected destinations first, skips identical files and reports conflicting paths.

### Breaking changes and migration

Installations now stop before replacing different files. Review `--dry-run`, back up local edits and add `--force` only for intended replacements. No components were removed.

### Verification

Regression checks cover source comparisons, offline generation, selection and conflict handling. Publication requires CI for the exact main commit and a comparison against the V1.20 ZCode bundle. The synthetic example does not validate investment outcomes.

### Source revisions

Kim Service V1.21 and Meta_Kim v3.16.2. See the published SOURCE-REVISION.txt for the exact source commit.

## V1.20 - 2026-11-16

### Affected components

This release aligns the ZCode bundle with **Meta_Kim v3.16.2** and includes the recently merged cross-Agent thinking methods and professional-method references. It retains 61 specialist Agents, 2 Hooks and 2 Tools; with 33 Skills the collection has **98 components and 113 searchable task capabilities**.

### User-visible changes

- **Aligned ZCode versions:** `Kim-ZCode-V1.20.zip` packages the **3.16.2 Meta_Kim** plugin and **1.20.0 Kim Service** plugin, rebuilt from the formal Meta_Kim v3.16.2 source rather than the 3.15.1 payload in V1.19.
- **Cross-Agent methods:** includes the `agent-thinking-patterns` Skill and new reusable research, comparison, and handoff references for selected professional Agents, without dropping existing methods.
- **Other hosts:** the DSH bundle is rebuilt from the same collection. ZCode must reload after plugin update; publishing the bundle does not verify live host activation.

### Breaking changes and migration

No component is removed. Upgrade from the complete V1.20 source or bundled release and reload ZCode after replacing its marketplace package. The explicit repair for a stale Claude global MCP entry is supplied separately by **Meta_Kim v3.16.2**; installing a ZCode plugin does not alter Claude's configuration or overwrite other user MCP entries.

### Verification

The release checks repository consistency, validates 98 component contracts and 113 catalog capabilities, compares the new ZCode consumer payload against the published V1.19 bundle, and requires successful CI on the exact final main commit before publication. Local focused catalog, repository, ZCode and release-contract tests passed; live ZCode activation and the user's Windows Claude configuration remain separate host checks.

### Source revisions

Previous release: [V1.19](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.19). The `agent-thinking-patterns` catalog provenance references the committed source tree; the V1.20 tag, release manifests, `SOURCE-REVISION.txt`, and checksums bind the final published assets.

## V1.19 - 2026-11-15

### Affected components

This is a compatibility repair release for Memory 3Layer, the Claude host assets in the Codex/Gemini bridge, and HookPrompt documentation. The collection retains 61 Agents, 32 Skills, 2 Hooks and 2 Tools: 97 components and 112 searchable capabilities. It is paired with Meta_Kim v3.15.1 and follows the existing `V<major>.<minor>` collection version format.

### User-visible changes

- **Memory 3Layer:** installed launchers resolve memory relative to the installed project root, including when called from a nested directory outside a Git repository. Claude-only and Codex-only installation continue to create only the requested host assets.
- **Multi-CLI host assets:** the private orchestrator triggers on an explicit orchestrator, `/kim-team`, or multi-engine request. An ordinary coding request or a standalone Codex/Gemini reference no longer opts the user into a multi-engine workflow. Existing explicit commands and workflow stages are retained.
- **Command output handling:** `/kim-code` and `/kim-team` read existing outputs and create files when a stage produces real content; they no longer request empty placeholder files that conflict with the existing output rules.
- **HookPrompt documentation:** correct the Claude entrypoint's existing argv compatibility, while preserving JSON stdin as the native event path and the Codex stdin-only boundary. Hook behavior is unchanged.

### Breaking changes and migration

No component or workflow is removed. Update to the complete V1.19 source or package; rerun the existing project-scoped memory installer or host-asset installer when those assets were previously copied into a project, preserving their normal conflict review and rollback. Existing memory records are retained. The ZCode bundle pairs Meta_Kim 3.15.1 with Kim 1.19.0 and compares upgrades against the published V1.18 bundle. DSH receives a rebuilt Service package; this repair does not add automatic memory Hooks or custom-agent registration to DSH, Gemini, ZCode or other hosts.

### Verification

[The repair verification record](docs/verification/minimal-compatibility-20261115.md) separates regression and package evidence from native-host execution. The local repair checks passed the root suite (246 passed, one existing skip), all 141 validation files across 97 components, and catalog/repository freshness checks. The release workflow requires successful CI for the exact final main commit, rebuilds source, DSH and ZCode packages, compares ZCode consumer payloads with V1.18, and checks uploaded asset identity and hashes. No personal model token was used; this release does not claim full native-host task certification.

### Source revisions

Previous release: [V1.18](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.18). The fixes are committed in `ad0e1651f9dbf0ad26fccbe979bb4c640cca4c1b`. Existing component source history is preserved; `catalog.json` records the actual component content. The V1.19 tag, `SOURCE-REVISION.txt` and attached checksums identify the final release source and packages.

## V1.18 - 2026-11-15

### Affected components

Ecommerce Strategy Planner, Global Expansion Strategist and Short Drama Strategist 0.1.0 join the collection. V1.18 contains 61 Agents, 32 Skills, 2 Hooks and 2 Tools: 97 components and 112 searchable capabilities, paired with Meta_Kim v3.15.0.

### User-visible changes

- Start with an intent in the current AI conversation. Research current sources and relevant external implementations, compare business routes, preserve existing decisions, then use the selected professional methods and inspect the actual delivery. The catalog remains an optional way to browse methods and prepare a request.
- Compare materially different business routes, including buyers, value, distribution, revenue, initial and ongoing effort, conditions, unknowns and reversible experiments. Keep recommendations conditional when a material user choice is unresolved; preserve existing choices and explain eliminated alternatives without filling a fixed quota.
- Require actual current primary-source retrieval and relevant external GitHub implementation research for changing facts. Dated notes record six external repositories, fixed source revisions, reading scope and adoption limits. Existing source notes do not certify that another task has searched.
- Add professional methods, delivery templates, complete synthetic examples, adversarial cases and bounded arithmetic aids. Ecommerce separates listed-cost contribution from cash; expansion separates goods, software, apps, content and services; drama connects serial design, accepted-footage cost, rights, localization and distribution economics.
- Update both READMEs, the generated catalog and the localized workflow diagram. Show the branch between keeping an existing choice and asking for an unresolved material choice; failed checks return to the affected work.

### Breaking changes and migration

Use the complete V1.18 source or package to obtain the three new strategy methods. Existing component invocation and industry/role classifications are retained. The ZCode package pairs Meta_Kim 3.15.0 with Kim 1.18.0 and compares upgrades against the V1.17 bundle. Existing project-specific methods and decisions remain in their projects.

### Verification

The implementation at `0e3abbc0026e4e233c45ce7fb74d1233c4365485` passed [repository CI](https://github.com/KimYx0207/Kim_Service/actions/runs/43659280710), including Windows, macOS, Linux and real browser interactions; its [task browser publication](https://github.com/KimYx0207/Kim_Service/actions/runs/43659536718) succeeded. [The verification record](docs/verification/industry-strategy-20261115.md) records the targeted checks, actual source discovery and limits. The release publisher checks the final main commit and source, DSH and ZCode package identity. Professional examples remain authored and not evaluated; native model execution and real commercial outcomes are separate evidence.

### Source revisions

Previous release: [V1.17](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.17). New strategy implementation began at `a9da704`; component provenance and discovery corrections are included in `0e3abbc0026e4e233c45ce7fb74d1233c4365485`. Each component retains its exact source in `catalog.json` and its own provenance. The V1.18 tag, `SOURCE-REVISION.txt` and package checksums identify the final release source and assets.

## V1.17 - 2026-11-15

### Affected components

Technology Option Evaluation 0.1.0 and Knowledge Architecture Evaluation 0.1.0 join the collection. Product architecture, applied AI, retrieval evaluation, value decisions and four UX roles gain project-specific professional inputs and checks. The collection contains 94 components and 109 capabilities, paired with Meta_Kim 3.14.0.

### User-visible changes

- Research technical choices using versioned primary sources, materially different options, compatibility evidence, project constraints and a validation plan. Knowledge work compares retrieval, long context and caching, wikis and graphs by workload, evidence, updates, permission revocation and cost.
- Carry each project's professional requirements into its own capabilities. Shared methods provide foundations; project-owned Agents, Skills and rules preserve the domain, brand, tools and acceptance cases needed for continued work.
- Evaluate value according to project type and phase. Commercial products, internal efficiency and open-source work can have different outcomes and evidence needs.
- Apply UX rules from common foundations through domain, brand and task. Check critical states, progressive disclosure, exact comparisons, input recovery and source revisions against actual deliverable evidence.
- Preserve first-design preparation and product handoff checks. Repair the enterprise-knowledge example's retrieval cutoff, duplicate visibility, identity propagation and evaluation evidence paths, with targeted regression cases.
- Update both READMEs and localized diagrams. Begin in the installed agent conversation; open Live and the catalog when useful.

### Breaking changes and migration

Use the complete V1.17 source or package. New UX project-context inputs remain optional for existing standalone calls; Meta_Kim uses them for project-specific work. The ZCode package pairs Meta_Kim 3.14.0 with Kim 1.17.0, using V1.16 for upgrade comparison.

### Verification

[Verification](docs/verification/project-specialization-20261115.md) records 243 passing root tests with one existing skip, successful validation of 137 files across 94 components, 27 enterprise-example regressions, and the completed repository and enterprise-knowledge CI runs. Publication uses the exact main commit and checks the source, DSH and ZCode packages against their declared sources. Native-host acceptance and actual user outcomes retain their separate scope.

### Source revisions

Previous release: [V1.16](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.16). The V1.17 source, component manifests and release checksums identify the final reviewed bytes. Existing provenance is preserved.

## V1.16 - 2026-11-14

### Affected components

MCP Contract Auditor 0.1.1, reproducible professional checks against actual repository materials, industry/role classification, desktop Skill import and the paired Meta_Kim 3.13.0 distribution. The collection retains 92 components and 107 capabilities.

### User-visible changes

- Browse all 58 Agents by industry or cross-industry profession, then role/job. One classification source drives both languages while stable IDs, original professional contracts, selected roles and user materials remain intact. See [classification](docs/agent-classification.md).
- Export one complete Agent/Skill method for [WorkBuddy](docs/workbuddy.md) or [Doubao Work](docs/doubao-work.md), preserving resources and executable scripts through the shared Meta exporter and exact version/source checks. This does not register native experts, connectors or Hooks, and native client acceptance remains unverified.

- Scan actual JSON Schema locations without interpreting keyword-shaped business field names or default/example instance data as schema rules. Nested real references and conditional schemas still require review.
- Preserve a reproducible software-delivery trial: offline actual tool definitions, observed source imports, the historical receipt CLI fault, changed-file rejection and corrected evidence verification. Reliability and delivery methods explain sources, missing owners, recovery and follow-up.
- Keep real host discovery, install/update, local file verification and business outcomes distinct. The MCP auditor remains offline; the receipt Hook remains explicitly enabled and scoped by its caller.
- Publish the online catalog using an artifact name unique to each workflow attempt, and check that the uploaded artifact is visible before deployment. A retry no longer collides with a prior attempt's artifact.

### Breaking changes and migration

No existing capability or input/output shape is removed. Pull main with `git pull --ff-only`, or use the complete V1.16 source, DSH or ZCode package. The combined ZCode package pairs Meta_Kim 3.13.0 with Kim 1.16.0 and uses the previous public V1.15 bundle for upgrade comparison. Actual client upgrade acceptance requires the documented local evidence; it is not inferred from a successful build.

### Verification

Targeted Schema, dependency-impact and receipt tests plus the independent real-material replay cover the repaired boundary. Repository CI checks source contracts, complete component resources, the generated catalog and task browser on declared platforms. See [the real-material verification record](docs/verification/professional-real-materials-20261114/README.md) for exact inputs, outputs and limitations. Software repository materials are real; boundary fixtures remain synthetic and customer industry effects remain `not_evaluated`.

### Source revisions

Previous release: [V1.15](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.15). The V1.16 tag and manifests bind final source bytes; unchanged component provenance is retained. The package takes the Meta_Kim version declared in `.github/release.json`; Meta's single dependency baseline points back to this reviewed Service source.

## V1.15 - 2026-11-13

### Affected components

Ten new professional Agents, four executable Skills, the MCP Contract Auditor Tool, the Evidence Receipt Hook, helper discovery, bilingual task browsing, README examples and main-branch release publication. The existing evidence, evaluation, feedback, customer-case and visual helpers are included in this first public collection release containing them.

### User-visible changes

- **Specialize the industry work.** Credit risk, treasury liquidity, insurance claims, contract review, maintenance reliability, warehouse operations, construction control, hospitality revenue, game economy and security incident response now have separate methods. Every new Agent includes domain knowledge, required materials, decision branches, a worked delivery, authored acceptance/rejection cases and evidence-based output checks.
- **Compute useful intermediate results.** Four new Skills trace data-lineage impact, calculate replenishment options, examine incident timelines/actions and map tender responses to evidence. Each provides synthetic input and a standalone local executable entry.
- **Inspect tool changes and identify delivered files.** The MCP auditor compares supplied tool definitions offline, treating annotations as untrusted hints. The opt-in evidence Hook hashes explicitly selected local files without sending their contents or replacing host settings.
- **Keep discovery and transport coherent.** Canonical capability contracts drive the catalog, Chinese/English task views and helper exports. The generator now discovers executable Tool packages as well as Skills. All discovered helpers are tested after copying their complete package outside the repository.
- **Preserve large materials and explain the work.** Existing helper additions package full source materials with bounded context, compare recorded agent outputs, turn feedback into evidence-linked proposals, manage customer-case evidence and create staged SVG/HTML explanations. The reviewed bilingual README and diagrams from commit 174d1ed are part of this release.
- **Publish directly from main.** A manual main workflow dispatch retains exact-commit successful CI, source cleanliness and uploaded-asset digest checks. An ordinary push does not publish a release.

### Breaking changes and migration

No existing capability is removed. Update the main checkout with `git pull --ff-only`, or download the complete V1.15 source, DSH or ZCode package. The combined ZCode distribution uses the declared Meta_Kim v3.12.0 release and Kim collection plugin 1.15.0. Previously configured clients keep their ownership and permissions; new Hook registration is explicit. MCP contract auditing is an offline tool and does not install or connect an MCP server.

### Verification

Repository checks cover canonical discovery, professional method contracts, bilingual task mapping, executable helper examples, independently copied packages, source provenance and release source/asset binding. The release workflow requires the final exact main commit to pass the cross-platform contracts/regressions and browser job, then builds and checks source, DSH and ZCode packages against the previous public ZCode distribution. Actual run links, component manifests and SHA-256 checksums accompany the Release.

Authored professional examples remain synthetic and `not_evaluated`; structural checks and deterministic recomputation do not claim production model or professional-outcome certification. Host credentials, actual customer decisions and unexecuted model/tool calls are not inferred from a package being available.

### Source revisions

Previous collection: [V1.14](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.14). Reviewed README/diagram source: [174d1ed](https://github.com/KimYx0207/Kim_Service/commit/174d1ed113fa389aaa96b3f244fb948a58e23c3d). The V1.15 tag, `SOURCE-REVISION.txt` and package manifests identify the exact final source; `catalog.json` binds each canonical component to committed bytes. New packages retain their own `PROVENANCE.md`, versions and licensing. Research records describe the actual adoption and exclusions from official open-source projects, without bundling incompatible third-party code.

## V1.14 - 2026-11-13

### Affected components

Agent Teams Playbook 4.10.0, SOP Runbook 0.2.0, Memory 3-Layer 1.2.0, Delivery Verifier 0.4.0, the task-browser client configuration, and the Chinese and English READMEs. The collection still contains 71 components and 86 searchable task capabilities.

### User-visible changes

- **Keep the context with the work.** The team playbook and runbook can carry the company's Work identity, current context, accepted version, decision references and receiving receipt across people and conversations. A company can start with one member and keep the same handoff method as the team grows.
- **Check what was delivered and what was adopted.** Delivery Verifier's optional Work handoff check reads the actual artifact bytes, binds their hashes to the Work and run, and checks the adopted version and matching receiving receipt. Produced, verified, adopted and effective remain distinct outcomes.
- **Turn completed work into reusable experience.** Existing memory and runbook methods retain adoption reasons, failure cases, applicability, expiry and reuse feedback as candidates for organizational knowledge. The host keeps responsibility for authorizing adoption and scheduling any later review.
- **Choose the client explicitly.** The team installer uses an explicit or configured destination, including a supplied Skills directory. Memory records the actual host separately from the model. The task browser also offers Gemini CLI and MiniMax Code when preparing a request; a display choice does not claim that a native adapter or model connection has been installed.
- **Understand the whole flow in the README.** Five animated diagram topics in both languages explain the capability map, collaboration, Work continuity, layers and delivery. Their titles and ending notes are centered, and reduced-motion views stay readable. The complete first-task walkthrough, editable examples, client setup, DSH, ZCode and Meta_Kim instructions now live together in each README.
- **Follow one source for each responsibility.** The README maps application orchestration, data contracts/configuration and presentation to their existing directories, and explains which source owns each fact. Business parameters and client choices come from configuration; generated catalogs and pages follow their existing source files.

### Breaking changes and migration

Update the checkout with `git pull --ff-only`, then reopen the [task browser](https://kimyx0207.github.io/Kim_Service/) or `docs/start.html`. If using the team installer, provide the intended client target or a configured Skills directory; an omitted target no longer selects Claude implicitly. Existing tasks without Work context continue to use their original path.

Refresh installed capability packages using the [DSH instructions](README_EN.md#dsh) or [ZCode instructions](README_EN.md#zcode). The downloadable packages are `Kim_Service-DSH-V1.14.zip` and `Kim-ZCode-V1.14.zip`; the Kim ZCode plugin version is generated from `VERSION` as 1.14.0. The combined ZCode package uses the declared Meta_Kim v3.11.0 release.

### Verification

Focused tests exercise real file hashes, Work/context/run mismatches, adopted-versus-produced versions, receiving receipts, explicit installation destinations and separate host/model provenance. Meta_Kim receipt output was checked through the actual Service verifier. Synthetic cases and package/loading checks retain their measured scope; they do not authenticate a caller's business decisions or establish unperformed native model execution.

The final source commit must pass the normal main-branch repository and browser checks. The release workflow then builds source, DSH and ZCode packages from their declared source revisions, checks the candidate against the previous public ZCode bundle, and verifies uploaded asset sizes and SHA-256 digests. Its final run links and manifests accompany the GitHub Release.

### Source revisions

The previous public collection is [V1.13](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.13). This release includes the Work, runtime-selection and README implementation published in [a12723c0](https://github.com/KimYx0207/Kim_Service/commit/a12723c028aa83bd274e6be2144b7f4c86ad49e3). The `V1.14` tag, `SOURCE-REVISION.txt` and package manifests identify the final Service release commit; the combined ZCode package separately records the exact [Meta_Kim v3.11.0](https://github.com/KimYx0207/Meta_Kim/releases/tag/v3.11.0) source. Component versions, licenses and provenance remain with their individual methods.

## V1.13 - 2026-11-12

### Affected components

The Chinese and English READMEs, task browser, editable booking console, and 12-month operating forecast.

### User-visible changes

- **Pictures appear directly in the README.** The task browser, prepared request, operating forecast and booking console each have a visible screenshot beside the explanation. Workflow and product diagrams show how a goal becomes an editable result.
- **Follow one complete task.** The Chinese and English introductions walk through choosing financial modeling, adding the goal and materials, handing the request to an AI client, and opening or downloading the result.
- **Use the browser in Chinese or English.** Switch interface language, search all 86 capabilities by their localized titles and summaries, and keep task drafts when switching. Financial-modeling and design-system task details are fully translated; other packages retain their original detailed specifications.
- **Try the examples in the same language.** The booking console and 12-month forecast include English controls, sample copy and feedback. Currency, calculations, user inputs, editable design settings and downloads keep their existing meaning.

### Breaking changes and migration

Run `git pull --ff-only`, then reopen the [online task browser](https://kimyx0207.github.io/Kim_Service/) or `docs/start.html`. Existing task entry points remain compatible. The release includes the updated source and DSH/ZCode packages; the ZCode collection plugin uses version 1.13.0.

### Verification

Eight original Chromium screenshots show the catalog, prepared request and two editable examples in Chinese and English. Browser checks cover language switching, retained drafts and edited inputs, calculations, and downloads. The [screenshot records](docs/images/readme-screenshots.json) identify the source and image bytes; release verification and package manifests record the final build.

### Source revisions

The previous collection is [V1.12](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.12). Screenshots were captured from [6a3106e](https://github.com/KimYx0207/Kim_Service/commit/6a3106e356769c78a18cbd86ccbf57f1abefc8d6). ZCode combines this collection with [Meta_Kim v3.10.2](https://github.com/KimYx0207/Meta_Kim/releases/tag/v3.10.2), source [7728524](https://github.com/KimYx0207/Meta_Kim/commit/7728524bb342040d5e884328c7325a236b5b2bc8). The `V1.13` tag, `SOURCE-REVISION.txt`, and package manifests identify the final Service release commit.

## V1.12 - 2026-11-12

### Affected components

The task browser, editable design-system and financial-modeling examples, shared request drafts, professional workflow guidance, and product documentation. The collection contains 71 components and 86 capability entries, including 48 professional Agents and 21 Skills.

### User-visible changes

- **Choose by the result you need.** Browse concrete tasks, required materials, expected deliverables, and the relevant package from one starting page.
- **Try the output before adapting it.** Edit the booking design system's theme, brand color, density, and form states; change the 12-month forecast's assumptions and compare three scenarios.
- **Take useful files into your project.** Export design tokens, forecast inputs and results as JSON, and monthly tables as CSV. Forecast tables also stay usable on narrow screens.
- **Turn your brief into a working request.** Add a goal and materials, choose a client, edit the generated request, and copy it into the AI conversation where you work.
- **Keep your progress.** Save a separate request draft for each capability, restore it after refresh, move it with download/import, preserve manual additions, and undo request regeneration. Storage and clipboard feedback explain the next available action.
- **Use clearer task and review guidance.** Frontend checks follow the size and risk of the change, team retries share the task budget, and Meta_Kim uses its existing planning and continuation.
- **Start from readable product documentation.** Chinese and English homepages connect tasks to deliverables, explain the examples and client choices, and retain the contact and support information.
- **Preview the actual product.** The README now includes four unmodified browser screenshots of the catalog, request form, and editable examples, with [source and image records](docs/images/readme-screenshots.json).

### Breaking changes and migration

Existing component IDs and command entrypoints remain compatible. Update the checkout with `git pull --ff-only`, reopen the task browser, and refresh any packages installed in your client using the [DSH](https://github.com/KimYx0207/Kim_Service/blob/V1.12/docs/dsh.md) or [ZCode](https://github.com/KimYx0207/Kim_Service/blob/V1.12/docs/zcode-beta.md) guide as appropriate. The Kim ZCode plugin version follows the collection version: V1.12 maps to 1.12.0.

### Verification

The checks cover catalog freshness, package contracts, calculation helpers, and actual Chromium interactions with task selection, drafts, keyboard navigation, example editing, and downloads. File-based outcome reviews bind the inputs, grading rules, and artifacts to the reviewed result; changed files require a current review. Implementation details and historical findings remain in the [task browser guide](https://github.com/KimYx0207/Kim_Service/blob/V1.12/docs/task-browser.md) and [iteration record](docs/verification/iteration-20261111.md). Final release checks and asset identities are recorded with the GitHub Release.

### Source revisions

The previous public collection is [V1.11](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.11). The new release tag and package manifests identify their source commits. Individual components retain their own versions, licenses, and provenance records.

## V1.11 - 2026-11-11

### Affected components

The collection now contains 48 professional Agents and 21 Skills, plus its existing Hook and Tool. This release includes the professional-method and DSH work accumulated since V1.10.

### User-visible changes

- Add practical software capabilities for mobile apps, data pipelines, applied AI, reliability and test automation. Add API-contract review, database migration and retrieval-evaluation Skills.
- Add design-system and brand-visual specialists, plus an accessibility-audit Skill. Their output criteria cover component states, keyboard behavior, contrast and real interaction paths.
- Add financial modeling, accounting reconciliation and investment research. Financial scenarios state currency, periods, assumptions and calculations so the result can be checked.
- Add commerce-order operations and energy-project analysis, plus learning assessment. Existing capabilities already cover content, education, sales, supply chains, manufacturing, healthcare operations, agriculture and construction information.
- Include the preceding 12-Agent/six-Skill expansion and deepen existing methods with source-backed knowledge, worked examples and explicit output checks. Every professional method supplies concrete acceptance and correction criteria.
- Build complete native DSH Skills and complete ZCode professional packages from the catalog. Methods, references, scripts, examples and licenses travel with the selected packages; long DSH material is read in complete parts.
- Fix value-based array comparisons in validation and improve quantitative examples. Preserve useful helpers, original licenses and source history while consolidating repeated material.
- Organize the Chinese and English READMEs by user task, translate explanatory diagrams, and add a Chinese changelog. Contact information and payment QR assets are preserved.

### Breaking changes and migration

Update the repository with `git pull --ff-only`, then refresh your client's package. DSH users rebuild to a new output directory and run `node /path/to/Meta_Kim/bin/meta-kim.mjs dsh update --service-package <directory>`. Existing tools and permissions keep their current scope. The collection version is V1.11; the ZCode content plugin version is 1.11.0.

### Verification

Package checks cover input/output contracts, examples, deterministic helpers and installation/loading. Professional output quality is assessed on actual task artifacts. The [industry coverage record](docs/research/industry-coverage-2026-11-11.md) maps fields to concrete tasks and sources; the [DSH/professional verification record](docs/verification/dsh-professional-quality-2026-11-11.md) retains the measured scope. Publication checks and asset identities are recorded with this GitHub Release.

### Source revisions

The previous public collection is [V1.10](https://github.com/KimYx0207/Kim_Service/releases/tag/V1.10). The V1.11 tag identifies this release's source. Component `PROVENANCE.md` files and changelogs retain original sources and component revisions; generated bundles record their exact source commits.

## V1.10 - 2026-10-23

### Affected components

- Product Architect and Interaction Designer 0.2.0, their professional methods, research provenance and generated capability catalog.
- The existing Zcode Beta content builder now includes both complete design-role components alongside the two existing roles. The Kim plugin version is 1.10.0.

### User-visible changes

- Requirements exploration starts from a vague goal and known facts. The Product Architect proposes evidence-based alternatives and tradeoffs, keeps settled decisions and asks only dependency-ready material questions before writing a complete design.
- Interaction design connects user motivation, actions, feedback, rules, outcomes and recovery. Complete designs become demonstrable delivery slices with actual input/output dependencies and acceptance evidence.
- Zcode users receive the two updated design roles, their method files, examples, contracts and licenses through the existing marketplace and plugin IDs. Explicit per-role resource bindings prevent reading the frontend role's method.json by mistake.

### Breaking changes and migration

- No new tools, hooks, MCP registrations, model provider settings or permissions are added. Existing role inputs remain compatible; requirements-stage acceptance does not demand a finished product design.
- Update the existing kim-service-local plugin through the normal marketplace refresh and plugin update commands. Source copies remain exact Git bytes; generated design-role entries are separately identified in source-manifest.json.
- Native model execution and final business acceptance are not inferred from packaging or CLI installation. Existing platform-specific component validation limits remain.

### Verification

- Publication requires fresh root regressions, all declared component checks, catalog freshness, Ubuntu/Windows PR and merged-main CI, the content/version release gate against the actual previous public bundle, and exact Git-tree archive readback.
- Official Zcode isolated consumer verification must install the public 1.9.0 baseline, update through the official CLI to this release and read back the new role entries and method files. The final results and asset hashes are recorded in the GitHub Release.

### Source revisions

- Previous public release: V1.9 at bf199848d4d970598343af5e6b490dffc5a432ca. Design method implementation: 6ef99f51a39014f096195494e2306bad8775ed11.
- Reference provenance stays in each component's PROVENANCE.md. The source archive and each Beta bundle record their exact release commits separately; local installation evidence does not substitute for source provenance.

## V1.9 - 2026-10-22

### Affected components

- Public maintenance-delivery case materials, their fixed manifest and thin entrypoint to the existing Delivery Verifier 0.1.0.
- A standalone Zcode Beta compatibility-content builder and usage guide. Existing Agent, Skill and Hook component versions and capability contracts are unchanged.

### User-visible changes

- The case retains its actual input, initial draft, revision and source mapping, with clear historical timestamps and unavailable private-evidence references. A portable public manifest can be checked with the existing read-only verifier; missing human/browser acceptance remains unverified.
- A local builder produces the selected nine Meta governance entries, complete meta-theory, five Kim skills and two complete professional role components from explicitly downloaded, exact clean Git sources. It records source commits, file hashes, retained licenses and an output closure. No downloaded source program is executed.
- The Beta marketplace retains the existing meta-kim-local, kim-service-local and kim-local-reviewed identifiers for normal plugin updates. The Kim content plugin metadata is 1.9.0. This adds a reproducible content-distribution route, not new professional roles or a formal Meta_Kim runtime.

### Breaking changes and migration

- No existing component entrypoint or personal runtime is changed by this release. The builder refuses an existing output directory rather than overwriting user content, and never downloads, installs or registers anything.
- Supply explicit absolute source roots and exact commit IDs. Both sources must be clean Git checkouts of the named repositories; source/output symlinks, changed selected file closures and unsafe paths are rejected. A fresh output directory must be separate from both sources.
- HookPrompt has no native Zcode adapter and remains deferred. Hooks, MCP, Commands and automatic script execution are not registered. Native Agent invocation, host tool binding and user acceptance remain separate checks.
- The existing Delivery Verifier safe-open contract remains POSIX-only. Windows returns blocked; POSIX public-case checks remain partial while external reviews are missing. Public consistency checks do not authenticate the caller-held historical logs.

### Verification

- Local development checks passed 13/13 focused builder/public-case tests on Windows, with no skips. A fake credential-bearing origin CLI regression failed before the safe-error repair and passed afterward. Catalog freshness and the repository check passed with the existing 34 components and 49 capabilities. The actual public-case CLI returned blocked/exit 2 with safe_open_unavailable; the POSIX helper branch is not claimed locally verified.
- Publication requires the normal generated-catalog/repository/root/component checks, exact-head and merged-main Ubuntu/Windows CI, clean-main release readiness, exact Git-tree archive validation and remote tag/asset readback.

### Source revisions

- Previous public release: V1.8 at 19aafbf2ddcb834e190e48106af4a3aab0e353ff. Case source: c282e0be731c0b3510196bec429cb90ebfe76a25, integrated with the released main at 5855dbc44de4af6af353145b558e060b70d90dbf.
- Historical case inputs still identify their actual 9051b5925f80ae58943db5ca32d2261319f6be3b component source. Existing component provenance and licenses are retained. Each generated Beta asset separately records the exact public Meta/Kim source commits used to build it; a local installation receipt is not substituted for release provenance.

## V1.8 - 2026-10-21

### Affected components

- HookPrompt 1.3.0 and its shared catalog and capability index.
- Eight professional Agent packs already merged into main: Backend Data Engineer, Delivery Verifier, Frontend Engineer, Interaction Designer, Media Production Engineer, Product Architect, Quantitative Researcher and Source Evidence Analyst, each at 0.1.0. The collection now has 34 components and 49 declared capabilities.

### User-visible changes

- Ordinary task prompts request a brief understanding followed by execution, retaining confirmed goals and decisions instead of requiring a full prompt rewrite every turn. Explicit prompt-writing requests still receive a complete, copyable prompt.
- HOOKPROMPT_DISPLAY_MODE=full restores the previous three-part display. This choice is independent of HOOKPROMPT_COMPACT_CONTEXT, which controls backstage template length.
- Hooks start beneath ESM project ancestors. Historical .js entries delegate to the bundled .cjs implementation without changing the module type or behavior of other hooks in a shared directory.
- The eight Agent packs define professional inputs, outputs, host-tool slots and failure handoffs for design, implementation, research, media and verification work. Their contracts do not automatically install Agents, invoke models or prove runtime-native loading.

### Breaking changes and migration

- HookPrompt's default visible-response instruction is concise; opt into full mode to retain the previous display. Summary, empty and unrecognized display values use the concise default.
- Carry user-prompt-submit.cjs alongside the historical Claude .js entry when copying hooks. Complete component or directory installation carries both. Claude argv input, Codex stdin input and synchronous CommonJS exports remain compatible.
- Existing permissions and approval requirements remain. This release operation does not update personal runtime installations. Hook instructions alone do not guarantee the host model's rendered response.
- Delivery Verifier's safe-open artifact checks remain POSIX-only. Windows rejects those reads rather than accepting unsupported verification; browser/model acceptance and native Agent loading remain unverified.

### Verification

- Local candidate root regressions passed 77/77; all 55 declared validation entrypoints across 34 components exited zero. These contain 34 platform/availability skips: 12 POSIX verifier cases, 19 Bash-installer cases, two Semgrep cases and one installed npm-CLI probe.
- After the ESM fix, HookPrompt passed 72 entry-compatibility, six privacy and 25 module-boundary checks. Twelve actual extracted-entry calls and eleven Meta-to-Service isolated install/update checks passed without invoking a model or updating personal runtime homes.
- The extracted 539-file candidate matched every source hash. Independent review checked the ESM closure, stdin/argv behavior, synchronous exports, fail-open output and archive integrity. These local results do not certify cross-platform CI, host-model compliance or user acceptance.
- Publication additionally requires exact-head and merged-main CI, clean-main release readiness and remote tag/asset readback. The final run IDs and release-asset hashes are recorded in the GitHub Release.

### Source revisions

- Baseline main: e388fd51a48d0bebcb515929be2f4cfda97cdf3c. Existing component licenses and imported historical origins are retained.
- Reviewed implementation and source-tree provenance for the eight newly released Agent packs: ce3f4d52a6dc0476ec9183d4e57dd74eef3b299d. HookPrompt committed component-tree provenance, including its public documentation layout, is 505940a75ea9e925b6aecaf86ef003c52db00389. Unchanged packages retain their previous valid revisions; HookPrompt retains its prior external source in the catalog and component history.

## V1.7 - 2026-10-04

### Affected components

- Existing Supplier Comparison Analyst 0.1.0 and Store Performance Analyst 0.2.0, with optional reviewed delivery descriptors and the shared capability catalog.

### User-visible changes

- Professional material questions, result validation, issue summaries, readable reports and supplier-definition clarification now belong to their Service components. Meta can invoke them through a generic reviewed delivery interface instead of knowing business fields.
- Fixed Python delivery adapters preserve exact raw calculator receipts, including unknown costs, conflicting definitions and rejected-input error codes (nonfinite_number, input_size and root_shape). Receipt bytes are carried with an integrity digest.

### Breaking changes and migration

- Original calculation-tool.json contracts, calculate.py implementations, --input-json - CLI, capability IDs, role versions and read-only permissions are unchanged.
- deliveryContract is optional for existing consumers. Meta 3.5.0 uses the reviewed delivery interface; earlier Service packages remain discoverable but do not silently gain that capability. Discovery never authorizes arbitrary commands, supplier contact, ordering, payments or business writes.

### Verification

- Historical checks and their acceptance limits remain in the [V1.7 testing record](./docs/verification-history.md#v17---2026-10-04). This documentation move does not rerun checks or certify native model-chain acceptance or real business results.

### Source revisions

- Previous-release and reviewed-implementation revisions remain in the [V1.7 source record](./docs/verification-history.md#v17---2026-10-04). Existing external and canonical direct-sync origins are unchanged.

## V1.6 - 2026-10-04

### Affected components

- Existing Supplier Comparison Analyst 0.1.0 and Store Performance Analyst 0.2.0, their fixed calculation-helper contracts, and the shared capability catalog.
- Current installation-source guidance for the consolidated collection. Existing component versions, licenses and professional-role boundaries are preserved.

### User-visible changes

- Capability discovery now exposes each selected analyst's real helper contract. Consumers can read the verified package contract and call its existing local Python entrypoint with fixed stdin/stdout JSON.
- Procurement callers receive an explicit required-material list including supplier quotes. Store callers receive the actual rows contract and its 64 KiB input limit. The two different result formats remain distinct.
- Helper references are validated as package-relative JSON paths and projected consistently into the catalog. Contract discovery grants no execution permission and does not turn a read-only Agent into an unrestricted tool runner.
- Installation guidance uses the selected Kim_Service component directory and distinguishes current installation sources from historical standalone-repository provenance.

### Breaking changes and migration

- Existing capability IDs, Agent output contracts and Python calculation implementations are unchanged. Consumers may use the optional helperContract reference after verifying the selected component; the descriptor does not authorize arbitrary commands.
- Structured callers still provide their actual materials. Missing costs remain unknown, incompatible definitions remain non-comparable, and supplier comparison does not contact suppliers, place orders or authorize payments.
- Native Agent loading remains needs_probe. Meta_Kim continues to own intent, orchestration, runtime selection, permissions and final acceptance.

## V1.5 - 2026-10-03

### Affected components

- Existing Store Performance Analyst 0.2.0 and new Supplier Comparison Analyst 0.1.0.
- Existing industry directory and package-method documentation; discovery contracts and governance ownership remain unchanged.

### User-visible changes

- Ecommerce review now checks period/SKU/channel comparability, separates refunds and cost gaps, explains supported changes, and proposes bounded actions against the user's constraints.
- Supplier comparison normalizes same-spec quotes and minimum orders, exposes landed-cost and delivery/quality gaps, and compares user-selected weights and trade-offs before suggesting a trial.
- Each package includes a standalone local Python calculation helper for explicitly provided JSON data. Calculations, material-only delivery and unavailable-tool limitations are distinguished; a selected Agent never silently gains execution permissions.

### Breaking changes and migration

- Store Performance Analyst retains its capability ID, required metrics input and five existing output keys. Structured materials and actual calculation receipts are optional additions.
- Existing pricing, product-copy and customer-service boundaries remain; procurement comparison does not place orders, contact suppliers or make certification claims.
- Weights, thresholds and investment limits come from task inputs. Missing costs/evidence are unknown; incompatible periods/specifications/currencies are not silently compared.
- The helpers use fixed stdin/stdout JSON under separately authorized host execution. They do not certify native Agent loading or become a new orchestrator, registry or Skill.

### Verification

- Business acceptance uses synthetic material for normal, missing-field, conflicting-definition and unavailable-tool cases. Actual helper execution and scoped model delivery are recorded separately from static package checks.
- Release acceptance requires the existing root and component checks, independent review, actual Meta owner-contract selection and useful delivered results, exact-head PR CI, merged-main CI and a fresh remote-tag clone.
- Native runtime states and explicit platform skips retain their actual evidence boundary; broader non-Agent migration is not claimed complete.

### Source revisions

- Baseline released main c56b43ae24e9bd75be69b71e28c1adcc46ef09da (V1.4). Current committed component trees are bound by the existing provenance generator.
- Selective methods: agency-agents-zh at 811e51c370f26ec4f37ca277b4368b4ff895741f, China ecommerce operator and supplier evaluator. Pinned MIT authorship remains in each package LICENSE/NOTICE.
- Meta_Kim retains intent, host-native decisions, orchestration, permission checks and final acceptance.

## V1.4 - 2026-10-03

### Affected components

- Existing Script Writer 0.3.0 and Semgrep Skill 1.1.0.
- Existing package-contract schema and discovery validation for optional local invocation metadata; catalog and index remain deterministic projections.

### User-visible changes

- Script Writer now turns specified source materials into a complete draft for a concrete reader and angle, separating source facts, provided user stance and author analysis. Selectively adapted content-creation methods retain their pinned MIT attribution, existing role and channel boundaries.
- Semgrep Skill has one real Python JSON entry for the installed local CLI: explicit authorized root/target, two non-secret bundled rules extracted before scanning, actual runtime versions and source/effective rule hashes, sanitized findings and honest completion/failure states.
- Skill installation now carries the runnable entry and package contract with its existing receipt/rollback mechanism. Replaced the old direct three-rule/current-project-default guidance, so instructions and executable scope agree.
- Nested host profile isolation still initializes the existing trusted Python user runtime needed by the Windows CLI; no package installation or caller Python configuration forwarding is added.

### Breaking changes and migration

- Script Writer's existing required inputs and output keys remain; audience is optional. No new role or business product is added.
- Structured Semgrep callers must provide schemaVersion:1, workspaceRoot and target. Use scripts/scan.py instead of direct commands from older Skill instructions. This capability does not run the bundled credential rule or return matched source.
- Optional invocation remains in the full package capability.json; the index does not copy it or grant execution permission. Consumers verify the selected package and read its current contract before checking host support and authorization.
- Safety bounds and trusted-host/stable-filesystem assumptions are documented in the Skill. networkUsed:false reflects local configuration, opt-outs and environment isolation, not OS network containment or packet capture. A finding is not an execution failure; incomplete scans never mean clean.

### Verification

- Actual scoped model delivery produced complete prose from synthetic sources without invented firsthand experience; native custom Agent loading remains unprobed.
- Installed Semgrep 1.168.0 on Python 3.14.6 executed the synthetic Python/JavaScript fixtures through the wrapper. Protocol and installation checks include secret-rule exclusion, environment isolation, source hashes, incomplete coverage, live output limits and Windows timeout cleanup. Windows directory-symlink cases explicitly skip when the host lacks that privilege.
- Release acceptance requires all root and declared component checks, independent review, exact-head PR CI, main CI and joint Meta compatibility. Local model/tool evidence does not certify every native host or complete the remaining non-Agent migration.

### Source revisions

- Baseline main 2524c6f792b870e0983b7a3a4ff0afda76708d76 (released V1.3). Existing canonical-direct-sync records retain their origins; component changes are recorded in package changelogs and current Git history. Generated Agent provenance binds the committed component tree.
- Content-method source: agency-agents-zh marketing-content-creator at 811e51c370f26ec4f37ca277b4368b4ff895741f; original English copyright 2025 Michael Sitarzewski and Chinese translation/localization copyright 2026 jnMetaCode remain in the package MIT license and NOTICE.
- Meta_Kim retains intent, host-native decisions, orchestration and final acceptance. This finite method/tool implementation does not claim the full original absorption request, native Agent certification or all non-Agent consumers complete.

## V1.3 - 2026-10-02

### Affected components

- Existing lesson-planner, concept-tutor and exercise-designer handoff and execution-evidence guidance.
- Interview Coach, Script Writer and Xiaohongshu prompt boundaries.
- Previously merged GoalPro finite-task behavior, Agent Teams Playbook safe installation, and cross-platform repository CI.

### User-visible changes

- Clarify existing role handoffs: deliver facts, assumptions, sources, missing information and self-check results; let the caller select neighboring roles and tools without repeating requirement governance.
- Remove forced interview practice from answer rewriting, prevent invented first-person product evidence, and align Xiaohongshu pending-decision and image-fallback rules with its authoritative contract.
- Document selective professional-method references and their source attribution. Role instructions and converted files do not prove native Agent loading or a real MCP/tool binding; examples do not create new product requirements.
- GoalPro finite tasks return Goal Prompt; Loop requires an explicit request or evidence-driven continuing need. Existing Skill/Tool packages now benefit from the safe playbook installer and Windows/macOS/Linux CI merged after V1.2.

### Breaking changes and migration

- Existing education role IDs, triggers, input/output keys and read-only permissions remain. Interview rewrites may return no follow-up question instead of forcing another turn.
- Script Writer accepts a string for article content in addition to its existing array form, and adds the claim status `用户提供` (user-provided). Consumers with strict type or enum assumptions should accept these additive values; provided information is not independently verified or firsthand experience.
- Consumers expecting GoalPro's former automatic pair of prompts must explicitly request Loop. External publication, paid APIs, registry publication and business-system writes are not part of this release.

### Verification

- Release acceptance uses every root regression and declared component check, real scoped interview-rewrite and article-writing deliveries, dependency contract discovery, independent review, exact-head PR CI and main CI.
- Structural discovery and task-specific model delivery have separate evidence. Fifteen Agent packages retain needs_probe for native loading; no live-certified claim is made. The observed Meta-theory CLI freshness failure is reported to its owner, not relabeled as passed.

### Source revisions

- The baseline is main c583d868 after PRs #3 and #4. The generated catalog binds the Agent packages to the actual source commit through committed-component-tree provenance. Existing canonical-direct-sync source records retain their origin; local Skill changes are recorded in their component changelogs and current Git history.
- Professional-method reference: agency-agents-zh@811e51c370f26ec4f37ca277b4368b4ff895741f; its inventory distinguishes 213 translated and 64 original roles. Source links and MIT attribution remain in docs/method-absorption.md; no complete upstream role package is imported.
- Canonical contracts remain package-level capability.json; catalog.json and generated/capabilities.json are deterministic projections. Meta_Kim continues to own intent, selection, orchestration and final acceptance. Its current read-only consumer handles Agents; non-Agent migration is not claimed complete.

## V1.2 - 2026-09-14

### Affected components

- Repository capability discovery and release gates.
- Fifteen standalone Agent packs for creators, ecommerce, job seeking and workplace writing, education, and side businesses.
- HookPrompt, Find Skill, GoalPro, Kim Decision, and Semgrep Skill.
- Claude Code - Codex - Gemini Tool.

### User-visible changes

- Added a plain-language Agent directory for choosing common deliverables: topics, titles, scripts, listings, customer replies, shop analysis, resumes, interviews, workplace documents, lessons, explanations, exercises, business evaluation, launch plans, and pricing.
- Each Agent includes an independent contract, complete example, self-contained validation, and license. Native loading and model delivery remain `needs_probe`; a published package is not a live-runtime certification.
- Consumers can discover the packages through `generated/capabilities.json`; Meta_Kim owns cross-package selection and governance.
- Added Chinese and English guidance explaining that `{}` is the expected skip result for short text without a clear task.
- Added a positive PowerShell verification command that passes a real task as `UserPromptSubmit` JSON through standard input.
- Clarified that positional arguments such as `node user-prompt-submit.js "test"` do not exercise the HookPrompt input protocol.
- Added package-level Capability contracts and deterministic automatic discovery for Hook, Skill, Tool, Agent, and App package types.
- Generated the root catalog, Capability index, content hashes, and validation plan from package contracts instead of requiring duplicate manual registration.
- Added the hardened Claude Code - Codex - Gemini MCP/CLI bridge as a Tool, with project-scoped transactional installation and explicit human gates.
- Unified the Tool license under MIT by repository-owner decision while preserving the pinned upstream conflict as historical provenance.
- Made HookPrompt logging opt-in and metadata-only, with bounded rotation and temporary-directory containment.
- Made Semgrep installation dry-run-first, receipt-backed, transactional, and offline by default.

### Breaking changes and migration

- No silent compatibility alias was added for the Find Skill canonical name correction; consumers must use the package's documented current name.

### Verification

- HookPrompt tests passed 32/32.
- The course task sentence returned `hookSpecificOutput` and `additionalContext` through the documented PowerShell route.
- Automatic discovery found 25 components and 40 Capabilities; catalog freshness and repository security gates passed.
- All 38 declared component validation files exited successfully. One directory-symlink installer case was skipped because this Windows host cannot create the required link; the separately enabled local CLI version probe passed. These checks do not replace Promotion Evidence.
- Catalog and provenance regressions passed 31/31, including rejection of edited, untracked, and absent component files before binding a source commit.
- The Claude Code - Codex - Gemini Tool passed 29/29 tests, including no-shell local CLI version probes without model invocation.
- The bundled Semgrep rules detected the vulnerable fixture and did not flag the safe fixture.

### Source revisions

- HookPrompt: `83299e7094937f8d0179ff60d304c1c5a25a5740`.
- Claude Code - Codex - Gemini pinned upstream: `fce3202fc48d98173d8756f8002809cefb28fca5`.
- The Kim Service Tool adaptation and fifteen Agent packs are content-matched to source commit `56d8781cce65903d9f367cfb5c5dd6dc9a678912` by the catalog generator. Source provenance does not promote runtime or model capability claims.
- Preserved remote README badge revisions through `d218f4b50cb9015004492a321669112183dc37c5`.

## V1.1 - 2026-07-15

### Affected components

- Repository documentation and cross-platform checkout rules.
- HookPrompt, Agent Teams Playbook, Find Skill, GoalPro, Kim Decision, and Semgrep Skill packaging metadata.

### User-visible changes

- Rewrote the Chinese and English homepages to state clearly that Kim Service is a collection personally built, adapted, open-sourced, and maintained by Lao Jin (KimYx0207).
- Simplified the public README around what each project does, how to use it, where to get updates, and how to contact or support the maintainer.
- Moved catalog, content-hash, validation-gate, and release-protocol details out of the user-facing README and into `docs/maintenance.md`.
- Added repository-wide LF checkout rules so component snapshots verify consistently on Windows, macOS, and Linux.

### Breaking changes and migration

- No user-facing breaking changes.
- `V1.0` remains immutable, but fresh clones could report component hash drift when Git converted line endings on Windows. Use `V1.1` or later for a reproducible checkout and verification result.

### Verification

- Root repository, shared component runner, and release-contract checks passed after line-ending normalization.
- All six affected component hashes were recalculated from LF-normalized files; the three canonical direct-sync components remained byte-identical.
- A default Windows checkout from the remote `V1.1` tag passed the repository and component gates.
- README layout checks passed with the contact banner centered at `720px` and both `260px` payment codes centered in one row.

### Source revisions

- Component source revisions are unchanged from `V1.0`; this release changes repository documentation, checkout normalization, and packaging hashes only.

## V1.0 - 2026-07-15

### Affected components

- Hook: HookPrompt.
- Skills: Agent Teams Playbook, Memory 3-Layer, Find Skill, GoalPro, Kim Decision, Meta Skill Creator, Semgrep Skill, and Xiaohongshu Skill.

### User-visible changes

- Launched Kim Service as the consolidated public collection for one Hook and eight self-contained Skills.
- Included Agent Teams Playbook as a self-contained Skill under `skills/agent-teams-playbook`.
- Made every Skill directory independently understandable and installable with its own `SKILL.md`, README, LICENSE, CHANGELOG, NOTICE, and required runtime files.
- Standardized component verification behind one catalog-driven runner and removed component-specific validation exceptions from the root README.
- Standardized public README support visuals through one catalog-projected layout contract: the `720px` contact banner is centered independently, while the two `260px` payment codes share one centered row with centered cells.
- Replaced the residual fixed candidate-file checklist in Meta Skill Creator with conditional `core / conditional / release` rules.
- Renamed the Claude-specific memory component to platform-neutral `memory-3layer`, with one shared core, Claude Code and Codex Hook adapters, an explicit manual route, and a non-destructive legacy-data migration.
- Added direct canonical-to-Kim-Service exact projection for Meta Skill Creator, Memory 3-Layer, and Xiaohongshu Skill, with no persistent `SKILL-*` intermediary repository and no wrapper-composition layer.
- Added catalog-pinned component hashes, public-boundary checks, secret and machine-path scanning, nested-Git and runtime-projection checks, and protected QR asset verification.
- Retained the required contact QR, WeChat Pay QR, and Alipay QR assets.
- Established the exact repository release contract: `VERSION`, annotated tag, GitHub Release tag, and GitHub Release title use the same case-sensitive `V<major>.<minor>` string.

### Breaking changes and migration

- The public repository identity changes from `KimYx0207/agent-teams-playbook` to `KimYx0207/Kim_Service`. Existing clones should update `origin` to the new repository URL.
- GitHub repository-rename redirects preserve the former `KimYx0207/agent-teams-playbook` web and Git URLs; the old repository name must not be reused because doing so would disable those redirects.
- The historical lowercase `v4.8.0` tag and Release remain part of the preserved Agent Teams Playbook history. Kim Service collection releases use a separate uppercase `V<major>.<minor>` namespace beginning with `V1.0`.
- Users of former component repositories should use the corresponding `hooks/<slug>` or `skills/<slug>` path in Kim Service for current consolidated releases.
- Persistent `SKILL-*` intermediary directories and wrapper-based public export are no longer part of the Meta Skill Creator or Xiaohongshu Skill publication workflow.

### Verification

- `node scripts/check-repository.mjs` passed for 9 components, 242 repository files, and 3 protected QR assets.
- Canonical/runtime/Kim Service direct-sync and full relative-path/SHA-256 gates passed for Meta Skill Creator, Memory 3-Layer, and Xiaohongshu Skill.
- Memory 3-Layer package validation and 27 installer, migration, recording, poisoning-resistance, and loader-preservation tests passed; real Claude Code and Codex Hook smoke remains a separate runtime proof layer.
- All catalog-declared component checks passed through the shared `node scripts/check-components.mjs` runner; components without an independent command remained covered by the same repository root gate.
- The exact `V1.0` release-contract regression passed, including rejection of legacy or malformed collection version forms and empty CHANGELOG sections.
- The release gate accepts the manifest's `owner/repository` identity while still requiring `origin` to resolve to the matching GitHub repository URL.
- README layout regressions passed for incorrect banner width, missing centered containers, uncentered payment tables or cells, and payment codes split across rows.
- `node scripts/check-repository.mjs --release` is required to pass on the clean `main` release commit before tag creation.
- Remote branch, tag, Release metadata, and fresh-tag-clone checks are required after publication and are reported separately from local readiness.
- Superseded by `V1.1` for fresh-clone verification because the original catalog hashes of six imported components reflected a CRLF working tree rather than the LF Git blobs.

### Source revisions

- HookPrompt: `a4c1faac0cc79860308f5553e3be0b0ac32415bb`.
- Agent Teams Playbook history base: `753ff43bd9b1f9aee4d184c4f21e7f494af5a79f`.
- Memory 3-Layer legacy source base: `1d60800c1a34dfe83d8e2b102b24c7d57d87ca53`.
- Memory 3-Layer canonical direct-sync tree: `2592d1f68b3a005355148b5cdccceedeb74d7755e037970087639602537832fb`.
- Find Skill: `cf7635e3755c47b472bfb6dfd854680b5662ee26`.
- GoalPro: `39adc8db765e0e4ad4df8d4ce02e7059fed69f26`.
- Kim Decision: `fbbe41cb6155ffd605c65b5af3f876ec25cfc0ea`.
- Meta Skill Creator canonical direct-sync tree: `294245547c7ce33062926329e361c08dee4218bf0b33ada25d1c66a6cd39319b`.
- Semgrep Skill: `eb6dd5127f5dedc325b9364edf71a2034e5e35b1`.
- Xiaohongshu Skill canonical direct-sync tree: `9464b5dab5222a671b546a5dc1b3e73f45f19f53e4bb54fe3b3b2401a2b537ca`.
