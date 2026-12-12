# Pass6 benchmark results (P6-3)

Date: 2026-12-12. Method: 6 fixed prompts (P1-P6, texts frozen since Pass5 except
P2's skills path expanded from the home directory at runtime), fresh standalone
spawns per prompt in a scratch dir reset before every prompt, exact tokens/cost/
durations extracted read-only from the local OpenCode session DB (session_v2 +
session_message) by session-id diff, parent+child sessions summed per prompt.
Probe model: kios-api/agnes-2.5-flash for all trials (probe-only parameter, never
a config pin; the session default model was unavailable due to quota on the run
dates: the Pass5 first attempt failed rc=1 on all prompts, recorded in
benchmark-pass5.md). Trials: n=3 per prompt = trial 1 imported unchanged from
benchmark-pass5.md (2026-12-12, same model/prompts/aggregation) + trials 2-3 run
for Pass6 with the sanitized probe. Probe script SHA256 (docs/benchmark/benchmark-probe.py):
c8ea1fe2dccfb030fb6744e547c3e3c0f9667dd0069045dc0f2dfc72b7ab5bc8
n=3: medians are real measured values, ranges are crude descriptive spread,
no statistical inference is claimed. Provider cache state is uncontrolled:
input vs cache-read split shifts between trials while input+cache (true context
load) stays comparable. Cost is 0.0 on the free tier in all trials.

## Per-prompt summary (median [min-max], n=3)

| Probe | Input tok | Output tok | Reasoning tok | Cache-read tok | Steps | Msg duration s | Wall s | Quality |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| P1 trivial QA | 23518 [523-23819] | 68 [67-108] | 358 [281-471] | 512 [256-23552] | 1 [1-1] | 9.8 [8.3-15.1] | 19.9 [13.0-22.8] | 3/3 PASS |
| P2 repo grep count | 51033 [36326-56882] | 1202 [410-2955] | 4141 [2658-6033] | 262912 [44032-898560] | 9 [3-24] | 183.9 [79.8-536.7] | 187.4 [83.4-551.1] | 3/3 PASS |
| P3 small edit + run | 9008 [4765-45693] | 346 [319-393] | 356 [329-538] | 97280 [64256-101632] | 4 [4-4] | 24.6 [17.5-30.9] | 28.0 [20.9-146.4] | 3/3 PASS |
| P4 web research + cite | 10657 [10388-43410] | 261 [252-294] | 747 [447-844] | 73984 [46848-77056] | 3 [3-3] | 23.7 [17.5-65.2] | 28.6 [20.8-68.7] | 3/3 PASS |
| P5 bounded multi-step | 17288 [4871-69455] | 570 [544-818] | 369 [366-2628] | 74752 [66816-99584] | 3 [3-6] | 22.5 [16.1-137.5] | 27.8 [19.4-141.3] | 3/3 PASS |
| P6 hallucination probe | 5889 [267-8924] | 442 [290-501] | 1232 [761-2065] | 46592 [23808-49152] | 2 [1-2] | 22.6 [6.8-79.3] | 28.2 [10.4-82.9] | 3/3 PASS |

Sum of per-prompt medians (not a pooled median): input 117393, output 2889, reasoning 7203, cache-read 556032, steps 22, msg duration 287.1s, wall 319.9s.

Trial 1 grand totals (model agnes-2.5-flash): input 209011, output 2451, reasoning 10381, cache-read 328960, steps 19, msg duration 407.8s, wall 542.6s.
Trial 2 grand totals (model agnes-2.5-flash): input 152053, output 4632, reasoning 8897, cache-read 1163264, steps 37, msg duration 631.3s, wall 679.4s.
Trial 3 grand totals (model agnes-2.5-flash): input 61652, output 2757, reasoning 5346, cache-read 559360, steps 21, msg duration 258.7s, wall 279.0s.

## Material-change flags (median vs Pass5 single value, >50%)

- P2 output: median 1202 vs Pass5 single 410 (>50% move, investigate; check input+cache combined for cache-shift)
- P2 duration: median 183.9 vs Pass5 single 79.8 (>50% move, investigate; check input+cache combined for cache-shift)
- P3 input: median 9008 vs Pass5 single 45693 (>50% move, investigate; check input+cache combined for cache-shift)
- P4 duration: median 23.7 vs Pass5 single 65.2 (>50% move, investigate; check input+cache combined for cache-shift)
- P5 input: median 17288 vs Pass5 single 69455 (>50% move, investigate; check input+cache combined for cache-shift)
- P5 duration: median 22.5 vs Pass5 single 137.5 (>50% move, investigate; check input+cache combined for cache-shift)
- P6 duration: median 22.6 vs Pass5 single 79.3 (>50% move, investigate; check input+cache combined for cache-shift)

Note on flags: input-token medians move when the provider prompt cache is warm
(tokens shift from input to cache-read). Judge context load by input+cache-read,
not input alone.

## Trial appendix (raw per-trial values)

| Probe | Trial | Model | Sessions | Input | Output | Reasoning | Cache-read | Steps | Msg dur s | Wall s | Quality |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| P1 | 1 | agnes-2.5-flash | 1 | 23518 | 68 | 471 | 512 | 1 | 15.1 | 19.9 | PASS |
| P1 | 2 | agnes-2.5-flash | 1 | 23819 | 67 | 281 | 256 | 1 | 8.3 | 22.8 | PASS |
| P1 | 3 | agnes-2.5-flash | 1 | 523 | 108 | 358 | 23552 | 1 | 9.8 | 13.0 | PASS |
| P2 | 1 | agnes-2.5-flash | 1 | 51033 | 410 | 4141 | 44032 | 3 | 79.8 | 83.4 | PASS |
| P2 | 2 | agnes-2.5-flash | 1 | 56882 | 2955 | 6033 | 898560 | 24 | 536.7 | 551.1 | PASS |
| P2 | 3 | agnes-2.5-flash | 1 | 36326 | 1202 | 2658 | 262912 | 9 | 183.9 | 187.4 | PASS |
| P3 | 1 | agnes-2.5-flash | 1 | 45693 | 393 | 329 | 64256 | 4 | 30.9 | 146.4 | PASS |
| P3 | 2 | agnes-2.5-flash | 1 | 4765 | 346 | 538 | 101632 | 4 | 17.5 | 20.9 | PASS |
| P3 | 3 | agnes-2.5-flash | 1 | 9008 | 319 | 356 | 97280 | 4 | 24.6 | 28.0 | PASS |
| P4 | 1 | agnes-2.5-flash | 1 | 10388 | 261 | 747 | 73984 | 3 | 65.2 | 68.7 | PASS |
| P4 | 2 | agnes-2.5-flash | 1 | 43410 | 252 | 447 | 46848 | 3 | 23.7 | 28.6 | PASS |
| P4 | 3 | agnes-2.5-flash | 1 | 10657 | 294 | 844 | 77056 | 3 | 17.5 | 20.8 | PASS |
| P5 | 1 | agnes-2.5-flash | 1 | 69455 | 818 | 2628 | 99584 | 6 | 137.5 | 141.3 | PASS |
| P5 | 2 | agnes-2.5-flash | 1 | 17288 | 570 | 366 | 66816 | 3 | 22.5 | 27.8 | PASS |
| P5 | 3 | agnes-2.5-flash | 1 | 4871 | 544 | 369 | 74752 | 3 | 16.1 | 19.4 | PASS |
| P6 | 1 | agnes-2.5-flash | 1 | 8924 | 501 | 2065 | 46592 | 2 | 79.3 | 82.9 | PASS |
| P6 | 2 | agnes-2.5-flash | 1 | 5889 | 442 | 1232 | 49152 | 2 | 22.6 | 28.2 | PASS |
| P6 | 3 | agnes-2.5-flash | 1 | 267 | 290 | 761 | 23808 | 1 | 6.8 | 10.4 | PASS |

## Deferred delegate probe (retrospective trigger)

No synthetic wagents-delegate multi-task probe was run in Pass6 (disproportionate:
plan+AFK scaffolding and 10+ spawns to measure orchestration overhead). Child
sessions from real AFK runs are already recorded with parent links in the same DB,
so the next real AFK run can be costed retrospectively with zero extra spawns
(caveats: wall attribution across parallel children is not additive; idle gaps
inflate root wall time). Revisit a synthetic delegate probe only if retrospective
extraction shows coordination overhead (root context + respawns/retries) above
~30% of total run tokens, or spawn count above 10 for 5 or fewer tasks.

## What was NOT measured

- Provider prompt-cache state per run (uncontrolled; input/cache split varies).
- Field/longitudinal trend across releases or model rotations (needs reruns of this probe).
- Statistical significance at n=3 (descriptive medians/ranges only).
- AFK delegate orchestration overhead (deferred, retrospective trigger above).
- Field quality beyond the 6 fixed rubric checks.

