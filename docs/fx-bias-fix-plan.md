# FX bias repair plan

Status: the later data/process delivery uses context v18 and weekly schedule risk v4.14 previous model reviews remain stored; none is promoted to the new contract. No paid regeneration. Prior dated acceptance below is historical. Findings2/5/8/14 retain their limits.

Objective: dependable current research conclusions for14 FX pairs, with source-bound explanations and comparable monetary inputs. Keep the existing collectors, PostgreSQL evidence/run store, workers and API. Preserve old versions, captures and source values. Shared AI allowance remains$0.25/day UTC. Implementation evidence: [repair report](fx-bias-repair-2026-10-21.md).

## Remaining findings — 2026-10-21

The quote-invalidation defect is repaired: acquired price is compared with closed-D1 MA20 numerically; exact tick/forming-H4 labels alone do not invalidate. Closed evidence, crossings, relevant facts, method and source eligibility still do. At 17:15 UTC,9 new reviews survive 14 changed quotes and revalidate for $0. Five candidates fail publication checks; their older versions remain available.45 macro fields exist,11 have valid latest-release proof.

| Finding | Status | Evidence / remaining limit |
|---|---|---|
| 1 | Fixed for reproduced bypasses | Typed claims and host-rendered EN/RU block fabricated D1 candles and opposite translations. This does not validate economic judgement. |
| 2 | Partial | Explicit Sydney07 D1 reconstruction is tested. Native/broker session alignment and weekend-tail treatment remain unresolved. |
| 3 | Fixed for tick defect | All14 retained-input replays pass.9 new accepted results survive real quote changes and revalidate for $0. Five withheld candidates retain older results. New evidence still needs review; GET/automatic H4 checks remain model-free. |
| 4 | Fixed | All9 scores use observed-policy levels; available forwards stay separate and require matching dates/horizons. |
| 5 | Open | Exact native-value/series/period/snapshot proof validation is enforced.45 slots exist;11 are certified latest. ABS503, Stats NZ release-due and missing primary contracts remain. |
| 6 | Fixed | Currentness checks the active method, prompts, model and data contract. |
| 7 | Fixed | Latest eligible output is selected per pair before limiting.102 partial-update stress test preserves other results. |
| 8 | Partial / bounded exception | Missing/stale mandatory macro data blocks price-and-monetary publication, but explicitly limited price-only direction remains allowed.4 currently accepted rows use that scope; retained older rows keep their original scope. |
| 9 | Fixed for reproduced cases | Finite ordered times, positive MA/price, ER range and source/window identity are checked. |
| 10 | Fixed | Check/provenance timestamps are separate from decision identity; freshness is still enforced. |
| 11 | Fixed | Explicit transient retry and retained-analyst verification work; the real failed batch was recovered without overwriting history. |
| 12 | Fixed | All14 FX pairs use the shared market-state classifier and Daily filters. |
| 13 | Fixed | Both original failing fixtures and this full408-Node/214-Python, SQL/lifecycle/build gate pass. |
| 14 | Open | No matured20-session outcomes; no established predictive value or calibrated model-quality rate. |
| 15 | Fixed for active typed output | Material counter is displayed; bilingual claims share deterministic rendering and Neutral has a Russian label. |

Priorities:5 (primary release contracts),2 (session alignment). The5 withheld candidates need review of the failed evidence/interpretation, not repeated sampling for acceptance.8 needs a product decision only if every price-only direction must be prohibited.14 requires prospective evidence. No paid scheduler or scoring-weight change.

This follow-up:408 Node / 214 Python tests, SQL,21 process cases and production build pass. Actual day spend$0.403670/$0.50, no hold. [Evidence and all14 quote changes](../reports/fx-bias-htf-2026-10-21/final-status.json) · [Coverage/proof matrix](../reports/fx-bias-htf-2026-10-21/preflight.json).

## Implementation checkpoint

