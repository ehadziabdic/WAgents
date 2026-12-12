---
name: wagents-retro
description: Post-run retro that improves the agent environment (checks, hooks, standards) instead of the code. Project-env by default (.wagents/AGENTS.md), global only on explicit per-item user decision. Use after wagents-finish completes a run.
metadata:
  opencode/autoinvoke: false
---

# Retro (environment self-improvement)

After a run is finished, look at the session, not the code. Goal: the next run makes fewer mechanical mistakes. Advisory only: present candidates first, apply nothing silently.

## Steps

1. **Review the run.** List mechanical mistakes (repeated errors, missed checks, wrong commands, rediscovered facts) and judgement calls (design choices worth standardizing). Evidence: file, line, command, or log snippet. No evidence, no candidate.
2. **Draft candidates, split by scope:**
   - **Project-env (default):** `<WAGENTS-DIR>/AGENTS.md` at the project root (home-session exception: `.config/opencode/.wagents`), the project-diverted layer. If it does not exist and the first project item is approved, create it clean from the global AGENTS.md with a short header (diverted copy, date), then apply the item. Longer notes can go to `<WAGENTS-DIR>/docs/`.
   - **Global-env:** `~/.config/opencode/` (AGENTS.md, instructions, agents, skills). Only universal items proven in this run. Never the default.
3. **User decides per item:** project / global / drop. Show the exact diff lines for global items before applying. No global change without explicit approval of that item.
4. **Apply approved items only**, to the chosen scope. Mechanical mistakes become deterministic checks where possible (lint rule, hook, test, script, CI job); judgement calls become short written standards in the target file.
5. **Verify and report.** Read back changed files, run the relevant check if one was added, then report in simple short words. End with one `Next step:` line.

## Rules
- Small changes only. One retro pass never rewrites a whole AGENTS.md or skill.
- Global changes follow the normal path: edit live config first, verify, then sync repos. Retro never edits repos directly.
- If the same mistake already has a rule, the fix is enforcement (check, hook, test), not another prose copy.
- Skip the retro for trivial tasks. It is a soft default, not a gate.
