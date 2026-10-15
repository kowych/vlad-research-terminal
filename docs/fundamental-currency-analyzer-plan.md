# Fundamental Currency Analyzer — Execution Plan

Date: 2026-10-15 · Europe/Warsaw  
Status: **Awaiting owner approval. Planning only.**

## 1. Intended workflow

Official economic facts + attributed geopolitical developments → economy profiles → currency-support assessments → relative pair bias → separate H4+ technical review → owner's trade decision.

Owner example is hypothetical: EUR7 / USD4 supports looking for EUR/USD longs fundamentally. It does not establish a current EUR/USD assessment, a profitable entry or a win probability. A+++ is the owner's intended setup quality, not a statistical label the system has earned.

Distinguish economic health from currency support. Inflation, growth and rates have conditional FX effects through policy expectations, external exposure, risk and what markets already price. The model must be able to abstain. A common currency score is a first projection; pair-specific shocks and regime differences can qualify or suspend its implied ordering.

Scope proposal: pilot USD/United States and EUR/euro area, then GBP/UK, JPY/Japan, CAD/Canada, AUD/Australia, NZD/New Zealand, CHF/Switzerland. Treat the euro area as the currency's economic unit; member-country releases remain attributed subinputs. Other countries remain accessible but unscored until their contracts pass. Gold/indices/crypto are not economies/currencies to put into this ranking.

Owner's holding horizon remains1–3 days. Propose a slower macro thesis over the coming weeks plus a separate next72h catalyst/risk view. A changed monthly statistic must not become a late instruction to buy after its price effect. Keep H4+ price-location screening and manual technical confirmation separate from this fundamental model.

## Mandatory shared-network requirement — owner clarification,2026-10-15

Macro statistics, country/geopolitical news, the fundamental analyzer, Daily and Positions form one evidence network. The analyzer is another consumer/producer of the existing shared model, not an independent app, duplicated macro store or separate news feed.

- Reuse canonical economy/currency/country/instrument IDs, source-series IDs, observation/revision IDs, calendar occurrences and news occurrence/case/publication IDs. Euro-area aggregates and national evidence remain distinct.
- New statistical or geopolitical acquisition enters the common archive and becomes available to Macro as well as the analyzer. Do not create an analyzer-only collector/cache that leaves Macro stale.
- Assessments reference these exact facts and news revisions. A user can trace pair bias → currency/economy assessment → factor → observation/event → source. Interpretation and economic transmission links remain separate from observed facts.
- Existing source owners perform acquisition. Coordinate their checks/budgets, readiness and assessment publication; do not run duplicate fetches merely because another page requests the data.
- Shared means consistent facts/quality for the same cutoff. Historical Positions retain their original pinned evidence; current updates are separate versions.
- PostgreSQL and existing versioned repositories remain the starting architecture. “One network” does not itself require a new graph database, graph screen or service stack.

Stage1 must map this network and identify duplicated/missing links. Integration acceptance must prove that Macro and the analyzer select the same observation/revision at the same cutoff, shared geopolitical changes propagate into both views, pair bias traces to real evidence, and corrections append versions without rewriting saved Positions.

## 2. Confirmed current implementation

Code inspection, not a new live database coverage audit:

- Shared PostgreSQL observations, revisions, country sources, calendar, news evidence, cases, source health and saved instrument contexts already exist.
- Existing statistical adapters include FRED, Eurostat, ECB, BoE, BoJ, RBA and annual World Bank inputs. Adapter existence does not prove complete/current source coverage.
- Existing retained macro assessment is US-only and descriptive: core inflation, unemployment and effective federal funds changes over three months. It does not rank currencies or establish FX direction.
- Current nonannual statistical acquisition uses a24h cadence; annual acquisition uses seven days. A recent overall job does not prove a new critical release was checked.
- Existing news acquisition/case evidence is bounded; targeted geopolitical/energy collection remains incomplete.
- Shared Daily context already supports pinned evidence. Reuse it; do not create a second calendar/news/database stack.

## 3. Stage1 — Data and source audit

Deliver a series matrix before building a score. For every currency/metric record official publisher, exact series ID, definition, geographic scope, unit, seasonal adjustment, frequency, release calendar/timezone, revision policy, available history, acquisition rights/limits, fallback and measured lag. Inspect actual saved coverage and failing/missing adapters. Confirm that series ID and definition agree.

Proposed source owners, subject to endpoint/access verification:

| Currency | Statistical and policy publishers |
|---|---|
| USD | BLS, BEA, Federal Reserve; Treasury for applicable yields; FRED/ALFRED as explicit redistribution/vintage routes |
| EUR | Eurostat, ECB; euro-area aggregates and a documented comparable yield proxy |
| GBP | ONS, Bank of England |
| JPY | Statistics Bureau, Cabinet Office, MHLW, Bank of Japan |
| CAD | Statistics Canada, Bank of Canada |
| AUD | ABS, Reserve Bank of Australia |
| NZD | Stats NZ, Reserve Bank of New Zealand |
| CHF | Swiss Federal Statistical Office, SECO, Swiss National Bank |

Core profile: headline/core consumer inflation; unemployment and employment momentum; real GDP/activity; actual policy decision/target and published guidance. Add wages, consumption/industrial output,2Y yields, trade/current account and energy/trade exposure where comparable. Use PMI or market-implied policy paths only after reliable permitted access is confirmed. Annual structural data describes exposure, not this week's growth impulse.

Policy target, target range and effective overnight rate are distinct. In particular, do not use the current US DFF series as the FOMC target, or automatically use ECB MRO as the sole measure of its policy stance. Define the representative rate and regime per bank.

Target history: 10 years of monthly/quarterly/daily macro series where available; retain longer existing observations. Seek actual historical vintages separately. News: bounded 90-day recent ingestion plus relevant continuing cases; older event studies only from time-stamped source evidence, not an LLM's reconstructed memory.

**Pass:** all critical pilot series have tested identity/access and explicit release/freshness rules; missing inputs and cost/licensing blockers are enumerated. A blank is never filled by AI.

## 4. Stage2 — Comparable facts and release-aware refresh

Normalize like-for-like periods/units, preserving originals. Do not compare annualized US GDP growth directly with nonannualized quarterly euro-area growth. Preserve seasonality, flash/final/revised identity, changing statistical definitions and country-specific labour definitions. Compute changes in percentage points where appropriate; never silently substitute nominal for real GDP.

Retain reference period, official release instant when known, first local availability, source revision/vintage, latest successful check, source identity and content hash. Unknown release instants stay unknown. Corrections append history. Link each scored feature to original observations.

Manual Refresh pipeline:

1. Create one job; share existing locks/budgets and source adapters.
2. Check relevant release schedules and current critical source versions, with conditional requests/caching where valid. Do not silently skip a due critical release because a24h cooldown has not expired.
3. Fetch new/revised macro observations, relevant policy publications, geopolitical changes and permitted market proxies.
4. Validate expected newest periods and source consistency. If a release occurs during acquisition, recheck that source before publishing a current assessment.
5. Freeze a common assessment cutoff; select facts available by that cutoff.
6. Produce/validate AI interpretation only for changed evidence. Reuse unchanged analysis by content/rule/model hash, without relabelling its original generation time.
7. Publish a coherent version with per-economy readiness. A pair requires both sides ready under the same assessment run/cutoff policy.

Freshness states: current latest release; awaiting scheduled/new release; acquisition delayed; source unavailable/conflicting. Store acquisition latency separately from reference-period age. A monthly observation can remain the latest official value for weeks. A green check time must not pretend it describes today's economy.

Per-source acceptable lag is a measured contract, not one universal TTL. Proposed latency bands must be tested on real release cycles before promotion; do not claim a guaranteed5minute service from daily API updates. Critical missing/stale/conflicting facts suspend current scores/bias; retain the last valid version as historical. Optional missing inputs reduce explicit completeness and may suspend a factor; do not reweight a different subset into an apparently comparable score.

**Pass:** a new release, revision, unchanged check, delayed source, failure, mixed completion and mid-refresh release all produce honest state/version behaviour. Repeated refresh does not fabricate economic changes.

## 5. Stage3 — Economic profiles and currency rubric

Build a traceable profile before a headline number:

- Inflation: level, core/headline mix, momentum over3/6months, base effects and distance from the bank's actual target.
- Growth/labour: real activity momentum, unemployment changes, employment/wage evidence and recession/stagflation conflicts.
- Policy: target/decision, guidance, divergence from prior guidance, expected direction and evidence for repricing.
- External position: trade/current account, energy/import exposure, funding vulnerability; distinguish structural backdrop from a recent shock.
- Geopolitical/risk state: verified economic channel, scenario, affected currencies, contradictions and active-event status.

An economic improvement, an inflation acceleration and a currency-positive surprise are not the same observation. Consensus surprise is computed only if the correct expectation was saved before the actual release. Missing old consensus stays missing.2Y yields are an explicit proxy with term/credit/liquidity effects, not invented OIS odds. Without a verified expectations source, label that limitation and withhold claims about what was already priced.

Propose a shared0–10 currency-support scale with a neutral midpoint, separate evidence completeness and separate interpretation uncertainty. It is not a percentile, probability of profit or confidence percentage. Use common factor anchors with documented country-specific transformations; adding an economy must not mechanically change the old scores. Avoid extra decimal precision.

