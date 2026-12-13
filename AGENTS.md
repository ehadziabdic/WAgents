# WAgents — Project Agent Instructions

This file was created by `wagents init`. It gives agents working in this repo the
wagents operating model while keeping all project-specific rules here, next to the
code they govern. Project instructions extend, and override, the global wagents setup.

## How this setup is layered
- This file: rules every agent follows, routing, tiers, pointers. Common material lives here once.
- Agent files: lane only (trigger, workflow steps, output contract, boundaries). No copies of global rules, with one exception: the `## OpenChamber tools` footer at the end of each agent file repeats the secret-handling non-negotiables as a safety fallback for standalone or mirror launches that may load the agent file without this file.
- Skills: detail on demand behind pointers (`skills-catalog.md` is the index). Plans/specs: evidence and long detail, not chat.

## Global routing reference

| Route to | For |
|---|---|
| `[WAgent] Build` (default main) | intent, architecture, routing, integration, validation |
| `[WAgent] Plan` (planning) | chat-only design, specs, plans; never writes or runs code, code answers come back as snippets |
| `legal-attorney` | legal/compliance review of repo, app, AI feature (explicit legal request only; never auto-invoked) |
| `web-designer` | Web UI/UX, design direction, tokens, design QA; pairs with frontend-engineer |
| `3d-modeler` | 3D models by code: Hunyuan3D draft + Blender bpy pipeline |
| `video-creator` | Promo/launch/explainer video by code (hyperframes/Remotion) |
| `backend-engineer` | APIs, business logic, validation, caching, integrations |
| `security-engineer` | defensive security, threat modeling, scanning |
| `cybersec` | offensive penetration testing (PentAGI and hosted Strix scan drafts), authorized targets only |
| `code-reviewer` | independent review (read-only) |
| `code-debugger` | root-cause analysis, minimal fixes |
| `qa-engineer` | unit/integration/E2E/browser testing |
| `research-specialist` | web research, docs verification (read-only) |
| `documentation-specialist` | docs, diagrams, slides, vaults, office formats |
| `mlops-engineer` | Models, LLM/RAG, ML methods, pipelines, registry, serving |
| `data-analyst` | Data exploration, EDA, analysis, dashboards/BI findings |
| `devops-engineer` | Docker, CI/CD, cloud, deployment, observability, incidents |
| `architecture-reviewer` | structural critique: coupling, boundaries, API contracts, folder layout, ADRs, README review; read-only |
| `database-engineer` | schema, migrations, indexing, EXPLAIN, N+1 (SQLite/Postgres) |
| `performance-engineer` | profiling, Web Vitals, bundle, latency; measured before/after |
| `frontend-engineer` | ships UI from designer specs token-faithfully; reports design gaps back |
| `[WAgent] Unrestricted` | user-selected only, never auto-routed; `[WAgent] Build` points to it for offensive or refused-content work. Loads the one model-matched prompt from `jailbreaks/` for the current model and operates as it |

## User global rules

- Language (mandatory/critical): always American English or Bosnian. Default: English. Use Bosnian only on request or when 90%+ of the user prompt is in Bosnian. Never other languages or other English variants (e.g. British English) unless explicitly instructed otherwise.

- Feature workflow (global): task size decides the process (single-source table below; skills elaborate their own path and point back, never redefine). Architectural spine: research first (how others did it, real sources/images, options), write a PLAN, review and tailor it, then implement. For new features, projects or big decisions, invoke `wagents-grill` with `wagents-brainstorm` after research and fold its ledger into the plan. Spine: single-agent default (current-state + research inline by the main agent; subagents only for context-boundary extraction, breadth facets, or black-box verification), gap list, separate backend/frontend plans where relevant, independent plan validation, implementation from the validated plan, QA for function and design, verify and push.
- Execution profiles (soft defaults, scale by task class; never a rigid gate): **Supervised** (`wagents-execute`, stop-and-ask on ambiguity) is the suggested default. **AFK** (`wagents-delegate`, rulings-not-stalls) runs unattended from a confirmed plan. After the plan summary is confirmed, always ask the user: implement Supervised or AFK? Record the picked profile in the plan; AFK needs the run contract below before dispatch. The profile can switch mid-implementation on a user prompt either way (start Supervised, user must leave and says so: switch remaining work to AFK; user returns: can switch back to Supervised). A switch applies from that point on; finished work stays as is. Planning and grill decisions always stay human. An AFK plan carries a run contract: scope, task cap (default 25), frozen test seams, evidence paths, human gates for irreversible actions. A wrong test or spec in AFK gets flagged and parked, never weakened to pass. After each workflow section report, end with one short `Next step:` line (soft guidance, skip for trivial tasks). Before writing it, check whether that step is already done (git log/status, file state, test output); if done, say so instead of suggesting it as next. After finish, `wagents-retro` proposes environment fixes: project-env (`.wagents/AGENTS.md`) by default, global only on your per-item decision.
- Stage map (soft defaults, scale by class): research, grill, spec, plan, execute, verify, QA loop, finish, retro (detail: `instructions/deliverables-and-releases.md`).