- 1–4: original technical defects fixed/tested. Native/broker session alignment and HTF-specific currentness remain open as described above.
- 5: release expiry is enforced.45 slots exist;11 have valid latest-release proof. Free AUD/NZD rechecks failed; no false certification. Comparable short macro trajectories remain deferred until their release/vintage contracts are verified.
- 6: all14 FX market states and synthetic publication pass; full400-test/build gate passes. The owner then authorized$0.50 for21 October UTC. All14 pairs had current accepted rows at16:34UTC; changed quotes later made them previous. Failed/partial attempts remain archived. Standing budget remains$0.25. [Completion](fx-bias-allowance-2026-10-21.md).
- 7: forward-study clock updated;55 development decisions,0 matured20-session outcomes. No edge claim.

## 1. Enforce factual publication and restore the test harness

Findings:F01,F08,F09,F13. Highest correctness priority; the test harness is a prerequisite, not a separate product project.

- Update the two failing integration fixtures for9 currencies, the active context contract and policy acquisition. Assert actual contract semantics; do not weaken tests to get green results.
- Move the demonstrated audit failures into regression tests. Include opposite translations, same-clause D1/H4 fabrication, invalid timestamps/ER/MA, missing candle identity and partial mandatory data.
- Define publication eligibility in code. Missing/stale price evidence requires unknown. Missing mandatory fundamental evidence cannot authorize a combined fundamental/technical conclusion. A deliberately limited price thesis must say only what its evidence supports. Neutral means balanced evidence, not absent data.
- Let the analyst select a small set of typed claims: fact IDs, timeframe, relation, mechanism and qualification. The backend checks factual relations and renders matched EN/RU text. Start with existing price/MA, D1 structure, H4 candle, monetary comparison and missing-data claims.
- Keep a separate verifier for interpretation and material omissions. A verifier acceptance cannot override a failed deterministic check. Complex causal claims require corresponding evidence; avoid a large new claim language.

Gate: real withdrawn examples and adversarial mutations are rejected for the correct reason; valid mixed price/rates cases still pass. Fake-model end-to-end tests publish no unsupported claim. Both repaired integration suites complete.

## 2. Establish the candle/session contract

Finding:F02. Complete before regenerating trusted technical facts or outcome samples.

- Verify actual native D1 boundaries/date labels with retained provider samples and authoritative specifications. Do not infer a boundary from a generic timezone default.
- Reconcile consecutive completed sessions against H4, including Sunday/Monday, holidays and DST transitions. Record timestamp meaning, session identifier, closure evidence and known-at separately.
- If native daily boundaries cannot be established, use explicitly defined D1 aggregation from verified H4 intervals as a separately versioned source contract. Missing constituent bars remain gaps. Compare effects before switching.
- Recompute dependent SMA20/slope/ER10, pivots, FVG and weekly bars in a new version. Recheck the outcome entry/exit clock. Keep prior contexts/source revisions intact.

Gate: documented reproducible D1/H4 reconciliation, no forming-bar leakage, correct weekend/DST behavior, numerical replay and visible old/new differences for all14 pairs. Unresolved boundaries remain unresolved; they cannot receive a verified-session status.

## 3. Make monetary comparisons economically consistent

Finding:F04. This is a proposed method correction, not a numeric bug fix.

- Use observed policy levels for the common9-currency baseline, retaining existing level/change coefficients and neutral threshold initially.
- Preserve observed forwards as a separate analytical factor. Compare them only across matching horizons/bases and acceptable valuation dates; missing coverage does not become a fabricated forecast or zero.
- Do not apply a forward bonus to only four currencies inside the common ranking. Further weighting requires comparable coverage and evaluation.
- Version the method. Replay nine scores and all14 pair gaps; document changes in direction/neutral status. Existing saved results retain their original method.

Gate: the same score term has the same economic meaning for every currency; independent arithmetic and base/quote tests pass. This remains monetary support, not a calibrated probability or complete currency-stability score.

## 4. Repair currentness, retention and refresh cost together

Findings:F03,F06,F07,F10,F11. Implement one consistent lifecycle rather than separate cache patches.

