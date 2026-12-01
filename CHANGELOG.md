# Changelog

## Unreleased

- 4 new specialists (17 total): `architecture-reviewer` (coupling,
  boundaries, API contracts, folder layout, ADRs, README review, read-only),
  `performance-engineer` (measured before/after: Web Vitals, latency,
  bundle, query cost), `database-engineer` (schema, migrations, indexing,
  EXPLAIN, N+1), `frontend-engineer` (ships UI from designer specs
  token-faithfully; files design gaps back before coding).
- `frontend-designer` now pairs with `frontend-engineer`: spec-first
  handoff, every design gap answered in writing, one default QA round.
- Observability lane folded into `devops-engineer`; data-engineering lane
  folded into `ml-engineer`; API-contract review folded into
  `architecture-reviewer`.
- `cybersec` (offensive, PentAGI, authorization-gated) vs
  `security-engineer` (defensive, review/scan only) boundary stated
  explicitly in both agents.

## 0.1.0 - initial public release

- 3 main agents (Ask, Build, Hacker) + 10 specialists with enforced
  delegation rules.
- 190+ skills incl. the `think-*` workflow family, 78-skill offensive
  library (Hacker only), taste/UI, office formats, LLM/ML/DevOps packs.
- Telegram remote: 13 commands, free text and voice run in chat,
  screenshots, files both ways, Drive uploads, heartbeat alerts.
- Training watchers: SSO-aware JupyterHub poller, retention sweep.
- 10-server MCP catalog, zero secrets in git, 9-stage installer,
  agent setup prompt, harness portability notes.
