# Changelog

All notable changes to the Accessibility Agents project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Alt text for every picture in a document, from any connected assistant**:
  the hosted server's `extract_document_images` returns each picture in a
  Word, PowerPoint, Excel, ePub or PDF file as an image the assistant can see,
  with its place, its current alt text and the text around it;
  `write_document_alt_text` writes the alt text back into Word, PowerPoint,
  Excel and ePub files and returns a one-hour download link. Both, and
  `scan_uploaded_document`, now take a public link (OneDrive, Google Drive,
  Dropbox) instead of the file, because chat assistants often cannot pass an
  attachment's bytes; the server fetches public addresses only, checked when
  each connection is made. Written with no new dependencies
  (`mcp-server/lib/zip.js`, `lib/public-fetch.js`).
- **The hosted server scans documents you send it**: `scan_uploaded_document`
  takes a Word, Excel, PowerPoint, PDF, ePub, Markdown or HTML file as
  base64, runs the same scanner a local install runs, and deletes the file
  before answering; `get_specialist` returns any specialist's instructions,
  such as `word-accessibility`, so ChatGPT, Claude and GLOW can review the
  way the installed specialist does.
- **Two more checks in the testing coach's screen reader workflow**: a
  placeholder that repeats its label, and flex or grid children that
  VoiceOver splits into separate stops or runs together
  ([#259](https://github.com/Community-Access/accessibility-agents/issues/259)).
- **Two enforced rules for accessibility reports and credits.**
  `.github/workflows/accessibility-reports.yml` acknowledges each report,
  reminds the accessibility owner after 5 business days without a maintainer
  reply, reopens a report closed without an outcome, and invites the reporter
  to confirm a fix. `.github/workflows/accessibility-credits.yml` asks each
  outside contributor once how they want to be credited and records their
  answer; `node .github/scripts/a11y-credits.mjs --since <tag>` prints the
  release-notes block. The logic is `.github/scripts/a11y-community.mjs`,
  tested by the new `community` gate in `npm run verify`. See "How we
  respond" and "Recognition" in ACCESSIBILITY.md.
- **A skills-only package for OpenAI's plugin directory, shared by ChatGPT
  and Codex.** `npm run package:openai` builds
  `dist/accessibility-agents-openai-<version>.zip`: the skills unchanged, a
  generated `plugin.json` with the listing fields, the icon as logo and
  composer icon, and the licence, privacy policy and README. It leaves out the
  hooks, the MCP server and its configuration, and the development tooling.
  Before writing, it checks every limit OpenAI publishes and names the file
  that breaks one. The new `package:openai` gate in `npm run verify` runs its
  tests, with a fixture that breaks each limit. The repository's own
  `plugin.json` is unchanged. Not yet submitted or published.
- **A conformance check for skills nothing can start.** A skill with both
  `user-invocable: false` and `disable-model-invocation: true` must be named,
  directly or through a chain, by a skill that can be started.
  `scripts/check-skill-conformance.mjs` enforces it, with tests in the new
  `conformance-tests` gate. Its first run found ten `kb-` reference skills
  that nothing named; each is now cited by its specialist
  (`cognitive-accessibility`, `data-visualization-accessibility`,
  `design-system-auditor`, `document-inventory`, `email-accessibility`,
  `media-accessibility`, `mobile-accessibility`, `office-remediator`,
  `playwright-scanner` and `playwright-verifier`, `web-accessibility-wizard`).
- **Skills say what to do without their tools.** Where a skill calls a
  scanner, a script or the GitHub CLI, it now says what to do when that is not
  there, as in ChatGPT or the workshop kit: ask for the person's checker
  results (or pasted output), use only what it is given, and never say it
  scanned, ran or opened anything it did not. `a11y-core` states the rule once,
  with the checkers to ask for.
- **Standards pages describe ChatGPT.** `docs/standards/agent-plugins.md` has
  a section on the OpenAI plugin directory; `hooks-by-client.md` and `mcp.md`
  say ChatGPT has no hooks and no MCP server; `conformance.md` lists ChatGPT as
  not yet tested; `agent-skills.md` explains why the reference skills set both
  invocation fields.
- **PRIVACY.md covers the ChatGPT and Codex plugin**: it collects, stores and
  sends nothing.

### Fixed

- **`scan_pdf_document` called tagged PDFs untagged when their objects were
  compressed** (issue #297). WeasyPrint and most current writers put the
  catalog, structure tree and Info dictionary in a compressed object stream
  and compress the page content, so the scanner found no tags, title,
  language, text or fonts and told the user to OCR a document that already
  had real text. The scanner, and the CI script
  `.github/scripts/pdf-a11y-scan.mjs`, now inflate object streams and content
  streams before checking, with no new dependencies. Both read the document
  title only from the Info dictionary that the trailer points to, so a
  bookmark's /Title no longer counts as the document title.
- **A fix that quoted markup could render as a control in the report.** A
  finding such as "Use a `<button type="submit">` inside a form" reached the
  Markdown report as raw HTML, so a viewer drew a real button or dropped the
  words. `render-report.mjs` now escapes markup outside code spans, and its
  self-test checks it.
- **`run_axe_scan` and the other Playwright tools returned a box-drawn
  banner** when Playwright's browser was not installed, which a screen reader
  reads symbol by symbol. They now say in one sentence to run
  `npx playwright install chromium`, and keep other errors to plain ASCII.
- **Wide tables made an HTML report scroll sideways at 320 CSS pixels.** The
  HTML standard in `kb-github-shared-instructions` and
  `kb-github-workflow-standards` now wraps each table in a focusable
  `table-scroll` region that scrolls on its own, and gives checkboxes and that
  region the same visible focus outline as links.
- **The edit gate let every GitHub Copilot CLI edit through.** Copilot's
  hook payload names the tool `toolName` and its arguments `toolArgs`, often
  as a JSON string; the guard read neither, so it never learned which file was
  being edited ([#254](https://github.com/Community-Access/accessibility-agents/issues/254)).
  It now reads both, refuses `edit`, `create`, `str_replace_editor`,
  `apply_patch` and shell writes to UI files, and opens on every route Copilot
  can load the lead by: a skill call, a read of its `SKILL.md`, `subagentStop`,
  or `/accessibility-lead` in the prompt. Tested against the payloads GitHub
  documents; a live Copilot session is on the live checks list.
- **`check_heading_structure` listed an empty heading without reporting it.**
  A heading with no text, `aria-label`, `aria-labelledby` or image `alt` is now
  an `empty-heading` finding under WCAG 2.4.6, and the listing prints
  `(empty)` for it ([#263](https://github.com/Community-Access/accessibility-agents/issues/263)).
- **Audit reports said "1 findings" and "1 checks ran".** Counts of one now
  take the singular, and the blocking list begins "Then the remaining" only
  when the component list it follows was printed
  ([#257](https://github.com/Community-Access/accessibility-agents/issues/257)).
- **The MCP server's messages used non-ASCII characters**, an ellipsis, a
  less-than-or-equal sign, em dashes and a warning sign, which a screen reader
  reads oddly or not at all. They are plain ASCII now
  ([#268](https://github.com/Community-Access/accessibility-agents/pull/268)).
- **The installer ignored options it did not know.** `--help` ran a real
  install, a typo such as `--dryrun` installed anyway, and `--clients` with no
  value crashed. It now prints usage for `--help`, and refuses an unknown
  option or client id with one line and exit code 2, before writing anything
  ([#267](https://github.com/Community-Access/accessibility-agents/pull/267)).

- **The GitHub Action's README pinned `action@v6.0.0`**, the release whose
  `claude-code-plugin/` symlinks GitHub's ZIP download of an action cannot
  stage, so a workflow copied from it failed before any step ran
  ([#164](https://github.com/Community-Access/accessibility-agents/issues/164)).
  7.0.0 removed every symlink; the README now pins `action@v7.1.0`, and the
  `release` gate fails when the pin and the package version disagree.
- **The edit gate ignored edits made through a shell.** It watched the edit
  tools only, so `sed -i`, a redirect, a heredoc, `tee`, `cp` or a
  `python3 -c` one-liner changed a `.tsx` file without a review, and Claude
  Code's auto mode tells the model to prefer the shell for edits. The gate now
  also runs on `Bash` (Claude Code, Codex) and `run_shell_command` (Gemini
  CLI) and reads the command for the files it writes; reading a UI file
  through the shell is still allowed. A path built in a variable or a script
  run by name is not seen, which `docs/reference/hooks.md` now says. Reported by
  [@yaheltal](https://github.com/yaheltal) in
  [#199](https://github.com/Community-Access/accessibility-agents/issues/199).
  Codex users who installed with `npm run setup` get the new manifest beside
  their `~/.codex/hooks.json` on the next run, to merge, unless the file is
  unchanged from what setup wrote.
- **The hook messages pointed at `AGENTS.md`**, which a plugin install does
  not ship and a user's project does not have. They now name the
  `accessibility-lead` skill only. Reported by [@w9fyi](https://github.com/w9fyi) in
  [#219](https://github.com/Community-Access/accessibility-agents/issues/219).
- **`verify:live` ran Claude Code from this checkout**, where
  `.claude/settings.json` supplies the hooks and relative paths resolve, so it
  could not see a plugin that loaded no hooks or MCP server (#219). It now runs
  from an empty folder and fails unless the plugin's hooks load and its MCP
  server connects.
- **Security**: the root tooling's `re2js`, pinned at 2.8.6 by markdownlint
  0.42.0, carried a high advisory (GHSA-gg6h-894w-4m9c). An override holds it
  on 2.8.8. Development tooling only; nothing in the plugin or the MCP server
  uses it.
- **The source currency checker opened a new issue on every run** while a
  source stayed down: eleven "Source Unavailable: pdf-ua-1" issues and one
  for wxwidgets-docs, from #166 to #204. It now updates the open issue with
  the same title, and treats a 401, 403 or 429 as a site refusing automated
  requests (pdfa.org and docs.wxwidgets.org both do this to scripts), which
  files nothing. Its tests run in `npm run verify` as `verify:sources`.
  `wxwidgets-docs` now points at `https://docs.wxwidgets.org/3.2/`, the
  documentation for the 3.2 line wxPython 4.2 uses; `pdf-ua-1` moved to the
  current PDF/UA-1 page in 7.1.0.

### Changed

- **The web wizard no longer implies it checked a project it cannot see.**
  Phase 0 checks the workspace for CI scanners only when the assistant can
  read the project's files; otherwise it skips the check without saying it ran
  and asks for the checker's results.
- **The MCP server ships as readable source, not a bundle.** The Claude plugin
  directory held 7.1.0 for review because `mcp-server/dist/stdio.mjs`, a
  1.5 MB esbuild bundle, was code its scan could not read: it holds any file
  of 256 KiB or more. Most of that was the schema library (850 KiB) and its
  validator. The stdio server now uses `mcp-server/lib/mcp-lite.js`, the
  server half of the protocol it needs, and `mcp-server/lib/schema.js`, the
  schema calls its tools make, so it has no dependencies outside Node: 17
  files, 243 KiB, the largest 86 KiB. `dist/stdio.mjs` stays as the launch
  path and only starts `stdio.js`, so no manifest or configuration changes.
  The SDK is still what tests it: the conformance suite drives the server
  with the SDK's client, and the HTTP server keeps the SDK's transport. The
  `bundle` gate now fails on a shipped file that imports a package, imports
  a file the plugin does not ship, or reaches 256 KiB;
  `scripts/mcp-runtime-files.mjs` lists what ships.
- **The Claude plugin directory lists a plugin-only tree.** Submitted from the
  repository root, the plugin carried the development tooling: the root
  `package.json` and lockfile, which make Claude Code run `npm ci` on install,
  CI scripts, and over a thousand files, more than the directory inspects.
  `scripts/build-claude-plugin.mjs` builds the plugin alone (skills, hooks, the
  bundled MCP server, the manifests, README, PRIVACY and LICENSE; 423 files),
  with the Agent Plugins manifest and Copilot hooks as well, and
  `plugin-branch.yml` keeps a `plugin` branch equal to it on every change to
  `main` and tags each version on it as `plugin-v<version>`. The Claude plugin
  directory follows the branch. Awesome Copilot's installer rejects a plugin
  at the repository root, so a `copilot-plugin` branch holds the same tree in
  `accessibility-agents/`, tagged `copilot-plugin-v<version>-<sha>` per build. `.claude-plugin/plugin.json` now links the privacy
  policy, and the README has a privacy section naming the GLOW tools.
- The docs-site manifest workflow no longer opens a pull request when only the
  manifest's timestamp changed.
- **`kb-design-system` was 508 lines**, over the Agent Skills specification's
  500, which Awesome Copilot's lint enforces. The framework token paths moved
  to `references/framework-token-paths.md`, and `validate-skills` now fails
  any `SKILL.md` over 500 lines.
- **Skills no longer link outside their own folder.** Awesome Copilot's lint
  rejected 82 relative links to sibling skills and repository files, and
  placeholder link targets such as `(url)`. Skills now name each other in
  backticks, link repository files by URL, and use example URLs; and
  `validate-skills` fails on any of these.
- Four skill lines that the directory's scanner read as credential or
  download-and-run patterns are reworded: a CI example uses
  `${{ github.workspace }}` instead of `$PWD`, an HTML example shows
  `brew install` instead of `curl ... | bash`, and `developer-hub` asks for a
  review rather than a "pass".

- **The MCP server is staged on npm, then approved.** npm's 2FA-bypass tokens
  can no longer publish directly (from about January 2027), and the 7.1.0
  release's direct publish was refused. `release-assets.yml` now runs
  `npm stage publish --provenance`, signing in with trusted publishing (OIDC)
  when npmjs.com has a trusted publisher for the workflow and with the
  `NPM_TOKEN` secret otherwise. A maintainer approves the staged release with
  2FA; running the workflow again then lists it in the MCP Registry, which
  waits until the package is public.
- `mcp-server/package.json` gives `bin` and `repository.url` in the form npm
  publishes, so npm 11 no longer warns that it rewrote them.

## [7.1.0] - 2026-10-28

A full audit of the package against current standards and each client's own
documentation, checked against primary sources and reviewed independently,
and the adoption of GitHub's Open Source Accessibility Framework, both in the
skills and for this project.
[#221](https://github.com/Community-Access/accessibility-agents/pull/221), then
[#225](https://github.com/Community-Access/accessibility-agents/pull/225) to
[#228](https://github.com/Community-Access/accessibility-agents/pull/228).

### Fixed

- **Plugin installs loaded no hooks and no MCP server on any client.** Hooks
  now ship as `hooks/hooks.json` (Claude Code) and
  `com.github.copilot/hooks/hooks.json` (Copilot CLI, VS Code); `plugin.json`
  and `mcp.json` validate against the Agent Plugins 1.0 schemas.
- **The MCP server could not start from a plugin install**, which has no
  `node_modules`. It now ships bundled as `mcp-server/dist/stdio.mjs`, and a
  gate checks the bundle matches the source.
- **The edit gate deadlocked on Claude Code**: the lead runs inline as a skill
  and fires no stop event. The gate now also opens on `PostToolUse` for the
  Skill tool and reads `agent_type`. Retested live, both ways.
- **The Codex edit gate never ran**: Codex rejected `~/.codex/hooks.json` over
  a `$comment` key. Now `description`; Codex loaded all six hooks it then defined.
- **The Codex edit gate stayed shut when the lead ran inline**: it opened only
  on `SubagentStop`, and Codex fires that only for subagents. It now also opens
  on `PostToolUse` for `Bash` when the command reads the lead's `SKILL.md`,
  which is how Codex loads a skill (a plain read only: listing, grepping,
  diffing or writing the file does not count), and when the prompt names
  `$accessibility-lead` or `$web-accessibility-wizard`. Reported by [@Orinks](https://github.com/Orinks) in
  [#168](https://github.com/Community-Access/accessibility-agents/issues/168).
- **The Codex edit gate allowed every edit**: Codex sends `apply_patch` with
  the patch text in `tool_input.command` and no path field, so the guard saw
  no file and let the edit through. It now reads the edited paths from the
  patch's file headers, and refuses the patch if any of them is user-facing.
- **The Gemini CLI edit gate never opened**: it marked on `AfterAgent`, whose
  payload names no skill. Gemini loads a skill with `activate_skill`, so the
  gate now opens on `AfterTool` for that tool, reading `tool_input.name`.
- **Gemini CLI never saved audit state before compression**: the guard
  recognised `PreCompact` but not Gemini's `PreCompress`.
- **`run_axe_scan` never ran** (`@axe-core/playwright` needs a page from a
  browser context); its `wcag` field now uses the findings-contract form.
- **The three prompts and both resource templates were registered wrongly**:
  wrong arguments, and every resource read returned "not found".
- **axe never ran 2.5.8 Target Size**: `wcag22aa` was missing from the default
  tags and from dozens of commands in the skills.
- **Office and ePub scan configs had no effect**: the scanners now read the
  per-format blocks.
- **The installer** ran on every `npm install` (now `npm run setup`); its
  `--uninstall` deleted every package's skills and Codex's own hooks file.
- **Routers could not run their specialists.** The dispatch prompt pointed at
  `skills/<name>/SKILL.md`, a path relative to the package, but a subagent
  starts in the user's project, where no `skills/` folder exists; and the
  specialist's hidden-from-catalog flag read as a reason not to run it. The
  prompt now carries `<skills-root>`, resolved to an absolute path, says that
  running a hidden specialist this way is intended, and `render-report.mjs`
  runs from the same root. Found in a live Claude Code test.
- **Security**: 1 critical and 3 high advisories in the MCP server tree
  (SDK 1.32.2, zod 4).

### Added

- **Antigravity edit gate** (`hooks/antigravity.hooks.json`): the gate opens
  when Antigravity reads the lead's `SKILL.md`. Tested against the documented
  hook payloads; not yet in a live Antigravity session.
- **Codex plugin route**: `codex plugin marketplace add
  Community-Access/accessibility-agents`, then `codex plugin add
  accessibility-agents@community-access` (skills and MCP server; Codex no
  longer loads plugin hooks, so the gate needs `npm run setup`).
- **Gemini CLI extension**: `scripts/build-gemini-extension.mjs` builds
  `accessibility-agents.tar.gz` (manifest, `AGENTS.md` as context, skills,
  Gemini hooks, bundled MCP server), and `.github/workflows/release-assets.yml`
  attaches it to each release. Install with
  `gemini extensions install https://github.com/Community-Access/accessibility-agents`.
  Validated with
  Gemini CLI 0.66.0; not yet tested in a live, signed-in session.
- **MCP server on npm and the MCP Registry**: published on release as
  `@community-access/accessibility-agents-mcp` (the bundle only, no runtime
  dependencies; Playwright, axe and pdf-lib are optional peers) and as
  `io.github.Community-Access/accessibility-agents` (`server.json`), by the
  `mcp-registry` job in `release-assets.yml`.
- **Plugin icon** (`.claude-plugin/icon.png`) and the Community Access URL in
  the Claude Code and Codex manifests.
- **Open Source Accessibility Framework adoption.** Four phase skills,
  `osaf-foundational`, `osaf-workflow`, `osaf-testing` and `osaf-community`,
  implement the framework's 24 actions in a repository, all of them or one at a
  time, with the framework's exact IDs, cadences and Definitions of Done, and
  hand parts of each action to the package skills that do them.
  `kb-open-source-accessibility-framework` holds the action index, the tracking
  issue flow and the framing. `github-hub` routes "adopt OSAF", phase and
  action requests to them. See `docs/standards/osaf.md`.
- **This project's own accessibility commitment**, following the framework:
  `ACCESSIBILITY.md` (priorities, contributor expectations, how to report a
  barrier, severity, response and resolution targets, supported environments,
  known limitations), an accessibility issue form and `accessibility` label, an
  accessibility checklist in the pull request template, and an accessibility
  section in `CONTRIBUTING.md`.
- **Qt Widgets** in `desktop-a11y-specialist`: where a widget's accessible
  name comes from (checked against the qtbase source), and `.ui` file checks
  for unnamed icon buttons, placeholder-only fields, buddy labels, `NoFocus`
  and tab order. A `toolTip` or placeholder is the Description, not the Name,
  even though NVDA speaks it.
- **Flex and grid text runs** in `aria-specialist`: flex and grid items split
  one phrase into several screen reader stops, and white space between them is
  dropped, gluing words together ("Ada6:37 PM"). With the matching grouping
  guidance for React Native, SwiftUI, UIKit and Compose in
  `mobile-accessibility`.
- **Codespaces**: `.devcontainer/devcontainer.json` and `.vscode/mcp.json`.
- Live client check verified on Claude Code and Codex.

### Changed

- All 108 skills audited: ADA Title II and HHS 504 dates, EN 301 549 V3.2.1
  and V4.1.1, ISO/IEC 40500:2025, the WCAG 3 draft, 4.1.1, VPAT 2.5Rev,
  PDF/UA-2, ARIA and APG patterns, axe, Lighthouse and framework APIs.
- One scoring model, the renderer's (`merge-findings.mjs`), everywhere.
- About 160 documents corrected: install commands, hooks per client,
  conformance numbers, dead links, house style.
- Node 22 or later; the GitHub Action uses Node 24 and current action majors.
- **The wiki now mirrors `docs/`.** The sync copied a page that was not on
  its fixed list only the first time it appeared, so later edits never reached
  the wiki, and it never removed anything, so 117 pages from 6.x and earlier
  lived on. `scripts/sync-wiki.mjs` now writes every page whose source
  changed, removes pages with no source, gives the four file names that
  clashed their own pages, and builds Home and the sidebar from
  `.github/wiki/`. A `Wiki page names` gate in `npm run verify` stops a clash
  before it merges.
- `plugin-packaging.md` and `cross-platform-handoff.md` moved from
  `.github/docs/` to `docs/guides/advanced/`, beside the other advanced
  guides; the older duplicates in `.github/docs/` were removed and the wiki
  sync points at the new paths.

### Removed

- **The VS Code extension** (`vscode-extension/`). It discovered
  `.github/agents/*.agent.md` files that 7.x no longer ships. VS Code installs
  the package as an agent plugin instead.
- Two release scripts that checked files removed in 7.0.
- **Leftovers that nothing referenced or ran.** About 100 pre-7.0 documents
  under `docs/history/` (plans, migration records, the 6.x prompt files,
  superseded guides); the records of 7.0 and 7.1 and the measurements the
  conformance dossier cites are kept. Also removed: the Go CLI and its build
  workflow (it inspected `.claude/agents`, `.github/agents` and other trees
  that 7.0 deleted), the one-off 7.0 migration and docs-reorganization
  scripts, the Gemini sync check, an unrun scoring test, the optional git
  pre-commit hook and its installer (which failed under ESM), the config
  integrity check no workflow ran, the duplicate release
  consistency workflow (the `release` gate in `npm run verify` runs the same
  script), the no-op ESLint job, `.github/AGENTS-TEAMS.md`, the 6.x Copilot
  review and commit-message instruction files, the MCP directory notes and
  the stale MCPB manifest template, the enterprise config template, `ruff.toml`,
  the v6 extensions guide, and the VS Code tasks that called removed repair
  scripts. Git history keeps all of it.

### Contributors

Thank you to everyone whose pull requests shaped this release. Ported here,
with changes:

- [@w9fyi](https://github.com/w9fyi) ([#220](https://github.com/Community-Access/accessibility-agents/pull/220)):
  the Claude Code Skill-tool mark and `agent_type`, a stop hook that cannot
  loop (`stop_hook_active`) and gives a usable reason, and the right event
  name on restored context.
- [@AdamMagued](https://github.com/AdamMagued) ([#215](https://github.com/Community-Access/accessibility-agents/pull/215),
  [#212](https://github.com/Community-Access/accessibility-agents/pull/212)): the current PDF/UA-1 source
  page, and the Headers/IDs exception to TH Scope (Matterhorn 15-003).
- [@chrisnestrud](https://github.com/chrisnestrud) ([#210](https://github.com/Community-Access/accessibility-agents/pull/210),
  [#211](https://github.com/Community-Access/accessibility-agents/pull/211),
  [#208](https://github.com/Community-Access/accessibility-agents/pull/208)): keeping streaming
  transcripts out of live regions, its screen reader test, and placeholder
  guidance for labelled fields; and
  ([#218](https://github.com/Community-Access/accessibility-agents/pull/218),
  [#209](https://github.com/Community-Access/accessibility-agents/pull/209)) the
  Qt Widgets guidance and flex and grid text runs.
- [@Orinks](https://github.com/Orinks) ([#169](https://github.com/Community-Access/accessibility-agents/pull/169)):
  the report and first fix for a Codex gate that stayed shut after a valid
  review, which the Codex skill-read mark now covers.

## [7.0.3] - 2026-09-23

Every MCP tool failed on invocation in 7.0.2. Reported as
[#205](https://github.com/Community-Access/accessibility-agents/issues/205).

### Fixed

- **All 39 MCP tools returned an error when called.** 7.0.0 gave every tool an
  `outputSchema`; 7.0.1 moved the SDK to 1.30.0, which validates handler output
  against that schema and requires `structuredContent` alongside the text. The
  handlers returned text only, so the server's own SDK rejected every result
  with `MCP error -32602: Output validation error`. The server started, handshook
  and listed all 39 tools correctly, which is why it looked healthy. Every
  handler now returns a payload matching its declared schema.
- Results are built through `mcp-server/results.js` rather than assembled at each
  call site, so the schema in `tool-metadata.js` and the shape a handler returns
  cannot drift apart silently again. Failures return `isError`, which the SDK
  exempts from output validation.
- **`fix_document_headings` called an undefined function.** It used `parseZipCd`,
  which does not exist, so every call ended in `ReferenceError` regardless of
  input. It now uses `readZipEntries`, the parser the rest of the server uses.
- Three tools declared a document-shaped output schema but return their output
  inline rather than writing a file. `convert_pdf_form_to_html`,
  `generate_accessibility_statement` and `glow_generate_report` now declare the
  status shape they actually produce.

### Added

- **An end-to-end `tools/call` gate**, covering all 36 tools that can be called
  without changing state on disk. This is the test whose absence let the defect
  ship: the existing suite exercised handler functions directly and read
  `tools/list`, so nothing ever put a result through the SDK's output
  validation. The gate asserts on the error text, not just `isError` - the SDK's
  rejection arrives as `isError` and is otherwise indistinguishable from a
  handler's own error.
- `mcp-server` now runs the conformance test as part of `npm test`, not only
  through the repository's `verify:mcp`.

## [7.0.2] - 2026-09-21

The first end-to-end audit, and the defect it found. Full record in
[docs/history/2026-09-first-real-audit.md](docs/history/2026-09-first-real-audit.md).

### Fixed

- **The merge deduplicated nothing across skills.** It keyed on rule identifier
  plus location, and every specialist invents its own rule namespace, so nine
  specialists produced 141 findings and none merged. One div used as a button
  was reported eight times at the same line, under eight rule ids, and the
  report asked the reader to fix it eight times. Thirty-three locations carried
  more than one finding.
- `collapseSameDefect` now compares co-located findings on what they say. The
  same run yields 103 findings with 27 clusters merged. A merged finding keeps
  the worst severity and records every skill and rule id that contributed, and
  the similarity bar is high enough that two genuinely different defects on one
  line stay separate.

### Added

- **`scripts/audit-fixture.mjs`**, which strips the fixture's answer key and
  emits a line map, so an audit of it measures detection rather than reading.
- **`scripts/audit-recall.mjs`**, which grades an audit against the planted
  defects. Approximate by design and described as such.
- Eight findings-contract tests covering the collapse, taken from the real run,
  including the case that must not merge.

## [7.0.1] - 2026-09-21

Closes every high-severity dependency advisory on the default branch, and adds
the gate that should have caught them. Details in
[docs/standards/dependencies.md](docs/standards/dependencies.md).

### Added

- **Dependency gate** (`npm run verify:deps`, the fifteenth gate in
  `npm run verify`). Audits all three dependency trees against the npm advisory
  database and fails on high or critical. The runtime tree and the CI tooling
  are fatal; the deprecated extension is reported only. Offline exits 2 rather
  than printing a pass it has not earned.
- **`docs/standards/dependencies.md`**, describing the three trees, why their
  thresholds differ, and each override with the range its parent asks for.

### Fixed

- 24 high-severity advisories, all of them transitive.
- `mcp-server`: eight runtime advisories in `fast-uri` (five), `hono` and
  `ip-address`. The MCP SDK moved from 1.27.1 to 1.30.0, which was not enough,
  so each is pinned under `overrides` to its first patched release, inside the
  range its parent asks for.
- `mcp-server`: three further advisories in `@hono/node-server`,
  `body-parser` and `qs`, cleared by `npm audit fix`.
- `vscode-extension`: sixteen advisories in the packaging toolchain
  (`undici`, `js-yaml`, `form-data`, `linkify-it`, `brace-expansion`,
  `fast-uri`), all build-time, cleared by `npm audit fix`.

All three trees now report zero vulnerabilities at every severity, and the MCP
server's 71 tests still pass.

## [7.0.0] - 2026-09-21

One package on the open agent standards, replacing six hand-maintained
per-client trees. Always-on context cost falls 84 to 93 percent depending on
client; dispatching a specialist falls from 26,929 tokens to 100.

Full detail in [modern.md](./docs/history/2026-09-modernization.md); evidence in
[docs/MODERNIZATION-CONFORMANCE.md](./docs/standards/conformance.md).

### Added

- **One skills package** at `skills/`, 108 skills conforming to the Agent Skills
  specification and read natively by Claude Code, Codex, Copilot, Gemini and
  Antigravity. Four tiers: six model-invocable routers, 57 specialists, 16
  helpers, 29 reference skills. Only the routers cost the model anything.
- **Findings schema** at `skills/a11y-core/schemas/findings.schema.json`. Every
  scanning skill returns JSON against it, so a finding means the same thing
  whichever skill produced it.
- **Report renderer** (`render-report.mjs`) producing all seven required
  sections, the score and grade, and a delta against the previous run. Reports
  embed their merged findings so the next comparison is free.
- **WCAG 2.2 criterion list** (`wcag22-criteria.json`) checked against every
  finding, so an audit cannot cite a criterion that does not exist or claim the
  wrong conformance level. The obsoleted 4.1.1 Parsing is caught specifically.
- **One enforcement guard** (`hooks/guard.mjs`) with four client manifests,
  replacing four scripts in three languages. Twenty-two tests.
- **MCP tool annotations and output schemas** on all 39 tools. Twenty-nine
  read-only scanners can now be auto-approved, so a bulk scan stops asking once
  per document.
- **`render_accessibility_report` MCP tool**, so clients without a shell produce
  byte-identical reports.
- **Eleven verification gates** behind `npm run verify`, each naming the
  standard it checks and what a failure would cost a person.
- **Context measurement** (`measure-context.mjs`) reporting per-client cost,
  with budgets enforced in continuous integration.
- **New installer** (`scripts/install.mjs`), 8 KB replacing 215 KB of shell and
  PowerShell. Detects installed clients, refuses to overwrite a hooks file or a
  skill the user has edited.

- **Live gates on three clients.** `npm run verify:live` now measures Claude
  Code, Codex and Copilot in real sessions, reading what each client emits
  rather than asking a model. All three show exactly the six routers.
- **Generated dispatch matrices.** Each router's roster is derived from skill
  frontmatter by `scripts/build-dispatch-matrices.mjs`; CI fails if one drifts,
  so adding a specialist cannot leave it unreachable.
- **Generated reference pages.** The skills catalog and the MCP tools table are
  built from source by `scripts/build-docs.mjs` and checked in CI.
- **`scripts/new-skill.mjs`** scaffolds a skill that passes every gate on its
  first run, including the Codex policy file and an example findings payload.
- **`scripts/dev-link.mjs`** points a checkout's `.agents/skills` at `skills/`
  so every client reads edits directly, with a copy fallback where the volume
  allows neither junctions nor symlinks.
- **Documentation framework.** `docs/` now has an index and six sections:
  getting started, guides, reference, standards, architecture and history.
  Every standard the package conforms to has its own page with version,
  clauses, checks and deviations. One hundred historical documents moved to
  `docs/history/` with a banner; no present-tense page references a deleted
  directory.
- **`ROADMAP.md`** rewritten for what comes after 7.0, with the reservations
  about 7.0 stated first.
- **Table descriptions** for 707 tables, written from each table's own column
  headers so a screen reader user knows what a row is before entering table
  navigation.

### Changed

- **`AGENTS.md` is the only always-on instruction file.** `CLAUDE.md` is one
  line importing it. `GEMINI.md` and `copilot-instructions.md` are gone.
- **Routers dispatch by name, not by pasting.** A router previously read a
  specialist's body into its own context and pasted it into the prompt, paying
  for it twice.
- **The edit gate opens on the lead's completion, not its launch.** A cancelled
  review previously unlocked every edit for the rest of the session.
- **The reminder injects once per session**, capped at sixty words, rather than
  roughly 570 tokens on every prompt.
- **The MCP server reads its version from its manifest.** It had hard-coded
  "4.6.0" in three places while its manifest said 6.0.0.
- **Nine tool descriptions cut to one sentence**, which is what a client shows
  in a picker.
- **Copilot's path-scoped instruction files** survive as `kb-path-instructions`,
  one reference each, opened only when working on a matching file.

### Fixed

- 21 agents carried a paragraph or section verbatim twice, from copy drift.
- 16 skill bodies carried multiple H1 headings.
- 279 bare URLs where a descriptive link was meant.
- 53 links that resolved to nothing from either the old or the new location.
- 2 unquoted YAML descriptions containing a colon, which a strict parser
  rejects, found by the specification's own validator.
- 2 MCP tools marked local that call a remote service.
- Build output, tests and dependencies were gated as if they were a user's
  interface.
- Codex child-session and parent-thread identifiers are now treated as one
  session, so a valid review is no longer invisible to the edit gate.
- Codex listed all 29 reference skills in its model catalog because they had
  no `agents/openai.yaml`; Codex decides catalog membership from that file, not
  from frontmatter. Found by the live probe. Every non-router now carries it.
- The Codex context budget was counted by user-invocability and overstated by
  about 1,300 tokens; it is now counted by the policy file, and Codex carries
  the same 1,500-token target as every other client.
- The markdown linter scanned the editor's local history, a gitignored private
  directory, inflating its findings by 228 duplicates of files already checked
  at their real paths.
- 63 code fences closed with a `text` info string, which opens a new block
  rather than closing the old one, so everything after them was read as code.
- 24 headings carried emoji, which a screen reader announces by Unicode name
  before the words that matter.
- The `md-table-desc` rule demanded markdown that GitHub does not render as a
  table. Fixing it cleared 939 false warnings without editing a document.

### Removed

- `.claude/agents`, `.claude/specialists`, `.claude/hooks`, `claude-code-plugin`,
  `codex-skills`, `codex-plugin`, `.codex`, `.gemini`, `.github/agents`,
  `.github/skills`, `.github/prompts`, `.github/instructions`, `.github/hooks`:
  843 files, every one a copy of something now in `skills/`.
- `gemini-extension.json`, `GEMINI.md`, `plugin.yaml`,
  `.github/copilot-instructions.md`, `.a11y-agent-manifest`.
- 21 scripts and workflows whose subject no longer exists, including
  `check-platform-parity.js` (one tree replaced six), `install.sh` and
  `install.ps1`.
- Eight continuous integration workflows, folded into one.
- Root clutter: generated lint output, a 282 KB results file, three scratch
  files, a stray file named `C`, and two sample audit outputs.

### Deprecated

- `vscode-extension/` is superseded by native Agent Plugins support in VS Code.
  The source is kept so a final version can point existing users at the package.

## [6.0.0] - 2026-06-15

### Added

- **Native Codex plugin distribution** with router skills, Codex custom subagents, lazy specialist references, and built-in extension manifests.
- **Codex web accessibility router** that starts `accessibility-lead`, selects relevant specialists, passes skill context, and falls back to root-session specialist dispatch when nested dispatch is unavailable.
- **Codex lifecycle hook guard** for UI work:
  - `UserPromptSubmit` injects the lead-plus-specialists dispatch requirement.
  - `SubagentStart` and `SubagentStop` track lead and specialist lifecycle.
  - `PreToolUse` blocks UI edits until `accessibility-lead` starts.
  - `Stop` blocks final answers until the lead and required specialists complete.
- **Codex dispatch smoke test** (`scripts/codex-accessibility-dispatch-smoke.mjs`) with source checks and optional live verification that lead and specialists spawn and complete.
- **Built-in extension registry** for core, web, documents, markdown, GitHub, and developer-tools domains, using the same manifest structure intended for third-party extensions.
- **Extension marketplace groundwork** for reviewed community extensions, contributor-facing extension documentation, and private administrator review workflow separation.

### Changed

- **Universal installer Codex support** now installs the Codex plugin payload, router skills, custom subagents, built-in extensions, compatible model-stamped agents, plugin marketplace entry, and a single user-level hook guard in `~/.codex/hooks.json`.
- **Codex hook registration** now uses the installer-managed user-level hook path only, avoiding duplicate `UserPromptSubmit` context from plugin-bundled and user-level hook registration.
- **Codex subagent model handling** no longer hard-pins legacy role templates to `gpt-5`; installed Codex agents are stamped with the configured compatible model.
- **Release readiness** now includes Codex plugin structure validation and Codex accessibility dispatch source smoke checks.
- **Release consistency validation** now checks `manifest.json` alongside `plugin.yaml`, `gemini-extension.json`, and `mcp-server/package.json`.

### Fixed

- Fixed Codex sessions that loaded the web accessibility skill but continued locally without dispatching `accessibility-lead`.
- Fixed partial-dispatch behavior where Codex spawned the lead but finalized before specialist review completed.
- Fixed duplicate Codex hook context caused by registering the same hook through both the plugin manifest and `~/.codex/hooks.json`.
- Fixed Codex hook marker matching when subagent lifecycle events use child session or parent thread identifiers different from the parent edit hook.
- Fixed targeted ARIA review prompts such as "look for extraneous ARIA regions" not triggering the accessibility dispatch hook.
- Fixed overly broad specialist selection where targeted ARIA review language could fan out to the full web audit team.

## [5.4.0] - 2026-05-06

### Added

- **CI integrity guard workflow**: `.github/workflows/ci-integrity-guards.yml` validates workflow invariants, config/schema integrity, and documentation version pin freshness on every push and PR.
- **Guard scripts**:
  - `scripts/validate-workflow-invariants.mjs` - asserts CI job ordering and required steps
  - `scripts/validate-config-integrity.mjs` - verifies scan config templates against JSON schemas
  - `scripts/validate-doc-version-pins.mjs` - detects stale version references in documentation
  - `scripts/release-readiness-check.mjs` - aggregated pre-release check that runs all three validators
- **Playwright high-impact workflow**: `.github/workflows/playwright-high-impact-check.yml` adds runtime accessibility checks targeting the highest-severity failure classes.
- **Playwright high-impact runner**: `mcp-server/scripts/playwright-high-impact-check.mjs` scans at four viewports (320/768/1024/1440), checks keyboard trap heuristics, overflow, and touch targets, and outputs JSON and markdown artifacts.
- **Office/PDF/EPUB JSON schemas** under `.github/schemas/` (`office-config.schema.json`, `pdf-config.schema.json`, `epub-config.schema.json`) wired into all template files and VS Code `settings.json` for in-editor validation.
- **Branch hygiene workflow**: `.github/workflows/branch-hygiene-report.yml` reports stale long-lived release branches.
- **New guides**:
  - `docs/guides/playwright-high-impact-checks.md`
  - `docs/guides/ci-integrity-guards.md`
  - `docs/guides/release-communications-checklist.md`
- **Playwright integration doc**: `docs/tools/playwright-integration.md` covers setup, configuration, and CI integration patterns.

### Changed

- **PR template release checklist** expanded with version alignment, release notes structure, and action tag freshness checks.
- **Template schema references** for Office/PDF/EPUB profiles now point to local repository schema files.
- **Release communications checklist** updated to include CI integrity guard and branch hygiene steps.
- **Documentation refresh** across `README.md`, `docs/getting-started.md`, `docs/USER_GUIDE.md`, and `prd.md` to cover new CI guard rails and high-impact Playwright checks.

## [5.3.0] - 2026-05-07

### Added

- **Regression-only CI mode** for markdown scanner: `--regression` flag scopes the scan to files changed in the current git diff (`git diff --name-only <baseline-ref> -- "*.md" "*.mdx"`). Falls back to full scan when the ref is unavailable. Controlled via `A11Y_REGRESSION_MODE` env var and `regression_mode` workflow dispatch input.
- **SARIF upload to GitHub Code Scanning**: `a11y-check.yml` markdown-lint job now uploads SARIF findings to the Code Scanning UI via `github/codeql-action/upload-sarif@v3` (category `markdown-accessibility`) in addition to storing it as a workflow artifact.
- **JSON schema validation for config files**: `loadConfig()` now calls `validateConfigSchema()` which emits `::warning` annotations for unknown top-level keys, wrong types on `ignoredDirs`, `maxIssuesPerRule`, `failOn`, `output`, and per-rule `enabled`/`severity` fields. Validation never throws and never blocks the scan.
- **JSON Schema definition**: `.github/schemas/markdown-config.schema.json` (JSON Schema draft-07) documenting all valid fields for `.a11y-markdown-config.json` with descriptions, types, and enums.
- **`$schema` reference** in `templates/markdown-config-moderate.json` pointing to the new schema for editor intellisense.
- **Markdown scanner unit tests**: `scripts/test-markdown-scanner.mjs` with 18 test cases covering clean file, missing alt, multi-H1, heading skip, ambiguous link, emoji heading, code-block skip, config rule disable, gate modes, SARIF output, front-matter skip, config schema warnings, and regression mode behavior.
- **Orchestrator validator integration tests**: `scripts/test-orchestrator-validator.mjs` with 25 tests verifying script existence, all 7 required orchestrators, non-empty specialist directory, passing exit code, Read patterns, and Task references.
- **Release consistency guard workflow**: `.github/workflows/release-consistency-guard.yml` detects version drift across `plugin.yaml`, `gemini-extension.json`, `mcp-server/package.json`, and `manifest.json` on every push/PR to main. Also errors when CHANGELOG lacks an entry for the current version.
- **Test steps in CI**: `validate-orchestrator-contracts.yml` now runs both test suites (`test-markdown-scanner.mjs` and `test-orchestrator-validator.mjs`) and triggers on changes to those scripts and the scanner itself.
- **VS Code JSON schema bindings**: `.vscode/settings.json` now maps `.a11y-markdown-config.json`, `.a11y-office-config.json`, and `.a11y-pdf-config.json` to their respective schemas for editor intellisense and validation.

### Changed

- **`a11y-check.yml` SARIF upload step** now has `continue-on-error: true` so a clean run (no SARIF file generated) does not fail CI.
- **Release consistency guard CHANGELOG check** promoted from warning to error: missing CHANGELOG entries now fail the workflow with `exit 1`.
- **`a11y-check.yml` `markdown-lint` job** now has `permissions: security-events: write, contents: read`, `fetch-depth: 2` for git diff support, and conditionally passes `--regression` when `A11Y_REGRESSION_MODE=true`.
- **`validate-orchestrator-contracts.yml`** workflow name updated and path triggers expanded to include both test scripts and the scanner file.
- **`runScannerRaw` helper** in `test-markdown-scanner.mjs` switched from `execSync` to `spawnSync` to capture stderr on successful (exit 0) runs, enabling config schema warning assertions.

## [5.2.0] - 2026-05-06

### Added

- **Markdown scanner config support** via `.a11y-markdown-config.json` in `.github/scripts/markdown-a11y-lint.mjs` with per-rule enable/disable, severity overrides, ignore directory control, and configurable per-rule output limits.
- **SARIF export support** for markdown accessibility findings (`--format sarif|both`, `--output`) to enable machine-readable CI artifacts.
- **New template**: `templates/markdown-config-moderate.json` for fast adoption of markdown scanning defaults.
- **Orchestrator dispatch contract validator**: `scripts/validate-orchestrator-dispatch.js` to enforce required `Specialist Dispatch` sections and verify specialist file references exist.
- **New CI workflow**: `.github/workflows/validate-orchestrator-contracts.yml` to run dispatch contract validation on PRs and pushes.
- **New documentation guide**: `docs/guides/metadata-markup-conventions.md` defining recommended metadata and markup conventions for agents, skills, and instruction files.

### Changed

- **`a11y-check.yml` markdown lint job** now supports gate modes (`none|error|warning`) and output modes (`text|sarif|both`) through workflow dispatch inputs and repo variables (`A11Y_MARKDOWN_FAIL_ON`, `A11Y_MARKDOWN_FORMAT`).
- **`web-severity-scoring` skill** upgraded with v2 guidance: scoring profiles, calibration coefficients, confidence-drift guardrails, normalized trend metric, and recommended scoring metadata fields.
- **`docs/getting-started.md`** updated with markdown scanner config examples, CI gate mode behavior, and SARIF usage patterns.
- **`AGENTS.md`** expanded with recommended metadata frontmatter conventions for agents and skills, plus instruction markup conventions.
- **`README.md`** documentation index now includes the metadata and markup conventions guide.

### Fixed

- **Markdown lint CI resilience** improved by making scanner behavior configurable without code changes.
- **Orchestrator-specialist drift risk** reduced by adding CI-enforced dispatch contract validation.

## [5.1.0] - 2026-05-03

### Added

#### Claude Code Specialist Architecture (Resolves #111)

- **73 Claude Code specialists moved to `.claude/specialists/`** — On-demand specialists are no longer registered in the Claude Code schema, cutting per-turn schema serialization from ~12,000-16,000 tokens to ~1,500 tokens. Specialists are loaded at runtime via `Read` + `Task` dispatch when orchestrators need them.
- **Read+Task dispatch pattern** — All 7 `.claude/agents/` orchestrators now include a `## Specialist Dispatch` section documenting the two-step invocation pattern: read the specialist file body with `Read(".claude/specialists/<name>.md")`, then invoke `Task(description="<purpose>", prompt="<specialist_body>\n\n<task_context>")`.
- **`.claude/AGENTS.md` updated** — Two-directory structure (`agents/` for 7 registered orchestrators, `specialists/` for 73 on-demand files) is fully documented with rationale and usage examples.

#### New GitHub Skills

- **`severity-mapping` skill** — Canonical severity level definitions and cross-domain normalization for web, document, and markdown audits. Score impact ranges, WCAG conformance alignment, and cross-format normalization. Now used by both web-severity-scoring and report-generation flows.
- **25 skills synced to `.gemini/extensions/a11y-agents/skills/`** — Full Gemini CLI parity for all GitHub Copilot skill knowledge modules.

#### New Instruction Files

- **`agent-terminology.instructions.md`** — Glossary of agent-specific terminology applied to all `.md` and `.agent.md` files. Ensures consistent vocabulary (specialist vs. orchestrator, dispatch vs. invoke, etc.) across the entire agent library.

### Changed

#### Structural Fixes: All 80 `.github/agents/` Files

- Fixed all structural gaps identified by `scripts/validate-agents.js`: missing `tools:` fields, empty body sections, description length violations, and emoji in prose content.
- `accessibility-regression-detector.agent.md` — Added missing `## MCP Tools` separator and blank lines around lists.
- `document-accessibility-wizard.agent.md` — Filled empty `## Authoritative Sources` section, added blank lines around lists.
- All 7 instruction files (`.github/instructions/`) — Fixed MD001, MD022, MD031, MD032, and MD058 markdownlint violations.
- `.github/prompts/README.md` — Fixed all heading/table/fence blank-line errors (MD022, MD031, MD058).
- `.github/skills/markdown-accessibility/SKILL.md` — Fixed MD032 blank-line-around-list violation.
- `.github/skills/severity-mapping/SKILL.md` — Shortened description to spec-compliant under 200 characters.

### Fixed

- **All pre-commit checks pass** — 0 validator errors, 0 markdownlint errors, 0 warnings across 80/80 `.github/agents/` files.
- **Claude Code token cost** — Specialist migration resolves #111: schema serialization reduced from ~12-16k tokens/turn to ~1.5k tokens/turn.
- **GitHub Skills spec compliance** — All skill descriptions are under 200 characters per the agentskills.io specification.

## [5.0.0] - 2026-04-16

### Added

#### New Documentation

- **`docs/subagent-architecture.md`** — Comprehensive guide covering VS Code 1.113 agent orchestrator patterns, delegation rules, coordinator-worker architecture, explicit allowlisting validation, nested subagent policy (disabled by default), framework integration (Chat Customizations, Agent Debug Log, MCP compatibility), integration patterns for different platforms (Copilot, Claude Code, Copilot CLI, Codex), and troubleshooting guide for orchestration issues.
- **`docs/troubleshooting.md`** — Detailed troubleshooting guide covering MCP server issues (List Servers command, trust prompts, workspace vs profile configuration, version checking), agent configuration problems (agent picker, frontmatter syntax validation errors, coordinator allowlist validation), platform-specific debugging (Windows/macOS/Linux), performance optimization, and common accessibility workflow issues.

#### New Validation & CI Tools

- **Coordinator allowlist validation rule** — Added to `scripts/validate-agents.js`: agents using the 'agent' tool must now declare an explicit `agents:` frontmatter field listing which specialist agents they can invoke. This prevents unintended delegation and enforces the explicit coordinator-worker pattern.
- **`scripts/check-release-consistency.js`** — New CLI tool that verifies version alignment across all release manifests (CHANGELOG.md, plugin.yaml, mcp-server/package.json, gemini-extension.json). Returns zero exit code if all versions match, nonzero if drift detected. Used for pre-release validation and CI checks.
- **`.github/workflows/check-release-consistency.yml`** — GitHub Actions workflow that automatically runs `check-release-consistency.js` on every push to main and pull request to main, catching version drift before merge.

### Changed

#### Documentation & Messaging

- Updated README.md with links to new `docs/subagent-architecture.md` and `docs/troubleshooting.md` in the documentation table for improved discoverability.
- Refreshed `manifest.json` timestamp to 2026-03-26 to reflect release date.
- Enhanced marketplace and setup guidance with explicit VS Code 1.113 baseline call-outs, including MCP server bridging to Copilot CLI and Claude agents, Chat Customizations editor support, nested subagent defaults, and Agent Debug Log enhancements.

#### Version Consistency

- Corrected `CHANGELOG.md` version entry from `## [4.50]` to `## [4.5.0]` to follow semantic versioning (X.Y.Z format, not X.YZ).
- Updated all platform manifest versions (mcp-server/package.json, plugin.yaml, gemini-extension.json) from v4.0.0 to v4.5.0 for consistency.

#### Agent Orchestration & Validation

- Enhanced `scripts/validate-agents.js` with new coordinator allowlist validation rule that flags agents using the 'agent' tool without an `agents:` frontmatter field, ensuring explicit delegation constraints per 1.113 best practices.
- Reorganized reference documentation: moved AGENTS.md and code-review-standards.md from `.github/agents/` to `.github/` root directory to clarify that these are reference documents, not agent definitions.

### Fixed

- Fixed version drift across release manifests by implementing version consistency validation and automated CI checking to catch misalignment at the point of commit/push.
- Fixed agent validation to enforce coordinator allowlist pattern, preventing unintended nested subagent invocations that could exceed 1.113 depth limits.
- Fixed agent directory organization by moving non-agent reference documents (AGENTS.md, code-review-standards.md) out of the agents directory, reducing validator false positives and improving clarity.

## [4.5.1] - 2026-04-09

### Added

- Replaced the experimental Codex plugin and marketplace path with a direct `codex-skills/` pack covering the full 80-skill catalog.
- Updated the Codex installers to copy skills directly into `.codex/skills/` or `~/.codex/skills/`.
- Added Codex setup documentation describing the plugin marketplace research, what worked in testing, and why direct skill installation is now the primary recommendation.

### Changed

- Updated Codex setup docs to make the direct skills-pack install the primary Codex distribution path.
- Simplified experimental Codex role messaging so the optional TOML role layer no longer references the removed `.codex/AGENTS.md` baseline.

### Removed

- Removed the repo-local Codex marketplace and plugin files from the primary distribution path.
- Removed the obsolete `.codex/AGENTS.md` baseline in favor of the direct Codex skills pack.

## [4.10.0] - 2026-03-24

### CLI And Modernization Additions

#### Enhanced Agent Validator (`scripts/validate-agents.js`)

- **Official tool alias table validation** — Tool names are now validated against the official GitHub Copilot custom-agents configuration reference. Covers all canonical tools (`execute`, `read`, `edit`, `search`, `agent`, `web`, `todo`) and their documented aliases (`shell`/`bash`/`powershell` → `execute`, `grep`/`glob` → `search`, `task` → `agent`, etc.)
- **VS Code qualified tool validation** — Validates `toolSet/toolName` patterns (`edit/createFile`, `search/codebase`, `execute/runInTerminal`, `web/fetch`, etc.) against the complete VS Code built-in tool list
- **MCP namespace pattern validation** — Validates `<server>/*` and `<server>/<tool>` patterns, flags unknown MCP server namespaces with info-level messages
- **Frontmatter property validation** — All YAML frontmatter keys are validated against the official schema (`name`, `description`, `tools`, `model`, `target`, `user-invocable`, `disable-model-invocation`, `handoffs`, `agents`, `hooks`, `mcp-servers`, `metadata`, `argument-hint`). Unknown properties are flagged.
- **Deprecated property detection** — `infer:` flagged with migration guidance to `user-invocable` + `disable-model-invocation`
- **`target` value validation** — Validates against `vscode` and `github-copilot`
- **Boolean property validation** — Ensures `user-invocable`, `disable-model-invocation`, and `infer` are `true` or `false`
- **Conflicting property detection** — Warns when `infer` coexists with its replacement properties
- **Prompt body size check** — Warns when prompt body exceeds 30,000 chars (GitHub.com coding agent limit); skipped for `target: vscode` agents
- **Duplicate tool detection** — Flags duplicate entries in tools lists
- **Claude Code tool validation** — Validates Claude agents' tools including `MCP(...)` wrapper syntax and `GitHub` built-in tool
- **Claude Code plugin agents** — Now scans `claude-code-plugin/agents/` in addition to `.claude/agents/`
- **`--strict` flag** — Treats warnings as errors (exit code 1 on any warning). Used by pre-commit hook and CI.
- **`--quiet` flag** — Suppresses warnings and info, shows only errors
- **`--files` flag** — Validates specific files only (for pre-commit hooks), avoids scanning all 265+ files on every commit

#### Pre-commit Hook

- **`scripts/pre-commit`** — Git pre-commit hook that validates only staged agent/skill files before allowing commit. Runs in `--strict` mode to block commits with validation warnings. Bypass with `git commit --no-verify`.
- **`scripts/install-hooks.js`** — Cross-platform hook installer. Backs up any existing pre-commit hook before installing. Run `node scripts/install-hooks.js` after cloning.

#### CI/CD

- **Strict CI validation** — `validate-agents.yml` workflow now runs with `--strict` flag
- **Extended trigger paths** — CI workflow now triggers on `claude-code-plugin/agents/**` changes

#### Installer improvements

- **MCP server dependency installation** — `install.ps1` and `install.sh` now auto-install MCP server npm dependencies when Node.js is available
- **`update.ps1` / `update.sh`** — Updated with MCP dependency handling

#### Documentation

- **MCP Server setup guide** — Added setup instructions, tool reference table, and troubleshooting to `docs/getting-started.md`

### Fixed

- **`user-invokable` → `user-invocable`** — Fixed typo in 16 agent files (property name and description text) that caused the property to be silently ignored by Copilot
- **Removed deprecated `infer: true`** — Removed from 16 agent files. The default behavior (`user-invocable: true`, `disable-model-invocation: false`) is equivalent to `infer: true`, so no behavioral change.
- **Duplicate `search` tool in `repo-manager`** — Removed duplicate entry from tools list
- **Oversized prompt bodies** — Added `target: vscode` to 5 agents (`document-accessibility-wizard`, `daily-briefing`, `issue-tracker`, `pr-review`, `web-accessibility-wizard`) whose prompt bodies exceed GitHub.com's 30,000 character limit. These agents are designed for VS Code and use large inlined skill content.
- **Broken links** — Repaired broken URLs and hardened verification (from v4.0.0 follow-up)

## [4.0.0] - 2026-03-22

### Added

#### New Agents

- **CI accessibility agent** (`ci-accessibility.agent.md`) — Conversational agent for CI/CD accessibility pipeline setup with 5-phase workflow: detection, configuration, baseline management, PR annotation, and monitoring. Supports GitHub Actions, Azure DevOps, GitLab CI, CircleCI, and Jenkins. Includes SARIF integration and threshold configuration.
- **Screen reader lab agent** (`screen-reader-lab.agent.md`) — Interactive screen reader simulation for education and debugging. 4 simulation modes: reading order traversal, tab/focus navigation, heading navigation, and form navigation. Includes accessible name computation algorithm walkthrough.
- **WCAG 3.0 preview agent** (`wcag3-preview.agent.md`) — Educational agent for WCAG 3.0 Working Draft changes. Covers APCA contrast algorithm, new conformance model (Bronze/Silver/Gold vs A/AA/AAA), outcome-based testing, and delta analysis mode for existing audit reports. Includes critical disclaimer about draft status.
- **WCAG AAA agent** (`wcag-aaa.agent.md`) — Dedicated agent for AAA-level conformance checking beyond the standard AA target. Complete AAA criteria reference tables organized by WCAG principle (Perceivable: 8, Operable: 12, Understandable: 8 criteria). Prerequisite AA compliance check before AAA analysis.
- **i18n/RTL accessibility agent** (`i18n-accessibility.agent.md`) — Internationalization accessibility auditing. 5 audit areas: document language, text direction, bidirectional text, RTL layout patterns, and form direction. BCP 47 tag reference table. Covers WCAG 3.1.1/3.1.2.
- **PDF remediator agent** (`pdf-remediator.agent.md`) — Extends PDF audit with programmatic fixes. Auto-fixable table (8 issues via pdf-lib/qpdf/ghostscript) and manual-fix table (6 issues requiring Acrobat Pro). Generates shell scripts for batch remediation and step-by-step Acrobat instructions.
- **Email accessibility agent** (`email-accessibility.agent.md`) — HTML email accessibility under email client rendering constraints. Covers table-based layout, inline styles, image fallbacks, bulletproof buttons, dark mode, MJML/Foundation patterns, and screen reader compatibility across Outlook/Gmail/Apple Mail.
- **Media accessibility agent** (`media-accessibility.agent.md`) — Video and audio accessibility auditing. Covers captions (WebVTT/SRT/TTML), audio descriptions, transcripts, media player ARIA patterns, and WCAG 1.2.x compliance.
- **Web component specialist agent** (`web-component-specialist.agent.md`) — Shadow DOM and custom element accessibility. Covers ElementInternals, cross-shadow ARIA delegation, form-associated custom elements, focus delegation, and slot-based content projection.
- **Compliance mapping agent** (`compliance-mapping.agent.md`) — Maps audit results to legal frameworks including Section 508, EN 301 549, EAA, ADA, and AODA. Generates VPAT 2.5 reports in INT, EU, and WCAG editions.
- **Data visualization accessibility agent** (`data-visualization-accessibility.agent.md`) — Chart, graph, and dashboard accessibility. Covers SVG ARIA, data table alternatives, color-safe palettes, keyboard interaction patterns, and charting library APIs (Highcharts, Chart.js, D3, Recharts).
- **Performance accessibility agent** (`performance-accessibility.agent.md`) — Intersection of web performance and accessibility. Covers lazy loading impact, skeleton screens, CLS effects on assistive technology, code splitting, and progressive enhancement patterns.
- **Accessibility statement generator** (`accessibility-statement.agent.md`) — Generates W3C or EU model accessibility statements from audit results. Includes conformance claims, known limitations, feedback mechanism, and enforcement procedure sections.
- **Accessibility regression detector** (`accessibility-regression-detector.agent.md`) — Detects regressions by comparing audit results across commits or branches. Tracks score trends, classifies issues as new/fixed/persistent/regressed, and integrates with CI pipelines.
- **Office remediator agent** (`office-remediator.agent.md`) — Programmatic Office document (Word/Excel/PowerPoint) remediation via python-docx, openpyxl, and python-pptx. Auto-fixable and manual-fix tables for each format, Python script generation, PowerShell COM automation alternative, and 4-phase remediation process.
- **Projects manager agent** (`projects-manager.agent.md`) — GitHub Projects v2 management with full board, view, custom field, and iteration support. Screen reader-accessible output with structured tables and ARIA-friendly formatting.
- **Actions manager agent** (`actions-manager.agent.md`) — GitHub Actions workflow run management including logs, re-runs, artifact downloads, and CI debugging. Structured output optimized for assistive technology consumption.
- **Security dashboard agent** (`security-dashboard.agent.md`) — Dependabot, code scanning, and secret scanning alert triage. Priority-scored vulnerability tables with screen reader-friendly severity indicators.
- **Release manager agent** (`release-manager.agent.md`) — Release lifecycle management including tags, assets, and release note generation. Accessible changelog formatting with proper heading hierarchy.
- **Notifications manager agent** (`notifications-manager.agent.md`) — GitHub notification inbox management with filtering, bulk operations, and subscription control. Structured notification summaries designed for screen reader navigation.
- **Wiki manager agent** (`wiki-manager.agent.md`) — Wiki page creation, editing, search, and organization. Enforces accessible markdown patterns in wiki content with heading structure validation.

#### New MCP Tools

- **`fix_document_metadata`** — Fix title, language, or author in Office document metadata by generating PowerShell/Bash scripts for OOXML manipulation
- **`fix_document_headings`** — Analyze and report heading structure issues in .docx files by parsing document.xml heading styles
- **`check_audit_cache`** — Check `.a11y-cache.json` for changed, new, and unchanged files using size+mtime hash comparison
- **`update_audit_cache`** — Write scan results (hash, findings count, timestamp) to `.a11y-cache.json` for incremental scanning

#### New Skills

- **CI integration skill** (`ci-integration/SKILL.md`) — axe-core CLI reference, WCAG 2.2 tag set, baseline file schema, comparison logic, CI/CD templates for GitHub Actions/Azure DevOps/GitLab CI, SARIF integration, gating strategies, severity mapping
- **Testing strategy skill** (`testing-strategy/SKILL.md`) — Automated vs manual testing coverage matrix, browser+AT compatibility reference, regression detection patterns, acceptance criteria templates for accessibility testing
- **Legal compliance mapping skill** (`legal-compliance-mapping/SKILL.md`) — Section 508, ADA, EN 301 549, EAA, AODA framework mapping tables, VPAT 2.5 edition differences (INT/EU/WCAG), non-WCAG legal requirements reference
- **Email accessibility skill** (`email-accessibility/SKILL.md`) — Email client rendering constraints reference, table-based layout patterns, bulletproof button techniques, dark mode handling, MJML/Foundation template accessibility
- **Media accessibility skill** (`media-accessibility/SKILL.md`) — WebVTT/SRT/TTML caption format reference, caption quality metrics, audio description requirements, media player ARIA patterns, WCAG 1.2.x criterion mapping
- **Data visualization accessibility skill** (`data-visualization-accessibility/SKILL.md`) — Chart accessibility patterns, SVG ARIA reference, charting library accessibility APIs (Highcharts/Chart.js/D3/Recharts), color-safe palette generation, keyboard interaction models
- **Office remediation skill** (`office-remediation/SKILL.md`) — Office document OOXML manipulation patterns for accessibility remediation. Covers python-docx, openpyxl, python-pptx API references, PowerShell COM automation snippets, and direct OOXML XML manipulation.

#### New Instructions

- **CSS accessibility instruction** (`css-accessibility.instructions.md`) — Always-on instruction that fires on `*.css` and `*.scss` files. Enforces focus visibility, motion safety (`prefers-reduced-motion`), high contrast support, touch target sizing, and prevents `outline: none` without alternatives.
- **Testing accessibility instruction** (`testing-accessibility.instructions.md`) — Always-on instruction that fires on test files (`*.test.*`, `*.spec.*`). Guides test authors to include accessibility assertions (axe-core checks, keyboard navigation, ARIA state verification, screen reader announcement testing).
- **Document generation instruction** (`document-generation.instructions.md`) — Always-on instruction that fires on `*.py`, `*.js`, `*.ts`, `*.mjs`, `*.cjs` files. Catches imports of document generation libraries (python-docx, openpyxl, python-pptx, docx, pdfkit, etc.) and enforces accessibility metadata, heading structure, alt text, table headers, and language settings at the code level.

#### New Prompts

- **Component library audit prompt** (`component-library-audit.prompt.md`) — Per-component accessibility scorecard across an entire component directory. 5-phase workflow: discovery, per-component audit, scorecard generation, cross-component analysis, and report.
- **Training scenario prompt** (`training-scenario.prompt.md`) — Interactive accessibility training with 4 modes: bad examples, quizzes, WCAG criterion explanations, and before/after comparisons. Covers 10 common UI patterns.
- **Audit native app prompt** (`audit-native-app.prompt.md`) — Accessibility audit for React Native, Expo, iOS, and Android applications with platform-specific checks.
- **Web CI/CD setup prompt** (`setup-web-cicd.prompt.md`) — One-click workflow for configuring automated web accessibility scanning pipelines with axe-core, SARIF output, baseline management, and PR annotations
- **PR accessibility check prompt** (`a11y-pr-check.prompt.md`) — Analyzes pull request diffs for accessibility regressions against WCAG 2.2 AA requirements
- **Team onboarding prompt** (`onboard-team.prompt.md`) — Generates role-specific accessibility onboarding documents for developers, designers, QA engineers, product managers, and content authors
- **Email template audit prompt** (`audit-email-template.prompt.md`) — Audits HTML email templates for accessibility under email client rendering constraints including table layout, inline styles, and screen reader compatibility
- **Media content audit prompt** (`audit-media-content.prompt.md`) — Audits video and audio media for captions, audio descriptions, transcripts, and media player control accessibility
- **Accessibility dashboard prompt** (`accessibility-dashboard.prompt.md`) — Aggregates all audit reports (web, document, markdown) into a unified dashboard view with overall score, trends, and cross-format issue patterns
- **Accessibility statement generator prompt** (`generate-accessibility-statement.prompt.md`) — Generates W3C or EU model accessibility statements from audit results with conformance claims, known limitations, and feedback mechanisms
- **PDF remediator prompt** (`pdf-remediator.prompt.md`) — Guided PDF remediation with programmatic and manual fix options
- **Document conversion audit prompt** (`audit-document-conversion.prompt.md`) — Compares source Office document against exported PDF for accessibility preservation, detecting conversion losses
- **Document training prompt** (`document-training.prompt.md`) — Generates role-specific accessibility training materials for document authors, editors, designers, and managers
- **CI accessibility prompt** (`ci-accessibility.prompt.md`) — One-click workflow for CI/CD accessibility pipeline setup and configuration
- **Screen reader lab prompt** (`screen-reader-lab.prompt.md`) — Launch interactive screen reader simulation on a file
- **WCAG 3.0 preview prompt** (`wcag3-preview.prompt.md`) — Quick access to WCAG 3.0 draft education and comparison
- **WCAG AAA prompt** (`wcag-aaa.prompt.md`) — One-click AAA conformance audit beyond standard AA target
- **Scaffold NVDA addon prompt** (`scaffold-nvda-addon.prompt.md`) — Scaffold a new NVDA screen reader addon project
- **Audit desktop accessibility prompt** (`audit-desktop-a11y.prompt.md`) — Desktop application accessibility audit covering platform APIs, keyboard, and high contrast
- **Test desktop accessibility prompt** (`test-desktop-a11y.prompt.md`) — Create a desktop accessibility test plan with screen reader test cases
- **Scaffold wxPython app prompt** (`scaffold-wxpython-app.prompt.md`) — Scaffold an accessible wxPython desktop application
- **Package Python app prompt** (`package-python-app.prompt.md`) — Package a Python application for distribution
- **i18n accessibility prompt** (`i18n-accessibility.prompt.md`) — Audit internationalization and RTL accessibility
- **Web component specialist prompt** (`web-component-specialist.prompt.md`) — Audit Shadow DOM and custom element accessibility
- **Performance accessibility prompt** (`performance-accessibility.prompt.md`) — Audit performance-accessibility intersection
- **Data visualization accessibility prompt** (`data-visualization-accessibility.prompt.md`) — Audit chart and dashboard accessibility
- **Accessibility regression detector prompt** (`accessibility-regression-detector.prompt.md`) — Compare audit results across commits or branches
- **Wiki manager prompt** (`wiki-manager.prompt.md`) — Manage GitHub Wiki pages with accessibility enforcement

#### Infrastructure

- **Multi-language support guide** (`docs/guides/multi-language-support.md`) — Architecture for translating agent instructions. Locale-suffix convention, 3-tier translation priority, BCP 47 codes, translation workflow, and contributing guide.
- **Enterprise packaging** — Configurable enterprise configuration schema (`templates/enterprise-config.schema.json`) and example configuration (`templates/enterprise-config-example.json`). Supports custom WCAG targets, design token paths, issue tracker routing (GitHub/Jira/Azure DevOps/Linear), scanning profiles, report formats, and CI gating thresholds.
- **Anthropic directory manifest** (`mcp-server/anthropic-directory.json`) — Directory manifest for Claude Desktop auto-distribution. Lists all 24 tools, 3 prompts, 3 resources with stdio and HTTP transport configurations.
- **Nexus / GitHub Hub differentiation** — Nexus is now the auto-routing orchestrator (infers intent silently); GitHub Hub is the guided/menu-driven variant (presents options and lets users choose)
- **MCP Server Test Suite** — 52 tests covering all tools, prompts, and resources
  - Uses Node built-in test runner (`node --test`)
  - Tests: path validation (6), contrast (5), headings (5), links (5), forms (5), guidelines (9), createServer (2), Office scanning (2), PDF scanning (2), batch scanning (2), metadata (1), prompts (4), resources (4)
  - `npm test` script in package.json, `prepublishOnly` runs tests before publish
- **MCP Prompts** — 3 pre-built prompt templates for accessibility workflows
  - `audit-page` — Structured WCAG audit instruction with tool sequence and scoring
  - `check-component` — Component-specific review using built-in guidelines
  - `explain-wcag` — WCAG criterion explanation with examples and testing guidance
- **MCP Resources** — 3 read-only data endpoints
  - `a11y://guidelines/{component}` — Component accessibility guidelines (9 components)
  - `a11y://tools` — Auto-generated list of all registered tools
  - `a11y://config/{profile}` — Scan configuration templates (strict/moderate/minimal)
- **npm Publishability** — MCP server package is now publish-ready
  - Removed `"private": true`, added `bin`, `files`, `keywords`, `repository`, `license`
  - Shebang lines on entry points for `npx @a11y-agent-team/mcp-server` usage
  - `prepublishOnly` runs test suite before publish
  - `npm pack --dry-run` produces 23.8 KB package with 9 files
- **VS Code Extension publish readiness**
  - Fixed `engines.vscode` to match `@types/vscode` version (^1.110.0)
  - VSIX builds cleanly via `npx @vscode/vsce package` (24.33 KB)
  - TypeScript compiles with zero errors
- **Accessibility PR Gate workflow** (`.github/workflows/a11y-pr-gate.yml`)
  - Required status check that blocks PRs with accessibility violations
  - Checks: missing alt text, positive tabindex, div role=button, outline removal, missing form labels
  - Runs axe-core on changed HTML files
  - Posts summary comment on PR with pass/fail verdict and issue counts
  - Only triggers on UI file changes (HTML, JSX, TSX, Vue, Svelte, Astro, CSS)

- **Server-based MCP Server** - New `mcp-server/` directory with HTTP-based MCP server
  - Replaces the old stdio-only `desktop-extension/` with a proper server architecture
  - Supports Streamable HTTP transport (with SSE fallback) for remote clients
  - Retains stdio mode (`stdio.js`) for backward-compatible Claude Desktop `mcp.json` use
  - Stateful (sessions + SSE) and stateless (per-request, CI/CD-friendly) modes
  - 16 accessibility tools: contrast, guidelines, headings, links, forms, Office scanning, PDF scanning, metadata extraction, batch scanning, axe-core, a11y tree, keyboard navigation, contrast scanning, viewport reflow, veraPDF, PDF form conversion
  - Binds to 127.0.0.1 by default for security; configurable via environment variables
  - Health check endpoint at `/health`
- **Gemini python-development skill** - Added missing knowledge skill for Python/wxPython development reference data

#### Cross-Platform Sync

- **6 new agents synced to Claude Code** — ci-accessibility, screen-reader-lab, wcag3-preview, wcag-aaa, i18n-accessibility, pdf-remediator added to `.claude/agents/`
- **6 new agents synced to Claude Code Plugin** — Same 6 agents copied to `claude-code-plugin/agents/`
- **7 new Gemini skills** — ci-accessibility, screen-reader-lab, wcag3-preview, wcag-aaa, i18n-accessibility, pdf-remediator (agent skills) + ci-integration (knowledge skill) added to `.gemini/extensions/a11y-agents/skills/`
- **8 gap-analysis agents synced across all platforms** — email-accessibility, media-accessibility, web-component-specialist, compliance-mapping, data-visualization-accessibility, performance-accessibility, accessibility-statement, accessibility-regression-detector added to Copilot (`.github/agents/`), Claude Code (`.claude/agents/`), Plugin (`claude-code-plugin/agents/`), and Gemini (`.gemini/extensions/a11y-agents/skills/`) — 32 new files
- **6 GitHub workflow agents synced across all platforms** — projects-manager, actions-manager, security-dashboard, release-manager, notifications-manager, wiki-manager added to Copilot (`.github/agents/`), Claude Code (`.claude/agents/`), Plugin (`claude-code-plugin/agents/`), and Gemini (`.gemini/extensions/a11y-agents/skills/`) — 24 new files
- **5 new knowledge skills synced to Gemini** — testing-strategy, legal-compliance-mapping, email-accessibility, media-accessibility, data-visualization-accessibility added as Gemini extension skills
- **Office remediator synced across all platforms** — office-remediator added to Copilot (`.github/agents/`), Claude Code (`.claude/agents/`), Plugin (`claude-code-plugin/agents/`), and Gemini (`.gemini/extensions/a11y-agents/skills/`) — 4 new files
- **Office remediation knowledge skill synced to Gemini** — office-remediation added as Gemini extension skill

#### Documentation

- **Comprehensive User Guide** (`docs/USER_GUIDE.md`) — Instructor-style ecosystem guide covering all 80 agents, 25 skills, 134 prompts, 9 instructions, and 24 MCP tools. Collapsible per-platform sections for GitHub Copilot, Claude Code, Gemini, Codex, and Claude Desktop. Includes team overviews, exhaustive agent reference with sample prompts, skill catalog, prompt directory, MCP server interaction guide, file-based workflows, common workflow recipes, platform comparison, troubleshooting, and glossary.
- **6 GitHub workflow agent documentation pages** — projects-manager, actions-manager, security-dashboard, release-manager, notifications-manager, wiki-manager added to `docs/agents/` with feature descriptions, usage examples, and API scope requirements
- **4 new agent documentation pages** — office-remediator, pdf-remediator, compliance-mapping, accessibility-statement added to `docs/agents/`
- **1 new skill documentation page** — office-remediation added to `docs/skills/`
- **3 new prompt documentation pages** — pdf-remediator, audit-document-conversion, document-training added to `docs/prompts/documents/`
- **Platform parity check script** (`scripts/check-platform-parity.js`) — Automated script that verifies all agents exist on all 4 platforms (Copilot, Claude Code, Plugin, Gemini) and reports missing entries
- **12 new agent documentation pages** — ci-accessibility, screen-reader-lab, wcag3-preview, wcag-aaa, nexus, i18n-accessibility, web-component-specialist, performance-accessibility, data-visualization-accessibility, email-accessibility, media-accessibility, accessibility-regression-detector added to `docs/agents/`

#### Metadata Sync

- **Comprehensive count updates across 20+ project files** — Updated agent count (80), skill count (25), prompt count (134), instruction count (9), MCP tool count (24), and Gemini skill count (98) across: AGENTS.md, CLAUDE.md, GEMINI.md, copilot-instructions.md, plugin.yaml, manifest.json, prd.md, MARKETPLACE_SUBMISSION.md, install.sh, docs/getting-started.md, docs/architecture.md, docs/guides/agent-debug-panel.md, docs/advanced/plugin-packaging.md, docs/skills/github-workflow-standards.md, mcp-server/package.json, mcp-server/server.js, mcp-server/anthropic-directory.json, .claude-plugin/marketplace.json, .claude-plugin/plugin.json, claude-code-plugin/README.md, docs/USER_GUIDE.md, vscode-extension/README.md

### Fixed

- **`fix_document_headings` MCP tool** — Was reading raw .docx bytes as UTF-8 string, which fails because .docx files are ZIP archives. Fixed to use `parseZipCd()` + `getZipXml()` to properly extract `word/document.xml` from the OOXML ZIP archive before regex matching.
- **MCP server test suite** — Added 4 missing tools (`fix_document_metadata`, `fix_document_headings`, `check_audit_cache`, `update_audit_cache`) to the `registers all expected tools` test. All 52 tests pass.
- **Markdownlint compliance** — Full markdownlint pass across all markdown files in the repository, fixing heading levels, list formatting, and trailing whitespace.
- **MCP server dependency installation** — MCP server dependencies are now installed automatically during setup, preventing missing-module errors on first run.
- **Installer manifest initialization** — Fixed `install.sh` to initialize the manifest helper function before the Codex install path, preventing undefined-function errors.
- **wxPython `SetName()` misuse** — Replaced incorrect `SetName()` calls on wxPython controls with `StaticText` labels for proper NVDA and VoiceOver screen reader announcement.
- **USER_GUIDE completeness** — Fixed coverage gaps in `docs/USER_GUIDE.md` — added missing `office-remediator` agent entry, `css-accessibility` and `document-generation` instructions, `office-remediation` skill, and 17 prompts not listed in any prompt table.
- **Stale counts and team members** — Fixed outdated agent/tool counts and added missing team member entries across multiple documentation files. Expanded `.gitignore` for common editor and OS artifacts.

### Removed

- **Desktop Extension** - Previous `desktop-extension/` folder and `.vscode/mcp.json` replaced by `mcp-server/`

### GitHub Copilot CLI Additions

#### GitHub Copilot CLI Support

- **`--cli` installer flag** for both `install.sh` and `install.ps1`
  - Copies agents to `~/.copilot/agents/` for global CLI access
  - Copies skills to `~/.copilot/skills/` for global CLI access
  - Project install (`--project --cli`) uses `.github/agents/` which CLI reads directly
- **Copilot CLI Setup documentation** in `docs/getting-started.md`
  - Discovery path reference (repository, user, organization)
  - Installation options (global vs project)
  - Tool compatibility notes
- **CLI Troubleshooting Guide** at `docs/guides/copilot-cli-troubleshooting.md`
  - Agents not appearing in `/agent` picker
  - Skills not loading
  - Tool name compatibility
  - Platform-specific issues
- **Tool Alias Reference** in `docs/configuration.md`
  - Cross-platform tool name mappings (CLI vs Claude Code vs VS Code)
  - Which properties CLI ignores (`argument-hint`, `handoffs`, `model` arrays)
- **Cross-Platform Tool Mapping Guide** at `docs/cross-platform-tool-mapping.md`
  - Canonical tool names per platform (Claude Code, Copilot CLI, VS Code, Codex, Gemini)
  - Migration checklist for normalizing agent files
  - Validation commands for checking tool name consistency
- Fixed missing YAML frontmatter in `playwright-testing` skill SKILL.md

#### Repository Modernization (AgentRC Compliance)

- **`AGENTS.md`** - AI agent guidance file for repository
  - Documents all 59 agents, team structure, conventions
  - Required by AgentRC readiness framework
- **`.github/dependabot.yml`** - Automated dependency updates
  - GitHub Actions workflows (monthly)
  - npm packages in desktop-extension, vscode-extension (weekly)
  - pip packages in scripts directory (weekly)
- **`scripts/validate-agents.js`** - Agent/skill validation script
  - Validates YAML frontmatter in all agent files
  - Checks tool name CLI compatibility
  - Verifies skill SKILL.md format
  - Exit code 1 on errors, 0 on warnings-only
- **`.github/workflows/validate-agents.yml`** - CI validation workflow
  - Runs on PRs and pushes affecting agent/skill files
  - Ensures tool name compatibility across platforms

#### Agent Enhancements

- **testing-coach** - Added modern Playwright patterns
  - Violation fingerprinting for handling known issues (from Playwright docs)
  - Complete WCAG 2.2 tag set for axe-core (`wcag22aa`)
  - WCAG 2.2-specific rules coverage (Target Size 2.5.8, Focus Not Obscured 2.4.11)
- **playwright-scanner** - Added advanced scanning patterns
  - Component-level scanning with `AxeBuilder.include()`
  - WCAG 2.2 new criteria detection (Focus Not Obscured)
- **aria-specialist** - Added WAI-ARIA 1.3 draft reference for upcoming features

### Changed

- **Normalized all 59 Copilot agent tool declarations** to use CLI-compatible names:
  - `readFile` → `read`
  - `editFiles` → `edit`
  - `textSearch` / `fileSearch` → `search`
  - `runSubagent` → `agent`
  - Affected: All agents in `.github/agents/` including GitHub workflow agents (analytics, contributions-hub, daily-briefing, github-hub, insiders-a11y-tracker, issue-tracker, lighthouse-bridge, nexus, pr-review, repo-admin, repo-manager, scanner-bridge, team-manager, template-builder)

#### VS Code 1.112 Platform Feature Support

- **Monorepo customization discovery** documentation in `docs/advanced/advanced-scanning-patterns.md`
  - `chat.useCustomizationsInParentRepositories` setting guidance
  - Example monorepo structures and recommended setup
- **Agent debugging enhancements** in `docs/guides/agent-debug-panel.md`
  - `/troubleshoot` skill documentation
  - Export/import sessions as JSONL
  - Agent Flow Chart visualization
  - Summary view and attach debug events
- **Integrated browser testing** in testing-coach agents
  - `editor-browser` debug type for zoom/reflow testing
  - launch.json configuration examples
  - WCAG 1.4.4/1.4.10 testing workflows
- **Native image analysis** in alt-text-headings agents
  - `chat.imageSupport.enabled` workflow
  - Analyze actual images to suggest accurate alt text
- **Permission level guidance** in `docs/configuration.md`
  - Autopilot, Bypass Approvals, Default modes
  - Recommendations for read-only vs. fix-applying workflows

#### Additional VS Code 1.112 Updates

- Updated `insiders-a11y-tracker` agents (Copilot + Claude Code) with VS Code 1.112 features section
- Added VS Code 1.112 features overview to CLAUDE.md, .github/copilot-instructions.md, and GEMINI.md

#### CI & Dependencies

- **actions/checkout** — Bumped from v4 to v6
- **actions/github-script** — Bumped from v7 to v8
- **peter-evans/create-pull-request** — Bumped from v7 to v8
- **actions/setup-node** — Bumped from v4 to v6
- **actions/setup-python** — Bumped from v4 to v6
- **@types/node** — Bumped from 25.3.3 to 25.5.0 (vscode-extension)
- **@types/vscode** — Bumped from 1.109.0 to 1.110.0 (vscode-extension)
- Removed leftover lint process artifacts from repository

## [3.2.0] - 2026-03-13

### Added

#### Playwright Integration (MCP Tools)

- **5 new Playwright-based accessibility scanning tools** for Claude Desktop MCP extension
  - `keyboard_scan` - Automated keyboard navigation testing
  - `state_scan` - ARIA state and property validation
  - `viewport_scan` - Responsive layout accessibility checks
  - `contrast_scan` - Automated color contrast analysis
  - `a11y_tree` - Accessibility tree inspection
- `playwright-tools.js` external module with graceful degradation when Playwright is not installed
- URL validation (http/https only) and CSS selector sanitization for security

#### Playwright Agent Ecosystem

- **playwright-scanner** agent (Copilot + Claude Code) - Orchestrates Playwright-based scanning
- **playwright-verifier** agent (Copilot + Claude Code) - Verifies fixes against live pages
- **playwright-testing** skill - Patterns and examples for Playwright accessibility testing
- Integration docs and cross-platform handoff updates

#### veraPDF PDF/UA Validator

- `verapdf-tools.js` MCP tool with Matterhorn Protocol severity mapping
- Uses `execFile` (not `exec`) for command injection prevention
- Path validation with symlink resolution and 500MB file size limit

#### PDF Form-to-HTML Converter

- `pdf-form-tools.js` using pdf-lib (pure JS, MIT licensed)
- XSS prevention via `escapeHtml` on all dynamic values
- Accessible HTML5 output with labels, fieldsets, ARIA attributes, and focus styles

#### Test Generation

- `generate-a11y-tests` prompt for CI pipeline scaffolding
- GitHub Actions template for Playwright accessibility tests (`docs/templates/a11y-tests-ci.md`)

#### askQuestions Integration (all 59 agents)

- Fixed 31 Claude Code agents: `ask_questions` renamed to `askQuestions` (camelCase)
- Added `askQuestions` to 10 agent tool lists
- Added domain-specific `askQuestions` body instructions to 39 agents
- `shared-instructions.md`: comprehensive `askQuestions` section for 12 GitHub agents
- Hub agents (developer-hub, github-hub, nexus): `askQuestions` principles and examples

#### Wizard and Fixer Integration

- web-accessibility-wizard Playwright phase integration
- web-issue-fixer and cross-page-analyzer Playwright support
- Severity scoring updates for Playwright findings

### Changed

- Agent count: 57 to 59 (added playwright-scanner and playwright-verifier)
- Prompt count: 104 to 106
- Skill count: 17 to 18 (added playwright-testing)
- All version numbers bumped to 3.2.0

### Fixed (v3.0.0 to v3.2.0)

- Plugin distribution drift fixed with symlinks for docs, templates, and example directories (PR #57)
- Added `.gitattributes` for Windows symlink compatibility
- Added Windows clone instructions (`git clone -c core.symlinks=true`) to CONTRIBUTING.md
- NVDA addon specialist: version alignment to 2025.1.0, table introductions, source citations (PR #62)
- Codex CLI: experimental multi-agent TOML roles support (PR #59)
- Gemini CLI hooks: five lifecycle hook scripts added
- Broken URLs and Deque help links migrated to Accessibility Insights

## [3.0.0] - 2026-03-05

### Added

#### Phase 1A: Context Compaction Guidance (2.5h) - Completed March 7, 2026

- **Context Management Guide** - New guide for managing long accessibility audits
  - Added `docs/guides/context-management.md` with `/compact` command best practices
  - Guidance for web audits, document audits, and markdown audits
  - Example summaries by audit type with severity breakdown templates
  - When-to-compact rules: 7+ turns, large file counts, accumulated findings

- **Agent Context Nudges** - Three orchestrator agents now guide users to `/compact` when needed
  - `web-accessibility-wizard` - After Phase 6, suggest compaction if 6+ turns
  - `document-accessibility-wizard` - After Phase 4, suggest compaction if 3+ documents processed
  - `markdown-a11y-assistant` - After Phase 2, suggest compaction if 20+ files reviewed

#### Phase 1B: Source Citation Policy & Currency Automation (15h) - Completed March 14, 2026

- **Authoritative Sources Citations** - All 114 agents now cite official W3C, vendor, and platform documentation
  - 57 GitHub Copilot agents (`.github/agents/*.agent.md`) cite WCAG 2.2, ARIA 1.2, axe-core, platform APIs, and vendor docs
  - 57 Claude Code agents (`claude-code-plugin/agents/*.md`) cite the same authoritative sources
  - Sources organized by domain: web (WCAG/ARIA), documents (PDF/UA, Office, EPUB), markdown (CommonMark), GitHub (REST/GraphQL API), developer tools (Python, wxPython, platform accessibility APIs)
  
- **Citation Policy Framework** - Infrastructure for source validation and authority hierarchy
  - 6-tier authority hierarchy: Normative specs (Tier 1) → Community consensus (Tier 6)
  - Tier 1 (Normative): W3C specifications (WCAG 2.2, ARIA 1.2, HTML Living Standard)
  - Tier 2 (Informative): Understanding WCAG, ARIA APG
  - Tier 3 (Vendor): Microsoft Learn, Apple Developer, wxPython Docs
  - Tier 4 (AT): NVDA, JAWS, VoiceOver documentation
  - Tier 5 (Community): Deque University, WebAIM, Adrian Roselli
  - Tier 6 (Compliance): Section 508, EN 301 549

- **Automated Source Currency Verification** - GitHub Actions workflow for weekly source monitoring
  - `.github/workflows/verify-sources.yml` - Runs daily at 9 AM UTC
  - `.github/scripts/verify_sources.py` - Python script verifies 20+ authoritative source URLs
  - SHA-256 fingerprinting tracks source content changes
  - Auto-creates GitHub issues when sources change or break
  - `SOURCE_REGISTRY.json` maintains authoritative source metadata

#### Phase 1C: Agent Plugins & Plugin Packaging (3h) - Completed March 21, 2026

- **Marketplace Plugin Packaging** - Created `plugin.yaml` manifest for VS Code Marketplace (awesome-copilot registry)
  - Bundled 57 agents, 17 skills, 104 prompts, 5 workspace instructions for one-click discovery
  - All agent files include YAML frontmatter with tools, model preferences, handoffs
  - Marketplace installation guide added to README
  - Ready for immediate submission to awesome-copilot and copilot-plugins registries
  
- **Custom Skills Development Guide** - New guide for extending the agent ecosystem
  - Added `docs/guides/create-custom-skills.md` with step-by-step instructions
  - README "Extending the Platform" section with community examples
  - Agent nudges in accessibility-lead, web-accessibility-wizard, document-accessibility-wizard, developer-hub
  - Domain-specific skill examples: fintech compliance, healthcare standards, framework patterns

#### Phase 3: Agentic Browser Tools (13h) - Completed March 5, 2026

- **Browser Tool Integration** - Agents can now autonomously verify accessibility fixes in integrated browser
  - `docs/AGENTIC-BROWSER-TOOLS.md` - 14-section design guide (4500+ words)
  - `docs/BROWSER-TOOLS-TESTING.md` - 18-section testing guide with 10 playable test scenarios
  - 6 browser tool capabilities: `screenshot()`, `click()`, `type()`, `navigate()`, `evaluate()`, `inspect()`
  - 5 usage patterns: Fix Verification, Visual Verification, Interaction Testing, Failure Handling, Graceful Degradation
  - 4 failure modes with solutions: browser unavailable, page timeout, element not found, analysis fails

- **Agent Updates for Browser Verification**
  - `web-accessibility-wizard` Phase 12: Browser-Assisted Verification workflow fully documented
  - `web-issue-fixer` Post-fix screenshot capture and analysis capability
  - Cross-framework testing protocols: React, Vue, vanilla HTML
  - Performance metrics framework: capture, analysis, and reporting times

#### Phase 4: Lifecycle Hooks (7h) - Completed March 5, 2026

- **Cross-Platform Hook Implementation** - Lifecycle hooks enforce accessibility during agent sessions
  - `.github/hooks/scripts/` - 5 Python hook scripts (session-start, detect-web-project, enforce-edit-gate, mark-reviewed, session-end)
  - `.github/hooks/hooks-consolidated.json` - VS Code hook configuration (6 events)
  - `.claude/hooks/hooks-consolidated.json` - Claude Code hook configuration with matchers
  - Hook scripts work identically on Windows and macOS (Python 3.8+)

- **Hook Capabilities**
  - Session Start: Platform detection, context injection, welcome message
  - Web Project Detection: Recognize UI  work, inject accessibility reminder
  - Edit Gate Enforcement: Block UI file edits until accessibility-lead reviews (`.jsx`, `.tsx`, `.vue`, `.html`, `.css`)
  - Review Marker: Create `.github/.a11y-reviewed` marker to unlock edits after review
  - Session End: Clean up markers for next session (both `Stop` and `SessionEnd` events)

- **Hook Documentation**
  - `docs/hooks-guide.md` - Complete hooks guide with configuration, customization, security
  - `docs/guides/hooks-troubleshooting.md` - 10 common issues with solutions
  - `docs/HOOKS-CROSS-PLATFORM-STRATEGY.md` - 56-page implementation strategy (Phase 4 planning document)

- **Cross-Platform Compatibility**
  - VS Code 1.110+: 8 hook events supported (Preview feature)
  - Claude Code: 18 hook events supported (full matchers, type: prompt/agent/command)
  - Python-based scripts avoid shell/bash/PowerShell compatibility issues
  - Dual event names: `Stop` (VS Code) + `SessionEnd` (Claude Code) call same script

#### Phase 5: VS Code 1.110 High Priority Features (4h) - Completed March 5, 2026

- **Agent Debug Panel Integration** - Real-time visibility into agent behavior and three-hook enforcement
  - `docs/guides/agent-debug-panel.md` - 400+ line comprehensive troubleshooting guide
  - Debug panel references added to `docs/hooks-guide.md` for hook troubleshooting
  - Verification steps added to `docs/getting-started.md` for installation confirmation
  - Troubleshooting section added to README.md with debug panel workflows
  - Guidance for verifying 57 agents loaded, checking hook execution order, tracking tool calls

- **Session Forking Guidance** - Explore alternative approaches without losing audit work
  - `docs/guides/context-management.md` - New "Forking Sessions" section with `/fork` command usage
  - Fork suggestions added to `web-accessibility-wizard` (after Phase 6 for alternative remediation strategies)
  - Fork suggestions added to `document-accessibility-wizard` (for template vs batch fix approaches)
  - Fork suggestions added to `developer-hub` (for exploring debugging hypotheses in parallel)

- **getDiagnostics Tool Integration** - Leverage existing linting errors for smarter accessibility review
  - `accessibility-lead.agent.md` - Added `getDiagnostics` to tools list, new "Tools" section with usage guidance
  - `aria-specialist.agent.md` - Check for jsx-a11y ARIA rule violations before comprehensive review
  - `forms-specialist.agent.md` - Check for label and autocomplete linting errors before form audit
  - `keyboard-navigator.agent.md` - Check for tabindex and keyboard event linting errors before keyboard review
  - All specialist agents prioritize fixing existing diagnostics before running comprehensive reviews

- **VS Code 1.110 Feature Analysis** - Comprehensive evaluation of new capabilities
  - `docs/VS-CODE-1.110-RECOMMENDATIONS.md` - 7 features already implemented, 10+ new features identified
  - Implementation roadmap for v3.1 (quick wins) and v3.2 (research & design)
  - Feature prioritization: High (Debug Panel, Fork, getDiagnostics), Medium (usages/rename tools, notifications), Low (custom thinking phrases)

#### Phase 6: VS Code 1.110 Remaining Features (3h) - Completed March 5, 2026

- **Built-in Accessibility Skill Comparison** - Document how Accessibility Agents complement VS Code's built-in skill
  - `docs/guides/vscode-builtin-skill-comparison.md` - New comprehensive comparison guide
  - Explains layered approach: VS Code for real-time guidance, Accessibility Agents for comprehensive audits
  - Domain specialization table: 9 web specialists, 6 document specialists, 2 mobile specialists, 2 desktop specialists
  - WCAG 2.2 conformance comparison: Built-in covers 2.1 AA principles, Agents cover complete 2.2 AA SC-by-SC
  - Tool integration comparison: axe-core CLI, Lighthouse CI, GitHub A11y Scanner, Office Checker, PDF/UA validators
  - Clear "When to Use Each" guidance with example workflows

- **OS Notifications for Long-Running Audits** - Help users stay informed during lengthy operations
  - `docs/getting-started.md` - New "OS Notifications for Long-Running Audits" section with recommended settings
  - Settings documented: `chat.notifyWindowOnResponseReceived`, `chat.notifyWindowOnConfirmation`, `accessibility.signals.chatUserActionRequired`
  - Use cases: Document audits (100+ files), web wizard audits (10+ minutes), GitHub briefings, cross-page analysis
  - Accessibility benefit: Screen reader audio signals prevent missed questions during context switches
  - Step-by-step configuration instructions for VS Code users

- **AI Co-Author Attribution** - Transparency for AI contributions to accessibility code
  - `docs/getting-started.md` - New "AI Co-Author Attribution" section with recommended git settings
  - Setting documented: `git.addAICoAuthor` with options `chatAndAgent`, `all`, `never`
  - Benefits explained: Transparency, compliance with emerging standards, clear audit trail for accessibility fixes
  - Example commit with `Co-authored-by: GitHub Copilot <copilot@github.com>` trailer
  - Step-by-step configuration instructions for VS Code users

- **Inline Chat Session Continuity** - Agent context flows seamlessly into inline edits
  - `docs/guides/context-management.md` - New "Inline Chat Session Continuity" section
  - Explains VS Code 1.110+ change: Inline chat now queues into existing session instead of isolated changes
  - Accessibility benefit: Inline fixes maintain full audit context, reference previous findings automatically
  - Example workflow: Full audit → inline fixes reference WCAG violations by number and severity
  - Best practice: Complete audit first, use inline chat for all subsequent fixes in same session

- **Collapsible Terminal Tool Calls** - Reduce visual noise from command output
  - `docs/guides/context-management.md` - New "Terminal Tool Calls are Collapsible" section
  - Explains VS Code 1.110+ feature: Terminal commands appear collapsed by default
  - When to expand: Troubleshooting failed commands, verifying file lists, checking CLI output, copying for reports
  - Agents that use terminal commands: document-accessibility-wizard, web-accessibility-wizard, github-hub, developer-hub
  - Reduces chat clutter for commands with long output (file discovery, scan results, API responses)

- **Custom Thinking Phrases** - Optional fun enhancement for accessibility-themed loading text
  - `README.md` - New "Optional Customization" section with "Custom Thinking Phrases" subsection
  - Setting documented: `chat.agent.thinking.phrases` with `append` or `replace` mode
  - Accessibility-themed phrases: "Checking contrast ratios...", "Testing with screen readers...", "Verifying keyboard navigation..."
  - Why it matters: Reinforces accessibility focus, reminds team members, makes wait time engaging
  - Step-by-step configuration instructions and community contribution invitation

- **Removed VS Code 1.110 Recommendations File** - All recommendations implemented and documented
  - `docs/VS-CODE-1.110-RECOMMENDATIONS.md` - Deleted after all features implemented
  - High priority features (4 items): Completed in Phase 5
  - Medium priority features (6 items): Completed in Phase 6
  - Low priority features (3 items): Documented as skip or deferred to v3.2
  - All implementation work now tracked in CHANGELOG.md and prd.md

### Changed

- **Version Numbers** - Project version 2.6.0 → 3.0.0 across all manifests and installers
  - `vscode-extension/package.json` and `package-lock.json` → 3.0.0
  - `desktop-extension/package.json`, `package-lock.json`, `manifest.json` → 3.0.0
  - Installer comments updated from "v2.5 → v2.6" to "v2.x → v3.0"
  - README community contribution example updated to v3.0

- **Agent Credibility** - All agents now ground recommendations in published standards instead of "AI-generated" advice
  - Every agent includes `## Authoritative Sources` section with inline citations
  - Source tiers clearly documented in CITATION_POLICY.md
  - Weekly currency check ensures sources remain accessible and unchanged

- **Documentation Architecture** - Professional packaging for enterprise distribution
  - `prd.md` now single source of truth for v3.0 implementation status
  - Removed `PLAN.md` (strategic planning document - content migrated to prd.md)
  - Added `MIGRATION-AUDIT.md` documenting content migration
  - Added `v3.0 Release Management` section in prd.md with testing checklists, success metrics, version history

- **System Requirements Documentation** - Critical version currency warnings across all documentation entry points
  - `README.md` - New "System Requirements" section (88+ lines) with tool version table, 5 reasons why currency matters, update workflows
  - `docs/getting-started.md` - Version currency WARNING boxes in all 5 platform prerequisites (Claude Code, GitHub Copilot, Claude Desktop, Codex CLI, Gemini CLI)
  - `CONTRIBUTING.md` - New "Testing Requirements" section requiring contributors test with latest tool versions before PRs
  - Version check commands documented for all platforms and tools
  - "Why Version Currency Matters" explanations: platform API changes, accessibility features, bug fixes, security, WCAG evolution

### Fixed

- **Trust Gap** - Users can now verify agent recommendations by following inline citations to official documentation
- **Context Budget Exhaustion** - Orchestrator agents now guide users to compact long audits before hitting limits
- **Accessibility Bypassing** - Lifecycle hooks enforce review before UI file edits
- **Manual Fix Verification** - Browser tools automate verification of accessibility fixes

### Performance

- **Hook Timeouts** - All hooks complete in <5 seconds (session-start: 10s)
- **Browser Tool Degradation** - Gracefully falls back to code review when browser unavailable
- **Source Currency Check** - Automated weekly (configurable to monthly/quarterly for stable sources)

---

## [2.6.0] - 2026-03-03

### Added

- Initial public release with 113 accessibility agents across 5 teams
- Web Accessibility team (17 agents)
- Document Accessibility team (7 agents)
- GitHub Workflow team (11 agents)
- Developer Tools team (7 agents)
- Cross-platform support: Claude Code, GitHub Copilot, Gemini CLI, Claude Desktop (MCP), Codex CLI

---

[4.0.0]: https://github.com/Community-Access/accessibility-agents/compare/v3.2.0...v4.0.0
[3.2.0]: https://github.com/Community-Access/accessibility-agents/compare/v3.0.0...v3.2.0
[3.0.0]: https://github.com/Community-Access/accessibility-agents/compare/v2.5...v3.0.0
[2.6.0]: https://github.com/Community-Access/accessibility-agents/releases/tag/v2.6.0
