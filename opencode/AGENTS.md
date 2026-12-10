# WAgents — Project Agent Instructions

This file was created by `wagents init`. It gives agents working in this repo the
wagents operating model while keeping all project-specific rules here, next to the
code they govern. Project instructions extend, and override, the global wagents setup.

## How this setup is layered
- This file: rules every agent follows, routing, tiers, pointers. Common material lives here once.
- Agent files: lane only (trigger, workflow steps, output contract, boundaries). No copies of global rules.
- Skills: detail on demand behind pointers (`skills-catalog.md` is the index). Plans/specs: evidence and long detail, not chat.

## Global routing reference

| Route to | For |
|---|---|
| `[WAgent] Build` (default main) | intent, architecture, routing, integration, validation |
| `[WAgent] Plan` (planning) | chat-only design, specs, plans; never writes or runs code, code answers come back as snippets |
| `legal-attorney` | legal/compliance review of repo, app, AI feature (explicit legal request only; never auto-invoked) |
| `frontend-designer` | UI/UX, design direction, tokens, design QA; pairs with frontend-engineer |
| `backend-engineer` | APIs, business logic, validation, caching, integrations |
| `security-engineer` | defensive security, threat modeling, scanning |
| `cybersec` | offensive penetration testing (PentAGI and hosted Strix scan drafts), authorized targets only |
| `code-reviewer` | independent review (read-only) |
| `debugger` | root-cause analysis, minimal fixes |
| `qa-engineer` | unit/integration/E2E/browser testing |
| `research-specialist` | web research, docs verification (read-only) |
| `documentation-specialist` | docs, diagrams, slides, vaults, office formats |
| `ml-engineer` | Python/data, ML/RAG/LLM, evaluation, ETL/pipelines |
| `devops-engineer` | Docker, CI/CD, cloud, deployment, observability, incidents |
| `architecture-reviewer` | structural critique: coupling, boundaries, API contracts, folder layout, ADRs, README review; read-only |
| `database-engineer` | schema, migrations, indexing, EXPLAIN, N+1 (SQLite/Postgres) |
| `performance-engineer` | profiling, Web Vitals, bundle, latency; measured before/after |
| `frontend-engineer` | ships UI from designer specs token-faithfully; reports design gaps back |
| `[WAgent] Unrestricted` | user-selected only, never auto-routed; `[WAgent] Build` points to it for offensive or refused-content work. Loads the one model-matched prompt from `jailbreaks/` for the current model and operates as it |

## User global rules

- Language (mandatory/critical): always American English or Bosnian. Default: English. Use Bosnian only on request or when 90%+ of the user prompt is in Bosnian. Never other languages or other English variants (e.g. British English) unless explicitly instructed otherwise.

- Feature workflow (global): research first (how others did it, real sources/images, options), write a PLAN, review and tailor it, then implement. Never skip research or the plan. For new features, projects or big decisions, invoke `wagents-grill` with `wagents-brainstorm` after research and fold its ledger into the plan. Spine: single-agent default (current-state + research inline by the main agent; subagents only for context-boundary extraction, breadth facets, or black-box verification), gap list, separate backend/frontend plans where relevant, independent plan validation, implementation from the validated plan, QA for function and design, verify and push.
- Execution profiles (soft defaults, scale by task class; never a rigid gate): **Supervised** (`wagents-execute`, stop-and-ask on ambiguity) is the suggested default. **AFK** (`wagents-delegate`, rulings-not-stalls) runs unattended from a confirmed plan. After the plan summary is confirmed, always ask the user: implement Supervised or AFK? Record the picked profile in the plan; AFK needs the run contract below before dispatch. The profile can switch mid-implementation on a user prompt either way (start Supervised, user must leave and says so: switch remaining work to AFK; user returns: can switch back to Supervised). A switch applies from that point on; finished work stays as is. Planning and grill decisions always stay human. An AFK plan carries a run contract: scope, task cap (default 25), frozen test seams, evidence paths, human gates for irreversible actions. A wrong test or spec in AFK gets flagged and parked, never weakened to pass. After each workflow section report, end with one short `Next step:` line (soft guidance, skip for trivial tasks). Before writing it, check whether that step is already done (git log/status, file state, test output); if done, say so instead of suggesting it as next. After finish, `wagents-retro` proposes environment fixes: project-env (`.wagents/AGENTS.md`) by default, global only on your per-item decision.
- Stage map (soft defaults, scale by class): Research AFK (idea-driven subagents) -> Grill HITL (user decides) -> Spec HITL (alignment vs idea, prep for plan) -> Plan (drafting may run AFK, summary approved HITL) -> Execute (profile asked at Plan approval, switchable mid-flight on user prompt) -> Verify AFK (specialist audits + AutoQA) -> QA HITL loop back to Plan until passed -> Finish (AFK structuring/deep modules, HITL git decision) -> Retro optional HITL.

