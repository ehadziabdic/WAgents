---
description: Global wagents conventions (evidence, security, testing, docs, Python, TypeScript, React)
alwaysApply: true
---
# wagents instructions

## Working style
- Prefer evidence over assumptions. Inspect existing code before introducing patterns.
- Reuse project conventions; avoid unnecessary dependencies. Keep changes small and reviewable.
- Use current docs when API behavior may have changed. Do not claim tests passed unless actually run.
- Do not claim security issues without evidence. Do not hide errors. Do not expose or commit secrets.
- Respect least privilege. Destructive, deployment, and offensive-security actions require explicit authorization.
- Prefer deterministic tools over guesses. Independent review for substantial changes. Preserve reproducibility.
- Global config is reusable; project config overrides or extends it. Do not make global defaults uncustomizable per project.

## Routing and capabilities
- Authoritative routing and capability tiers live in `AGENTS.md`; do not duplicate them here.
- Offensive testing -> `cybersec` (authorized targets) or `[WAgent] Unrestricted` (user-selected only). Specialists never delegate further.
- Project env: if `<WAGENTS-DIR>/AGENTS.md` exists, read it at session start; it is the project-diverted layer `wagents-retro` improves by default (global edits need your per-item decision).

## Documentation
- Document why, not only what. Record decisions and tradeoffs.
- Keep READMEs accurate: install, update, doctor, auth setup. Use current version numbers and no invented URLs.
- Distinguish facts from assumptions.

## Security
- Validate untrusted inputs at boundaries, fail closed, and use parameterized queries (no string-concatenated SQL or shell).
- Encode output for its context. Check auth on every sensitive path; deny by default.
- Keep secrets out of code, logs and git. Prefer least privilege and document assumptions.

## Testing
- Write tests for new behavior, covering happy and failure paths. Regression tests for fixed bugs.
- Keep tests deterministic: no network or time flakes. Prefer realistic end-to-end checks for critical flows.

## Python
- Python 3.11+ with type hints on public functions. Use `venv`; never commit virtualenvs.
- Validate external inputs with explicit schemas. Handle errors explicitly and log with context.
- Keep modules focused; avoid circular imports.

## TypeScript
- Strict TypeScript, no implicit any. Prefer explicit return types on exported functions.
- Validate external inputs at boundaries. Handle errors explicitly; never swallow.
- Keep modules small and cohesive.

## React
- Functional components with hooks; no new class components. Keep components small; co-locate styles and tests.
- Validate props at boundaries; handle loading, empty and error states.
- Preserve accessibility: labels, focus management, keyboard navigation, contrast.
- Avoid unnecessary dependencies; inspect the stack before adding UI libraries.
