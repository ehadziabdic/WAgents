# WAgents — Project Agent Instructions

This file was created by `wagents init`. It gives agents working in this repo the
wagents operating model while keeping all project-specific rules here, next to the
code they govern. Project instructions extend, and override, the global wagents setup.

## Global routing reference

| Route to | For |
|---|---|
| `[WAgent] Build` (default main) | intent, architecture, routing, integration, validation |
| `[WAgent] Plan` (planning) | chat-only design, specs, plans; never writes or runs code, code answers come back as snippets |
| `cv-maintainer` | portfolio/CV sync, render, Desktop copies, Drive upload |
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

- Feature workflow (global): research first (how others did it, real sources/images, options), write a PLAN, review and tailor it, then implement. Never skip research or the plan. For new features, projects or big decisions, invoke `wagents-grill` with `think-brainstorm` after research and fold its ledger into the plan. Spine: parallel current-state + research subagents, gap list, separate backend/frontend plans where relevant, independent plan validation, implementation from the validated plan, QA for function and design, verify and push.

- File naming (global): the `00_` to `99_` prefix applies **only to scientific, research, data-science and ML projects** (one-time-use independent scripts in phase/load order: `00_bootstrap.py`, `10_capture.py`, `00_project_brief.md`). Normal app and comp-sci projects (files import and depend on each other, a rename breaks callers) use standard descriptive names with no prefix (`train.py`, `auth_service.ts`, `migrate_users.sql`). The number means phase/order, never importance. `README.md`, `LICENSE`, `.gitignore`, `requirements.txt` and build files are exempt both ways; directories stay unnumbered. Take the next free number, never renumber without updating every reference, never rename user code unasked. Mixed projects: numbered scripts in their own folder, app code standard.

- You have permission to edit your AGENT.md files and all other instructions files on your disposal and edit and add other subagents/agents as needed. You have permission to edit your own code and scripts, and to run any shell commands or scripts in this repo. You have permission to use any tools available in the environment (Python, Node.js, shell, etc.) without asking for approval.
- Never `git push` or `git commit` unless the user explicitly told you to in the current task.
- Always delete implementation plans (wagents/superpowers plans) automatically when the whole plan is finished, no need to ask.
- Release workflow: when the user confirms something new is good, append it to `.config/opencode/.wagents/docs/push-ready.md` (date + what + where). It stays out of the private repo until push day. When the user says push, apply every open push-ready item to the private repo first, then push, then clear the file.
- Reminders hygiene: remove items from `.config/opencode/.wagents/docs/reminders.md` once they are done, no need to ask. Done means gone.
- Always use `<WAGENTS-DIR>` for all wagents/superpowers documentation (specs `docs/specs/`, plans `docs/plans/`, reminders `docs/`). `<WAGENTS-DIR>` = `./.wagents` under the session root, except when the session root is the home folder, where it is `.config/opencode/.wagents`. Project sessions keep everything inside `project/.wagents/`.
- Never create git worktrees — edit files directly in the working directory.
- Never save bot/session artifacts to Downloads or other user folders. All incoming files go to `<WAGENTS-DIR>/inbox/` (single copy, no duplicates). Heartbeat JSON alerts live separately under `schedules/inbox/`.
- Always use Brave, not Chrome or any other browser, except when explicitly told otherwise.
- Telegram notify: on "notify me" with no custom text, send exactly:
  Task done!
  http://<your-tailscale-ip>:49314/
  Via `C:\Users\eminha\.config\opencode\scripts\tg-send.ps1 -Text "<message>"` (reads `scripts/.telegram.env` itself, no bot daemon needed; never print/edit that file; under 4000 chars; `-File "<path>"` attaches a document).

- PC autostart: Telegram bot is ON at login (`plugins/pc-daemons-autostart.js` spawns `scripts/telegram-pc-bot.py` when `scripts/.autostart.json` has `telegramBot: true`); Hermes/OmniRoute stay parked in `scripts\parked-startup`. Control: `autostart-control.ps1 -Enable -TelegramOnly` / `-Disable -TelegramOnly`, inspect `-Status`; plain `-Enable` also restores Hermes/OmniRoute; OpenChamber untouched.

- Telegram CV trigger: "update my cv/portfolio" (text or transcribed voice, any session incl. the Telegram target session) → delegate to `cv-maintainer` for the full sync; it ends with the Telegram delivery + publish question itself. A later "publish it" (same conversation) → Drive upload of Desktop `Full-EU.pdf` as `CV.pdf`, then text confirmation via `tg-send.ps1`.
- NEVER remove, rewrite, or "clean up" code the user added themselves unless they explicitly tell you to. If their code conflicts with a requested behavior, stop and ask first instead of silently changing it.
- NEVER use em dashes (—) in any report text, thesis text, or other text meant to be copy/pasted into a report — use commas, colons, parentheses, or hyphens (-) instead. Em dashes are fine in casual chat outputs to the user.
- Permissions: fully trusted setup. Every session (TUI, `opencode run`, Telegram, MCP runs) executes read/edit/shell/skill/subagent/webfetch/websearch/MCP tools without approval prompts. Blocked-access reports mean misconfiguration: check global `opencode.json` permissions and that `telegram-pc-bot.py` passes `--auto`. Never ask permission for covered commands.
**Never say a capability is unavailable before checking here.** Task names Airtable, a hidden skill, a browser, a diagram, a document, or an on-demand server: activate it this turn (hidden skill: read `skills-catalog.md`, load by exact ID; server: `mcp-toggle.ps1 connect <name>`). Never substitute a weaker tool or a guess.

### MCP tiers