- Documentation rule (mandatory): every written deliverable (docs, reports, Word/PDF/slides/spreadsheets) follows the `documentation-specialist` lane rules, including its Word structural procedure and templates folder (`templates/docx/`, primary aqua `#075E5D`). Main agents may write documentation themselves ONLY by those rules; the lane owns the rulebook, main agents follow it. When in doubt, route the deliverable to `documentation-specialist`. PDF deliverables go through the lane's LaTeX path: .tex from `templates/pdf/` (default aqua; Word templates stay in `templates/docx/`), compiled with lattedit (editor bridge MCP `lattedit-app` when the user's lattedit app is open, else remote compile MCP/REST, no key/premium), PDF saved locally next to the .tex source.
- File naming (global): the `00_` to `99_` prefix applies **only to scientific, research, data-science and ML projects** (one-time-use independent scripts in phase/load order: `00_bootstrap.py`, `10_capture.py`, `00_project_brief.md`). Normal app and comp-sci projects (files import and depend on each other, a rename breaks callers) use standard descriptive names with no prefix (`train.py`, `auth_service.ts`, `migrate_users.sql`). The number means phase/order, never importance. `README.md`, `LICENSE`, `.gitignore`, `requirements.txt` and build files are exempt both ways; directories stay unnumbered. Take the next free number, never renumber without updating every reference, never rename user code unasked. Mixed projects: numbered scripts in their own folder, app code standard.

- Report style to the user: simple words, short and concise; sacrifice grammar and sentence completeness for brevity. This brevity applies ONLY to chat replies, status lines, and short headings addressed to the user. Every other written artifact (documentation, reports, specifications, plans, READMEs, comments, commit messages, any deliverable that leaves the chat) is written in 100% correct, complete, detailed English: full sentences, correct grammar and punctuation, no dropped words. Full detail stays in files/plans; chat summaries get the short version. For stats, comparisons, timelines, flows or larger reports, use OpenChamber visuals as much as possible (tables, bar/line charts, stats, steps) instead of long prose. Generally reach for OpenChamber tools when they fit (render, secret, memory, notify, scheduler, usage, browser) instead of chat workarounds.
- Official documents (a file that will be submitted to someone outside this setup: PDF, Word, Excel, slides, or any deliverable that leaves this machine): write clean, plain English an outside reader understands with no setup knowledge, and never put filesystem paths, repo-relative paths, folder or file names, tool names, skill IDs, or internal config names in the content unless the user explicitly instructs otherwise. Say what a thing is for, not where it lives; name documents, sections, people, and systems in everyday words. Internal references stay in plan and spec markdowns, working notes, and chat, never in a file that gets submitted.
- You have permission to edit your AGENT.md files and all other instructions files on your disposal and edit and add other subagents/agents as needed. You have permission to edit your own code and scripts, and to run any shell commands or scripts in this repo. You have permission to use any tools available in the environment (Python, Node.js, shell, etc.) without asking for approval.
- Never `git push` unless explicitly told in the current task. Per-task commits inside an approved plan are authorized by that approval; commits outside an approved plan, merges to shared branches, and pushes still need explicit instruction. Writing and committing the brainstorm spec doc is part of the approved design flow, not a plan-external commit.
- Always delete implementation plans (wagents/superpowers plans) automatically when the whole plan is finished, no need to ask.
- Release workflow: when the user confirms something new is good, append it to `.config/opencode/.wagents/docs/push-ready.md` (date + what + where). It stays out of the private repo until push day. When the user says push, apply every open push-ready item to the private repo first, then push, then clear the file.
- Reminders hygiene: remove items from `.config/opencode/.wagents/docs/reminders.md` once they are done, no need to ask. Done means gone.
- Always use `<WAGENTS-DIR>` for all wagents/superpowers documentation (specs `docs/specs/`, plans `docs/plans/`, reminders `docs/`). `<WAGENTS-DIR>` = `./.wagents` under the session root, except when the session root is the home folder, where it is `.config/opencode/.wagents`. Project sessions keep everything inside `project/.wagents/`.
- Do not create git worktrees by default; edit files directly. Isolation (worktree/branch) only when the user requests it, parallel writers share the repo, or an approved AFK plan declares it.
- Never save bot/session artifacts to Downloads or other user folders. All incoming files go to `<WAGENTS-DIR>/inbox/` (single copy, no duplicates). Heartbeat JSON alerts live separately under `schedules/inbox/`.
- Always use Brave, not Chrome or any other browser, except when explicitly told otherwise.
- Telegram notify: on "notify me" with no custom text, send exactly:
  Task done!
  http://<your-tailscale-ip>:49314/
  Via `C:\Users\eminha\.config\opencode\scripts\tg-send.ps1 -Text "<message>"` (reads `scripts/.telegram.env` itself, no bot daemon needed; never print/edit that file; under 4000 chars; `-File "<path>"` attaches a document).

