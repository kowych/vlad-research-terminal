# FX bias audit — 21 October 2026

Evidence cutoff: **13:56 UTC / 15:56 Warsaw**. Browser checks:16:07–16:17 Warsaw. Scope: acquisition, stored revisions, monetary scores, macro normalization, closed D1/H4, MA20/ER10/FVG/swings, model packets/prompts, analyst/verifier, budget, publication, Daily and Positions integration. This is an adversarial audit; no production fixes were applied.

**Verdict:** arithmetic is consistent, but the feature does not yet meet the owner's requirement for a dependable current research bias. Fourteen base packets are ready under the implemented contract; all fourteen displayed model conclusions are previous. No trading edge has been demonstrated.

## Verification

- **379 Node tests and214 Python tests pass.** ESLint, route types and TypeScript pass.
- Production build passes in an isolated directory.
- **Two integration suites fail:** Positions/context and Daily process lifecycle. The full `npm run check` gate is red. Remaining suites were run separately after its first failure;15 additional SQL suites pass.
- Independent Decimal arithmetic matches all14 SMA20 windows and9 scores. The280 MA input bars have distinct IDs,20 per pair, with collection after the stored interval end and before the cutoff. Largest SMA difference from binary floating point:3×10⁻¹⁴; no substantive arithmetic mismatch.
- Negative tests reproduce semantic acceptance, incomplete-core publication, invalid coverage, method freshness and context/deduplication defects. Model transport is synthetic; this tests host guarantees, not the real model's error frequency.
- Isolated PostgreSQL stress test reproduces13 missing pair results after31 single-pair updates.
- Reviewed retained real model runs and all3 withdrawals. No new paid call or price-provider collection. Provider clock diagnostics reuse the three-pair sample acquired at11:59 UTC today; current official provider documentation was checked separately.
- No production source values, positions, model outputs, prompts or algorithms were changed. Snapshot readers can persist derived context versions. Test schemas/builds remain available.

Evidence: [frozen inputs/results](../reports/fx-bias-audit-2026-10-21/evidence.json), [full check](../reports/fx-bias-audit-2026-10-21/full-check.log), [remaining checks/build](../reports/fx-bias-audit-2026-10-21/remaining-checks.log), [expanded Daily accessibility text](../reports/fx-bias-audit-2026-10-21/daily-expanded-ax.txt).

## Findings, ordered by importance

P1 = resolve before treating this as dependable current research. P2 = reliability, coverage or validation gap. P3 = presentation. **Confirmed defect**, **observed state** and **method limitation** are distinguished below.

### F01 · P1 · A separate verifier can approve unsupported claims

**Confirmed host weakness and historical false acceptances.** `checkPairAnalysis` checks structure, allowed directions and citation membership; it does not establish that the cited fact supports the sentence or that English and Russian agree. A GBP candidate saying “Price is below MA20” in English and the opposite in Russian passes. It also publishes through the complete chain when the synthetic verifier accepts it. The frozen packet explicitly says price is above MA20.

The D1-candle regex also passes “D1 printed bullish engulfing like H4.” Mentioning H4 in the same clause suppresses the D1 guard. No D1 candlestick pattern is supplied. Two actual reviewed rows, GBP/USD and EUR/CHF, made this timeframe error and were subsequently withdrawn. Their real verifier also repeated the error. The old direct wording is now blocked; the demonstrated same-clause bypass remains.

Impact: a correct direction label can have a false explanation. Two calls are not independent proof of truth. Fix: model claims should select typed mechanisms/timeframes/relations; the host must validate them against facts and render concise bilingual text. Retain a real error-case evaluation set. See [validator](../lib/research/pair-research.ts:32) and [publication chain](../lib/research/pair-research.ts:116).

### F02 · P1 · D1 session boundaries are not established