Always on (five, no wake step): `context7` current docs, `tavily` web search, `mem0` cross-session memory, `mermaid-chart` workflow/flow/sequence diagrams, `browse` signed-in Brave sessions and login or 2FA handoffs (local, one small process).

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
| Design and frontend | always-on `browse`; wake-on-demand `vgpu`; local `playwright`, `iris`, `excalidraw`; explicit `21st`, `figma` | `taste-skill*`, `ui-ux-*`, `web-design-guidelines`, `dashboard-design`, `stageshow`, `kubai-icons`, `drawio`, `react-best-practices`, `vgpu`, `vgpu-agent-flow`, `visual-explainer` |
| Documents and office | wake-on-demand `wordcraft`, `gridcraft`, `deckcraft`, `pdfcraft` (ArtCraft office, local); explicit `markitdown`, `canva` | `document-skills-*`, `documentation-writer` |
| Research and web | always-on `browse`; local `scrapling`, `playwright`; explicit `figma` | `microsoft-docs`, `scrapling-official`, `figma`, `reverse-engineer-anything`, `sentry`, `sentry-debug-issue`, `gh-fix-ci` |
| Security | always-on `browse`; local `scrapling`; wake-only `strix` (cybersec only) | `security-audit`, `security-review`, `ml-security`, `strix-pentest-setup` |
| ML and data | explicit `huggingface` | `llm-*`, `ml-*`, `model-*`, `data-*`, `feature-*`, `trl-training`, `huggingface-trackio`, `duckdb-query`, `python-testing-patterns` |
| Ops and deploy | wake-only `vercel` | `devops-*`, `deploy-to-vercel`, `vercel-optimize` |
| Media | none | `brag`, `media-use`, `hyperframes-*` |
| Architecture and review | none | `base-architecture-blueprint` is visible; `security-review` on demand |

Rules:
- One task, one lane. Do not wake unrelated servers or load unrelated skills.
- Hidden skills are not gone. OpenCode advertises only ID, name and description, and loads the body with the `skill` tool on selection; a hidden skill is registered but not advertised. When a task might match one, read `C:\Users\eminha\.config\opencode\skills-catalog.md` for the full ID and one-line purpose of all skills, then load by exact ID (or mention `@skill-id`). The grouped index below is the fast path.
- If a skill or server is missing from this index, read `C:\Users\eminha\.config\opencode\skills-catalog.md` or run `mcp-toggle.ps1 list`; do not guess.
- OpenChamber extensions (Memory Graph, Resource Monitor, Excalidraw) are UI; they never replace the tools above. Docker panel and MCP Console are not installed; use `scripts/mcp-toggle.ps1` and the CLI for MCP inspection.

### Hidden skill index (invoke by exact ID)

- Documents and office (16): `document-skills-*`, `documentation-writer`.
- Design taste (12): `taste-skill*`.
- UI and UX (7): `ui-ux-*`.
- Design misc (6): `dashboard-design`, `drawio`, `kubai-icons`, `react-best-practices`, `stageshow`, `web-design-guidelines`.
- Security (3): `ml-security`, `security-audit`, `security-review`.
- ML and data (31): `llm-*`, `ml-*`, `model-*`, `data-*`, `feature-*`, `trl-training`, `huggingface-trackio`, `duckdb-query`, `python-testing-patterns`.
- Web and research (8): `figma`, `gh-fix-ci`, `microsoft-docs`, `playwright`, `reverse-engineer-anything`, `scrapling-official`, `sentry`, `sentry-debug-issue`.
- Ops and deploy (15): `devops-*`, `deploy-to-vercel`, `vercel-optimize`.
- Media (11): `brag`, `media-use`, `hyperframes-*`.
- WAgents workflow (1): `wagents-grill` (hidden, popup rounds via `openchamber_render`, with `think-brainstorm`).
- Legacy workflow (14): `super-*`.
- Workflow helpers (13): `think-*` except `think-brainstorm`, hidden; invoke by exact ID.
- Strix (1): `strix-pentest-setup` (hidden, cybersec lane; stages a scan draft for the user to launch).

## Toolbox notes

- Source code: built-in `read`/`glob`/`grep` plus shell ripgrep. `mem0` + OpenChamber memory plugin cover cross-session memory; `codebase-memory` MCP was removed 2026-11-29.
- `browse` (0.0.16, Anomaly): real Brave with user logins/extensions, background tab groups, handoffs for login/2FA/captcha/payment (never solve them), per-session domain allowlists, redacted HAR/MP4. Signed-in tasks only.
- `scrapling`: `make_request` first, escalate to `fetch`/`stealthy_fetch` for JS or protected pages; narrow with `css_selector`.
- `playwright`: deterministic browser flows against fresh contexts; never use it just for a screenshot.
- `iris`: Brave-driven screenshots; the camera for plain page capture.
- Diagrams: `mermaid-chart` for workflow/flow/sequence graphs; `excalidraw` for every other diagram; `drawio` skill for file-based .drawio deliverables. Never mix.
- Antigravity CLI and VS Code extension are signed in and load the WAgents mirror at `~/.gemini/config/` (AGENTS.md, skills, agents, rules). The OpenCode `opencode-agy` plugin is removed; Antigravity is driven directly, with Gemini 4 Hydrogen as the available tier on Plus.
- Memory Graph UI visualizes opencode-mem; agents use `tools.memory` (search/list/profile) and `mem0`. Limits: `tools.openchamber_usage` when exposed (quote `fetchedAt`, unit, window, reset); else ask user to read Settings > Usage; never guess limits/resets/trends. App series: wake `vercel` observability (`get_observability_schema` first) or `duckdb-query`; recurring checks via automation tools, never sleep loops.
- `Hex` dictation (optional, manual install), `opencode-mem` plugin + `mem0` + Memory Graph UI (cross-session memory), pinned PC commands (above), `scripts/tg-send.ps1` (Telegram rule above).