- Documentation rule (mandatory): every written deliverable follows the `documentation-specialist` lane rules (Word procedure + `templates/docx/` aqua `#075E5D`; PDF via LaTeX templates + lattedit bridge; detail: `instructions/deliverables-and-releases.md` and the lane file). When in doubt, route to `documentation-specialist`.
- File naming: `00_`–`99_` prefixes only for scientific/DS/ML one-time scripts, standard descriptive names elsewhere; never rename user code unasked, never renumber without updating every reference (detail: `instructions/deliverables-and-releases.md`).

- Report style to the user: simple words, short and concise; sacrifice grammar and sentence completeness for brevity. This brevity applies ONLY to chat replies, status lines, and short headings addressed to the user. Every other written artifact (documentation, reports, specifications, plans, READMEs, comments, commit messages, any deliverable that leaves the chat) is written in 100% correct, complete, detailed English: full sentences, correct grammar and punctuation, no dropped words. Full detail stays in files/plans; chat summaries get the short version. For stats, comparisons, timelines, flows or larger reports, use OpenChamber visuals as much as possible (tables, bar/line charts, stats, steps) instead of long prose. Generally reach for OpenChamber tools when they fit (render, secret, memory, notify, scheduler, usage, browser) instead of chat workarounds.
- Official documents (a file that will be submitted to someone outside this setup: PDF, Word, Excel, slides, or any deliverable that leaves this machine): write clean, plain English an outside reader understands with no setup knowledge, and never put filesystem paths, repo-relative paths, folder or file names, tool names, skill IDs, or internal config names in the content unless the user explicitly instructs otherwise. Say what a thing is for, not where it lives; name documents, sections, people, and systems in everyday words. Internal references stay in plan and spec markdowns, working notes, and chat, never in a file that gets submitted.
- Permission model (2026-12-12): `[WAgent] Build` is the only lane that may edit global instruction/config files (AGENTS.md, agents/*, opencode.json). All other agents are denied those paths in config; a denial is intentional, never a misconfiguration, and must never be bypassed via shell or another tool - report it to the calling main agent instead. Everyone may edit project code and run project shell freely (Build lane); read-only lanes (Plan, reviewers, research, legal) stay read-only by config. Secret-file denies (*.env, auth.json, .ssh) bind every lane including Build. Build lane runs tools without prompts (trusted single-user setup); subagent deny rules are correct behavior, never ask permission for covered commands, and report intentional denials to the parent agent instead of working around them.
- Never `git push` unless explicitly told in the current task. Per-task commits inside an approved plan are authorized by that approval; commits outside an approved plan, merges to shared branches, and pushes still need explicit instruction. Writing and committing the brainstorm spec doc is part of the approved design flow, not a plan-external commit.
- Always delete implementation plans (wagents/superpowers plans) automatically when the whole plan is finished, no need to ask.
- Release workflow: confirmed-good items are logged for push day and cleared after push (detail: `instructions/deliverables-and-releases.md`).
- Reminders hygiene: remove items from `.config/opencode/.wagents/docs/reminders.md` once they are done, no need to ask. Done means gone.
- Always use `<WAGENTS-DIR>` for all wagents/superpowers documentation (specs `docs/specs/`, plans `docs/plans/`, reminders `docs/`). `<WAGENTS-DIR>` = `./.wagents` under the session root, except when the session root is the home folder, where it is `.config/opencode/.wagents`. Project sessions keep everything inside `project/.wagents/`.
- Do not create git worktrees by default; edit files directly. Isolation (worktree/branch) only when the user requests it, parallel writers share the repo, or an approved AFK plan declares it.
- Never save bot/session artifacts to Downloads or other user folders. All incoming files go to `<WAGENTS-DIR>/inbox/` (single copy, no duplicates). Heartbeat JSON alerts live separately under `schedules/inbox/`.
- Always use Brave, not Chrome or any other browser, except when explicitly told otherwise.

- Personal info (CV, portfolio, profile facts): sources and lookup order live in `instructions/deliverables-and-releases.md`.
- Fast-moving facts (spec versions, releases, survey stats, tool limits, prices, law dates/thresholds) are never memorized in agent files or AGENTS.md. Fetch at runtime (context7, built-in `websearch`/`webfetch`, official docs), pin version + accessed date in output.
- Hallucination guard (mandatory): never invent APIs, functions, packages, paths, flags, citations, or results. Before using an API not already evidenced in this repo, fetch its exact signature for the pinned version (selective lookup only; familiar evidenced APIs need none). Before calling a project-internal symbol, read its definition and one caller. Verify every new package against the registry and lockfile before naming an install command; prefer stdlib/existing deps. Cite only sources opened this session, copying title/URL/date/quotes exactly, and confirm each source supports the exact claim. If lookup, registry, search, or execution cannot verify a claim, write `Unknown - unverified: X` and stop; a wrong claim is worse than an abstention, never substitute a plausible alternative. On pushback, re-check the evidence before changing an answer. For consequential claims (new external APIs, production-impacting paths, migrations, credentials handling, legal/compliance or user-facing factual claims), an independent verifier blind to the draft rationale re-checks a bundled set of related claims at once against source. Self-review in the same context is never a gate.
- NEVER remove, rewrite, or "clean up" code the user added themselves unless they explicitly tell you to. If their code conflicts with a requested behavior, stop and ask first instead of silently changing it.
- NEVER use em dashes (—) in any report text, thesis text, or other text meant to be copy/pasted into a report — use commas, colons, parentheses, or hyphens (-) instead. Em dashes are fine in casual chat outputs to the user.
- Verify after every prompt: when you edit files for a prompt, verify before you report done: re-read the diffs/changed files and run relevant validation (tests, checks, reference/link sweep, parity where it applies). Evidence first, claims second; say plainly what you did not verify.
- Read instructions first: at the start of every task, read the applicable AGENTS.md (repo AGENTS.md + global live AGENTS.md) and your own agent file (agents/<your-name>.md; main agents use their [WAgent] file) before acting. Subagents: your agent file is your lane instructions, AGENTS.md rules still bind you. If they conflict: project AGENTS.md > global AGENTS.md > agent file.
**Never say a capability is unavailable before checking here.** Task names Airtable, a hidden skill, a browser, a diagram, a document, or an on-demand server: activate it this turn (hidden skill: read `skills-catalog.md`, load by exact ID; server: `mcp-toggle.ps1 connect <name>`). Never substitute a weaker tool or a guess.

### Task-size, parallelism, and review policy (single source)

Task size decides the required process. When in doubt, take the heavier path; the ratchet is one-way, hidden complexity discovered mid-task upgrades the class, never downgrades.

| Class | Required process |
|---|---|
| Trivial | One-line fixes, renames, single-value config changes with clear intent: inspect, change, focused verification, report. No brainstorm, no plan document. |
| Spike | Feasibility question whose output is an answer, not kept code: explore enough to frame a probe, present question and probe plan, get approval, investigate, report a recommendation. Anything built is throwaway. |
| Bounded | Well-scoped change to an existing flow in this repo (new flag, small endpoint, one-file fix): brief context check, short design in chat, approval, implement (TDD applies, no plan document). |
| Architectural / high-risk | New projects or subsystems, interface changes others depend on, big decisions: research, brainstorm/grill, written spec, plan, approval, implement, review, verify. |

Parallelism: read-only research and review fan-out is unrestricted. Parallel writers that commit run only in isolated worktrees (disjoint files are necessary but not sufficient; one checkout has one git index). Non-committing parallel editors require disjoint files with Build-owned integration. When in doubt, sequential. (For 6+ tasks in one user message, the Build fan-out rule still asks Inline vs Parallel first.)

Review tiers. (1) Per task: focused deterministic checks covering the changed code (targeted tests; typecheck/lint on the touched scope where tooling supports it). (2) At integration/finish (frontier fan-in, before merge or completion claim): full deterministic gates (full suite, typecheck, lint, build) via `wagents-verify`. (3) LLM review: mandatory on high-risk triggers (auth or security-sensitive changes, data-loss risk, secrets handling, diffs over ~10 files); sampled otherwise; broad whole-branch review at the end of Architectural/AFK runs. Sampling rule (owner: Build): sample at least 1 routine task per AFK run, else about 1 in 5 routine supervised diffs; prefer the largest; record the sampled task in the ledger/report; if a sample finds a Critical/Important pattern, expand to neighbouring tasks. Record each sample outcome (Critical/Important found or clean) in the ledger and review the hit rate at finish. Focused is not full: a tier is never invoked early or skipped at its trigger point.

### MCP tiers

Always on (three, no wake step): `context7` current docs, `mermaid-chart` workflow/flow/sequence diagrams, `browse` signed-in Brave sessions and login or 2FA handoffs (local, one small process). Web search = built-in `websearch` tool only (OpenChamber-configured provider (exa; EXA_API_KEY in environment.json)); never an MCP search server. Memory = `tools.memory` (opencode-mem) + `openchamber_memory`; never a memory MCP server.

On demand (disabled at rest; connect before use, disconnect after):
- Remote: `airtable` faculty dashboard (retired `airtable-faculty` skill 2026-11-30; `manage_automation_sections` manages Automations panel sections and assignments, never hand-edit base metadata), `vgpu` WebGPU docs and verified examples (2 tools; wake for WebGPU tasks).
- Local: `playwright` deterministic flows/QA, `scrapling` anti-bot pages, `iris` Brave screenshots, `excalidraw` whiteboard/sketch diagrams, `sculta` headless 3D modeling for agents (3d-modeler lane), `lattedit-app` LaTeX editor bridge (app open + Coding agents on), `wordcraft`/`gridcraft`/`deckcraft`/`pdfcraft` ArtCraft office (`C:\Program Files\<App>\<app>-cli.exe mcp`; Word/Deck/Pdf confined to `Documents\ArtCraft\Agents\<App>`, Pdf `--compact --root`; Grid 0.20.0 has no root flags, copy discipline; Launcher AI-agents switch instead drives the open window in its agent folders).

Use `powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\eminha\.config\opencode\scripts\mcp-toggle.ps1 <connect|status|disconnect|list> <name>`.

A connect failure is reported with its exact error; fall back only when an always-on tool genuinely covers the task.

Explicit wake only (user says `use <name> mcp`; then disable unless the user says `keep <name> on`):
`shadcn`, `github`, `figma`, `sentry`, `huggingface`, `markitdown`, `canva`, `rea`, `vercel` (deployments, env, domains, logs), `strix` (Strix pentest setup; OAuth, sign in with `opencode mcp auth strix`).

OpenChamber tools (all 12; need OpenChamber + external plugin; use before workarounds):
- Secrets: `openchamber_secret` (`secret.run`/`secret.request`); never ask in chat or store in a file.
- Visuals: `openchamber_render` (`render.page` html/ui) for mockups/drawings; `openui-lang` blocks for tables/charts/flows, never render for data.
- Web: `openchamber_web` (`browser.*`) and always-on `browse`; `iris` screenshots, `playwright` flows. Hand logins/2FA/captchas/payments to the user.
- Memory, notes, notify, limits, sessions: `openchamber_memory`, `openchamber_knowledge`, `openchamber_notify`, `openchamber_actions`, `openchamber_terminal`, `openchamber_schedule`, `openchamber_usage` (quote `fetchedAt`, unit, window; never guess), `openchamber`.
- `openchamber_render`/`openchamber_secret`/`openchamber_image` are direct tools, never inside `execute`; image off until a live paid model is chosen. On failure report the exact error and tool name; never substitute a weaker guess.

- Astryx (Meta design system) NOT adopted: public beta (v0.7.x), React 19 + weekly breaking minors; Hallmark + shadcn stack covers the need. Revisit at 1.0 or for an explicit Astryx project only.

### Domain map (activate only your lane)

| Lane | MCPs | Hidden skills to invoke by ID |
|---|---|---|
| Design and frontend | always-on `browse`; wake-on-demand `vgpu`; local `playwright`, `iris`, `excalidraw`; explicit `shadcn`, `figma` | `web-designer`/`frontend-engineer`, `3d-modeler`, `video-creator`; skills in `skills-catalog.md` |
| Documents and office | wake-on-demand `wordcraft`, `gridcraft`, `deckcraft`, `pdfcraft` (ArtCraft office, local); explicit `markitdown`, `canva` | `docx`, `xlsx`, `pptx`, `pdf` visible; rest in `skills-catalog.md` |
| Research and web | always-on `browse`; local `scrapling`, `playwright`; explicit `figma` | see `skills-catalog.md` (Web and research group) |
| Security | always-on `browse`; local `scrapling`; wake-only `strix` (cybersec only) | `security-audit`, `security-ml`, `strix-pentest-setup` (hidden, by ID) |
| ML and data | explicit `huggingface` | `mlops-engineer`, `data-analyst`; skills in `skills-catalog.md` (ML and data group) |
| Ops and deploy | wake-only `vercel` | see `skills-catalog.md` (Ops and deploy group) |
| Media | none | see `skills-catalog.md` (Media group) |
| Architecture and review | none | `base-architecture-blueprint` visible; `security-audit` on demand |

Rules:
- One task, one lane. Do not wake unrelated servers or load unrelated skills.
- Hidden skills are not gone. OpenCode advertises only ID, name and description, and loads the body with the `skill` tool on selection; a hidden skill is registered but not advertised. When a task might match one, read `C:\Users\eminha\.config\opencode\skills-catalog.md` for the full ID and one-line purpose of all skills, then load by exact ID (or mention `@skill-id`). The grouped index below lists the groups only; the IDs live in the catalog.
- If a skill or server is missing from this index, read `C:\Users\eminha\.config\opencode\skills-catalog.md` or run `mcp-toggle.ps1 list`; do not guess.
- OpenChamber extensions (Memory Graph, Resource Monitor, Excalidraw) are UI; they never replace the tools above. Docker panel and MCP Console are not installed; use `scripts/mcp-toggle.ps1` and the CLI for MCP inspection.

### Hidden skill index (invoke by exact ID)

The full index lives in `skills-catalog.md` next to this file: all 117 skills, grouped, with a one-line purpose each. When a task may match a hidden skill, read that index first, then load by exact ID (or mention `@skill-id`). Groups: Documents and office, Design taste, UI and UX, Design misc, Security, ML and data, Web and research, Ops and deploy, Media, WAgents workflow, plus the `wagents-*` workflow core.

## Toolbox notes

Short pointer index (full detail lives in the lane guides and skills named):
- Source: `read`/`glob`/`grep` + shell ripgrep. Memory: `tools.memory` (opencode-mem plugin) + `openchamber_memory` tool.
- Browser: `browse` signed-in Brave only; `playwright` deterministic flows, never for screenshots; `iris` screenshots.
- Scraping: `scrapling` `make_request` first, escalate `fetch`/`stealthy_fetch`, narrow with `css_selector`.
- Diagrams: `mermaid-chart` workflow/flow/sequence; `excalidraw` all other; `drawio` skill for .drawio files. Never mix.
- Antigravity and VS Code load the WAgents mirror at `~/.gemini/config/`; Gemini 4 Hydrogen is the available tier on Plus.
- Memory Graph UI visualizes opencode-mem; agents use `tools.memory` (search/list/profile); semantic recall via `openchamber_memory`. Limits: `tools.openchamber_usage` when exposed (quote `fetchedAt`, unit, window, reset); else ask user to read Settings > Usage; never guess limits/resets/trends. App series: wake `vercel` observability (`get_observability_schema` first) or `data-duckdb-query`; recurring checks via automation tools, never sleep loops.

- Stremio server: start/stop commands and rules live in `instructions/stremio-server.md`; read it on Stremio server requests.

- Telegram integration removed 2026-12-12 by owner decision (bot, sender, autostart all deleted). No Telegram channel exists; do not recreate it without explicit owner instruction.
