---
name: wagents-plan
description: Use when you have a spec or requirements for a multi-step task, before touching code
metadata:
  opencode/autoinvoke: false
---

# Writing Plans

## Overview

Write comprehensive implementation plans assuming the engineer has zero context for our codebase and questionable taste. Document everything they need to know: which files to touch for each task, code, testing, docs they might need to check, how to test it. Give them the whole plan as bite-sized tasks. DRY. YAGNI. TDD. Frequent commits.

Assume they are a skilled developer, but know almost nothing about our toolset or problem domain. Assume they don't know good test design very well.

**Announce at start:** "I'm using the wagents-plan skill to create the implementation plan."

**Context:** If working in an isolated worktree, it should have been created via the `wagents-isolate` skill at execution time.

**Save plans to:** `<WAGENTS-DIR>/docs/plans/YYYY-MM-DD-<feature-name>.md`
- (User preferences for plan location override this default)

## Scope Check

If the spec covers multiple independent subsystems, it should have been broken into sub-project specs during brainstorming. If it wasn't, suggest breaking this into separate plans — one per subsystem. Each plan should produce working, testable software on its own.

## File Structure

Before defining tasks, map out which files will be created or modified and what each one is responsible for. This is where decomposition decisions get locked in.

- Design units with clear boundaries and well-defined interfaces. Each file should have one clear responsibility.
- You reason best about code you can hold in context at once, and your edits are more reliable when files are focused. Prefer smaller, focused files over large ones that do too much.
- Files that change together should live together. Split by responsibility, not by technical layer.
- In existing codebases, follow established patterns. If the codebase uses large files, don't unilaterally restructure - but if a file you're modifying has grown unwieldy, including a split in the plan is reasonable.

This structure informs the task decomposition. Each task should produce self-contained changes that make sense independently.

## Task Right-Sizing

A task is the smallest unit that carries its own test cycle and is worth a
fresh reviewer's gate. When drawing task boundaries: fold setup,
configuration, scaffolding, and documentation steps into the task whose
deliverable needs them; split only where a reviewer could meaningfully
reject one task while approving its neighbor. Each task ends with an
independently testable deliverable.

## Bite-Sized Task Granularity

**Each step is one action (2-5 minutes):**
- "Write the failing test" - step
- "Run it to make sure it fails" - step
- "Implement the minimal code to make the test pass" - step
- "Run the tests and make sure they pass" - step
- "Commit" - step

## Plan Document Header

**Every plan MUST start with this header:**

```markdown
# [Feature Name] Implementation Plan

> **For agentic workers:** Use the execution profile named in the Execution Handoff (Supervised: `wagents-execute`; AFK: `wagents-delegate`). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** [One sentence describing what this builds]

**Architecture:** [2-3 sentences about approach]

**Tech Stack:** [Key technologies/libraries]

**Spec:** [path to the spec/design doc this plan implements — the plan
argues from the spec, so the spec travels with it; executors read both]

## Global Constraints

[The spec's project-wide requirements — version floors, dependency limits,
naming and copy rules, platform requirements — one line each, with exact
values copied verbatim from the spec. Every task's requirements implicitly
include this section.]

**AFK run contract (only when profile = AFK):** scope [tasks], task cap [25], frozen seams/tests [paths], evidence [paths], human gates [irreversible actions], rollback [discard path].

---
```

## Task Structure

````markdown
### Task N: [Component Name]

**Files:**
- Create: `exact/path/to/file.py`
- Modify: `exact/path/to/existing.py:123-145`
- Test: `tests/exact/path/to/test.py`

**Interfaces:**
- Consumes: [what this task uses from earlier tasks — exact signatures]
- Produces: [what later tasks rely on — exact function names, parameter
  and return types. A task's implementer sees only their own task; this
  block is how they learn the names and types neighboring tasks use.]

**Blocked by:** [task numbers this task depends on, or `none` - execution works the ready frontier: fan-out independent frontier tasks in parallel, fan-in at review/merge points]