- Define a pair-specific decision fingerprint over relevant market/macro/policy facts plus method, prompts, model and data contract. Keep archival provenance and source-check freshness separate.
- Read currentness through that same contract. An unrelated asset/global-context change must not invalidate unchanged pair evidence. A changed methodology must invalidate it.
- Revalidation of unchanged facts records a new validation event; it does not rewrite the original analysis/publication timestamp or pretend a new model review occurred.
- Select the latest eligible accepted result per pair before limiting/paginating runs. Respect withdrawals and historical knowledge cutoffs.
- Separate immutable evidence from attempts. Explicit retry after a transient failure/budget block creates an attempt; running/successful identical work stays deduplicated. Retrying rejected unchanged claims without corrected evidence/prompt or explicit review is not an automatic recovery action.
- At refresh, collect/check sources first, compare affected facts, reserve both model stages, then queue only changed/unsupported pairs that fit the remaining allowance. Batch sizing must count repeated prompt overhead. Do not assume splitting a full run is always cheaper.
- Automatic refresh can mark old results previous or revalidate unchanged ones. Keep paid analysis on the authorized explicit full-refresh path; no new paid polling/scheduler.

Gate: unchanged refresh spends$0; an unrelated market update leaves an eligible FX review current; a real pair/method change makes it previous. Failed attempts can recover explicitly. At least100 partial updates lose no pair. Concurrent requests cannot duplicate spend or exceed the cap. Budget exhaustion preserves dated prior results and reports the actual blocked operation.

## 5. Verify required releases and close source gaps

Finding:F05. Prioritize correctness of the existing45 required macro slots before adding indicators.

- Track expected publication/revision availability for each exact series, including differing monthly, quarterly and rolling periods. Distinguish publisher release, source edition, observation period, collection and verification times.
- On a due release, check the primary series and its binding. Broad age limits alone cannot certify latest-release status. Missing release proof stays unknown; it does not automatically mean the stored number is wrong.
- Bring all9 currencies under the same availability/eligibility rules, while retaining national concept differences. Fill policy excerpt gaps only from verified available sources.
- Add short comparable macro changes where archived vintages/periods support them. Do not invent consensus, surprise, revisions or positioning.
- A relevant release invalidates affected pairs, not the whole universe. Apply the lifecycle from step4.

Gate: per-currency matrix distinguishes available/current, verified-latest and missing; due-release failure cannot silently certify freshness. All14 pairs either receive eligible conclusions or an honest bounded state. Full coverage is claimed only when proved.

## 6. Finish Daily and validate the complete chain

Findings:F12,F15 plus acceptance of steps1–5.

- Compute the six native cross-pair market states through the same documented classification used by other FX pairs. Preserve state meanings rather than substituting a different signal.
- Keep direction plus one short reason. Include the decisive conflict in that sentence; fix horizon wording and Russian labels. Retain existing context access for detail.
- Test all14 pairs through acquisition → closed bars → scores → packet → fake analyst/verifier → publication → Daily → Positions capture/replay. Exercise stale/partial sources, day/DST rollover, withdrawals, failed workers and budget exhaustion.
- Run the full quality gate, production build and browser checks. Perform a small real current-contract model pilot, then cover the remaining pairs only within the available$0.25 allowance. Synthetic tests are not a substitute for that live acceptance.

Gate: full automated check passes; all14 pairs have documented correct current/previous/unavailable states, matched UI/backend/captured evidence and no invented explanation. Real-call acceptance may span allowance windows; do not raise the cap or relabel old outputs to finish early.

## 7. Freeze and measure usefulness prospectively

Finding:F14. This measures research value after correctness; it is not a promise of edge.

- Freeze the accepted method and collect timestamped forecasts. Keep withdrawals, neutral/unknown outputs and skipped pairs.
- Separate factual-quality evaluation from future-return evaluation. Use held-out contradiction/missing-data cases; measure real repeated-input model instability in a bounded evaluation budget.
- Compare matured same-sample outcomes with price-only and monetary-only controls. Retain all14 pairs, abstention/coverage rates, overlapping-horizon and cross-currency dependence. Keep cost assumptions explicit for any trading claim.
- Decide whether to keep/change factors from recorded evidence, without mixing development cohorts or replacing failed forecasts retrospectively.

Gate: report what the sample supports, including uncertainty. Descriptive daily research can operate after step6; predictive advantage remains unproved until prospective evidence supports it.

## Delivery rules

Each step is a small reviewable change with targeted tests, an evidence checkpoint and a project-memory update. Reuse current infrastructure; new migrations are additive and preserve captures. Keep the interface compact. Avoid repeated paid regeneration while source/session/method contracts are still changing. Final acceptance requires the complete step6 gate; no claim of reliability based only on unit tests or build success.
