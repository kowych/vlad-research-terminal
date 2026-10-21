# Fundamental Currency Analyzer — Execution Plan

Date: 2026-10-15 · Europe/Warsaw  
Status: live rates-only calculations and separately reviewed policy context. Full fundamental ratings remain withheld. The proposed next stages are in the [comparison and roadmap](research-terminal-comparison-2026-10-16.md).

## 1. Intended workflow

Official economic facts + attributed geopolitical developments → checked economy profiles → separately reviewed interpretations → daily research context. Currency-support assessments/relative pair bias can summarize that context; trade selection remains the owner's separate workflow.

Owner example is hypothetical: EUR7 / USD4 supports looking for EUR/USD longs fundamentally. It does not establish a current EUR/USD assessment, a profitable entry or a win probability. A+++ is the owner's intended setup quality, not a statistical label the system has earned.

Distinguish economic health from currency support. Inflation, growth and rates have conditional FX effects through policy expectations, external exposure, risk and what markets already price. The model must be able to abstain. A common currency score is a first projection; pair-specific shocks and regime differences can qualify or suspend its implied ordering.

Confirmed ranking scope: USD/United States, EUR/euro area, GBP/UK, NZD/New Zealand, JPY/Japan, AUD/Australia and CAD/Canada. All seven are now listed with shared profiles and source-readiness gates. CHF remains a future proposal. Treat the euro area as the currency's economic unit; member-country releases remain attributed subinputs. Other countries remain accessible but unscored until their contracts pass. Gold/indices/crypto are not economies/currencies to put into this ranking.

Owner clarification, 2026-10-16: the rating describes the broad HTF macro picture. It is separate from a trade's holding period. Use the available 12–36 months as economic context; proposed validation horizons are one, three and six months. Keep upcoming catalyst risk and technical entry timing separate. A new release must not become an unsupported instruction to chase its price reaction.

## Research reliability requirement — owner clarification, 2026-10-15

The product is a dependable morning research/work assistant. It is not a trading strategy, entry signal or promise of profit. Currency support/bias, if retained, is labelled research context. Trading-performance studies are optional separate work, not a condition for useful research delivery. This clarification supersedes the earlier mandatory trading-utility gate.

Trust means checked provenance, comparable definitions, current release readiness and honest separation of fact from interpretation. Do not promise zero real-world uncertainty or infallible models. Display a specific source gap, disagreement or unavailable conclusion instead of hiding it behind fluent text or neutral5/10.

Mandatory chain: **shared sources → deterministic fact/calculation checks → analyst with a dedicated prompt → separate verifier with its own prompt/context and original evidence → deterministic publication gate → shared Macro/Daily/Positions version**. Every material economic inference, including a rule-generated narrative, needs the separate verification stage. Raw facts and arithmetic are validated by code; no model may supply missing canonical values. The reviewer checks evidence and logic, not merely whether the prose sounds plausible. Model agreement is not independent source corroboration.

Prepared prompt specifications: [analyst v1](prompts/fundamental-analyst-v1.md) and [verifier v1](prompts/fundamental-verifier-v1.md). They are not active agents/API integrations. Each accepted interpretation retains exact evidence/candidate hashes, observation/news revisions, prompt/model/rubric versions, review results, cutoff and time. Corrections append versions. Unsupported, contradicted or insufficient-evidence conclusions cannot be published as checked. Conditional interpretations remain labelled conditional after review.

Morning view: what changed, current evidence-backed interpretation, contrary evidence and the next known release/check. Keep facts usable when analysis fails. Before asserting current readiness, use existing shared collection owners/jobs to check the critical release set; page GETs remain read-only. While checking, show that state; on failure keep last-good values with the concrete problem, and identify previous analysis as previous. Never relabel cached analysis as newly generated or hide overdue releases behind24h cooldown. No new persistent scheduler is activated by this requirement.

