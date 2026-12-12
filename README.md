<div align="center">

<img src="pictures/logo.png" alt="WAgents" width="200"/>

# WAgents

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Sponsor](https://img.shields.io/badge/sponsor-GitHub%20Sponsors-pink.svg)](https://github.com/sponsors/ehadziabdic)
[![Coffee](https://img.shields.io/badge/buy%20me%20a-coffee-FFDD00.svg)](https://buymeacoffee.com/ehadziabdic)
![Windows](https://img.shields.io/badge/platform-Windows-lightgrey)
![PowerShell](https://img.shields.io/badge/shell-powershell-blue?logo=powershell&logoColor=white)
![Providers](https://img.shields.io/badge/host-OpenCode%20first-8A2BE2)

*One coordinator. Nineteen specialists. A hundred-plus skills on tap. Ideas in, verified work out.*

</div>

---

## What is this?

WAgents turns a fresh Windows machine into the exact AI coding setup it was
built on: the same agent team, the same skills, the same disciplined workflow,
setup once and identical every time you install it.

Clone it, run the installer, answer a few questions, and you are not starting
from a blank chat box anymore. You are starting with a team that knows how to
size a task, ask the right questions before building, delegate to the right
specialist, test as it goes, and show evidence before saying "done".

No secrets live in this repo. Everything personal is a placeholder here and
gets filled in locally during install. Works with whatever model you run:
nothing is pinned to one provider, because free models rotate and your setup
should not break when they do.

---

## How it works: the workflow

Every request goes through the same simple pipeline, scaled to its size:

```mermaid
flowchart TD
    A[You ask in plain words] --> B[Size the task]
    B -->|Trivial fix| G[Build with tests first]
    B -->|Bigger idea| C[Research + grill decisions with you]
    C --> D[Spec + plan] --> E{You approve?}
    E -->|No| C
    E -->|Yes| F[Execute: Supervised or AFK]
    F --> G
    G --> H[Verify + independent review]
    H --> I[Done, with evidence]
    I --> J[Finish + retro]
```

1. **You ask in plain words.** "Fix this bug", "add a settings page",
   "make a promo video", "analyze this dataset".
2. **The coordinator sizes the task first.** Trivial fix? It just does it,
   no ceremony. Bigger idea? It researches how others solved it, asks you
   the decisions that matter, then writes a short spec and a plan.
   Nothing gets built before you approve the plan.
3. **You pick how it runs.** Supervised (step by step with you) or AFK
   (unattended from the approved plan, with a task cap and a progress
   ledger that survives context resets).
4. **Specialists do the heavy lifting.** The coordinator keeps one context
   and delegates only where it pays: bulky research, parallel independent
   workstreams, fresh-eyes verification. Never a committee for a one-line fix.
5. **Tests come first, evidence comes last.** Code is written test-first,
   checked on every task, fully gated before integration. Independent review
   is mandatory on risky changes and sampled on routine ones.
6. **Done means proven.** No claim without fresh evidence: tests actually
   run, APIs actually checked, sources actually opened. If a claim cannot
   be verified, the honest answer is "Unknown", never an invented one.
7. **Finish and learn.** Human QA stays separate from the agent's own
   verification, and a short retro feeds lessons back into the setup.

Small tasks stay fast. Big tasks stay safe. The ceremony always matches
the size of the job.

---

## The stack

### The team: 3 coordinators + 19 specialists

Two everyday modes and one private extra:

- **Build** (default): the coordinator that implements, delegates, integrates,
  and verifies.
- **Plan**: chat-only design and planning. Writes nothing, runs nothing,
  hands approved designs to Build as code snippets.
- **Unrestricted** (private edition, user-selected only): never auto-routed.

Specialists, grouped by job:

| Group | Lanes | What they do |
|---|---|---|
| Build and ship | backend-engineer, frontend-engineer, devops-engineer, database-engineer | APIs, interfaces, deploys, data stores |
| Design and media | web-designer, 3d-modeler, video-creator | Web design, 3D models by code, promo video |
| Data and AI | mlops-engineer, data-analyst | Models/LLM/RAG/pipelines; exploration, EDA, analysis |
| Quality and safety | code-reviewer, code-debugger, qa-engineer, performance-engineer, architecture-reviewer, security-engineer, cybersec, legal-attorney | Reviews, debugging, tests, profiling, security, legal checks on request |
| Knowledge | research-specialist, documentation-specialist | Evidence-backed research; docs, diagrams, presentations, office deliverables |

Reviewers are read-only. Implementers write only inside their lane.
Only Build may edit the global configuration itself.

### Skills: 116 on tap, 16 always visible

Skills are instruction packs the agents load only when a task needs them.
16 everyday skills are always advertised. The other 100 stay hidden until
their exact moment: design systems, document formats, ML/data packs,
DevOps advisors, video production, security audits, and more, all indexed
in `opencode/skills-catalog.md`.

| Tier | Count | Meaning |
|---|---|---|
| Always advertised | 16 | Everyday entry points, visible on every task |
| On demand by ID | 100 | Specialist packs, loaded only when a task needs them |

The workflow family (`wagents-*`) covers the whole lifecycle above:
brainstorm, grill the hard decisions, plan, execute supervised or AFK,
review, verify, finish, retro. Domain skills slot in per lane, so a
debugging session loads debugging method, not the entire library.

### Tools: 3 always on, the rest on demand

24 tool servers (MCPs) are defined. Only three run all the time:

| Tier | Tools | Purpose |
|---|---|---|
| Always on | context7, browse, mermaid-chart | Current docs fetched fresh, live browser access, diagrams |
| Wake on demand | shadcn, playwright, iris, scrapling, excalidraw, github, figma, sentry, airtable, huggingface, markitdown, canva, rea, vercel, strix, vgpu, lattedit-app, wordcraft, gridcraft, deckcraft, pdfcraft | Components, automation, screenshots, cloud and dev services, office apps, security scans |

Everything else wakes only when a task needs it, so startup stays fast and
the tool list stays small. One command toggles any of them per session.

Web search is a built-in tool (Exa provider), not another server to babysit.

### Plugins and panels

| Plugin / panel | What it gives you |
|---|---|
| Persistent memory (opencode-mem) | Local semantic memory with auto-capture, search, and a generated profile, visualized in the Memory Graph panel |
| OpenChamber memory | Curated notes that persist across sessions |
| OpenChamber plugin | Secrets on a private card (keys never typed into chat or files), usage limits, scheduler, terminal and browser panels, project knowledge |
| Free-model bridge | Community plugin for free-tier model access |
| Panels | Memory Graph, Resource Monitor, and Excalidraw, next to your sessions |

---

## Safety, kept simple

- Secret files (`.env`, auth files, SSH keys) are hard-denied in every lane,
  enforced as policies that auto-accept cannot reopen.
- Force-push variants are blocked by policy. Pushes happen only when you
  say so in the current task.
- Reviewers and researchers cannot write files. Only the coordinator lane
  edits global config.
- The public edition warns before enabling the friction-free permission
  base and asks for explicit consent. No credentials exist in this repo:
  placeholders only, filled locally at install.
- Every push is gated in CI: installer tests, static checks (frontmatter
  validity, catalogue coverage, size budgets, parity), syntax checks, and
  the release gate. A measured benchmark baseline lives in
  `docs/benchmark/` so performance claims are numbers, not vibes.

Honest limits, stated plainly: shell commands can bypass read-tool denies
(this is a trusted single-machine setup, not a sandbox), and the benchmark
is a labeled n=3 baseline on one free model, not a lab study.

---

## Get started

You need Windows, PowerShell, Node, and OpenCode installed once
(see [OpenCode docs](https://opencode.ai/docs/)).

```powershell
git clone https://github.com/ehadziabdic/WAgents.git
cd WAgents\setup
npm install
node setup-tui.mjs
```

The installer detects any existing setup, asks which tool servers to enable,
wires your secrets through its private store (never into git), and finishes
with a verification pass. `install.ps1` in the repo root is only a small
prerequisites helper; the setup TUI is the one installer.

Day to day: open OpenCode, talk normally. Small asks stay small. Big asks
get research, decisions with you, a plan, your approval, then execution.

---

## Repository layout

- `opencode/agents/` - the team: coordinators and specialists
- `opencode/skills/` - 116 skills (16 advertised, 100 on demand)
- `opencode/commands/` - seven thin slash-command wrappers over workflow skills
- `opencode/scripts/` - smoke test, PC command surface, tool toggles
- `opencode/skills-catalog.md` - every skill by ID, advertised vs hidden
- `setup/` - the installer (steps 00-10), manifest, and test suites
- `docs/benchmark/` - reproducible benchmark probe and results
- `scripts/verify-release.ps1` - the public release gate
- `.github/workflows/verify.yml` - CI: setup tests + static checks + release gate

Start with `AGENTS.md` for the full routing rules, or `opencode/README.md`
for the complete technical inventory.

---

*Built and hardened over six evaluation passes and a lane restructure.
Clone it, make it yours, and let the team earn its keep.*