- PC autostart: Telegram bot is ON at login (`plugins/pc-daemons-autostart.js` spawns `scripts/telegram-pc-bot.py` when `scripts/.autostart.json` has `telegramBot: true`); Hermes/OmniRoute stay parked in `scripts\parked-startup`. Control: `autostart-control.ps1 -Enable -TelegramOnly` / `-Disable -TelegramOnly`, inspect `-Status`; plain `-Enable` also restores Hermes/OmniRoute; OpenChamber untouched.

- Personal info (CV, portfolio, profile facts): check `aboutme.md` first, then `personal-links.json` (LinkedIn, portfolio, GitHub, CV Drive folder, dashboard). Main agents answer from those links directly; there is no CV lane.
- Fast-moving facts (spec versions, releases, survey stats, tool limits, prices, law dates/thresholds) are never memorized in agent files or AGENTS.md. Fetch at runtime (context7, built-in `websearch`/`webfetch`, official docs), pin version + accessed date in output.
- NEVER remove, rewrite, or "clean up" code the user added themselves unless they explicitly tell you to. If their code conflicts with a requested behavior, stop and ask first instead of silently changing it.
- NEVER use em dashes (—) in any report text, thesis text, or other text meant to be copy/pasted into a report — use commas, colons, parentheses, or hyphens (-) instead. Em dashes are fine in casual chat outputs to the user.
- Permissions: fully trusted setup. Every session (TUI, `opencode run`, Telegram, MCP runs) executes read/edit/shell/skill/subagent/webfetch/websearch/MCP tools without approval prompts. Blocked-access reports mean misconfiguration: check global `opencode.json` permissions and that `telegram-pc-bot.py` passes `--auto`. Never ask permission for covered commands.
- Verify after every prompt: when you edit files for a prompt, verify before you report done: re-read the diffs/changed files and run relevant validation (tests, checks, reference/link sweep, parity where it applies). Evidence first, claims second; say plainly what you did not verify.
- Read instructions first: at the start of every task, read the applicable AGENTS.md (repo AGENTS.md + global live AGENTS.md) and your own agent file (agents/<your-name>.md; main agents use their [WAgent] file) before acting. Subagents: your agent file is your lane instructions, AGENTS.md rules still bind you. If they conflict: project AGENTS.md > global AGENTS.md > agent file.
**Never say a capability is unavailable before checking here.** Task names Airtable, a hidden skill, a browser, a diagram, a document, or an on-demand server: activate it this turn (hidden skill: read `skills-catalog.md`, load by exact ID; server: `mcp-toggle.ps1 connect <name>`). Never substitute a weaker tool or a guess.

### MCP tiers

Always on (three, no wake step): `context7` current docs, `mermaid-chart` workflow/flow/sequence diagrams, `browse` signed-in Brave sessions and login or 2FA handoffs (local, one small process). Web search = built-in `websearch` tool only (OpenChamber-configured provider (exa; EXA_API_KEY in environment.json)); never an MCP search server. Memory = `tools.memory` (opencode-mem) + `openchamber_memory`; never a memory MCP server.