Evaluate inexpensive API models on the same labelled benchmark and adversarial cases before selection. Test citation/numeric/date fidelity, unsupported-mechanism rejection, disagreement/abstention, repeated-run consistency, failure behaviour, latency and actual cost. Independent contexts/prompts are mandatory; different providers/models may reduce shared failure modes but are not an untested reliability guarantee. Provider/model/budget/retention remain open; no paid API is activated here.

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

**Ranking increment, 2026-10-15:** owner selected fundamental currency support as the primary 0–10 ranking. The fixed pilot rubric, retained evidence/candidate/review/publication and separate stateless agent adapter are implemented; current scores remain withheld by open source/review gates. OpenAI connection-only authorization supersedes the previously undecided provider for this increment. Standing generation limits are now USD 0.25 per UTC day and per run under the later owner instruction. The later owner reply authorizes at most USD 1 for one run after data checks; that allowance is unused. Broader paid benchmarking is not authorized. Known shared-calendar releases can advance the existing macro coordinator, but authoritative latest-release certification remains open. [Method, commands and limits](fundamental-ranking-method.md).

**Delivered 2026-10-15:** migration050 adds a separate euro-area economy with dated membership, shared source-series links and currency identities. Common Macro API/pages at `/macro/economies/us` and `/macro/economies/euro-area` read the same observation archive. Ten added source series cover Fed target bounds/PCE and EA21 inflation, unemployment/GDP plus ECB DFR/MRO. Working acquisition/repeat/preservation/recovery checks passed. Country/globe routes remain; future globe union selection must use the stable euro-area ID/route without replacing member-country desks. Publication instants, release-aware checks, additional mandatory inputs and reviewer/API integration remain pending. See the latest overview/ledger.

Planning baseline; the later [dated USD/EUR audit](fundamental-source-audit-2026-10-15.md) records the live inventory and remaining gaps:

- Shared PostgreSQL observations, revisions, country sources, calendar, news evidence, cases, source health and saved instrument contexts already exist.
- Existing statistical adapters include FRED, Eurostat, ECB, BoE, BoJ, RBA and annual World Bank inputs. Adapter existence does not prove complete/current source coverage.
- Existing retained macro assessment is US-only and descriptive: core inflation, unemployment and effective federal funds changes over three months. It does not rank currencies or establish FX direction.
- Current nonannual statistical acquisition uses a24h cadence; annual acquisition uses seven days. A recent overall job does not prove a new critical release was checked.
- Existing news acquisition/case evidence is bounded; targeted geopolitical/energy collection remains incomplete.
- Shared Daily context already supports pinned evidence. Reuse it; do not create a second calendar/news/database stack.

## Immediate delivery order — current checkpoint, 2026-10-15

1. Implement official latest-release/version contracts in shared Macro acquisition. The reader currently cannot certify current readiness; API activation alone cannot fix it.
2. Add comparable BEA/ECB current-account and international-investment-position evidence to shared Macro series. Preserve quarter versus trailing-year flows and end-quarter stocks.
3. Add bounded histories/derived changes, original policy guidance and currency-specific current risk evidence. Keep unsupported market-pricing claims unavailable.
4. Freeze one fully ready USD/euro-area packet. Use the owner's unused one-run allowance of at most USD 1 for separate analyst/verifier requests. Publish only if all checks pass; no automatic paid correction loop.
5. Validate real revisions, reviewer quality and weight sensitivity; address unchanged-evidence reuse before routine morning operation. Expand currencies and add explicit euro-area globe selection after the pilot passes.

