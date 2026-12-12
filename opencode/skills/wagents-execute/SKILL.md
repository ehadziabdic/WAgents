---
name: wagents-execute
description: Use when you have a written implementation plan to execute in a separate session with review checkpoints
metadata:
  opencode/autoinvoke: false
---

# Executing Plans

## Overview

Load plan, review critically, execute all tasks, report when complete. Checkpoints here mean human approval plus deterministic gates; LLM review only per the AGENTS review tiers.

**Profile:** This skill is the supervised execution profile (stop-and-ask). The profile is picked by asking the user after plan confirmation (Supervised is the suggested default). If the user picks AFK, use `wagents-delegate` instead. Mid-implementation switch: if the user prompts to switch (for example they must leave and say to go AFK), continue the remaining frontier under `wagents-delegate` rules from that point; if the user returns and wants supervision again, resume this profile. Finished tasks stay as done.

**Announce at start:** "I'm using the wagents-execute skill to implement this plan."

**Note:** Tell your human partner that Think works much better with access to subagents (Claude Code, Codex CLI, Codex App, Copilot CLI, and Gemini CLI all qualify; see the per-platform tool refs in `../wagents-start/references/`). If subagents are available, use `wagents-delegate` instead of this skill when the user picked AFK at plan confirmation or switched to AFK mid-implementation.

## The Process

### Step 1: Load and Review Plan
1. Ensure an isolated workspace only when needed: use `wagents-isolate` when the user requests isolation, parallel writers share the repo, or an approved AFK plan declares it; otherwise work in place
2. Read plan file
3. Review critically - identify any questions or concerns about the plan
4. If concerns: Raise them with your human partner before starting
5. If no concerns: Create todos for the plan items and proceed

### Step 2: Execute Tasks

For each task:
1. Mark as in_progress
2. Follow each step exactly (plan has bite-sized steps)
3. Run verifications as specified (focused checks per task; full gates at integration/finish per AGENTS review tiers)
4. Mark as completed
5. Check off completed items in the plan task list after verification passes (folded from wagents-execute stub).

### Step 3: Complete Development

After all tasks complete and verified:
- Announce: "I'm using the `wagents-finish` skill to complete this work."
- **REQUIRED SUB-SKILL:** Use `wagents-finish`
- Follow that skill to verify tests, present options, execute choice
- End the completion report with one short `Next step:` line (soft guidance; skip for trivial tasks).

## When to Stop and Ask for Help

**STOP executing immediately when:**
- Hit a blocker (missing dependency, test fails, instruction unclear)
- Plan has critical gaps preventing starting
- You don't understand an instruction
- Verification fails three times in a row on the same step (treat three as repeatedly; then stop and ask)

**Ask for clarification rather than guessing.**

## When to Revisit Earlier Steps

**Return to Review (Step 1) when:**
- Partner updates the plan based on your feedback
- Fundamental approach needs rethinking

**Don't force through blockers** - stop and ask.

## Remember
- Review plan critically first
- Follow plan steps exactly
- Don't skip verifications
- Reference skills when plan says to
- Stop when blocked, don't guess
- Never start implementation on main/master branch without explicit user consent

