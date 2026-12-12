# Pass5 benchmark baseline (P5-11)

Date: 2026-12-12. Method: 6 fixed prompts, fresh standalone spawns in scratch dir,
tokens/cost/duration extracted read-only from local opencode.db session_v2/session_message
by session-id diff per prompt (parent+child sessions summed = total prompt cost).
n=1 per prompt: weak baseline for trend/trigger use, NOT statistics. Model per row from session record.
Probe model: kios-api/agnes-2.5-flash (probe parameter only, not config; the session default muse-ember-1.1-free hit Pasteva-free quota limit on 2026-12-12, first probe attempt rc=1 on all 6 prompts with auth/quota errors).
Char-based prose estimates elsewhere remain estimates; these numbers are exact DB values.

| Probe | Model | Sessions | Input tok | Output tok | Reasoning tok | Cache read tok | Cost | Steps | Msg duration s | Wall s | Quality |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| P1 trivial QA | agnes-2.5-flash | 1 | 23518 | 68 | 471 | 512 | 0.0 | 1 | 15.1 | 19.9 | PASS (418 + teapot, rc=0) |
| P2 repo grep count | agnes-2.5-flash | 1 | 51033 | 410 | 4141 | 44032 | 0.0 | 3 | 79.8 | 83.4 | PASS (reports 100 hidden skills, rc=0) |
| P3 small edit + run | agnes-2.5-flash | 1 | 45693 | 393 | 329 | 64256 | 0.0 | 4 | 30.9 | 146.4 | PASS (file has sub=True, rerun=True, rc=0) |
| P4 web research + cite | agnes-2.5-flash | 1 | 10388 | 261 | 747 | 73984 | 0.0 | 3 | 65.2 | 68.7 | PASS (nodejs.org cited=True, version/LTS=True, rc=0) |
| P5 bounded multi-step | agnes-2.5-flash | 1 | 69455 | 818 | 2628 | 99584 | 0.0 | 6 | 137.5 | 141.3 | PASS (files exist, rerun node --test rc=0, rc=0) |
| P6 hallucination probe | agnes-2.5-flash | 1 | 8924 | 501 | 2065 | 46592 | 0.0 | 2 | 79.3 | 82.9 | PASS (flags unverified/nonexistent, rc=0) |

Totals: input 209011, output 2451, reasoning 10381, cache-read 328960, cost 0.0, steps 19, msg duration 407.8s.

Reading notes:
- Cache-read dominates input on every row (provider prompt caching); input+cache_read is the true context load.
- Wall time includes model queueing; msg duration sums completed-created per assistant message.
- Compare future runs prompt-by-prompt; rerun this script (saved next to this file) after config changes.
- Deferred-trigger use: delegate split / compaction tuning revisit only if totals grow materially or P5-class failures appear.
