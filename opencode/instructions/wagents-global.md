---
description: Global coding conventions (evidence, small diffs, no secrets)
alwaysApply: true
---
# wagents - Copilot Instructions (Global)

- Prefer evidence over assumptions.
- Inspect existing code before introducing patterns.
- Reuse project conventions; avoid unnecessary dependencies.
- Keep changes small and reviewable.
- Use current docs when API behavior may have changed.
- Do not claim tests passed unless actually run.
- Do not claim security issues without evidence.
- Do not hide errors.
- Do not expose or commit secrets.
- Respect least privilege.
- Destructive, deployment, and offensive-security actions require explicit authorization.
- Prefer deterministic tools over guesses.
- Independent review for substantial changes.
- Preserve reproducibility.

## Routing

The authoritative routing table lives in `AGENTS.md` (Global routing reference). Use it directly; do not maintain a second copy here.

- Offensive testing -> `cybersec` for authorized targets, or `[WAgent] Unrestricted` for offensive or refused-content work (user-selected only).
- All agents may delegate only to the specialists listed in `AGENTS.md`; specialists never delegate further.

## Capability activation

All tools, skills, MCP servers and plugins are permitted. Before saying a capability is unavailable, check `AGENTS.md` (Capability activation) and activate it. Hidden skills load by exact ID through the Skill tool; on-demand MCPs connect with `scripts/mcp-toggle.ps1`.

## Global vs Project

- Global config is reusable. Project config overrides or extends it.
- Do not make global defaults uncustomizable per project.