Design candidate factor blocks: policy/repricing, growth/labour, external position and risk. Inflation informs policy interpretation and the macro regime; prevent double counting the same CPI release across several bonuses. Preserve a detailed profile even if a composite score is unavailable.

Write a factor rubric, weights, bounds, missing-input rules, neutral band, pair-gap threshold and change/invalidation rules using a separate design set. Freeze/version them **before** evaluation. No weights are asserted validated in this plan. An LLM cannot choose different hidden weights on each refresh or infer the outcome from subsequent prices.

**Pass:** hand-worked inflation/policy, growth/policy-conflict, expected-hike, energy-shock, safe-haven and missing-data cases reproduce an understandable score or explicit abstention.

## 6. Stage4 — Geopolitical evidence and bounded AI

Reuse the current source revisions, occurrences, cases, exposures and publication contracts. Extend targeted sources only where important economic channels are missing. Respect acquisition/reuse permissions; do not promise licensed live wires from RSS.

Each relevant event retains: original source/time; event versus report time; attributed facts and proposals; actor/affected economy; channel (energy, trade, sanctions, shipping, fiscal/credit or risk demand); status; contrary evidence; affected currencies and review/expiry condition. Deduplicate a continuing event across publishers. Publisher nationality does not establish currency exposure. No currency penalty from every conflict headline. An official statement is evidence of a statement, not automatic independent confirmation of its claimed outcome.

AI receives validated public facts and selected original documents, not private Positions/account data. It produces structured cited factor assessments, mechanisms, alternative interpretation, conflicts and invalidation. Numeric values come from typed facts. Evidence references must resolve to the same cutoff. The application validates schemas, citations, numbers/units/dates and factor permissions; unsupported effects are rejected or marked uncertain.

Use a deterministic final scoring/pair-policy engine over accepted structured outputs. AI can propose bounded categorical interpretations under the frozen rubric; it cannot invent data, source freshness, unobserved consensus or ad hoc score adjustments. Retain model/prompt/rule versions, exact evidence set, output and reviewer corrections. Cache unchanged input. Test repeat-run stability, news-order invariance, duplicated-story invariance, prompt injection, contradictions, provider failure and model-version changes. Numeric scoring reproducibility and LLM interpretation variability are separate checks.

Provider/model/budget/data-retention choice is open. Select with a small labelled benchmark and cost/latency measurements after approval. Do not activate a paid external service until its budget/terms are agreed. Source checks and stored facts remain usable if AI fails; a stale AI assessment is not published as a new current bias.

**Pass:** every material factual claim has valid evidence; all labelled numeric/date/source checks pass; disagreements and abstentions are visible. Missing/conflicting critical news cannot silently become neutral risk.

## 7. Stage5 — Relative pair bias and compact UI

Start with score(base)−score(quote), then check factor conflicts, pair-specific exposures, quality, current regime and the next72h catalyst window. A threshold must be met; a small or unstable gap produces Neutral/Wait. A missing side or pending critical release produces Unavailable/Wait. USD safe-haven behaviour or another regime conflict can suspend the naive ordering.

Illustrative output only: `EUR7 · USD4 → EUR/USD Long watch`. Expanded view: up to three drivers, contrary evidence, what changed and what invalidates the view. Scores, source readiness and near-term catalyst risk are separate fields. No permanent wall of methodology/status prose. Country desk holds the profile; Daily has a short Fundamental label; Positions pins original version/changes. Never replace the existing2candle/technical Bias without an explicit design decision.

Keep the owner's High CPI/PCE, US NFP and rate-decision veto separate from a fundamental direction. A valid long thesis can coexist with a temporary no-entry window. Existing strict D1 swings, untouched H4/D1/W1 FVG and the later manual zone/alert feature remain separate technical tools. Human technical confirmation remains the next step; no trade execution or automatic A+++ grade.

**Pass:** the same version produces the same fundamental result in Macro, Daily and saved context; past Positions retain original evidence; all uncertain/empty cases work; UI remains compact in ENG/RU and mobile.

## 8. Stage6 — Validate economic integrity and trading usefulness separately

Economic/engineering checks: identities, units/seasonality, target versus effective rates, revisions and release clocks, cutoff isolation, source failure/retry, atomic readiness, citations/contradictions, score explanations and unchanged-input reuse.

Trading research must use information actually known then. ALFRED vintages do not automatically establish an intraday release/availability time; sources with only revised current history cannot support an honest historical information set. Historical source access must be validated per series. LLM hindsight/memorized later events is another leakage risk: retrospective language-model narratives are scenario tests, not clean historical alpha evidence.

