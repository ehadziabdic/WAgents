<div align="center">

<img src="pictures/logo.png" alt="WAgents" width="200"/>

# WAgents

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Sponsor](https://img.shields.io/badge/sponsor-GitHub%20Sponsors-pink.svg)](https://github.com/sponsors/ehadziabdic)
[![Coffee](https://img.shields.io/badge/buy%20me%20a-coffee-FFDD00.svg)](https://buymeacoffee.com/ehadziabdic)
![Windows](https://img.shields.io/badge/platform-Windows-lightgrey)
![PowerShell](https://img.shields.io/badge/shell-powershell-blue?logo=powershell&logoColor=white)
![Providers](https://img.shields.io/badge/host-OpenCode%20first-8A2BE2)
![Secrets](https://img.shields.io/badge/secrets-placeholders%20only-red.svg)

*OpenCode-first - Brave-only browser - placeholders only in git - single trusted machine*

</div>

---

## Table of contents

- [Why this repo](#why-this-repo)
- [What's inside](#whats-inside)
- [Quick start](#quick-start)
- [Using it day to day](#using-it-day-to-day)
- [Security model](#security-model)
- [Harness portability](#harness-portability)
- [Docs](#docs)
- [Repository structure](#repository-structure)

---

## Why this repo

A fresh Windows machine goes from zero to the exact setup this was
built on: same agents, same skills, agents working in your real Brave
browser with your logins, LaTeX compiled online, documents built from
real templates.

This public edition ships the complete agent pack, skills, scripts, and
configuration structure with placeholders instead of live credentials.
Real keys are never committed here. Fill the placeholder files locally
during install, or let the installer and OAuth flows create them. The
private edition keeps real values for multi-device sync; this repo
keeps the same layout without the secrets.

| | What you get |
|---|---|
| **3 main agents** | Build (implements, default), Plan (chat/plan only), Unrestricted (user-selected only, private edition) |
| **19 specialists** | 3d-modeler, architecture-reviewer, backend-engineer, code-debugger, code-reviewer, cybersec, data-analyst, database-engineer, devops-engineer, documentation-specialist, frontend-engineer, legal-attorney, mlops-engineer, performance-engineer, qa-engineer, research-specialist, security-engineer, video-creator, web-designer |
| **116 skills** | `wagents-*` workflow family, design (taste, ui-ux, hallmark, hairline), documents, LLM/ML/DevOps packs; 16 advertised, 100 hidden but loadable by ID |
| **MCP stack** | always-on: context7, browse, mermaid-chart, lattedit-app; wake-on-demand: shadcn, playwright, scrapling, iris, excalidraw, github, figma, sentry, airtable, huggingface, markitdown, canva, rea, vercel, strix, nordic office apps (wordcraft/gridcraft/deckcraft/pdfcraft), vgpu. Web search = built-in tool (Exa provider). Memory = opencode-mem + OpenChamber memory. |
| **Documents** | Word from `templates/docx/` (aqua `#075E5D` default, real styles/TOC/fields), PDF from `templates/pdf/` LaTeX compiled via lattedit (editor bridge or REST) |
| **Legal lane** | `legal-attorney` checks EU AI Act / GDPR / CRA / DSA on explicit request only, fetches law fresh every run |

---

## Quick start

1. Install OpenCode once (see [OpenCode docs](https://opencode.ai/docs/)).
2. Clone this repo and run the setup TUI from `setup/`:

```powershell
cd setup
npm install
node setup-tui.mjs
```

The TUI detects an existing install, lets you configure (public edition warns about the
allow-all permission policy and asks for explicit consent; secret-file denies are always added),
then runs the numbered steps: preflight, OpenCode install, OpenChamber install, config,
agents/skills, MCPs, secrets, offensive gate (private only), verify.

`install.ps1` is a slim prerequisites helper only (winget tools, firewall, Node deps,
Browse installer). It no longer copies configuration: the TUI is the sole config path.

---

## Using it day to day

- **Workflows**: research -> grill (decisions with you) -> spec -> plan -> execute
  (Supervised by default, or AFK unattended) -> verify -> QA -> finish -> retro.
  The 7 slash commands are thin wrappers over the matching `wagents-*` skills.
- **Design**: hallmark (greenfield builds, redesign/audit by name) + shadcn official MCP
  (component sourcing) + taste/ui-ux generation lanes + hairline pointer figures.
- **Documents**: every deliverable follows the documentation lane rules (real Word styles,
  TOC fields, captions; LaTeX compiled via lattedit and verified before handoff).
- **Web**: built-in `websearch` tool (Exa). No search MCP servers by design.
- **Memory**: `tools.memory` (opencode-mem) + `openchamber_memory`.

---

## Security model

Single trusted machine, friction-free by design, with hard deny rules where they cost nothing:

- Global permissions: allow-all base, then deny rules for secret files (`*.env`, `auth.json`,
  `.ssh`), global-config self-edits (except the Build lane), and force-push variants.
  Denies are enforced as `policies` too, so autoaccept cannot reopen them.
- Read-only lanes (Plan, reviewers, research, legal) carry frontmatter permission denies.
- Public installs see a warning + explicit opt-in for the allow-all base rule.
- Offensive capabilities (cybersec, strix, Unrestricted) install only in the private edition
  with explicit consent; the public tree contains no Unrestricted/jailbreak files.
- Secrets never live in this repo: placeholders only. Live machine secrets stay in gitignored
  local stores (DPAPI store, `.env` files, OpenChamber environment).

Known limits, stated honestly: shell execution bypasses read-tool denies (best-effort layer,
not a sandbox); pattern policies can be bypassed by scripts/aliases; private-edition credential
sync is file-copy based on the owner's own machines.

---

## Harness portability

Agents, skills, and commands are plain Markdown + JSONC. The same tree works across
OpenCode installs; machine-specific paths (plugin path, skills path, service generation)
are templated by the setup TUI at install time. MCP servers are wake-on-demand:
everything except context7/browse/mermaid-chart/lattedit-app starts disabled and is
enabled per session (`use <name> mcp`, or `scripts/mcp-toggle.ps1`).

---

## Docs

- `AGENTS.md` (root and `opencode/AGENTS.md`) - global instructions and routing (start here)
- `opencode/skills-catalog.md` - every skill by ID, advertised vs hidden
- `opencode/templates/docx/README.md` - Word templates (drop yours in this folder)
- `opencode/templates/pdf/README.md` - LaTeX templates + compile routes
- `setup/README.md` - installer steps and options
- `eval_feedbacks/` - external evaluation reports and hardening verdicts (private notes)

---

## Repository structure

- `opencode/agents/` - 3 main agents + 19 specialists + (private edition only) Unrestricted loader
- `opencode/skills/` - 116 skills (16 advertised, 100 hidden-by-ID)
- `opencode/commands/` - 7 thin slash-command wrappers over workflow skills
- `opencode/templates/docx/` + `opencode/templates/pdf/` - document templates
- `opencode/scripts/` - pinned PC command surface (`pc-commands.ps1`), Stremio control, Jupyter runner, smoke test
- `setup/` - setup TUI (steps 00-10), manifest, tests (smoke/manage/theme/integration + private)
- `scripts/verify-release.ps1` - public release gate (edition-aware since 2026-12-12)
- `.github/workflows/verify.yml` - public CI (setup tests + syntax + release gate)

The complete, private, ready-to-clone WAgents home setup: 3 main agents, 19 specialists,
116 skills, Brave browser lane, LaTeX pipeline, MCP stack, training watchers.
