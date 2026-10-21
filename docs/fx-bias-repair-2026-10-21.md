# FX bias repair — 2026-10-21

Historical snapshot before the later dated allowance. [All14-pair completion and today’s budget](fx-bias-allowance-2026-10-21.md).

Core fixes are implemented and checked. Full14-pair real-model acceptance remains incomplete under the standing budget. No predictive edge is established.

## Implemented

- Typed analyst claims; deterministic numeric/timeframe/EN/RU rendering; separate verifier. Unsupported claims cannot publish even after a synthetic verifier acceptance. Required macro gaps allow only a limited price scope.
- FX D1 from six confirmed native H4 per weekday label,07:00 Sydney with DST. Preserve native archives and old contexts. Recompute SMA20/slope/ER10, swings/FVG and weekly bars under `fx-h4-sydney07-v1`.
- Common9-currency observed-policy scores, monetary v4. Forwards are separate; comparisons require matching valuation dates and horizons.
- Pair-specific fact/method/prompt/model fingerprints, latest-per-pair retention, immutable revalidation, transient explicit retries and budget-sized batches. GET/automatic H4 refresh cannot call models.
- Exact release-proof expiry blocks required core eligibility. All14 FX states use the existing classifier. Daily retains the decisive counter and Russian labels.

## Verification

Full gate:400 Node and214 Python tests; lint, route types, TypeScript, SQL suites,21 collector failure/restart cases,10 news refresh cases and isolated production build pass. [Log](../reports/fx-bias-repair-2026-10-21/full-check.log). The production API also returns200 with6 current reviews and14 FX states, with source refresh disabled. [Smoke test](../reports/fx-bias-repair-2026-10-21/production-smoke.json).

Independent Python/ZoneInfo replay matches14 SMA20 windows,14 slopes,14 ER10 values,9 scores and14 score gaps. Current SMA20 equals the retained native-D1 close average for all14 pairs at this cutoff; the repair establishes the input clock, not14 proven arithmetic errors. Across400 source days,274–280 native days per pair match reconstructed OHLC.5 October differs for all14;29 April also differs for GBP/USD and AUD/USD. Missing holiday/source intervals remain absent. [Replay](../reports/fx-bias-repair-2026-10-21/numeric-replay.json).

Sydney07 is an explicit research clock, not a certified native/broker/New York close. Weekend-labelled partial sessions, including the Friday tail, do not enter D1; eligible H4 remain available. This is a material session definition, not complete market-week coverage.

The frozen14-pair synthetic chain accepts14 valid candidates and rejects14 unsupported mutations. This verifies host guarantees, not independent economic judgement. SQL retains last-good results after102 partial updates; budget races, unknown usage, withdrawals, historical cutoffs and immutable inputs/validations pass. Reading the runtime API/capture adds no AI event. Six unchanged results revalidate at$0 while retaining original publication times. [Runtime probes](../reports/fx-bias-repair-2026-10-21/runtime-probes.json).

## Real acceptance

Five paid chains accepted6 of7 attempted pairs. AUD/NZD selected a rate claim unavailable under its partial core coverage; host rejected it before verifier submission. Its previous result remains dated previous. No retry of that candidate was made. Seven other pairs could not reserve another complete chain.

Cutoff:2026-10-21T16:14:41.182Z. New actual spend:$0.065897; total shared spend:$0.197197. Remaining:$0.052803. The cheapest remaining complete chain requires at least$0.060248. Cap remains$0.25/day UTC/run. No scheduler was added. [Runs and states](../reports/fx-bias-repair-2026-10-21/live-status.json).

| Pair | State | Last retained price thesis |
|---|---|---|
| eur-usd | budget blocked; previous retained | short |
| gbp-usd | current | long |
| nzd-usd | budget blocked; previous retained | neutral |
| aud-usd | current | long |
| usd-cad | budget blocked; previous retained | short |
| usd-pln | budget blocked; previous retained | neutral |
| usd-jpy | budget blocked; previous retained | long |
| usd-chf | budget blocked; previous retained | short |
| eur-jpy | current | short |
| eur-chf | budget blocked; previous retained | short |
| eur-cad | current | short |
| eur-nzd | current | short |
| aud-nzd | withheld new candidate; previous retained | short |
| aud-jpy | current | long |

## Remaining evidence limits

45/45 macro slots exist;11/45 have valid latest-release proof. Six AUD/NZD proofs are overdue. Primary rechecks returned ABS HTTP503 and Stats NZ `official-release-due`; no observation was replaced or falsely certified. Broader latest-release contracts and comparable short macro trajectories remain unfinished. Forwards cover4/9; dated policy excerpts5/9. Missing sources remain missing. [Source checks](../reports/fx-bias-repair-2026-10-21/source-checks.json).

Monetary direction changes versus the earlier mixed method: AUD/USD neutral→long, USD/PLN long→neutral, EUR/CAD long→neutral. These are method comparisons, not forecasts. [Comparison](../reports/fx-bias-repair-2026-10-21/method-comparison.json).

The prospective export has55 development decisions across10 cohorts:12 pending,43 without verified legacy clocks,0 matured20-session outcomes. Keep cohorts/withdrawals/abstentions; do not infer edge. [Evaluation](../reports/pair-research/2026-10-21-repair/summary.json).

Next: complete remaining live reviews only when the allowance permits; verify missing release contracts from available primary sources; collect unchanged-method outcomes before changing factors. No automatic next-day paid run was installed.

Reproduce offline:

```sh
python3 reports/fx-bias-repair-2026-10-21/replay.py
node reports/fx-bias-repair-2026-10-21/verify-pipeline.mjs
```

Every changed file and purpose: [migration ledger](fx-tracker-migration.md#fx-bias-repair--2026-10-21). Source/captured histories remain intact; additive migration065 applied. No production Position write, delete/move/rename, commit/push or remote deployment.

![Checked Daily GBP/USD](../reports/fx-bias-repair-2026-10-21/daily-gbp.png)