**Confirmed contract mismatch; effect on correct market-session candles remains unresolved.** The collector assigns naive daily labels to UTC midnight, adds24 hours and drops Saturday/Sunday labels. The provider documents that the timezone parameter applies to intraday intervals; daily intervals remain in exchange-local time. Its default Forex timezone is Australia/Sydney. Documentation: [daily timezone behavior](https://twelvedata.com/news/april-2026-updates), [Forex timezone](https://support.twelvedata.com/en/articles/5745849-timezones).

In today's saved GBP/USD, EUR/JPY and USD/JPY sample, the20 October D1 close differs from the final H4 close of the assumed UTC day. Each60-row D1 response also contains9 Sunday labels, which this pipeline drops. This is a diagnostic inconsistency, not proof of the exact correct replacement boundary.

Impact: correct SMA arithmetic can use the wrong session sample; D1/H4 alignment, swing confirmation, weekly/FVG construction and outcome entry/exit clocks inherit the assumption. Fix: verify the provider's actual session/date-label contract and DST behavior, then test weekend/session closure against a documented source. Preserve prior versions. See [normalization](../ingestion/price_location.py:20), [eligibility](../lib/market/price-location.ts:16). No claim that every current MA value is numerically wrong.

### F03 · P1 · Current-result renewal is incomplete

**Observed outage plus reproduced lifecycle defect.** At the cutoff,14/14 model rows have `current:false`; sources/scores were updated after their reviews. Old conclusions remain clearly marked previous, which is correct. However, they are the only visible conclusions. USD/CHF, EUR/CHF and USD/PLN still carry `monetary:unknown` in their old model results despite current numeric scores being available. Consequently the old CHF summaries also omit the newly calculable opposing-rate marker.

Two mechanisms prevent reliable renewal:

1. `packetFingerprint` excludes context ID, while the reader requires exact context ID. Identical pair facts under a new global context produce the same fingerprint, so the runner reuses the old run, yet the reader calls it previous. An unrelated asset/day/context change can trigger this without new pair evidence. Reproduced with a context-only mutation.
2. Automatic H4 refresh does not run research. Full research needs a conservative reservation of **$0.240019**. Today's settled spend is **$0.131300**, leaving **$0.118700** under the authorized$0.25 cap. Another full chain cannot start, although the actual cap is not fully spent.

Fix: bind current status to relevant pair evidence and method; revalidate unchanged outputs under refreshed source checks; queue only affected/missing pairs within the existing cap. Do not relabel changed evidence as reviewed or raise the budget silently. See [fingerprint](../lib/research/pair-research.server.ts:85), [reuse](../lib/research/pair-research.server.ts:107), [current status](../lib/research/pair-research-store.server.ts:18), [worker](../scripts/daily-worker.mjs:25).

### F04 · P1 · Monetary scores mix different economic horizons

**Known method limitation, not an arithmetic bug.** USD/EUR/GBP/JPY use6×9-month overnight forwards; AUD/NZD/CAD/CHF/PLN use observed policy rates in the same level term and median. Forwards include market expectations and basis/term effects; a current policy baseline does not represent the same future interval.

Impact: a cross-group score gap partly measures different input definitions. The formula is a nominal monetary-support proxy, not comprehensive currency stability/strength. Real rates, activity, external balances and risk are excluded. The pair prompt explicitly makes `priceBias` a price thesis; monetary support is separate. This is not a validated combination of all three analysis layers.

Fix: use a common comparable level for cross-currency ranking and keep available forward signals as a separately defined adjustment until coverage is comparable. Validate changes before replacing this model. UI expansion is not required. See [active method](../data/monetary-support-v3.json), [combination](../lib/research/monetary-expectations.ts:9), [price-only contract](prompts/pair-analyst-v1.md:15).

### F05 · P2 · Slot parity does not establish latest-release parity

**Observed coverage limitation.** All45 macro slots exist, but only11 carry valid latest-release verification. Forwards cover4/9 currencies; retained dated policy excerpts cover5/9. AUD/EUR have no matching excerpt; NZD/PLN lack a verified automated policy feed. Source concepts also differ: core CPI/HICP/trimmed mean, monthly/quarterly unemployment and rolling UK unemployment.

Macro freshness permits100 days for monthly values,200 for quarterly and180 for rolling periods. A missed newer release can therefore coexist with `freshness:current`. No proof was established that all missing certifications correspond to missed releases; it is a verification gap, not34 proven wrong observations. Most macro trends are not sent:24 months are read mainly for transformation denominators, but the model receives latest levels rather than growth/inflation/labour trajectories.

Fix: add release-aware checks for the exact required series, distinguish schedule/collection/observation times, and supply short comparable changes where verified. See [macro contracts/freshness](../lib/research/currency-research-facts.ts:52), [packet](../lib/research/pair-research.server.ts:33).

### F06 · P2 · An obsolete method can still be called current

**Reproduced latent defect.** The research reader does not compare stored methodology hash, prompts, model or data standard with the active contract. A row with `methodologyHash:'obsolete-methodology'` is returned `current:true` when the market context matches and no newer macro/policy row exists.

A context-version bump protected the current v16 migration; it does not guarantee protection for the next prompt/code change. Fix: validate the full active research contract, separate from market context. See [reader](../lib/research/pair-research-store.server.ts:18).

### F07 · P2 · Global30-run limit can hide last-good pair results

**Reproduced SQL defect.** Seed one reviewed14-pair batch, then31 reviewed GBP-only batches. `readPairResearch` returns GBP only:13 retained valid results disappear because SQL limits runs before selecting the latest valid row per pair. No rows were deleted.

Fix: select latest eligible accepted research per pair in SQL, respecting withdrawals and the knowledge cutoff; paginate archive browsing separately. See [query](../lib/research/pair-research-store.server.ts:10). Reproduction schema:`fx_bias_audit_623650e677bc46b6960bf47eca611247`.

### F08 · P2 · Required coverage is informational, not an enforced publication policy

**Reproduced contract gap.** Remove the required USD inflation value: coverage becomes partial, but a directional candidate can still pass both calls and publish. `runPairAgents` never checks `dataCoverage`. Current frozen live packets are all ready, so this is not proof that today's outputs used missing core fields.

The prompts deliberately permit a limited price thesis with incomplete fundamentals. That can be valid, but it conflicts with treating the common required-slot check as a publication guarantee. Fix: define which missing fields block a combined bias and which allow an explicitly limited price thesis; enforce that policy in the host. See [coverage](../lib/research/pair-data-standard.ts:19), [agent runner](../lib/research/pair-research.ts:116).

### F09 · P2 · Coverage can accept invalid technical evidence

**Reproduced boundary defect.** Each of these mutations leaves coverage ready: H4 end=`invalid`, missing H4 candle ID, negative MA20, ER10=42. Invalid dates evade the `> cutoff` comparison because NaN is not greater. The normal builder rejects many such states upstream; no live occurrence was found.

Fix: require finite ordered timestamps, positive prices/MA, ER in[0,1], valid candle/source identity and a closed MA-window boundary. Add boundary tests. See [coverage checks](../lib/research/pair-data-standard.ts:23).

### F10 · P2 · Check metadata can trigger redundant paid work

**Reproduced cache inefficiency.** Changing only a macro fact's `checkedAt` changes the research fingerprint even though projected model facts are identical. The raw evidence hash changes, as it should for archival identity; market observations have not changed. This can consume the small budget after harmless source rechecks.

Fix: separate archival/source-check identity from decision-relevant fact identity, while independently enforcing freshness. See [fingerprint](../lib/research/pair-research.server.ts:87). Together with F03, this produces both missed renewal and unnecessary renewal.

### F11 · P2 · Failed unchanged evidence cannot be explicitly retried

**Confirmed control-flow defect; no paid failure injected.** The prior-fingerprint lookup returns any existing status, including failed/budget/rejected. No new attempt is created for unchanged evidence after a transient provider failure or replenished allowance. The retained-analyst review path only covers specific rejection cases; it is not a general explicit retry mechanism.

Fix: keep completed evidence immutable and create a separately authorized attempt against the same frozen packet; deduplicate successful/in-flight work separately from failed attempts. Do not add hidden automatic paid retries. See [unconditional prior return](../lib/research/pair-research.server.ts:108).

### F12 · P2 · Six native cross pairs lack legacy market-state classification

**Confirmed partial integration.** EUR/JPY, EUR/CHF, EUR/CAD, EUR/NZD, AUD/NZD and AUD/JPY have native prices/technical research but no legacy card. `dailyMarkets` assigns them `state:'unavailable'`; volatility/compression/quiet filters therefore exclude them. All-market and Screening filters still work. AUD/NZD and AUD/JPY have native current states in the frozen snapshot.

Fix: use a shared documented state calculation for these pairs, or explicitly scope state filters to instruments with that calculation. Do not fabricate a state from an unrelated signal. See [market list](../lib/fx-tracker/daily-markets.ts:7).

### F13 · P2 · Integration fixtures no longer cover the active system

**Two reproduced test failures; production outage not established by these failures.**

- Positions/context seeds the old7-currency registry. The9-currency collector reports missing CHF/PLN history at line104. It also still expects context-v14 at line110. Later capture/replay assertions are not reached.
- Daily lifecycle copies the updated coordinator but omits its new `currency_policy_news.py` dependency. The full-refresh fixture becomes partial with “Some policy feeds unavailable”, while line140 expects succeeded. Remaining failure/restart checks are not reached.

Fix: update isolated fixtures and cover policy acquisition plus the actual research publication/capture lifecycle. Require the complete gate before declaring end-to-end verification. See [Positions fixture](../tests/positions/integration.mjs:91), [lifecycle fixture](../tests/fx-tracker/lifecycle.integration.mjs:25). Passing unit tests/build do not cancel these failures.

### F14 · P2 · Predictive value and model quality remain unvalidated

**Measured limitation.** Read-only evaluation finds48 development decisions in9 method cohorts:0 matured20-session outcomes,5 pending,43 without verified legacy entry clocks. This cannot establish a hit rate, advantage over price-only/rates-only baselines or usefulness of the chosen20-session horizon. No repeated-run stability or held-out expert-labelled model-quality evaluation was run in this audit.

Fix: first freeze the corrected method and error-case tests, then collect prospective unchanged-method decisions and compare same-sample baselines. Spot returns omit spread, swaps and slippage; correlated pairs/overlapping horizons are not independent samples. No backfilled model forecast or older policy-only score should stand in for the current method. See [evaluation protocol](../scripts/pair-research-outcomes.mjs:12).

### F15 · P3 · The compact view hides useful counterevidence

**Observed presentation limitation.** Daily shows summary and sometimes rate opposition. It does not show the reviewed counterclaim or invalidation. For GBP/USD, price above MA20 is visible while a falling MA slope and mixed D1 state can remain hidden in the counter/context. The old summary also says “short-term” despite the fixed twenty-session contract. Neutral remains English in the Russian view.

Fix: keep one short sentence, but require it to include the decisive conflict when material; avoid horizon drift and finish label translation. Do not add a dashboard of explanatory badges. See [view](../lib/research/pair-research-view.ts:8), [component](../components/PairResearch.tsx:8).

## Every available FX pair

These are **last published model conclusions**, not new forecasts. All14 have previous status. Current facts below are from the same13:56 UTC packet. Monetary Long means base monetary support exceeds quote; it is not the model's price direction. Every pair has20 independently checked MA inputs and ready required slots.

| Pair | Last model bias | Current monetary | Snapshot / MA20 | Closed D1 trend | Closed H4 | Audit note |
|---|---|---|---|---|---|---|
| EUR/USD | Short | Short | Below | Mixed | Bullish engulfing | Old doji explanation no longer describes H4. |
| GBP/USD | Long | Neutral | Above | Mixed | No trigger | Price-long plausible; falling MA slope/ER=.2185 do not establish a strong trend. Old H4 bullish-body explanation is previous. |
| NZD/USD | Neutral | Short | Above | Short | No trigger | Pullback/conflict; neutral is not an arithmetic inversion. |
| AUD/USD | Long | Neutral | Above | Mixed | No trigger | Price-long is a limited thesis; ER=.0712 is weak efficiency. |
| USD/CAD | Short | Long | Below | Mixed | No trigger | Price/rates oppose; falling price alone is not full-fundamental confirmation. |
| USD/PLN | Neutral | Long | Below | Mixed | Shooting star | Previous model had no monetary comparison; old “price above MA” claim is no longer true of snapshot price. |
| USD/JPY | Long | Long | Below | Long | Strong bearish body | Last closed D1 is above MA; acquired price is below. Old summary conflates the now-different sides. |
| USD/CHF | Short | Long | Below | Mixed | No trigger | Previous model monetary=unknown; current opposing score is not reflected in that old review. |
| EUR/JPY | Short | Long | Below | Mixed | Strong bearish body | Price/rates oppose. |
| EUR/CHF | Short | Long | Below | Short | Doji | Previous model monetary=unknown; old bearish-body explanation is previous. |
| EUR/CAD | Short | Long | Below | Short | Doji | Price/rates oppose; old H4 body changed. |
| EUR/NZD | Short | Neutral | Below | Short | Doji | D1 direction internally consistent; old H4 engulfing changed. |
| AUD/NZD | Short | Long | Below | Short | No trigger | Downward price structure and opposite monetary support are separate facts. |
| AUD/JPY | Long | Long | Above | Mixed | No trigger | Price/rates align, but falling MA slope/ER=.0822 do not establish a strong trend. |

No published direction lies outside the current host's allowed direction set. That broad check does not establish a correct forecast. Cross-pair rates use correct base/quote orientation; the saved directional graph has no directed currency cycle. Most paired monetary disagreements are intentional separation of price and rates, not sign errors.

## What passed, and what remains untested

Confirmed: exact20-close SMA, monetary formula/rounding, current base-slot presence, immutable run inputs/results, append-only withdrawals, shared atomic budget and unknown-usage reservation, no paid GET/polling, quarantine/future/closed-bar test cases, native-source parsing tests, isolated research SQL and production compilation.

FVG/swings tests pass for strict confirmed pivots, three-bar gaps, no forming-bar creation, pre-trigger zone selection, first-touch retirement and lifecycle gaps. No independent chart-provider session reconciliation was completed; F02 limits live financial validation. A strict pivot/first-touch definition is a chosen method, not proof of forecasting value. No new alternate definition was introduced.

Untested: a new real full analyst/verifier run under the current v3 packet; all-current-method Positions capture end to end; the lifecycle assertions after its failed full refresh; exact provider D1 session/DST reconciliation; market-price accuracy against a second live provider; trading performance. The authorized remaining budget cannot reserve a full real chain. No allowance increase was made.

## Repair order

1. Resolve F01–F03: typed factual claims/timeframes, verified session clock, pair-specific renewal/current status.
2. Restore the complete integration gate; fix F06–F12 with targeted negative tests.
3. Define a comparable monetary model and release-aware source contract. Keep descriptive price bias distinct from a full combined decision.
4. Freeze the method and collect prospective outcomes; evaluate model errors before optimizing weights or adding indicators.

## Reproduction and file ledger

From the project root:

```sh
node reports/fx-bias-audit-2026-10-21/reproduce.mjs
node reports/fx-bias-audit-2026-10-21/reproduce-sql.mjs
python3 reports/fx-bias-audit-2026-10-21/reproduce-numeric.py
```

The first script uses frozen inputs and a fake API. The SQL script creates and retains a separate schema; production budget/source state is read only. Scripts diagnose this version; outputs may change after fixes. Numeric replay uses Decimal and no production calculation functions.

Files created/updated by this audit:

- `docs/fx-bias-audit-2026-10-21.md`: ranked findings, pair review, scope and repair order.
- `reports/fx-bias-audit-2026-10-21/evidence.json`: frozen packet, selected live snapshot, numeric replay, negative probes, withdrawals, SQL/budget and provider evidence.
- `reports/fx-bias-audit-2026-10-21/reproduce.mjs`: isolated host/model-transport probes.
- `reports/fx-bias-audit-2026-10-21/reproduce-sql.mjs`: separate-schema retention reproduction.
- `reports/fx-bias-audit-2026-10-21/reproduce-numeric.py`: independent SMA/score arithmetic.
- `reports/fx-bias-audit-2026-10-21/full-check.log`: complete gate through its first failure.
- `reports/fx-bias-audit-2026-10-21/remaining-checks.log`: remaining SQL/lifecycle/build results.
- `reports/fx-bias-audit-2026-10-21/daily-expanded-ax.txt`: all expanded live cards.
- `reports/fx-bias-audit-2026-10-21/daily-gbp.png`: visible previous-analysis/budget evidence.
- `reports/fx-bias-audit-2026-10-21/manifest.json`: artifact SHA-256 checksums.
- `docs/project-overview.md`: current audit checkpoint; prior verification records retained.
- `docs/fx-tracker-migration.md`: audit file/check ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append-only task record.

Temporary detailed collector/check scripts and raw run archive remain in `/private/tmp/fx-independent-audit-20261021/`. No source file was deleted, moved or renamed; unrelated edits were preserved. No commit, push or remote deployment.

![Daily: previous GBP/USD analysis and unavailable full-chain budget](../reports/fx-bias-audit-2026-10-21/daily-gbp.png)
