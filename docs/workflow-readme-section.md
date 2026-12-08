<!-- Template: paste this section into README.md right after "Using it day to day".
     Diagram source of truth: docs/workflow.mmd - edit that file first, then re-paste here. -->

## How the workflow works

WAgents uses an adaptation of Matt Pocock's agent system. Main idea: supervised by default. After the plan is confirmed, you always pick: Supervised, or AFK (away from keyboard, agent works alone). You can also switch mid-implementation any time by telling the agent, for example start Supervised, then say you must leave and switch to AFK for the rest. AFK runs need a clear plan and automated checks (tests), because the agent cannot ask you questions while you are away. If a test or spec looks wrong during AFK, the agent flags and parks it for you instead of weakening checks to pass.

```mermaid
flowchart TB
    start["Start: idea or request"] --> research["1. Research (AFK)<br>Explore code + web in parallel<br>Write a gap list"]
    research --> grill["2. Grill (HITL)<br>Answer questions, make decisions<br>Keep a decision ledger"]
    grill --> spec["3. Spec (HITL)<br>Checked against your idea<br>You approve"]
    spec --> draft["4. Plan<br>Draft may be AFK, you approve the summary<br>Tasks ordered by dependency"]
    draft --> approved{"Plan approved by you?"}
    approved -- No: revise the plan --> draft
    approved -- Yes --> profile{"How should it execute?<br>Ask user: Supervised or AFK?"}
    profile -- Supervised (default) --> sup["5a. Execute: Supervised<br>Agent works with you<br>Stops and asks when unsure"]
    profile -- "AFK (picked at approval)" --> afkjob["5b. Execute: AFK<br>Agent works alone from the plan<br>Bad test: flag and park it, never weaken it"]
    sup --> verify["6. Verify (AFK)<br>Tests, types, build, diff<br>Independent review, tamper check"]
    afkjob --> verify
    sup -. "User must leave: switch to AFK" .-> afkjob
    afkjob -. "User returns: switch to Supervised" .-> sup
    verify --> qa{"7. QA (HITL): you test the real thing - pass?"}
    qa -- No: findings go back to Plan --> draft
    qa -- Yes --> finish["8. Finish: AFK structuring<br>Cleanup, deep modules, delete stale plans"]
    finish --> git{"Git (HITL): you decide<br>Commit / push only on your word"}
    git --> done["Done"]
    done -. Optional .-> retro["9. Retro (HITL, per item)<br>Project fixes first<br>Global only on your yes"]

     research:::afk
     grill:::hitl
     spec:::hitl
     draft:::afk
     sup:::hitl
     afkjob:::afk
     verify:::afk
     finish:::afk
     retro:::hitl
    classDef afk fill:#dbeafe,stroke:#3b82f6,color:#1e3a8a
    classDef hitl fill:#fef3c7,stroke:#f59e0b,color:#78350f
```

- Blue nodes: AFK stages. The agent works without you present.
- Amber nodes: HITL stages. You decide or approve.
- QA fails: findings go back to Plan. The loop repeats until you pass it.
- Git: nothing is committed or pushed without your word.