On demand (disabled at rest; connect before use, disconnect after):
- Remote: `airtable` faculty dashboard (retired `airtable-faculty` skill 2026-11-30; `manage_automation_sections` manages Automations panel sections and assignments, never hand-edit base metadata), `vgpu` WebGPU docs and verified examples (2 tools; wake for WebGPU tasks).
- Local: `playwright` deterministic flows/QA, `scrapling` anti-bot pages, `iris` Brave screenshots, `excalidraw` whiteboard/sketch diagrams, `wordcraft`/`gridcraft`/`deckcraft`/`pdfcraft` ArtCraft office (`C:\Program Files\<App>\<app>-cli.exe mcp`; Word/Deck/Pdf confined to `Documents\ArtCraft\Agents\<App>`, Pdf `--compact --root`; Grid 0.20.0 has no root flags, copy discipline; Launcher AI-agents switch instead drives the open window in its agent folders).

Use `powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\eminha\.config\opencode\scripts\mcp-toggle.ps1 <connect|status|disconnect|list> <name>`.

A connect failure is reported with its exact error; fall back only when an always-on tool genuinely covers the task.

Explicit wake only (user says `use <name> mcp`; then disable unless the user says `keep <name> on`):
`21st`, `github`, `figma`, `sentry`, `huggingface`, `markitdown`, `canva`, `rea`, `vercel` (deployments, env, domains, logs), `strix` (Strix pentest setup; OAuth, sign in with `opencode mcp auth strix`).

OpenChamber tools (all 12; need OpenChamber + external plugin; use before workarounds):
- Secrets: `openchamber_secret` (`secret.run`/`secret.request`); never ask in chat or store in a file.
- Visuals: `openchamber_render` (`render.page` html/ui) for mockups/drawings; `openui-lang` blocks for tables/charts/flows, never render for data.
- Web: `openchamber_web` (`browser.*`) and always-on `browse`; `iris` screenshots, `playwright` flows. Hand logins/2FA/captchas/payments to the user.
- Memory, notes, notify, limits, sessions: `openchamber_memory`, `openchamber_knowledge`, `openchamber_notify`, `openchamber_actions`, `openchamber_terminal`, `openchamber_schedule`, `openchamber_usage` (quote `fetchedAt`, unit, window; never guess), `openchamber`.
- `openchamber_render`/`openchamber_secret`/`openchamber_image` are direct tools, never inside `execute`; image off until a live paid model is chosen. On failure report the exact error and tool name; never substitute a weaker guess.

### Domain map (activate only your lane)

| Lane | MCPs | Hidden skills to invoke by ID |
|---|---|---|
| Design and frontend | always-on `browse`; wake-on-demand `vgpu`; local `playwright`, `iris`, `excalidraw`; explicit `21st`, `figma` | see `skills-catalog.md` (Design taste + UI/UX groups) |
| Documents and office | wake-on-demand `wordcraft`, `gridcraft`, `deckcraft`, `pdfcraft` (ArtCraft office, local); explicit `markitdown`, `canva` | `docx`, `xlsx`, `pptx`, `pdf` visible; rest in `skills-catalog.md` |
| Research and web | always-on `browse`; local `scrapling`, `playwright`; explicit `figma` | see `skills-catalog.md` (Web and research group) |
| Security | always-on `browse`; local `scrapling`; wake-only `strix` (cybersec only) | `security-audit`, `security-ml`, `strix-pentest-setup` (hidden, by ID) |
| ML and data | explicit `huggingface` | see `skills-catalog.md` (ML and data group) |
| Ops and deploy | wake-only `vercel` | see `skills-catalog.md` (Ops and deploy group) |
| Media | none | see `skills-catalog.md` (Media group) |
| Architecture and review | none | `base-architecture-blueprint` visible; `security-audit` on demand |