Latest working preflight `a912b944-539c-4647-983e-a0885eba1c50` at 23:13 Warsaw still has official-release and external-position gaps for both economies. The due FF calendar check succeeded; no model call or score publication occurred. Permanent budgets stay zero. The CLI now supports run-bound allowances, full-comparison preflight and duplicate-attempt/cost protection. [Exact gates, acceptance and commands](fundamental-ranking-method.md#one-run-attempt-and-remaining-work--2026-10-15).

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
6. Produce an analyst proposal only for changed evidence. Verify it in a separate context with the original evidence and dedicated verifier prompt; enforce deterministic publication checks. Reuse a previously accepted matching evidence/candidate/prompt/model/rule hash without relabelling its original generation time.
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

The analyst receives validated public facts and selected original documents, not private Positions/account data. It produces structured cited factor assessments, mechanisms, alternative interpretation, conflicts and invalidation. Numeric values come from typed facts. Evidence references must resolve to the same cutoff. The application validates schemas, citations, numbers/units/dates and factor permissions; unsupported effects are rejected or marked uncertain.

A separate verifier must check each material inference using the original evidence and a dedicated prompt/context. Schema/citation/number/time checks remain deterministic and override model approval. Reject unresolved factual errors and unsupported mechanisms; surface conditional conclusions and contrary evidence. Persist per-claim dispositions, exact input/candidate hashes and review versions. Revisions require re-review; source/model failures withhold affected current conclusions, while facts remain readable. Bound correction attempts; never retry until agreement.

Use a deterministic final scoring/pair-policy engine over separately reviewed, accepted structured outputs. AI can propose bounded categorical interpretations under the frozen rubric; it cannot invent data, source freshness, unobserved consensus or ad hoc score adjustments. Retain model/prompt/rule versions, exact evidence set, output and reviewer corrections. Cache unchanged input. Test repeat-run stability, news-order invariance, duplicated-story invariance, prompt injection, contradictions, provider failure and model-version changes. Numeric scoring reproducibility and LLM interpretation variability are separate checks.

Provider/model/budget/data-retention choice is open. Select with a small labelled benchmark and cost/latency measurements after approval. Do not activate a paid external service until its budget/terms are agreed. Source checks and stored facts remain usable if AI fails; a stale AI assessment is not published as a new current bias.

**Pass:** every material factual claim has valid evidence; all labelled numeric/date/source checks pass; disagreements and abstentions are visible. Missing/conflicting critical news cannot silently become neutral risk.

## 7. Stage5 — Relative pair bias and compact UI

Start with score(base)−score(quote), then check factor conflicts, pair-specific exposures, quality, current regime and the next72h catalyst window. A threshold must be met; a small or unstable gap produces Neutral/Wait. A missing side or pending critical release produces Unavailable/Wait. USD safe-haven behaviour or another regime conflict can suspend the naive ordering.

Illustrative research output only: `EUR7 · USD4 → stronger fundamental support for EUR`. This is not an instruction to enter EUR/USD. Expanded view: up to three drivers, contrary evidence, what changed and what invalidates the view. Scores, source readiness and near-term catalyst risk are separate fields. No permanent wall of methodology/status prose. Country desk holds the profile; Daily has a short Fundamental label; Positions pins original version/changes. Never replace the existing2candle/technical Bias without an explicit design decision.

Keep the owner's High CPI/PCE, US NFP and rate-decision veto separate from a fundamental direction. A valid long thesis can coexist with a temporary no-entry window. Existing strict D1 swings, untouched H4/D1/W1 FVG and the later manual zone/alert feature remain separate technical tools. Human technical confirmation remains the next step; no trade execution or automatic A+++ grade.

**Pass:** the same version produces the same fundamental result in Macro, Daily and saved context; past Positions retain original evidence; all uncertain/empty cases work; UI remains compact in ENG/RU and mobile.

## 8. Stage6 — Validate research reliability and daily usefulness

Economic/engineering checks: exact source/series identity, units/seasonality, target versus effective rates, revision/release clocks, cutoff isolation, source failure/retry, shared-view consistency, citations, reviewer independence, deterministic publication gates and unchanged-input reuse.

Create an independently reviewed reference set with correct, conditional, conflicting and deliberately invalid examples. Every seeded numeric/unit/date/citation/identity error must be rejected by deterministic checks. The verifier must reject unsupported mechanisms, hidden assumptions, claimed consensus without pre-release evidence, proposals relabelled as outcomes and duplicated stories treated as independent evidence. Measure false acceptance and false rejection against the reference labels; do not infer overall accuracy from a few passing examples. Economic judgement cases need independent editorial adjudication. Freeze the benchmark split before model/prompt selection and retain failures, disagreements and abstentions.

Exercise source outage, missed/delayed/revised release, mid-refresh changes, absent critical fields, unknown dates, analyst/verifier timeout, malformed output, source prompt injection and model/prompt version changes. Every such case must preserve last-good facts and saved history, withhold affected unchecked conclusions and show a specific limitation. Agent agreement cannot override failed deterministic checks or missing evidence. No arbitrary model confidence percentage serves as a readiness gate.

Observe morning runs through CPI/jobs/central-bank cycles. Record expected/acquired releases, measured delays, correction frequency/severity, reviewer disagreement, time/cost, and what the owner actually found useful. Mark checked status only within the explicitly covered source/metric set. Unchecked optional scope stays visible by disclosure, rather than becoming an implicit claim of complete coverage. The UI should answer what changed, why it may matter, what conflicts, what is missing and what comes next without a methodology wall.

Historical diagnostics use only known-then revisions. ALFRED dates do not establish intraday availability; revised current history is not an honest historical information set. LLM hindsight is another leakage risk. Prospective immutable evidence/review versions validate actual daily operation. No fixed observation duration alone proves reliability.

**Pass:** traceable facts, current release checks, independently reviewed bounded interpretations, reproducible publication rules, honest failure/uncertainty handling and measured usefulness for research. Backtested profit, a technical entry strategy and A+++ classification are not required deliverables. Any later trading study needs its own question and unchanged technical comparison; it must not silently redefine research-readiness acceptance.

## 9. Delivery order and completion gates

| Step | Deliverable | Gate before moving on |
|---|---|---|
| 1 | USD/EUR source/quality audit and concrete metric contract | Critical identities, access, periods and release freshness verified |
| 2 | Release-aware USD/EUR acquisition and vintages | New/unchanged/revised/delayed/failing-source cases pass |
| 3 | Frozen factor rubric, hand-worked cases, retained profiles | Conditional FX logic and abstention accepted against labelled cases |
| 4 | Analyst + separate verifier pilot | Per-claim evidence/logic checks, deterministic publication gate, benchmark and cost/retention contract pass |
| 5 | EUR/USD assessment and compact integration | Consistent versions, red-news separation, old-context preservation |
| 6 | Research-reliability benchmark + morning observation | Source/review accuracy, release readiness, failures and daily usefulness measured; no profit target |
| 7 | Add GBP/JPY, then CAD/AUD, then NZD/CHF | Each batch meets the same source/quality/semantic gates |
| 8 | Operational hardening and optional scheduling | Measured source lags, recovery, idempotence and failure visibility |

Pilot can be visible with explicit research/review state while morning observation runs. No claim of infallibility or validated trading edge follows from successful checks. No irreversible fixed deadline before source audit; estimates follow actual connector/gap scope. Use existing storage/jobs/readers with additive versioned changes, appropriate meaningful tests and backup/preservation checks. Do not rebuild the site or add many filters to present the result. Installed monitoring and the separate personal-zone reminder feature are outside this approval request.

## 10. Approval boundary

**Owner approval received, 2026-10-15:** commit current work, then start the analyzer. Checkpoint commit: `0ca699c`. The [first USD/EUR audit](fundamental-source-audit-2026-10-15.md) and repeatable read-only command are delivered. Continue routine shared-data implementation under this approval. Paid sources/AI budget remain unresolved; no spend is authorized. The paragraphs below preserve the original proposal and pre-approval boundary.

This document requests approval of the staged plan, USD/EUR-first pilot, proposed eight-currency expansion, evidence-based0–10 support scale, separate AI interpretation/deterministic scoring and explicit data-readiness gates. Exact factor weights/thresholds, paid market/news coverage and AI provider/budget are unresolved implementation-design outputs, not established contracts or authorized expenditure.

Until approval: documentation/research only. No application/schema changes, source collection job, AI call, score publication, worker/scheduler installation or deployment for this feature.

## Primary references checked2026-10-15

- [ECB monetary transmission](https://www.ecb.europa.eu/mopo/intro/transmission/html/index.en.html): expectations, asset prices and exchange-rate channels; not a numeric currency-ranking recipe.
- [BIS Bulletin124,2026](https://www.bis.org/publications/bulletin-124-monetary-policy-transmission-exchange-rates-role-currency-carry-trades): positioning/leverage can change FX responses to policy.
- [BLS API](https://www.bls.gov/developers/home.htm), [BEA API](https://apps.bea.gov/api/signup/): programmatic statistical data/metadata access; future connector validation still required.
- [Eurostat API introduction](https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-introduction): API dataset updates twice daily when newer data exists; current datasets do not provide a complete past-vintage archive. Release publications and locally retained vintages need separate handling.
- [ECB data service](https://data.ecb.europa.eu/help/getting-data-web-services-sdmx-0), [ECB API data parameters](https://data.ecb.europa.eu/help/api/data): documented SDMX retrieval, update/history parameters. Search retrieved documentation; one direct data-help page fetch returned503, illustrating that documented access is not a service-availability guarantee.
- [FRED/ALFRED real-time periods](https://fred.stlouisfed.org/docs/api/fred/realtime_period.html): historical vintage selection; date-level vintage access is not proof of exact intraday availability.


Standing-budget change2026-10-15: owner approved USD 0.25 permanently, applied as daily UTC and per-run caps. Config is enabled; source/review gates remain. The prior explicit one-run USD 1 exception remains unused. This supersedes earlier zero recurring-budget statements; no model call or scheduler was started.


## Seven-currency expansion — owner request, 2026-10-15

GBP, NZD, JPY, AUD and CAD now join USD/EUR in the current ranking universe and profile navigation. Existing shared country identities/facts are reused; the globe and saved Positions remain. The v2 rubric changes only the version/universe and retains v1 weights/anchors/horizon. Old rubric/packets remain historical; no score is invented for missing data.

Next source work now covers all seven currencies. NZD/CAD need native critical collection; GBP needs current inflation/activity/labour, JPY needs CPI/core and policy-target definitions, AUD needs current decision/native-period/release proof. Every currency still needs comparable external evidence and fresh reviewed risk inputs. Use the current shared archive/coordinator; retain existing FX/annual facts as background. No new provider/model call or budget increase occurred. [Coverage matrix and limits](fundamental-ranking-method.md#seven-currency-scope--2026-10-15).

## Official statistics and release checks — 2026-10-16

Delivered native ONS/StatCan/BoC/StatsNZ/SBJ-eStat/ABS intake through the shared Macro coordinator, immutable observation-bound release checks, honest source details and lossless model-input encoding. Added 40 series/4,876 observations; all preceding records and unrelated tables preserved. Both independent model contexts fit the current evidence. No AI inference or score publication.

Next work, in order:
1. Verify policy targets, effective dates, decisions and guidance for each currency. Resolve ordinary public access for RBNZ; do not substitute FX or a money-market average.
2. Complete US/euro-area publisher-edition proof and native Japanese activity/external inputs.
3. Add bounded same-cutoff histories and typed calculations with observation lineage. Align nominal GDP, current-account flows and position signs before comparison.
4. Refresh and review calendar/risk evidence, then test analyst/verifier performance on labelled examples.
5. Freeze a fully ready packet and use the unused one-run $1 allowance. Publish only after both reviews and host checks pass.

Standing budget remains $0.25 per UTC day/run. No scheduler is installed. Euro area remains separate; future globe selection must preserve member desks/history. Evidence and operational limits: [source intake report](fundamental-source-intake-2026-10-16.md).


## Dynamic currency-strength clarification — 2026-10-16

Confirmed: dynamic fundamental strength with current level, historical change and explained drivers. Default context36 months, optional12/24. The JPY example tests monetary/funding-regime change; it must not hardcode JPY below USD or force an inverse USDJPY response.

Delivered: historical source reader/API/viewer, actual coverage, time/unit lineage, strict temporal boundaries and history readiness blocking. Remaining: complete remaining required histories and policy continuity (NZ CPI backfilled on2026-10-16), verify policy targets/paths, build compatible relative features with calculation lineage, bind bounded historical evidence into each separately reviewed assessment, validate a new method version, retain genuine assessment steps and add reviewed FX attribution. Two v2 prompt drafts remain inactive. Economic evidence changes, source-health changes and price-only updates need separate handling under the $0.25 cap. [Specification](fundamental-dynamic-strength.md).

## Current pilot · 2026-10-16

Seven monetary-only scores are published. Full fundamentals remain withheld. Profile history viewing was removed; history serves offline validation. The fixed-policy21-pair test found no stable predictive edge. See [test](fundamental-pair-backtest-2026-10-16.md) and [scope](fundamental-dynamic-strength.md). Next:expectation/vintage contracts and the remaining full-rating inputs, then frozen-method validation.


## Comparable tools and next stages · 2026-10-16

Public first-party research found close product analogues and a useful point-in-time FX scorecard reference. Proposed order: reliable source contracts → broader HTF model → separate review → usefulness validation → minimal shared workflow → operation/expansion. The existing USD0.25/day/run cap and current scope remain. No implementation, score/model call or automation was started. [Comparisons, evidence, stages and acceptance](research-terminal-comparison-2026-10-16.md).


## Reliable inputs started · 2026-10-16

Owner approved stage1 within the existing architecture. Delivered a read-only seven-economy source/actual-input view, observation lineage/latency and native NZ CPI history through existing shared readers/coordinator. NZ history gap cleared; current policy scores remain unchanged. Stage1 still needs remaining source/release/policy contracts, Japanese inputs, external comparisons and verified expectations access; no new UI, store, paid call or scheduler. [Evidence, checks and remaining work](fundamental-source-intake-2026-10-16.md#reliable-input-increment--2026-10-16).

## Native external inputs · 2026-10-17

USD/EA21/JPY contracts now join the existing shared intake and calculation path. Six economies calculate; EUR waits for matching NIIP quarter. No readiness gate or scoring weight changed. Next: remaining publisher-edition/policy/guidance contracts and Japanese activity/labour; verify comparable external definitions and expectations access; refresh risk evidence before a separate analyst/verifier run. [Results and limits](fundamental-source-intake-2026-10-16.md#native-usd-ea21-and-jpy-inputs--2026-10-17).

## Rating availability repaired · 2026-10-17

Separated source-gated numeric calculations from exact-input,24h interpretation approval. Calendar rollover or missing/expired review no longer hides current numbers. Unreviewed pairs retain only numeric comparisons; genuine source gaps still block them. Current seven-currency review restored for$0.021078; no automatic paid schedule. Full-factor source/review and HTF validation work remains. [Implementation/checks](fx-tracker-migration.md#rating-calculation-and-review-lifecycle--2026-10-17).

## Market-implied rates — implementation plan, 2026-10-20

Status: GBP source/calculation pilot implemented; remaining currency sources, shared assessment/UI integration and composite scoring remain proposed. Owner stopped technical-entry backtests. The POI experiments do not validate or reject the owner's actual trading process. Focus: an auditable HTF monetary backdrop.

### 1. Prove data access

Audit quotes, history, publication time, storage/derived-use rights, cost and liquidity before choosing a provider. Public product documentation is not a working or licensed feed. The $0.25 AI cap does not authorize a market-data subscription.

| Currency | Candidate | Confirmed boundary |
|---|---|---|
| GBP | [BoE SONIA OIS curves](https://www.bankofengland.co.uk/statistics/yield-curves) | Public archive; no API; fitted/revisable, continuous compounding; target publication next business day noon. Validate actual files and short tenors. |
| USD | [CME Fed Funds futures](https://www.cmegroup.com/markets/interest-rates/stirs/30-day-federal-fund.html) | References average effective overnight rates. Validate settlement-strip access, history and rights; distinguish EFFR from target midpoint. |
| AUD | [ASX cash-rate futures](https://www.asx.com.au/markets/trade-our-derivatives-market/futures-market/rba-rate-tracker) | Tracker uses cash futures and updates EOD. Full strip/history and collection rights still need proof. Public RBA F1 OIS columns last contain values on 1December2022 in the downloaded19October2026 edition. They are unusable for current expectations. |
| EUR | [Eurex €STR futures](https://www.eurexgroup.com/ex-en/markets/int/mon/3m-euro-str-futures) or verified €STR OIS | Contract exists; usable quote/history access and liquidity not yet validated. ECB government curves are not OIS. |
| JPY | [OSE TONA futures](https://www.jpx.co.jp/english/derivatives/products/interest-rate/3m-tona-futures/index.html) or verified TONA OIS | Compounded overnight reference; access, depth and usable history still need proof. |
| CAD | [Montréal CORRA futures](https://www.m-x.ca/en/markets/interest-rate-derivatives/cra) or verified CORRA OIS | Quarter reference differs from delivery month. Access, history and depth still need proof. |
| NZD | Verified NZD overnight/OCR OIS feed | Unresolved. [RBNZ B2](https://www.rbnz.govt.nz/statistics/series/exchange-and-interest-rates/wholesale-interest-rates) lists conventional interest-rate swaps; these cannot silently become OCR expectations. |

Start with GBP's public OIS files. Add USD/AUD when actual access passes. Expand to all seven only with equivalent definitions. A partial pilot can show supported currencies but cannot produce a comparable seven-currency expectations score. If free sources fail, prepare provider coverage/cost options before any purchase.

**Pass:** retain one current source sample plus a historical sample, exact contract/curve definitions, timestamp precision and rights for each enabled currency. An unavailable currency stays unavailable.

### 2. Use the shared acquisition path

Extend `ingestion/macro_adapters.py` and the existing explicit `macro-worker.mjs`, not a second scheduler. Reuse `sources`, `source_series`, `economy_source_series`, `macro_dataset_snapshots`, immutable `observations` and refresh-state/lock/backoff controls. Use additive migrations only for missing identities or required contract metadata.

Native series identify benchmark, contract/reference window or curve/tenor; preserve settlement/bid/ask type, units, compounding, day count, exchange timezone, observation close, publisher availability, acquisition/vintage, revision and source breaks. Separate native quotes from derived curves. Snapshot original responses and retain hashes. Historical downloads are current-vintage unless original availability is proved. Start storing daily vintages now.

**Pass:** Macro and research readers return identical original IDs at one cutoff. A source error retains prior evidence without marking it current. Tests cover revisions, DST, holidays, missing contracts, illiquidity, future-known data, source changes and idempotent acquisition. Page reads perform no network calls. Register new sources in the existing operational refresh command; a recurring worker remains a separate explicit operations decision.

### 3. Calculate a comparable expectations layer

First version: one precisely defined forward overnight-rate window, then additional horizons. Proposed standard: the annualized three-month forward overnight rate beginning six calendar months from valuation; later the same window beginning in three/twelve months. This is an implied future period rate, not the actual policy target on a particular date and not a probability.

Build from verified discount factors or contract windows. Convert quote/day-count/compounding conventions explicitly. Futures prices imply averages over their actual reference windows; do not treat `100-price` as the post-meeting target. Handle realized days in partially elapsed contracts, known meeting/effective dates, effective-to-target basis, and any justified convexity adjustment. Use a versioned, tested curve method; unsupported interpolation/extrapolation or absent basis leaves the output missing. Record any unresolved premium/model assumption.

Calculate in basis points:
- Implied forward rate and change over5/20 trading sessions.
- Forward minus matched current overnight benchmark; target difference only when its basis is supported.
- Base-minus-quote forward differential and its5/20-session change for every covered pair, including AUD/NZD.

Separate repricing of an unchanged future window from mechanical roll-down of a rolling horizon. Align comparisons to the latest common eligible market date/cutoff; never mix today's close with another currency's older quote as current. Freshness follows each publisher's calendar and release lag. Stale/missing expectations block only the affected expectations result; current-rate calculations retain their own gates.

**Pass:** hand calculations reproduce at least two currencies and a cross. A second deterministic implementation checks conversions, signs and lineage. Arithmetic requires no LLM. This does not establish predictive power.

### 4. Publish compact context, then assess scoring

Add a versioned expectations result to the existing assessment packet and shared context reader. Macro, Daily and Positions reuse that result; saved Positions remain pinned. First UI: one forward-rate field and20-session repricing, with source/as-of details on expansion. No new page, composite weight or trading signal.

Keep current rate-only scores unchanged during the pilot. Separate deterministic values from interpretation. If explanatory text is generated, use the existing independent analyst/verifier contexts and budget gates. They may explain cited changes and conflicts; they cannot supply absent quotes or probabilities.

A single combined0–10 score requires a separate frozen method: scale, relative-peer universe, weights, missing-data rules and no double count of current rates versus forward levels. Fix these before evaluating outcomes. Until then show the two monetary dimensions separately.

**Pass:** revisions change the right shared context once; unchanged evidence does not create repeated versions or calls. All values expose original evidence and actual dates. Missing coverage never silently changes the peer set.

### 5. Check usefulness without inventing an entry system

Observe daily inputs through policy/release changes and record stale days, corrections and evidence conflicts. If enough defensible history exists, freeze1/3-month FX direction comparisons against current rates alone on identical dates, including crosses. Use historical known times where available; label revised-history experiments. Compare repricing with subsequent returns, not same-period FX moves. No FVG, swing, stop or exit model. Uncertain results remain uncertain.

This can establish data reliability and assess incremental association. It cannot promise a trading edge. The first concrete implementation task is the GBP OIS file/access contract and a reproducible forward-rate calculation, followed by a two-currency pilot.


### GBP pilot checkpoint — 2026-10-20

Implemented source intake and a read-only calculation for GBP. Public BoE archive/current-month files feed7 zero nodes through the existing Macro worker. No new store or scheduler.3-year retained history has757 curve dates/5,299 values; original historical availability remains unknown.

Pilot window uses fixed year fractions0.5–0.75 under ACT/365F, rather than exact calendar-month target dates. Native continuously compounded zero rates produce a simple annualized period forward. Prior curves are compared over the same absolute future window via explicit linear log-discount interpolation, with no extrapolation. Rolling deltas and roll-down are separate.5/20 lookbacks count saved curve dates and report actual reference dates; absent/sparse history withholds deltas.

On16October:6×9m forward4.63207493%;20-date rolling+3.70863bp, same-window−4.15842bp, roll-down+7.86706bp. Independent Decimal/source replay agrees. Results are diagnostics at `fundamental:expectations` and existing source API; no score/interpretation/UI change. The required second currency and cross comparison are still missing, so the full comparable-layer acceptance has not passed.

First resolve existing NZD policy-source blockage (BIS9October; normal RBNZ HTML/XLSX403), then validate actual USD/AUD quote access. No provider subscription or paid request is authorized by the AI budget. No technical-entry experiment resumed.
