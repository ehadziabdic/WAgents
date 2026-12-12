# Deliverables, naming, and release bookkeeping

Detail moved here from AGENTS.md (Pass 5 narrow offload). AGENTS.md keeps the one-line trigger stubs and the safety tails; read this file when the stub fires.

## File naming (full rule)

File naming (global): the `00_` to `99_` prefix applies **only to scientific, research, data-science and ML projects** (one-time-use independent scripts in phase/load order: `00_bootstrap.py`, `10_capture.py`, `00_project_brief.md`). Normal app and comp-sci projects (files import and depend on each other, a rename breaks callers) use standard descriptive names with no prefix (`train.py`, `auth_service.ts`, `migrate_users.sql`). The number means phase/order, never importance. `README.md`, `LICENSE`, `.gitignore`, `requirements.txt` and build files are exempt both ways; directories stay unnumbered. Take the next free number, never renumber without updating every reference, never rename user code unasked. Mixed projects: numbered scripts in their own folder, app code standard.

## Documentation rule (full)

Documentation rule (mandatory): every written deliverable (docs, reports, Word/PDF/slides/spreadsheets) follows the `documentation-specialist` lane rules, including its Word structural procedure and templates folder (`templates/docx/`, primary aqua `#075E5D`). Main agents may write documentation themselves ONLY by those rules; the lane owns the rulebook, main agents follow it. When in doubt, route the deliverable to `documentation-specialist`. PDF deliverables go through the lane's LaTeX path: .tex from `templates/pdf/` (default aqua; Word templates stay in `templates/docx/`), compiled with lattedit editor bridge MCP `lattedit-app` (app open + Coding agents on; REST fallback when closed, no key/premium), PDF saved locally next to the .tex source.

## Stage map (full)

Stage map (soft defaults, scale by class): Research AFK (idea-driven subagents) -> Grill HITL (user decides) -> Spec HITL (alignment vs idea, prep for plan) -> Plan (drafting may run AFK, summary approved HITL) -> Execute (profile asked at Plan approval, switchable mid-flight on user prompt) -> Verify AFK (specialist audits + AutoQA) -> QA HITL loop back to Plan until passed -> Finish (AFK structuring/deep modules, HITL git decision) -> Retro optional HITL.

## Release workflow (full)

Release workflow: when the user confirms something new is good, append it to `.config/opencode/.wagents/docs/push-ready.md` (date + what + where). It stays out of the private repo until push day. When the user says push, apply every open push-ready item to the private repo first, then push, then clear the file.

## Personal info sources (full)

Personal info (CV, portfolio, profile facts): check `aboutme.md` first, then `personal-links.json` (LinkedIn, portfolio, GitHub, CV Drive folder, dashboard). Main agents answer from those links directly; there is no CV lane.
