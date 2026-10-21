# Fundamental currency ranking

Status:nine calculated monetary scores in Macro below the calendar; full fundamental scores remain withheld. Standing budget:USD0.25 per UTC day/run. The separate USD1 exception is unused.

## Meaning and scale

Rank economies by fundamental support for their currencies over a one-to-three-month research horizon. Economic health is an input, not the target score. A rate level, inflation release or GDP change alone does not establish a currency direction. The full-fundamental v2 rubric covers USD, EUR, GBP, NZD, JPY, AUD and CAD. The active monetary v4 calculation covers all9 currencies, including CHF/PLN. Every level term uses observed policy; available forwards remain separate. The v3 mixed-horizon method remains archived. EUR uses the separate euro-area economy; member-country desks retain their identities. The v1 two-economy rubric remains archived unchanged.

| Factor | Weight | Required judgement |
|---|---:|---|
| Policy and expectations | 40% | Verified policy stance/guidance and evidenced expectations; no invented surprise or pricing. |
| Growth and labour | 25% | Activity and employment channels with their policy/regime conditions. |
| External position | 15% | Comparable external/funding exposure; distinguish structural data from recent shocks. |
| Risk and geopolitical channels | 20% | Cited active channel, currency exposure, contradictions and invalidation. |

These weights are design choices, not validated economic coefficients. They are fixed in `data/currency-support-rubric-v2.json`; the full rubric is hashed. Its factors, anchors, weights and horizon equal v1; only its version and universe change. Inflation informs policy and regime, without a separate bonus. The verifier checks overlapping mechanisms. The same statistic may provide context to several factors but cannot justify duplicating one economic effect.

Accepted factor categories map to 0, 2.5, 5, 7.5 or 10. The composite is the weighted sum, rounded once to one decimal. Five means reviewed balanced evidence. Missing is null, never five; all factors are required and weights are never redistributed. Equal displayed scores share rank, using competition ranks. Adding another economy does not renormalize existing scores; changing the comparison universe requires a new rubric version and review. A score is neither a profit probability nor a trading instruction.

