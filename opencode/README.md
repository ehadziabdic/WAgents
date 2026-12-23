# OpenCode home setup (WAgents core)

Personal portable OpenCode configuration: agents, skills, MCP servers.
Secrets never live in tracked files: placeholders and `{env:...}` / `{file:...}`
references only (see Privacy below).

## Layout

- `AGENTS.md` — global agent instructions and routing table (start here)
- `aboutme.md` — user identity/links reference (PII, local only, never tracked)
- `agents/` — `[WAgents] Build` (Build, default), `[WAgent] Plan` (planning),
  20 specialists; `[WAgent] Unrestricted` is a main agent, user-selected only
  (private edition only; absent from the public tree)
- `skills/` — 117 skills: 16 advertised, 101 hidden but loadable by exact ID
  (see `skills-catalog.md`)
- `instructions/` — `wagents-global.md` (always loaded), `deliverables-and-releases.md`, `stremio-server.md`
- `commands/` — 7 thin slash wrappers over the `wagents-*` workflow skills
- `templates/docx/` — Word templates (drop custom `.dotx` files here; agents list this folder)
- `templates/pdf/` — LaTeX templates for PDF deliverables (default aqua; compile via latex.to CLI)
- `opencode.json` — the single config (JSONC): model providers, plugins, MCP servers
  (always-on + wake-on-demand), permission denies + policies, `default_agent`
- `opencode-mem.jsonc` — persistent memory (local Turso, keyless capture)
- `cli.json` — TUI-only preferences
- `service.json.example` — loopback service template (real `service.json` is generated
  locally by setup step 03 and never tracked)
- `.wagents/secrets/opencode-accounts.json` — private-edition account backup
  (gitignored in public installs)
- `scripts/` — `pc-commands.ps1` (pinned PC surface: stremio-*, health, training-status,
  docker-status), `stremio-control.ps1` (bundled `-Action Start|Stop` control), `jupyter-etf-run.py`, `smoke-test.ps1`,
  `resolve-jailbreak.ps1` + `jailbreak-model-map.json` (private edition only)
- `jailbreaks/` — separate git repo of model prompts, never mirrored here (ignored);
  `[WAgent] Unrestricted` loads exactly one model-matched file from it
- `schedules/` — heartbeat/watcher inbox files
- `.wagents/` — push-ready queue, reminders, evals (local working notes)

## Permissions model (2026-12-12)

Allow-all base for the Build lane on this trusted machine, with hard deny rules on top:
secret files (`*.env`, `auth.json`, `.ssh`), self-modification of global config
(all lanes except Build), read-only lanes (Plan, reviewers, research, legal) via
frontmatter permissions, and force-push variants via policies. Denials are intentional:
report them to the parent agent, never work around them via shell.

## Everyday commands

- `pc-commands.ps1 <verb>` — pinned PC surface: `stremio-start|stop|status`, `health`,
  `training-status`, `docker-status`
- `scripts\stremio-control.ps1 -Action Start|Stop` (from opencode/scripts) — Stremio server control (owner Documents copy accepts `--start|--stop` if installed; see AGENTS.md)
- `smoke-test.ps1` — live config health (agents, skills, MCPs, policies)
- `opencode mcp list` — MCP server states (wake group stays disabled until `use <name> mcp`)

## Privacy

`.wagents/` contents and `aboutme.md` are PII/secrets: never commit to a public repo,
never paste into logs or screenshots. Credential files in this repo are placeholders only.
