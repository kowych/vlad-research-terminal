# Comparable FX research tools and proposed roadmap

Reviewed: 2026-10-16. Scope: public first-party product pages, help and methodology. No subscriptions, authenticated product tests or independent reproduction of vendor performance. Features below are publisher descriptions; the proposed roadmap is our judgement. No app code, data, score, model, budget or scheduler changes.

## Current baseline

Seven reviewed policy-only scores are in Macro. Their pair comparisons are retained beside the original technical context. Available native history is bound into full assessment packets, but expectations, comparable external calculations, some source/release/history contracts and current risk review still block full scores. The earlier exploratory test did not establish a stable predictive edge. The intended purpose is broad HTF research context, separate from a trade's holding period or entry.

## Comparable products

| Product | Verified public description | Useful design reference / limit |
|---|---|---|
| [Financial Source Macro Snapshot](https://financialsource.co/macro-snapshot) | Asset/pair scores, factor drill-down and displayed confidence; blends macro with trend, seasonality, COT, retail and risk. | Concise summary with evidence underneath. A blended score needs clear component meanings; its confidence percentage is not independently validated here. |
| [Financial Source Rate Tracker](https://financialsource.co/interest-rate-probability-tracker) | Meeting-level probabilities and implied policy paths from OIS/STIR, plus comparisons across eight central banks. | Research expected paths and changes in differentials. A dashboard subscription does not establish availability of a reusable historical API; that access remains to be checked. |
| [FindBias](https://findbias.com/) · [product](https://findbias.com/product/) | Weekly fundamental pair scores, central-bank context, COT, sentiment, PMI, seasonality and bank research. The site describes 28 pairs. | Close functional comparator for relative pair selection. The reviewed pages do not provide enough detail to reproduce its factor rules or establish predictive accuracy. |
| [Forex Fundamentals](https://forexfundamentals.com/) · [features](https://forexfundamentals.com/features) | Ten currency scores and pair combinations, factor breakdowns, narratives, positioning and news context. | Show why a score changed and its contrary driver. Its FAQ explicitly says no hit rate is published and describes bias as a direction filter rather than a forecast. Do not treat illustrative landing-page scores as verified live observations. |
| [Macrotome](https://macrotome.com/) · [methodology](https://macrotome.com/methodology) | Official-source policy analysis, economic surprises, bond differentials and COT. Its Compass keeps signals visible alongside one another. | Strong reference for keeping disagreement visible. The public methodology describes engines and update cadence, not a complete reproducible scoring formula or independent accuracy audit. |
| [BearPaws](https://bearpaws.io/fundamental) · [strength](https://bearpaws.io/strength) | Public macro/momentum decomposition and per-asset coverage qualifications. The reviewed strength page explicitly labels NZD as momentum-only. | Inspect which data actually enter a score. A table can contain economic readings while the effective score excludes them. Keep our macro and price components distinct. |
| [Macro Terminal](https://macro-terminal.com/) | Describes an 18-factor macro scorecard with COT and signed factor contributions. | Compact factor rows are useful; factor count and deterministic arithmetic do not establish economic validity. Full rules and performance were not reproduced. |
| [Koyfin](https://www.koyfin.com/features/market-dashboards/) | Dashboards spanning economics, currencies, yields/curves, commodities and other asset classes. | Reference for a shared cross-market research workspace rather than proof of a currency-ranking method. |
| [MacroMicro](https://dev-support.macromicro.me/en/faq/122) | FX Watch, bond, commodity and volatility views; its help page describes FX coverage across 25 economies. | Reference for macro regime and cross-market context. This review does not establish a directly comparable reproducible currency score. |
| [Macrosynergy FX scorecards](https://macrosynergy.com/research/global-fx-management-a-systematic-macro-view/) | Published Python/notebook example of thematic FX scorecards built from point-in-time information states, with empirical testing. | Best methodological reference found for dated inputs, factor hierarchy and validation. It is an example, not validation of our scores. Reproduction depends on JPMaQS/DataQuery access and dataset scope. |

Additional leads: ordinary public fetches for ForexFundys and MacroBrainFX failed. They are not treated as verified comparators. FX Blue's public relative-strength tool was reviewed as an adjacent monitoring interface; its landing page did not supply enough calculation detail for this methodology comparison.

## Findings and recommendations

- The basic product category already exists. Our useful development target is a compact, inspectable chain from source to fact to reviewed interpretation to retained pair context. This is a proposed design focus, not a claim of market uniqueness.
- Separate economic support, its change, data quality, price trend and positioning. A disagreement can be useful information. A high composite alone does not certify a reliable conclusion.
- Existing data must affect the intended factor, or the interface must show its limited scope. The AUD labour case is our acceptance example; newly stored labour data still do not enter the current rate-only score.
- Expected policy and the change in expected differentials deserve priority. Central-bank guidance, survey expectations, OIS prices and sovereign yields have different meanings. Do not label a two-year bond yield as an OIS-implied policy probability.
- Keep COT, retail sentiment and seasonality as optional context until they demonstrate incremental value. Repeated indicators of one mechanism must not acquire extra weight just because more feeds are available.
- Use historical information actually available on each test date. [FRED/ALFRED real-time periods](https://fred.stlouisfed.org/docs/api/fred/realtime_period.html) support vintage selection for available series; they do not solve global intraday release timing or all seven economies' vintage coverage. Latest-known-vintage reconstructions must remain labelled as such.

## Proposed stages

These are proposed priorities, not new feature approval or an activated automation.

### 1. Reliable source inputs

- Audit actual model input coverage for all seven economies, not only database availability. Complete native contracts, release proofs, short histories, units and external-account signs/windows.
- Retain reference period, publication time, first availability, revisions and source checks separately. Improve release-triggered collection through the existing coordinator; measure publication-to-ingestion delay.
- Verify provider OHLC/session identity and the unresolved NZD H1 anomaly before relying on affected technical validation.
- Acceptance: every required factor either has traceable, compatible inputs or a specific refusal. A new Australian labour release reaches the activity packet promptly; it need not mechanically change a fixed number of score points.

### 2. A broader HTF model

- Specify the economic meaning and sign of every feature before assigning weights. Retain the current rate-only rule as a baseline.
- Prioritize expected policy differentials, real-rate measures, relative activity/labour and inflation's policy implications; then comparable external financing, commodity/terms-of-trade exposure and risk/liquidity. Treat slow resilience/valuation separately where needed.
- Keep support level, change and evidence quality distinct. Normalize using only information available at the cutoff; test sensitivity and correlated-input duplication. No uncalibrated confidence percentages.
- Acceptance: identical frozen inputs reproduce the same arithmetic; all seven currencies use compatible definitions. A future hike is not automatically bullish if already priced or accompanied by a worse outlook.

### 3. Separate analysis and verification

- Code supplies canonical facts, typed calculations and source IDs. The analyst explains mechanisms, assumptions and invalidation; a separate verifier receives original evidence and checks the proposed interpretation.
- Benchmark numeric/citation fidelity, contradictions, abstention, stability and failure handling. Model agreement alone is insufficient.
- Reuse unchanged evidence, review material changes only and preserve every published version. Keep the USD0.25/day/run cap; investigate market-data access separately. History compression must retain source lineage and pass existing preflights.
- Acceptance: unsupported or stale interpretations are withheld while usable raw facts remain available. No artificial neutral score fills a missing factor.

### 4. HTF usefulness validation

- Evaluate all 21 pairs from the seven currencies at proposed one-, three- and six-month horizons. Test support level and score changes separately, including AUD/NZD rather than USD pairs alone.
- Prefer original vintages; extend history where available. One to three years of observations is model context, not automatically a statistically adequate evaluation sample.
- Freeze rules before forward tests; compare against the rate-only baseline and separate price benchmarks. Account for overlapping horizons, common currency exposure, regime dependence, uncertainty and parameter sensitivity.
- Acceptance: distinguish a reliable research process from proven directional usefulness. If the latter is weak, retain that finding and continue prospective observation without claiming an entry edge. Profitability is not a prerequisite for factual research delivery.

### 5. One minimal research workflow

- Macro: current ranking with a short change explanation and factor/source drill-down. Material news stays in Macro. Make the separate euro area selectable on the globe while retaining country desks.
- Instruments/Daily: HTF macro context beside technical state, POIs and catalyst risk. Show horizon differences and disagreements without inventing a combined trading rule or restoring the removed calculator.
- Positions/Research: retain the thesis, original evidence, invalidation and material updates. Store validation reports in Research/project documentation, with history offline unless requested.
- Acceptance: Macro, pair views and saved Positions agree on retained identities, inputs and methodology; the main interface stays concise.

### 6. Operation and selective expansion

- Propose monitored source failures, publication latency, failed reviews, backup recovery and spending controls. Run a bounded shadow period before relying on unattended operation.
- Prioritize material changes over routine notification noise. Zone/follow-up reminders remain a later proposal; no schedule or alert is activated by this plan.
- After the seven-currency core is dependable, consider CHF and further instruments according to research use. New asset classes require their own exposure models.
- Acceptance: failed providers/reviews preserve original records and last-good evidence; restart/recovery works; no duplicate jobs, silent stale conclusions or budget overruns.

## Next implementation slice

Begin with a seven-economy matrix of actual scoring inputs and missing contracts, plus access/coverage options for policy expectations. Then implement typed relative features and the analyst/verifier benchmark. Preserve current UI, policy scores and saved contexts while that work is tested. No new weights, subscriptions, model calls, scheduler or expanded UI were applied during this research task.