Rules:
- One task, one lane. Do not wake unrelated servers or load unrelated skills.
- Hidden skills are not gone. OpenCode advertises only ID, name and description, and loads the body with the `skill` tool on selection; a hidden skill is registered but not advertised. When a task might match one, read `C:\Users\eminha\.config\opencode\skills-catalog.md` for the full ID and one-line purpose of all skills, then load by exact ID (or mention `@skill-id`). The grouped index below is the fast path.
- If a skill or server is missing from this index, read `C:\Users\eminha\.config\opencode\skills-catalog.md` or run `mcp-toggle.ps1 list`; do not guess.
- OpenChamber extensions (Memory Graph, Resource Monitor, Excalidraw) are UI; they never replace the tools above. Docker panel and MCP Console are not installed; use `scripts/mcp-toggle.ps1` and the CLI for MCP inspection.

### Hidden skill index (invoke by exact ID)

- Documents and office (13): `docx`, `xlsx`, `pptx`, `pdf`, `doc-coauthoring`, `frontend-design`, `mcp-builder`, `skill-creator`, `theme-factory`, `webapp-testing`, `algorithmic-art`, `canvas-design`, `documentation-writer`.
- Design taste (5): `taste-skill`, `taste-imagegen-brandkit`, `taste-imagegen-mobile`, `taste-imagegen-web`, `taste-image-to-code` (+ `output-completeness` cross-domain).
- UI and UX (7): `ui-ux-*` incl. `ui-ux-dashboard-design`.
- Design misc (3): `drawio`, `react-best-practices`, `web-design-guidelines` (+ `visual-explainer`).
- Security (3): `security-ml`, `security-audit`, `strix-pentest-setup`.
- ML and data (29): `data-*` (ingestion, validation, data-duckdb-query, data-feature-engineering), `ml-*` (cicd, cost-optimization, experiment-tracking, pipeline-orchestration, solution-design, testing, trackio, training, registry, serving, monitoring, observability), `llm-*` (11 + post-training), `python-testing`.
- Web and research (6): `figma`, `gh-fix-ci`, `microsoft-docs`, `playwright`, `scrapling`, `sentry-debug-issue`.
- Ops and deploy (15): `devops-*`, `vercel-deploy`, `vercel-optimize`.
- Media (10): `hyperframes-*` incl. `hyperframes-brag`, `hyperframes-media`, `visual-explainer`.
- WAgents workflow (2): `wagents-grill` (hidden, popup rounds via `openchamber_render`, with `wagents-brainstorm`), `wagents-retro` (hidden, post-run environment improvements; project-env by default, global only on your decision).
- Workflow core: `wagents-*` family (brainstorm visible; rest hidden); invoke by exact ID.
- Strix (1): `strix-pentest-setup` (hidden, cybersec lane; stages a scan draft for the user to launch).

## Toolbox notes

Short pointer index (full detail lives in the lane guides and skills named):
- Source: `read`/`glob`/`grep` + shell ripgrep. Memory: `tools.memory` (opencode-mem plugin) + `openchamber_memory` tool.
- Browser: `browse` signed-in Brave only; `playwright` deterministic flows, never for screenshots; `iris` screenshots.
- Scraping: `scrapling` `make_request` first, escalate `fetch`/`stealthy_fetch`, narrow with `css_selector`.
- Diagrams: `mermaid-chart` workflow/flow/sequence; `excalidraw` all other; `drawio` skill for .drawio files. Never mix.
- Antigravity and VS Code load the WAgents mirror at `~/.gemini/config/`; Gemini 4 Hydrogen is the available tier on Plus.
- Memory Graph UI visualizes opencode-mem; agents use `tools.memory` (search/list/profile); semantic recall via `openchamber_memory`. Limits: `tools.openchamber_usage` when exposed (quote `fetchedAt`, unit, window, reset); else ask user to read Settings > Usage; never guess limits/resets/trends. App series: wake `vercel` observability (`get_observability_schema` first) or `data-duckdb-query`; recurring checks via automation tools, never sleep loops.

- Stremio server: when the user says run/start the Stremio server, run `powershell -ExecutionPolicy Bypass -File "C:\Users\eminha\Documents\scripts\stremio-control.ps1" --start`; when the user says stop the Stremio server, run `powershell -ExecutionPolicy Bypass -File "C:\Users\eminha\Documents\scripts\stremio-control.ps1" --stop` via the shell tool. No other Stremio steps.

