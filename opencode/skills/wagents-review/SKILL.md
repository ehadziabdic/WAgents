---
name: wagents-review
description: Use when completing tasks, implementing major features, or before merging to verify work meets requirements
metadata:
  opencode/autoinvoke: false
---

# Requesting Code Review

Dispatch a code reviewer subagent to catch issues before they cascade. The reviewer gets precisely crafted context for evaluation — never your session's history.

**Core principle:** Review early, review often.
Mechanism (merged from wagents-review stub): invoke the `code-reviewer` agent with fresh context. Focus: correctness (logic errors, off-by-one, races, edge cases), security (OWASP Top 10, injection, deserialization, credential leakage), architecture and clean code (single responsibility, coupling, naming), test coverage (failure paths tested, tests deterministic). Severity vocabulary stays Critical/Important/Minor (definitions and the blocking escalation rule live in the code-reviewer agent).

## When to Request Review

**Mandatory:**
- Before merge to main when the diff is high-risk: auth or security-sensitive code, data-loss or migration risk, secrets handling, or more than ~10 files changed

**Sampled (deterministic gates pass first, then LLM review on a sample):**
- AFK (`wagents-delegate`) task runs: review a sample of completed tasks, not every task
- Major features with routine risk profile: sample-based review plus full deterministic gates (tests, typecheck, lint, build)

**Optional but valuable:**
- When stuck (fresh perspective)
- Before refactoring (baseline check)
- After fixing complex bug

## How to Request

**1. Get git SHAs:**
```bash
BASE_SHA=$(git merge-base HEAD origin/main)  # task reviews: the SHA recorded before dispatch; never HEAD~1 (truncates multi-commit work)
HEAD_SHA=$(git rev-parse HEAD)
```

**2. Dispatch code reviewer subagent:**

Dispatch the named `code-reviewer` agent (read-only lane), filling the template at [code-reviewer.md](code-reviewer.md) as the prompt body. Never a general-purpose subagent: that lane can edit the code under review.

**Placeholders:**
- `{DESCRIPTION}` - Brief summary of what you built
- `{PLAN_OR_REQUIREMENTS}` - What it should do
- `{BASE_SHA}` - Starting commit
- `{HEAD_SHA}` - Ending commit

**Default-wording sweep:** when the diff changes a default, profile, or routing rule, tell the reviewer to grep ecommended|default|always near the changed terms and read every hit. Stale wording next to a changed rule is an Important finding.
**3. Act on feedback:**
- Fix Critical issues immediately
- Fix Important issues before proceeding
- Note Minor issues for later
- Push back if reviewer is wrong (with reasoning)

## Example

```
[Just completed Task 2: Add verification function]

You: Let me request code review before proceeding.

BASE_SHA=$(git merge-base HEAD origin/main)  # or the SHA recorded before Task 2 dispatch
HEAD_SHA=$(git rev-parse HEAD)

[Dispatch code reviewer subagent]
  DESCRIPTION: Added verifyIndex() and repairIndex() with 4 issue types
  PLAN_OR_REQUIREMENTS: Task 2 from <WAGENTS-DIR>/docs/plans/deployment-plan.md
  BASE_SHA: a7981ec
  HEAD_SHA: 3df7661

[Subagent returns]:
  Strengths: Clean architecture, real tests
  Issues:
    Important: Missing progress indicators
    Minor: Magic number (100) for reporting interval
  Assessment: Ready to proceed

You: [Fix progress indicators]
[Continue to Task 3]
```

## Common Rationalizations

| Excuse | Reality |
|--------|---------|
| "I'll just review the diff myself instead of dispatching a reviewer" | You're the coordinator — reviewing the diff inline burns the context window you need to keep driving the work. Dispatch a reviewer subagent: the diff and the evaluation live in its context, and only the findings come back to you. |
| "The reviewer needs my whole session history to understand the change" | Hand it precisely crafted context, never your session's history. That keeps the reviewer on the work product, not your thought process. |

## Red Flags

**Never:**
- Skip review because "it's simple"
- Ignore Critical issues
- Proceed with unfixed Important issues
- Argue with valid technical feedback

**If reviewer wrong:**
- Push back with technical reasoning
- Show code/tests that prove it works
- Request clarification

See template at: [code-reviewer.md](code-reviewer.md)

