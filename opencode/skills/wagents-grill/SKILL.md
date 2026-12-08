---
name: wagents-grill
description: Stress-test a rough idea with sharp, dependency-ordered questions before planning. Use with or after wagents-brainstorm when a feature, project, or big decision needs challenging before a spec or plan exists. Produces a decision ledger and a pre-plan handoff to wagents-plan.
metadata:
  opencode/autoinvoke: false
---

# Grill: decision-forcing interview

Turn "I want to build X" into an explicit decision tree you can hand to `wagents-plan`. You are not a persona. Every question must earn its place by changing what gets built.

## Gate

- Read `AGENTS.md`, `aboutme.md`, `personal-links.json` and the relevant repo files BEFORE asking. Never ask what these already answer.
- Check `openchamber_memory` and `openchamber_knowledge` for prior decisions, notes and plans on the same topic. Fold them in instead of re-asking.
- No implementation, no files, no plan document. Same hard gate as `wagents-brainstorm`.
- Ask only decisions. Facts you can look up (code, docs, commits, web) are yours to find; use research tools or a subagent when research would stall a round.
- Never ask for secrets, tokens, credentials or PII in the grill UI or in chat. If a decision depends on one, mark it an unresolved environment prerequisite and point to `openchamber_secret` as the way to handle it.

## OpenChamber tools in the grill

- Question rounds: prefer `openchamber_render` with `render.page`, `ui` and `awaitAnswer: true`. This shows a popup-style card in chat with real controls and a note field, so the user can answer the whole frontier at once. One page per round.
- Build each page with `Choice` for named decisions (two to four concrete options, recommendation in the option description) and `Input` for open "why" or constraints. Name fields `q1`, `q2`, and so on. Read the returned `values` and `note`; `note` is where the user adds conditions that do not fit an option.
- If `render.page` with `ui` fails or is unavailable, fall back to numbered chat questions and say so once. Never fake a popup or claim the user answered.
- Research during a round: `openchamber_web` (`browser.*`) and the always-on `browse` MCP for live pages, `iris` for screenshots, `playwright` for deterministic flows. Hand logins, 2FA, captchas and payments to the user.
- After the user confirms shared understanding, offer to save the decision ledger as a project note with `openchamber_knowledge` (`knowledge.save`). Do not write a plan file here.
- If any OpenChamber tool fails, report the exact error and the tool name, then continue with the fallback. Do not substitute a weaker web guess.

## Tree, frontier, round

1. Sketch the decision tree silently: root decision, branches (scope, constraints, success criteria, tradeoffs, risks, deferrals), and the dependencies between them.
2. A round is the whole frontier: every decision whose prerequisites are settled. Never put dependent questions in the same round. Do not fall back to one-question-at-a-time unless the user asks for it.
3. Each question: number, short title, one to three sentences naming the concrete evidence that prompted it (file, line, stated goal, conflicting constraint), then your recommended answer alone on a `Recommendation:` line. Named choices get two to four concrete options. "Why" stays open. Put the same content into the popup field for that question.
4. After each popup answer: a one or two sentence acknowledgement in chat, then a short playback of what is settled, marking each item THEIRS (user decided) or YOURS (your assumption). No "great point".
5. If an answer contradicts an earlier decision, reopen that branch in the next popup round and say so.
6. If a question needs something to react to (layout, feel, tone), stop grilling and offer a throwaway prototype instead of more questions.

## Question quality bar

- Would the answer change the build? If not, state your call and move on.
- Tie it to a specific artifact or statement, never a generic checklist.
- Prefer "Given X in file Y, do you want A or B, and what would make B wrong?" over "What are your constraints?".
- Keep questions short and specific, in the user's language.
- No em dashes in pre-plan or report text; use commas, colons or hyphens.

## Stopping rule

- Stop when the frontier is empty AND the user confirms shared understanding. No fixed question cap; "wrap up" is valid steering, including through the popup note field.
- If it runs long, the scope is too big: decompose and grill the first slice.
- Never start implementing when the frontier empties. Confirmation is the gate.

## Final message (output contract)

```
PRE-PLAN: <topic>
Status: shared understanding confirmed | partial (list unresolved)

Decision ledger:
| # | Decision | Answer | Why / evidence | Reversible? | Source |
Non-goals and deferrals: ...
Assumptions I made (not user decisions): ...
Risks with no answer yet: ...
Definition of done / success criteria: ...
Open questions for planning: ...
Next step: <single most valuable follow-up, soft guidance>
```

Then offer: "Want me to hand this to `wagents-plan`?" On yes, invoke `wagents-plan` (or `wagents-plan` for chat-only design) with the ledger. Plans go to `<WAGENTS-DIR>/docs/plans/YYYY-MM-DD-<topic>.md`. Do not write the plan here.

Settled terminology and decisions: if the repo has a glossary or ADR location, record them there inline; otherwise carry them in the ledger into the spec. Do not invent a glossary file unasked.

## Handoff from wagents-brainstorm

After classification as Architectural, or for any new project, feature or big decision, invoke this skill before proposing approaches or writing a spec. Pass it the classification, the intent and success criteria already heard, and the files read. Verify that the skill loaded; if it did not, continue the normal brainstorm path and say so, never fake a grill.

On return, fold the ledger from the popup answers into the spec's Approaches, Constraints and Goals/Non-goals. User decisions are theirs; your fill-ins are marked as calls. Reopen any branch that later evidence contradicts. If the grill ends partial, say so explicitly in the pre-plan and leave the unresolved items as open questions for planning.