Hand calculation: factor scores 10, 7.5, 5 and 2.5 yield `10×0.40 + 7.5×0.25 + 5×0.15 + 2.5×0.20 = 7.125`, displayed as 7.1. This is a synthetic calculation test, not an assessment of any economy. More judgement/reference-set, weight sensitivity and prospective-use validation remain required before treating the pilot method as established. [OECD/JRC guidance](https://www.oecd.org/en/publications/handbook-on-constructing-composite-indicators-methodology-and-user-guide_9789264043466-en.html) supports transparent construction and sensitivity checks; it does not prescribe these factors or weights.

## Evidence and separate review

One repeatable-read cutoff freezes shared observations, exact source-series definitions/UUIDs, original publisher news revisions, news publication identity and shared calendar revisions/period evidence. No Position, account, private thesis or attachment is sent to a model. A global news revision is context, not automatic evidence of a currency's exposure. Original publisher payloads and classifier limitations remain available to the verifier. The bounded packet is not a complete archive of world news or all economic releases.

The analyst and verifier use different prompts and separate stateless API requests. The verifier receives the original packet plus candidate and deterministic checks. It receives no analyst conversation or hidden reasoning. The host supplies evidence/candidate/rubric hashes, model/response/context IDs and prompt versions. Every factor has a claim disposition. Conditional acceptance retains assumptions and a visible label. Unresolved factual errors, unsupported claims, missing inputs or incomplete review coverage withhold the score.

Numbers are exact typed observation quotes: ID, value string, native unit and reporting period. Free mechanism/invalidation/assumption/conditional-label prose cannot add numeric characters. This protects numeric rendering, not every possible semantic error. Deterministic checks cannot prove an economic mechanism; reviewer quality still needs an independently adjudicated benchmark. Model agreement does not establish truth or independent source corroboration.

Migration051 retains runs, candidates, reviews, ranking publications and spend events in five append-only tables. Import commands are operator assertions of review provenance; they do not authenticate that an external model performed the declared call. The API runner supplies actual response IDs. Failed reviews stay stored. Publication reruns the gate, checks the current evidence fingerprint and one-hour run policy, and requires every economy in the current comparison universe in one run. Current GETs verify fingerprint/age and never acquire, call models, queue jobs or publish. Stale publications remain historical and lose their current rank.

## Release-aware collection boundary

`data/fundamental-release-contracts.json` maps exact USD/euro-area dataset, currency and calendar titles. A due known shared-calendar revision can bypass healthy daily cooldown, using request start rather than completion so a release during collection remains due. Changed/rescheduled latest revisions and knowledge cutoffs are checked. Failure backoff and the existing singleton/dataset locks remain. This extends the current coordinator, not a parallel collector.

Forex Factory is a secondary schedule hint. Its timestamps and matched reporting periods do not certify the latest official source release, a new vintage or a complete schedule. The reader distinguishes due release, delayed expected period, failed/unchecked/missing source and unverified official release. An unchanged fetch cannot turn an old period into current data. Authoritative publisher schedule/version contracts still need implementation and real-cycle measurement.

Current pilot scores are withheld for those official-release gaps, missing contracted external-position evidence and current risk review. Acquiring more facts alone cannot make the missing reviews neutral. No new collector run was needed to implement this engine. Existing country coverage/freshness labels and technical Bias remain unchanged.

## OpenAI connection and cost controls

Initial authorization covered connection only. The later owner reply authorizes at most USD 1 for this one ranking run after data checks; it was followed by a standing-budget instruction of USD 0.25. `data/fundamental-ai-config.json` now has `enabled=true`, `dailyUsd=0.25` and `runUsd=0.25`. These are application limits per UTC day and per run. The prior USD 1 one-run allowance remains a separate explicit exception; it is never applied automatically. The dedicated `.env.openai.local` is ignored and mode0600; no secret value belongs in source, logs, prompts, evidence or browser props. A GET model-metadata check confirmed authentication/model visibility. It generated no model response. No scheduled worker is installed.

The prepared candidate model is `gpt-5.4-mini-2026-03-17`, pinned for reproducibility, not selected through a completed quality benchmark. The [official model page](https://developers.openai.com/api/docs/models/gpt-5.4-mini) lists Structured Outputs and input/output rates used by the dated cost contract. The adapter follows the [Responses Structured Outputs contract](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses): strict schemas, no tools, no conversation reuse, bounded text input/output, no automatic retry, foreground `store=false`. [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data) still apply; `store=false` is not a claim of zero retention.

Zero/disabled/expired-price settings block before reservation/network. If later authorized, an advisory lock reserves a conservative plain-text request upper bound before each call and checks daily UTC and per-run totals. Unknown usage/timeouts keep the full reservation. Actual usage is appended when known. These are this application's controls at dated prices, not an account-wide OpenAI billing limit or protection against unrelated clients. The one-run approval does not establish model quality. An independently adjudicated quality/cost/latency benchmark remains open before broader use.

## Commands

```bash
npm run fundamental:agents -- --plan
npm run fundamental:agents -- --check-connection
npm run fundamental:ranking -- prepare --output /private/tmp/fundamental-run.json
npm run fundamental:ranking -- candidate --run UUID --file /private/tmp/candidate.json
npm run fundamental:ranking -- review --candidate UUID --file /private/tmp/review.json
npm run fundamental:agents -- --preflight UUID --max-usd 1
npm run fundamental:agents -- --run UUID --max-usd 1
npm run fundamental:ranking -- publish --run UUID
```

Files use exclusive creation and private permissions. Prepare snapshots public evidence; it does not call a model or publish. Candidate/review imports require exact bindings and never bypass source readiness. Without an explicit allowance, the agent run uses the standing USD 0.25 daily/per-run limits. A separately approved allowance must be supplied explicitly. Preflight checks the whole comparison before the first provider request. Incomplete evidence still blocks model work. The final publish command is separate and fails closed. UI: `/macro/rankings`; read-only API: `/api/macro/rankings`.


## One-run attempt and remaining work — 2026-10-15

The latest retained packet is `a912b944-539c-4647-983e-a0885eba1c50`, cutoff `2026-10-15T21:13:18.503Z` (23:13 Warsaw). Its USD and euro-area scores remain unavailable. Both have `official-release-unverified` and `external-position-gap`. No analyst/verifier was called; budget events remain zero. The permanent configuration and secret file were not changed.

These are unfinished source contracts, not evidence that every saved statistic is wrong or late. `releaseState` still has no successful authoritative-current branch, and external-position readiness is still an unconditional gap. No amount of API credit can complete those contracts. A fresh feed/check timestamp alone cannot prove them. Page/API reads keep the explicit gaps.

The existing FF worker completed one due free check:111 events,0 schedule revisions,7 retained results and no unmatched result. That removed `calendar-gap`; it did not certify official macro releases. Original calendar/news/observation identities and saved Positions remain. The first preflight packet is retained as history; it was not rewritten after the calendar check.

`--max-usd 1` is an explicit operator instruction for the selected immutable run only. It creates an in-memory configuration; it does not edit the default. Budget reservations retain run ID, allowance, economy and role. A PostgreSQL advisory lock rejects changed grants, mismatched universes, duplicate role/economy attempts and overspend. Failed/unknown requests consume that attempt; unknown usage retains the full cost hold. Per-run spend does not reset at midnight. There are at most four requests for the two-economy pilot, with no automatic retry. These local controls do not restrict unrelated OpenAI clients. CLI authorization is an operator assertion, not an account authentication service.

Delivery order and acceptance:

1. **Official latest-release contracts.** Extend the shared acquisition owner with retained publisher release/schedule/version evidence, exact source-series/observation links, reporting period, phase and known-time precision. Add a genuine current branch only after those checks pass. Verify new period, same-period revision, unchanged fetch after a due release, rescheduling, source failure and a release during acquisition. FF remains the shared curated calendar; official checks corroborate source versions. Unknown timestamps stay unknown.
2. **External position.** Add BEA and ECB current-account and international-investment-position series to the common Macro archive/profile. Preserve units, adjustment, geography/composition, flow windows and stock dates. Use the same four-quarter current-account/GDP basis and end-quarter NIIP/annual-GDP basis where the source supports them. US quarterly ratios and ECB trailing-year ratios must not be compared as if identical. Do not use annual trade/GDP as a current-account substitute. Prove that Macro and the analyzer read the same original IDs/revisions.
3. **Analysis inputs.** Supply bounded observation history and deterministic derived changes with source lineage, official policy guidance and reviewed current news channels. Raw US CPI/PCE index levels are not published annual inflation rates. Do not invent market pricing, consensus or a currency exposure from an article's nationality. Reject unexplained duplicate effects between factors.
4. **First live comparison.** Refresh due shared sources, freeze a fresh ready packet, run separate analyst/verifier contexts under the unused USD 1 allowance and publish only if all factor and current-evidence gates pass. Rejection remains a retained result; it does not trigger paid repairs. Show cited drivers, contrary evidence, assumptions and invalidation with each accepted pilot score.
5. **Morning reliability.** Evaluate reference cases and real revisions, omissions, injection, disagreement/abstention, weight sensitivity and cost. Reuse accepted unchanged evidence without changing its generation time; fix the current calendar-check fingerprint churn and one-hour renewal design before routine daily operation. No recurring budget/scheduler is authorized. Expand GBP/JPY and then other currencies only after their source contracts pass. Add explicit euro-area globe selection without replacing member desks, then share assessment references with Daily/Positions while preserving pinned history.

Official source checks for the next increment: [BEA international accounts](https://www.bea.gov/data/intl-trade-investment/international-transactions), [BEA personal income/outlays](https://www.bea.gov/data/income-saving/personal-income), [ECB balance-of-payments releases](https://www.ecb.europa.eu/press/stats/bop/html/index.en.html), and [Eurostat September flash release](https://ec.europa.eu/eurostat/web/products-euro-indicators/w/2-02102026-ap). Eurostat's flash release names 16 October for full September data. A valid latest flash observation must retain its phase; a date-only calendar excerpt cannot itself prove a missing final vintage. Browser research located sources; it did not import or certify their data.


Standing-budget update2026-10-15: the owner's later instruction supersedes earlier zero recurring-budget statements. Normal runs share USD 0.25 per UTC day, with the same cap per run; the existing ledger enforces both before provider requests. Source-readiness, dated pricing and publication gates remain active. The prior one-run USD 1 approval is separate and unused. Configuration verification made no generation request and installed no scheduler.


## Seven-currency scope — 2026-10-15

Owner added GBP, NZD, JPY, AUD and CAD. The ranking page now lists all seven currencies and opens each shared economy profile. `data/currency-economies.json` provides the common display identity/route list. Existing PostgreSQL country/economy/source identities already cover these countries; no migration, duplicate series or acquisition was needed. Source facts remain factual profile content; no score is inferred from their existence.

The new `currency-support-v2` rubric retains the exact v1 factors, weights, anchors and horizon. The old JSON and all three retained v1 packets remain unchanged. A new universe/rubric hash requires new review; an old binding cannot be republished under v2. No actual rating existed to recompute. The source-status helper selects exact required US/euro-area source, series, indicator and frequency; it now includes payroll checks. New countries receive `source-contract-gap` until their own critical contracts pass. They cannot inherit euro-area IDs or readiness. Optional annual background/FX does not satisfy critical monthly/quarterly statistics.

Stored coverage at this task's cutoff:

| Currency | Shared profile | Existing saved series | Ranking-critical gap |
|---|---|---:|---|
| USD | `/macro/economies/us` | 19 | Official release/version and external evidence remain unverified. |
| EUR | `/macro/economies/euro-area` | 6 | Official release/version and external evidence remain unverified. |
| GBP | `/macro/economies/gb` | 8 | Bank Rate is stored; current inflation/activity/labour contracts need implementation. |
| NZD | `/macro/economies/nz` | 7 | Annual background and FX; native policy/inflation/activity/labour contracts missing. |
| JPY | `/macro/economies/jp` | 13 | Stored call-rate average is not a policy target. Old CPI source is failing; core inflation and definitions need review. |
| AUD | `/macro/economies/au` | 13 | RBA quarterly/monthly series exist; latest policy-decision, native definitions and release contracts remain unverified. |
| CAD | `/macro/economies/ca` | 7 | Annual background and FX; native policy/inflation/activity/labour contracts missing. |

These are saved-series counts, not completeness or freshness scores. The shared news review also became stale during verification; it remains an explicit gap. External-position evidence remains missing for every currency. Official/native source work should cover ONS/BoE, Stats NZ/RBNZ, Japan's statistics/Cabinet Office/BoJ, ABS/RBA and Statistics Canada/BoC through the same common archive. Verify exact series access/definitions before registration; no unverified series code is invented here. Prioritize NZD/CAD core collection and the failed JPY CPI route while completing official-release/version proof across the seven-currency scope.

Calendar selection includes all seven currencies, latest known revisions and the common cutoff. Each new currency's known calendar event changes the packet fingerprint; future-known revisions do not. Profiles read sequentially on one transaction/connection. Current publication still requires the full selected universe; missing inputs remain unavailable. Maximum analyst/verifier slots are twice the universe size:14 for seven economies. No call was made, and there is no assertion that all fourteen fit the standing USD 0.25 daily/per-run budget. The existing cost gate may withhold work; no automatic budget increase or scheduler is introduced. The separate approved USD 1 one-run exception is unchanged and unused.

Working API/page checks passed for every profile, with exact prior fact values/periods/units. All81 public tables retain their preceding-delivery digests, including Positions, source history and prior research packets. UI verified English/Russian, all seven names/links and the translated NZD missing-check disclosure at1280px without overflow; original English preference restored. Full210 Node/109 Python plus PostgreSQL/process/build checks passed; final sequential-reader PostgreSQL passed. Source/data/key/budget histories and all file purposes are recorded in the latest migration ledger.

## Official statistics and release checks — 2026-10-16

Native GBP/CAD/NZD/JPY/AUD additions preserve each publisher's units, release precision, periods and stock/flow basis. ABS net international liabilities retain liabilities-minus-assets sign in a separate indicator. No local inversion or cross-country ratio is silently treated as a published fact. New source coverage does not validate the rubric or complete an economy's policy/external/risk inputs.

The comparison still withholds all seven scores. Required next work includes bounded historical evidence and typed calculations, confirmed policy decisions/guidance, current source-edition proofs and fresh risk/calendar evidence. Separate analyst/verifier evaluation remains pending. The frozen packet stays intact; reversible source/edition defaults reconstruct its exact hash before transport. Current request sizes and source-specific limits: [source intake report](fundamental-source-intake-2026-10-16.md). Budget and v1/v2 weights remain unchanged.


## Dynamic currency-strength clarification — 2026-10-16

The owner wants current fundamental currency strength and monetary-regime change informed by 1–3 years of observations. Keep current level, improvement/deterioration and realised price attribution distinct. A low-scoring funding currency can improve as its relative stance changes. Price-only changes must not circularly drive the fundamental index; source-health rechecks must not manufacture economic score changes or paid calls.

[Dynamic definition and JPY example](fundamental-dynamic-strength.md) records historical integrity, relative-rate/expectations requirements and independent review. Existing v1/v2 JSON/anchors/weights remain unchanged. A future method version needs temporal calibration. The new history API/viewer is available; a `history-context-gap` blocks the current latest-only packets until frozen temporal evidence and host calculations exist. This is a foundation, not a completed dynamic score or FX explanation.

## Current pilot · 2026-10-16

Seven monetary-only scores are published. Full fundamentals remain withheld. Profile history viewing was removed; history serves offline validation. The fixed-policy21-pair test found no stable predictive edge. See [test](fundamental-pair-backtest-2026-10-16.md) and [scope](fundamental-dynamic-strength.md). Next:expectation/vintage contracts and the remaining full-rating inputs, then frozen-method validation.

## HTF purpose and method audit · 2026-10-16

**Confirmed purpose:**broad currency tailwinds and relative strength for the higher-timeframe macro picture. Not daily analysis or a short-horizon entry signal. Proposed validation windows:1/3/6months; these are research choices, not an owner-selected forecast horizon.

**Verified:**current nominal policy inputs agree with primary central-bank publications. USD uses the3.75–4.00target midpoint3.875; EUR uses the deposit facility2.50; GBP3.75; NZD2.75; JPY short-term guideline1.25; AUD4.60; CAD2.25. Archived six-month changes are respectively+0.25,+0.50,0,+0.50,+0.50,+0.50,0percentage points. Recomputed scores remain USD6.6, EUR4.6, GBP6.3, NZD5.0, JPY2.8, AUD7.8, CAD4.0. No arithmetic discrepancy found. This audit does not rewrite source observations or publish a new assessment.

**Meaning:**the current formula uses one common seven-currency rate median2.75 and change median0.50. Coefficients1.5/0.5 and the0–10 mapping were chosen as pilot conventions; they are not empirically calibrated weights. Current computation uses three dated observations per currency:now, six months ago and twelve months ago. A long archive is not the same as analysing its full trajectory. Five means the formula's centre, not a neutral overall outlook. Two-agent review is not validation of predictive usefulness.

**Limit:**legitimate as an explicitly limited nominal-policy index; insufficient as broad currency strength, stability or a reliable pair bias. AUD/NZD's current2.775unrounded gap is entirely the1.85ppnominal-rate gap multiplied by1.5; equal six-month changes contribute zero. The formula ignores real yields, policy expectations, growth, external balances, commodities, flows, valuation and risk. A nominal hike or a rising score does not establish appreciation.

**HTF test:**the three-session primary test does not answer the clarified purpose. Existing three-month secondary results:54.9%hits over184active pair-windows but only12shared starting dates; descriptive time-block95%interval43.9–64.9%. No stable predictive edge established, and this small current-vintage study neither validates nor disproves a complete HTF mechanism. Six-month results have not been produced.

**Proposed broader design:**group policy expectations/real yields together to avoid double counting; add relative growth/inflation quality, external financing, terms of trade, global risk/liquidity and long-term valuation. Keep slow structural resilience, current cyclical support, change in support and evidence confidence distinct. Do not make high inflation, a surplus, undervaluation or an oil-price rise mechanically bullish for every currency. Preserve pair-specific exposures and regime dependence. Freeze and test definitions before assigning new weights. Evaluate both relative ranking and score-change information on chronological, availability-safe windows, with genuinely unseen forward observations. Refresh on material evidence; a24-hour publication expiry is a pilot guard, not an HTF economic horizon.

Primary checks:[Fed](https://www.federalreserve.gov/newsevents/pressreleases/monetary20260916a.htm), [ECB](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html), [BoE](https://www.bankofengland.co.uk/monetary-policy/the-interest-rate-bank-rate), [RBNZ](https://www.rbnz.govt.nz/), [BOJ](https://www.boj.or.jp/en/mopo/mpmdeci/mpr_2026/k260918a.pdf), [RBA](https://www.rba.gov.au/cash-rate-target-overview.html), [BoC](https://www.bankofcanada.ca/core-functions/monetary-policy/key-interest-rate/). Framework references:[BIS policy expectations](https://www.bis.org/speeches/20171106-monetary-policy-exchange-rates-and-capital-flows), [IMF external assessment](https://www.imf.org/en/np/res/eba/data). References support relevant mechanisms; they do not validate this application's score or proposed weights.

## Australia labour release versus rating · 2026-10-16

Verified in a read-only transaction and against the [ABS September2026 release](https://www.abs.gov.au/statistics/labour/employment-and-unemployment/labour-force-australia/sep-2026). Released15October00:30UTC /02:30Warsaw. Shared Macro contains unemployment4.7%SA and employment14,782.7thousand; ingested16October08:23UTC /10:23Warsaw, about32hours after publication. Bound official-edition checks are valid until17October08:23UTC. ABS reports employment−39,300month-on-month; trend unemployment remains4.6%. No claim that every Macro series is current.

The AUD7.8monetary publication was created16October13:38UTC /15:38Warsaw, after the labour data was already stored. It references only BIS rate observations for8October2026 /16April2026 /16October2025. Unemployment, employment, news, expectations and the reported FX fall are not used. This is both a material scoring-scope gap and evidence that this release was not collected promptly. Do not describe the AUD pilot as a complete post-release HTF assessment. This audit does not establish the causal contribution to the FX move.

Future HTF acceptance case:labour deterioration must enter the evidence/analysis path; compare trend, saved pre-release expectations and policy-path implications. A single weak seasonally adjusted month must not mechanically force a fixed score deduction. No numeric score change, acquisition, model call or code change in this audit. Proof:`/private/tmp/fundamental-htf-audit-20261016/au-freshness.json`.


## Macro placement, pair binding and remaining inputs · 2026-10-16

Currency rankings now sit below the shared Macro calendar. The old URL redirects there. Removed the comparison calculator, scale/method copy and incomplete full-ranking panel. The short “Rates only” label preserves the actual scope. No score changed.

Context-v11 retains the original monetary publication and seven score rows in its manifest. Each FX pair stores base/quote scores, the unrounded-score gap, source observation IDs, method version, technical direction and agreement/conflict. Gap sign is a mechanical policy comparison, not a forecast. The legacy technical calculation is unchanged. Missing or expired scores produce no policy direction; unsupported assets/currencies receive no invented score. Displayed versions, Positions captures and evidence exports use the same retained binding. A later publication cannot rewrite them.

Full packets now include native critical-series observations from the existing 36-month window with original IDs, values, units, periods and known/publication/vintage clocks. Current runtime:4,947 observation entries, including latest facts. No new observations were ingested. Monthly/quarterly continuity needs at least 12 months; unit changes, short series and unverified policy-step continuity remain explicit gaps. This is latest-known-vintage context, not an as-released backtest. Larger packets remain subject to input/spending preflights; no paid request was made.

Full scoring still needs verified policy guidance/expectations, typed comparable external-position calculations, remaining native activity/source contracts and release proofs, plus a current separately reviewed risk packet. Binding history does not fill these factors. Calendar collection can refresh the schedule; it cannot certify official editions or create a risk review. HTF calibration and predictive validation remain separate work.

Trade consideration:score ordering supplies a research hypothesis. Technical/policy conflicts remain explicit. AUD crosses also require the 15 October labour release in the broader review; JPY comparisons require the BOJ tightening path. No entry or expected return is established by these scores.

POI-v3:untouched FVGs and untaken swings need lifecycle coverage after confirmation. Missing weekday intervals withhold a point from Screening; closed D1 can bridge older coverage, while H4 must resolve an intraday formation day's remainder. Creation still requires closed, adjacent H4/D1/W1 bars; D1 swing extremes are strict with one closed neighbour on each side. FVG boundary/partial touches, including observed forming H4, retire the zone. Weekly bars require all five provider days; source session alignment remains a documented limitation. Geometry tests do not certify every provider quote or resolve the separate NZD H1 anomaly.

## Calculation and review lifecycle · 2026-10-17

The rates-only table is deterministic arithmetic on source-gated observations. It remains available after daily rolling reference IDs change or model review expires. It does not become a full fundamental assessment. No formula/weight/rounding or source freshness rule changed.

Review remains separate: only the exact current evidence fingerprint/method and an unexpired24h publication authorize policy interpretation. Changed inputs never borrow earlier approval. Without approval, shared pairs show numeric scores/gap with no inferred Long/Short or Neutral. Old publications and pinned Positions keep their original evidence. Numeric recalculation requires no model request; explicit review uses the existing bounded two-context command. [Checks and all file purposes](fx-tracker-migration.md#rating-calculation-and-review-lifecycle--2026-10-17).


## Monthly score delta and timing check — 2026-10-19

Macro shows Δ1m and Δ6m. Both are score differences; expanded source details retain the separate6-month rate change in percentage points. Δ1m reconstructs the score at one month earlier from rates at1m/7m, uses the full peer set and rounds only the resulting difference. Partial monthly history returns unavailable, not zero. The display extension does not change the reviewed core packet, formula, fingerprint or policy direction.

The later1/3/6-month tests are complete; they supersede the earlier statement that six-month results did not exist. An official-date audit of56 disputed transitions supports the conservative previous-completed-day reconstruction. Its primary pair-gap-change direction is52.6/52.0/61.0%; only6 six-month dates, no stable incremental edge. Full historical vintages/intraday availability remain unverified. [Audit, definitions and acceptance](fundamental-pair-backtest-2026-10-16.md#policy-date-check-and-monthly-delta--completed-2026-10-19).


## Magnitude/filter validation — 2026-10-19

Completed the all-month1/3m extension and fixed retained-trade filter comparison. Larger gaps show a positive3m association in2023–2025 but almost none in2018–2022; primary intervals include zero. Existing change alignment slightly improves recorded mean R/fill while rejecting many positive fills. These are exploratory observations and filled-record reweighting, not a calibrated forecast or full strategy replay. No score, pair-bias rule or live filter changed. [Protocol/results/limits](fundamental-pair-backtest-2026-10-16.md#magnitude-and-fixed-trade-filter--2026-10-19). Next factor requires a validated relative2Y repricing panel; US2Y alone does not cover seven currencies.


## Direction-filter entry test — 2026-10-19

Completed separate H4 FVG first-return and D1 swing-rejection tests using only the sign of the current score gap, without a gap/change threshold. H1-supported nine-pair cohort: FVG gross mean0.0067R→0.0267R after alignment; swing0.0307R→0.0080R. FVG improvement interval includes deterioration; modeled spread and remaining order ambiguity do not establish a positive edge. Current-vintage clocks, source/session limits and known-path selection remain explicit. No live filter, weights, score or pair-bias contract changed. [Rules/results/verification](fundamental-pair-backtest-2026-10-16.md#currency-direction-with-fvgswing-entries--2026-10-19).


## AUD source repair and expected-rate plan — 2026-10-20

Current arithmetic is unchanged. AUD now pins RBA's native daily target `FIRMMCRTD` from F1 for every reference; five other non-EUR currencies retain BIS daily histories, and EUR retains ECB DFR effective-date history. The separate monthly RBA target and interbank fixing do not substitute. Native percentages map identically to canonical percent per annum. All selected original IDs remain in the evidence packet; source change invalidates prior interpretation approval. No paid re-review ran.

All seven live scores and1m deltas calculate after2,530 new RBA observations. AUD's latest numeric date is16October, not its19October edition/acquisition date. Existing10-day reference and24-hour check gates remain. This does not establish the current release status of every other bank.

Expected-rate ingestion/scoring remains proposed. [Implementation plan](fundamental-currency-analyzer-plan.md#market-implied-rates--implementation-plan-2026-10-20): validate source access first, use the shared store, standardize forward windows/basis, publish separate context, assess usefulness before choosing composite weights. Current scores contain no expectations.


## GBP expectations pilot — 2026-10-20

`rate-expectations-v1` adds a separate GBP6×9m forward calculation from BoE SONIA OIS zero nodes, plus rolling/same-window/roll-down changes over5/20 retained curve dates. Fixed ACT/365F0.5–0.75-year window; simple annualized output; native continuous rates; versioned linear log-discount interpolation, no extrapolation. Current data16October2026. Raw revised history does not prove original availability. Only GBP is supported; no cross-currency expectation comparison, policy-target projection, probability or score contribution.

Existing rate-only inputs/formula remain unchanged. Live board is blocked by NZD's older BIS references; normal direct RBNZ requests return403. GBP OIS intake neither caused nor clears that gate. [Calculation/data boundaries](fundamental-currency-analyzer-plan.md#gbp-pilot-checkpoint--2026-10-20).


## Monetary v3 — 2026-10-21

`monetary-support-v3.json` and `monetary-economies.json` use9 currencies in one common median. Formula coefficients remain1.5 for level and0.5 for six-month policy change, centered at5 and clipped to0–10. Observed6×9m forwards exist for GBP/USD/EUR/JPY; AUD/NZD/CAD/CHF/PLN retain observed policy baselines. These are distinct evidence types, not synthetic expected rates.

New CHF/PLN rows reuse dated BIS history and the same freshness/provenance gates. Absolute scores change with the expanded peer median; all11 old pair gaps remain unchanged at12:33UTC. Three CHF/PLN pairs gain numeric comparisons. Current rows are calculated; old publications do not authorize the changed method. Review scripts/prompts use the declared universe and independent calls, within the existing budget. Full-fundamental weights/universe and original v1/v2 configs are unchanged. [Audit](../reports/pair-data-standard-2026-10-21.json).
