# Daily screening: fewer charts, earlier plans

Date: 2026-10-15 · Warsaw. Initial status: read-only exploratory study and implementation proposal. Production was unchanged at that checkpoint. The implemented scheduled-news/data follow-up is recorded below; the H1 shortlist remains proposed.

## Decision

Use the active strategy's **eligibility → setup → entry-location** gates to reduce chart review. Keep Bias/2-candle as context until their incremental benefit survives a setup-level test. Do not rank by an already expanded daily range or invent a minimum number of candidates.

The next implementation should first repair visible calendar risk, then connect the existing H1 setup/auction engine. A macro-regime model is not the first dependency.

## What happened on October 14

Read-only reconstruction at13:30 Warsaw and the actual four retained Daily contexts at13:36–13:50 show that USD CPI was already scheduled for14:30 Warsaw. Four High-impact CPI rows were locally available fromOctober12 at18:30. The source schedule agrees with the [BLS October calendar](https://www.bls.gov/schedule/2026/10_sched.htm): October14,08:30 Eastern.

The release was present in EUR/USD and gold's retained Calendar Reasons. The display capped Reasons at three rows; that was not a no-news finding. Three defects explain the missed decision warning:

1. The calendar snapshot was about43hours old. `snapshotInput()` excluded its events from technical scoring. The retained risk evidence survived, but there is no separate entry/holding veto.
2. The collapsed card shows only instrument and volatility state. Calendar warnings require expansion.
3. With a fresh calendar, a High event plus compression/volatility can promote the legacy state to Ready. Movement potential is being presented without an independent permission check. This is a general design conflict; yesterday's stale input did not itself create a news-driven Ready badge.

At17:00, the stored schedule had already elapsed. That does not establish that the result was acquired or that a new setup was ready. A pre-release veto must expire by event time, while later review uses updated prices, release status and structure. Do not impose an invented permanent all-day ban or arbitrary post-news buffer.

OnOctober15 at12:26 Warsaw the latest calendar was about66hours old and Daily news reasons were stale. FX/gold prices were last acquired around10:25–10:26; the existing18hour freshness policy labelled them fresh, but their quality eligibility was false due to insufficient closed history. A fresh D1 cache is not a live entry quote. Unknown/stale evidence cannot mean cleared for trading.

## What the new bounded study found

Gold only;802 matched research dates, reconstructed Warsaw H1 series,14:02 decision,15:00 entry and next-weekday15:00 exit. Costs: assumed0.025 ATR per active observation. These are forward-price diagnostics, not broker returns or the strategy's resting-limit setup results. Native D1 sessions differ; historical arrival times are unverified. Historical outcomes were already inspected in the first study, so these are exploratory comparisons, not a new untouched holdout.

Thresholds were frozen in `design.json` before this run: the existing Daily ER10 bands0.20/0.45; D1 MA20 side; the current-price fraction of the already observed day's range; agreement between the existing two labels. No optimization followed the results.

| 2-candle screen | Active observations | Mean net ATR/active observation | Paired change per eligible date,95% interval |
|---|---:|---:|---|
| Baseline |516|+0.0028|—|
| ER10 >0.20 |338|−0.0192|−0.0099 [−0.0323,+0.0136]|
| ER10 ≥0.45 |195|−0.0506|−0.0141 [−0.0435,+0.0176]|
| MA20 aligned |340|+0.0289|+0.0104 [−0.0137,+0.0349]|
| Bias and2-candle agree |281|+0.0195|+0.0050 [−0.0212,+0.0345]|
| MA20 aligned + current price outside worst third |108|−0.0339|−0.0063 [−0.0490,+0.0383]|

Intervals use the existing20-observation moving-block bootstrap on the chronological eligible-date sequence. Rejected dates remain zero exposure in the comparison. None establishes incremental benefit. These are exploratory, unadjusted intervals across multiple related comparisons.

General price-Bias also fails to earn a trend-only gate:455 baseline observations average+0.0043 ATR;228 trend observations average−0.0080. Agreement retains281 at+0.0195, but its paired difference interval against general Bias is[−0.0150,+0.0251]. Full year/period/regime tables are retained in the JSON artifact.

Do not infer that range markets are now the winning regime. For2-candle, the noisy bucket averages+0.1621 in2025 and−0.1458 in2026. Selecting the strongest-looking bucket would be another fit to old outcomes.

**Location is not a refuted strategy rule.** This diagnostic screens the observed price at a fixed daily read and then measures a market-style forward return. The active strategy instead plans a resting limit at a zone. A high current price can mean wait for a pullback; it need not disqualify a good lower limit. Test the planned entry's location at order-decision time before using the rule as a pair-level exclusion. Never replace two thirds of observed daily range with two thirds of ATR.

## The useful existing filter

The active [Daily Decision Card](/Users/vladmuklanovich/Documents/Brain/trading/projects/Daily%20Decision%20Card.md) already specifies the core gates. Counting the existing233-day snapshot archive, September2025–July2026:

| Screen | Pair-days | Mean pairs/day | Median |
|---|---:|---:|---:|
| All archived rows |2,523|10.83|11|
| Exclude EXHAUSTION/NOEDGE |1,821|7.82|8|
| Also exclude B/B+ |208|0.89|0|

There are127days with no survivor. This is **attention-load evidence only** from the old12:00 snapshot universe, not a new profitability test or a forecast for today's Daily. State/grade caps overlap; the existing archive and its data-quality limits are inherited. Grade-veto profitability on its own does not establish incremental profitability when combined with mechanical setups; the earlier combined study did not support every grade filter. Enforce active personal rules for compliance, not as a new claim of predictive edge.

Current Daily has17 provider markets plus DXY. Its D1-only snapshot does not carry the live H1 auction/zone/sweep/grade inputs. The source bridge's current context is datedOctober5 and its pair objects contain only source labels. Do not present missing auction inputs as NOEDGE, or silently treat them as passing.

## Proposed single shortlist

One default **Review / All** switch; no grid of new filters. Each instrument retains one short reason. All instruments remain accessible. No forced top3 or padded empty list.

| Order | Gate | Display/action |
|---|---|---|
|1| Strategy universe and intended product | Exclude banned indices/silver/ETH CFD; keep spot distinct. DXY is context. Apply JPY long-only. GBP's August review outcome is unresolved; do not silently extend or lift quarantine. |
|2| Credible, current inputs and adequate history | `Check data`; exclude from cleared shortlist. Validate live quote age separately from D1 history. |
|3| High-impact release on either exposed currency before planned exit | `Skip · USD CPI ·14:30`. Show the warning even while collapsed and even if its retained schedule is stale. Unknown freshness/completeness prevents clearance; it must not erase a known risk. |
|4| Auction and setup | EXHAUSTION/NOEDGE or B/B+ →Skip. No qualified zone after sweep/BOS →Wait. Missing classifier input →Check data. |
|5| Planned limit entry | Align with D1 MA20; stop≥10current spreads; no chase into the worst third. Already touched/missed, invalidated or expired zone →Wait/Skip; never send a late entry alert. |
|6| Repeated exposure | Gold first per strategy. Group wrappers of one macro idea; retain the best eligible setup for human review. Do not equate all shared-USD pairs or an old static correlation with one identical trade. |

A survivor means **review the chart**, not buy/sell or permission to bypass M15 confirmation, book/time/risk limits. A hard veto cannot be offset by positive points. Position pages are user ideas, not verified broker holdings; warn about rule conflicts without inferring executions or automatically closing anything.

Owner confirmed a usual holding horizon of **1–3 days** on2026-10-15. Proposed default screening checks the next three days; an individual idea uses its explicit planned exit, so a release after that exit does not veto the shorter plan. This is a screening default, not a new maximum-holding rule or an implemented setting. The shared calendar window must be scanned before any display cap, by instrument currency exposures, using as-of revisions. A one-week export cannot clear a multiweek hold. For unknown event time use a day-level caution. Treat reschedules/withdrawals explicitly and apply the user's flat-before-weekend rule to the planned exit. No invented±30minute buffer.

Geopolitical headlines are a separate review flag with instrument/channel/source/date. They cannot be scheduled like CPI or automatically translated into direction. The current curated energy examples remain in Macro, but Daily's strict official-input/fresh-health selection excludes those stale or wire-only cases. Reuse their attributed evidence with coverage displayed; do not label them verified primary-source signals or force every headline into a hard veto.

## How to avoid late alerts

Run the setup scan after each **completed** H1 bar and report the zone before its first valid retest. Store bar start/end, source acquisition, decision, first-touch and invalidation separately. Historical `signal_t` is the confirming bar's start label: add its duration and actual/assumed publication lag before treating it as known. The legacy scanner's `auction_at()` uses `<=signal_t` and aggregates partial H4/current-day bars; its comment alone does not prove closed-bar causality. Audit this before reuse. Never use fill_t as setup creation time.

Use Watch for a valid developing plan and Review for a fresh, still available zone. Waiting for multiple daily closes is inappropriate for this attention task. H1 scans have bar-close latency; they cannot promise tick-level warning. Start with gold/EUR because stored M5 can check missed retests and intrabar sequencing; current live terminal feeds are D1, so fresh H1 acquisition must be added deliberately before enabling live setup alerts.

Measure candidate pairs/day, age at display, fraction of first touches preceded by an alert, invalidations, skipped winners, and identical-setup expectancy after realistic costs. Reduced list length alone is not success.

## Macro regimes: retain as a research question

Economic regime and price trend are different. ER10 measures price persistence, not inflation/growth or monetary-policy stance. The terminal currently has bounded US descriptive macro rules and a short local news/calendar archive. That cannot identify years of pair-specific macro-regime edge.

First test the same setup stream with the existing causal technical state and separately with news vetoes where historical local knowledge is retained. Then accumulate snapshots of inflation/activity, relative policy context and relevant news at the decision clock. A revised final macro series or today's article cannot label an old trade. Do not introduce an inferred monetary-policy expectation series from rates alone. Promote a regime gate only after chronological replication, matched opportunity-cost results and new forward observations.

## Delivery and checks

Read-only PostgreSQL transaction: reconstructedOctober14/15 contexts and four actual savedOctober14 contexts; no writes. Offline exploratory run:1,604 gold/method rows. Independent Python verification matched all directions/returns to the frozen first study, checked every regime/location/rate/paired arithmetic result and confirmed all16 H1 source hashes unchanged. No app test/build was needed: production code/UI are unchanged.

Private artifacts: `reports/bias/screening-2026-10-15/` contains frozen design, manifest/hashes, results, observations, scripts and the acceptance result. Original working audit: `/private/tmp/daily-filter-audit-20261015.json`. Original study scripts: `/private/tmp/daily-screen-study-20261015/`. These are local research artifacts, not an installed worker, public research post or supported new CLI.


## Implemented follow-up — 2026-10-15

The scheduled-news/data gate is now delivered; the H1 shortlist above remains a proposal. Collapsed cards show risk and snapshot age. Default up to72hours ends Friday21:00 Warsaw; weekend holds are refused. Known High releases veto independently of technical scores and survive stale-calendar evidence. Missing coverage/data never means clearance. Final policy: `daily-news-data-v2`, context-v7. Planned exit is supported by the selector; there is no new Position editor field.

Refresh now requests60TD D1 rows. Actual17/17 refresh succeeded; FX/gold42closed bars. Calendar refresh succeeded. The real October14 read-only regression now shows CPI risk at13:30, before its stored14:30 release. Existing contexts/Positions are unchanged. Node/worker/DB/build/UI acceptance and every changed file: [migration ledger](fx-tracker-migration.md#daily-scheduled-newsdata-gate--2026-10-15). These checks establish software/rule consistency, not trading edge.