- [ ] **Step 1: Write the failing test**

```python
def test_specific_behavior():
    result = function(input)
    assert result == expected
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/path/test.py::test_name -v`
Expected: FAIL with "function not defined"

- [ ] **Step 3: Write minimal implementation**

```python
def function(input):
    return expected
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/path/test.py::test_name -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tests/path/test.py src/path/file.py
git commit -m "feat: add specific feature"
```
````

## No Placeholders

Every step must contain the actual content an engineer needs. These are **plan failures** — never write them:
- "TBD", "TODO", "implement later", "fill in details"
- "Add appropriate error handling" / "add validation" / "handle edge cases"
- "Write tests for the above" (without actual test code)
- "Similar to Task N" (repeat the code — the engineer may be reading tasks out of order)
- Steps that describe what to do without showing how (code blocks required for code steps)
- References to types, functions, or methods not defined in any task

## Self-Review

After writing the complete plan, look at the spec with fresh eyes and check the plan against it. For Bounded/Spike plans this is a checklist you run yourself — not a subagent dispatch; Architectural plans add item 4 below.

**1. Spec coverage:** Skim each section/requirement in the spec. Can you point to a task that implements it? List any gaps.

**2. Placeholder scan:** Search your plan for red flags — any of the patterns from the "No Placeholders" section above. Fix them.

**3. Type consistency:** Do the types, method signatures, and property names you used in later tasks match what you defined in earlier tasks? A function called `clearLayers()` in Task 3 but `clearFullLayers()` in Task 7 is a bug.

**4. Independent validation (Architectural plans):** dispatch `architecture-reviewer` on the written plan before the Execution Handoff. Bounded/Spike plans use this self-review only.

If you find issues, fix them inline. No need to re-review for the self-check items — just fix and move on. Architectural validation findings (item 4) go back to `architecture-reviewer` for one re-validation before the handoff. If you find a spec requirement with no task, add the task.

## Specialist Assignment (merged from wagents-plan stub)

Map each task to the optimal specialist in its task brief: `frontend-designer` for UI, styles, interactions, accessibility; `backend-engineer` for endpoints, schemas, database, services; `security-engineer` for threat modeling and authz audits; `qa-engineer` for test suites and browser coverage; `[WAgent] Build` for component boundaries and cross-cutting concerns (handled directly).

## Execution Handoff

After saving the plan and the user confirms the summary, always ask the execution profile (one short question). Scale ceremony by task class; skip only for trivial tasks.
**Plan summary for approval:** 3-5 lines: goal, tasks and dependencies, frozen seams, main risks. The user approves the summary, not the whole document.
Drafting the plan itself may be delegated AFK to a subagent (`documentation-specialist` or `architecture-reviewer`); approval of the summary never is.

**"Plan complete and saved to `<WAGENTS-DIR>/docs/plans/<filename>.md`. Execution profile:**

**1. Supervised (default)** - execute in this session with `wagents-execute`, stop-and-ask on ambiguity, checkpoints for review (human approval + deterministic gates; LLM review per AGENTS review tiers)

**2. AFK (`wagents-delegate`)** - unattended execution from the confirmed plan: fresh implementer per task, controller rulings instead of stalls, frozen test seams

**Which profile?"**

**If AFK chosen:** the plan must carry an AFK run contract before dispatch (add it under Global Constraints): scope, task cap (default 25), frozen seams/tests, evidence paths, human gates for irreversible actions, rollback/kill line. No AFK without the contract. The profile can also switch mid-implementation on a user prompt (Supervised to AFK when the user must leave, AFK back to Supervised when the user returns); a switch applies to remaining tasks only.

**If Supervised chosen:**
- **REQUIRED SUB-SKILL:** Use `wagents-execute`
- Batch execution with checkpoints for review (human approval + deterministic gates; LLM review per AGENTS review tiers)

End the handoff message with one `Next step:` line naming the chosen profile and first task.