Pre-register the rulebook/test periods and measure 1/3/5 trading-session outcomes, with 1/3 primary for the owner's horizon. Existing covered FX D1 history is approximately five years and native H4 approximately three; ten years of macro normalization history does not create a ten-year price/setup test. Compare: no fundamental filter; deterministic macro-only; macro+accepted geopolitical interpretation; each combined with the same unchanged technical setups. Separate direction-screen usefulness from trade returns; only known setup/entry/exit/cost data permits the latter. Include appropriate spread/slippage/financing, opportunity retained, fewer charts reviewed, lead time, turnover and bias flips. Account for correlated currencies and overlapping holding windows; one US release is not many independent observations because it affects several pairs.

Use chronological blocks and sensitivity checks without repeated holdout tuning. Already examined historical data is not a fresh unseen test. Start prospective immutable snapshots as soon as the pilot is approved for collection. Propose at least8–12weeks of observation spanning CPI/jobs/central-bank cycles; extend for insufficient independent events. Duration alone is not proof of edge.

If only software/data integrity passes, publish a research assessment with that status, not a validated A+++ selector. If the filter does not improve useful selection, revise the hypothesis or omit the composite; do not manufacture favourable metrics.

**Pass:** reproducible economic provenance, explicit uncertainty, honest historical coverage, matched comparisons and a prospective assessment of usefulness. No preset win-rate/alpha promise.

## 9. Delivery order and completion gates

| Step | Deliverable | Gate before moving on |
|---|---|---|
| 1 | USD/EUR source/quality audit and concrete metric contract | Critical identities, access, periods and release freshness verified |
| 2 | Release-aware USD/EUR acquisition and vintages | New/unchanged/revised/delayed/failing-source cases pass |
| 3 | Frozen factor rubric, hand-worked cases, retained profiles | Conditional FX logic and abstention accepted against labelled cases |
| 4 | Bounded geopolitical/AI pilot | Factual references/outputs stable enough; cost/retention contract set |
| 5 | EUR/USD assessment and compact integration | Consistent versions, red-news separation, old-context preservation |
| 6 | Historical diagnostic study + prospective shadow | Integrity/usefulness measured separately; gaps and limits documented |
| 7 | Add GBP/JPY, then CAD/AUD, then NZD/CHF | Each batch meets the same source/quality/semantic gates |
| 8 | Operational hardening and optional scheduling | Measured source lags, recovery, idempotence and failure visibility |

Pilot can be visible as research while the forward shadow runs, but must not be labelled statistically validated. No irreversible fixed deadline before source audit; estimates follow actual connector/gap scope. Use existing storage/jobs/readers with additive versioned changes, appropriate meaningful tests and backup/preservation checks. Do not rebuild the site or add many filters to present the result. Installed monitoring and the separate personal-zone reminder feature are outside this approval request.

## 10. Approval boundary

This document requests approval of the staged plan, USD/EUR-first pilot, proposed eight-currency expansion, evidence-based0–10 support scale, separate AI interpretation/deterministic scoring and explicit data-readiness gates. Exact factor weights/thresholds, paid market/news coverage and AI provider/budget are unresolved implementation-design outputs, not established contracts or authorized expenditure.

Until approval: documentation/research only. No application/schema changes, source collection job, AI call, score publication, worker/scheduler installation or deployment for this feature.

## Primary references checked2026-10-15

- [ECB monetary transmission](https://www.ecb.europa.eu/mopo/intro/transmission/html/index.en.html): expectations, asset prices and exchange-rate channels; not a numeric currency-ranking recipe.
- [BIS Bulletin124,2026](https://www.bis.org/publications/bulletin-124-monetary-policy-transmission-exchange-rates-role-currency-carry-trades): positioning/leverage can change FX responses to policy.
- [BLS API](https://www.bls.gov/developers/home.htm), [BEA API](https://apps.bea.gov/api/signup/): programmatic statistical data/metadata access; future connector validation still required.
- [Eurostat API introduction](https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-introduction): API dataset updates twice daily when newer data exists; current datasets do not provide a complete past-vintage archive. Release publications and locally retained vintages need separate handling.
- [ECB data service](https://data.ecb.europa.eu/help/getting-data-web-services-sdmx-0), [ECB API data parameters](https://data.ecb.europa.eu/help/api/data): documented SDMX retrieval, update/history parameters. Search retrieved documentation; one direct data-help page fetch returned503, illustrating that documented access is not a service-availability guarantee.
- [FRED/ALFRED real-time periods](https://fred.stlouisfed.org/docs/api/fred/realtime_period.html): historical vintage selection; date-level vintage access is not proof of exact intraday availability.
