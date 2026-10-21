# Currency pair-bias test · 2026-10-16

**No stable predictive edge established.** This tests the monetary component, not the full fundamental rating.

Fixed rule: `clip(5 + 1.5 × (rate − group median) + 0.5 × (six-month rate change − group median change), 0, 10)`. Both medians include all seven currencies. A score gap of at least one point defines direction. No weights or thresholds were fitted to returns.

Primary sample: January2023–December2025 entries; 21 unordered pairs; first common ECB reference each month. Three-session horizon, 36 decision dates, 756 pair-dates, 540 active signals. These are dependent observations, not 540 independent trials. Reference period:2018–2022. Secondary horizons:one session, one week, one month and non-overlapping quarters.

| Sample / horizon | Active | Correct direction | Descriptive95% interval | Mean signed log spot return |
|---|---:|---:|---:|---:|
| All pairs · three sessions | 540 | 50.9% | 44.5–57.6% | -0.102% |
| AUD/NZD · three sessions | 30 | 56.7% | 42.3–69.0% | 0.025% |
| All pairs · month | 540 | 51.9% | 46.4–57.3% | 0.167% |
| AUD/NZD · month | 30 | 43.3% | 29.6–55.2% | 0.023% |

On matched active dates, three-month price momentum hit 47.6%. The monetary index's mean signed return advantage over momentum was -0.060 percentage points, with an interval spanning zero. Its own signed-return interval also spans zero. Yearly three-session hit rates:2023 52.8%, 2024 49.7%, 2025 50.3%.

Large AUD/NZD gaps did not establish reliable direction:its three-session sample has only30 active monthly entries. A higher relative score describes the monetary rule. It does not establish undervaluation, probability or an entry signal.

## Limits

- Current-vintage history, downloaded later; not a point-in-time replay. A14-calendar-day policy lag is a convention, not proven historical availability. A one-day sensitivity is retained.
- Sparse monthly decisions. This is not a daily-entry or executable three-day trading simulation.
- ECB reference prices; no spreads, financing, slippage or portfolio P/L. Signed log returns are directional diagnostics.
- Six-month time-block bootstrap resamples all pairs together. Few independent regimes, many exploratory comparisons, no multiplicity-adjusted discovery claim or untouched holdout.
- EUR uses the deposit facility throughout. Official effective-date events retain the preceding value until the next change; no MRO/DFR splice. Daily BIS missing values never receive this event treatment.
- No inflation, expectations, activity, external-account or risk component. No causal price explanation.

## Retained evidence

`reports/fundamental-pairs/2026-10-16-v2/`:frozen protocol/code hashes, original observation IDs and input hash, all observations, summary, skips and report. Offline replay verified the input/engine hashes and reproduced all main metrics exactly. No network, database or model needed for that replay.

The initial `v1` run covered only two months. Its `audit.json` rejects validation use. The corrected run adds the explicit ECB event contract and a full36-month gate; weights and thresholds are unchanged. In the generated v2 report, the primary table is three-session; the later yearly/pair tables use the monthly horizon. The JSON and this summary state the horizon explicitly.

Sources:[BIS policy definitions](https://data.bis.org/topics/CBPOL), [country compilation](https://www.bis.org/statistics/cbpol/cbpol_doc.pdf), [ECB reference framework](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html).

Next validation:freeze the complete rating method; supply as-released macro/expectation/risk inputs; compare against monetary-only and price controls; retain genuinely unseen forward results. The present study does not validate the full proposed index.


## Historical-data audit and HTF results — 2026-10-17

**The present rating has not established reliable directional bias.** Replayed the frozen study without collecting data or changing the live rating. The current monetary method equals the frozen method. This is a reconstructed policy score, not archived historical live-board output.

### Available data

USD, EUR, GBP, NZD, JPY, AUD and CAD permit21 unordered pairs. All figures below describe saved data, not provider-wide availability.

| Input | Saved coverage | Limitation |
|---|---|---|
| Seven policy inputs | BIS six currencies from October2016; ECB deposit-rate events from April2011 | Latest BIS reference dates8–13October2026; latest ECB event16September. EUR remains effective until the next change. |
| Six non-USD FX legs |5300 daily ECB reference dates each,2January2006–16September2026 | USD is the unit numeraire; cross rates are derived from same-date legs. These saved series are one month behind the audit date. |
| Native FX OHLC |14 configured FX instruments with saved D1 intervals from18October2021 and H4 from15October2023; last saved interval end17October2026 | Counts/ranges do not certify clean, closed or complete bars. CHF instruments extend beyond the rated universe; not all21 pairs are direct series. |
| Live ranking publications |2,16–17October2026 | No genuine2018–2025 published ranking archive. |

Additional macro series exist but are not score inputs. Selected native monthly/quarterly histories:

| Currency | Inflation | GDP | Unemployment | External balance / position |
| USD | Core CPI from1990; PCE from2016 | Real GDP from1990; nominal from2016Q4 | From1990 | From2016Q4 |
| EUR | From2016Q4 | From2016Q4 | From2016Q4 | CA from2016Q4 through2026Q2; NIIP through2026Q1 |
| GBP | From November2016 | From2017Q1 | From November2016; latest May2026 | From2017Q1 |
| NZD | Quarterly CPI from2018Q2 | Native real GDP only2025Q1–2026Q2; nominal from2017Q1 | Only2024Q2–2026Q2 | Only2024Q3–2026Q2 |
| JPY | Native CPI from November2016 | Real GDP from1994; nominal from2017Q1 | From1990 | Monthly CA from November2016; NIIP from2017Q1 |
| AUD | Long quarterly RBA history; native monthly ABS only April2025–August2026 | Long RBA history; native ABS from2017Q1 | Long RBA history; native ABS from November2016 | Native ABS from2017Q1 |
| CAD | CPI index/trimmed inflation from November2016 | Real/nominal GDP from2017Q1 | From November2016 | From2017Q1 |

Reference-period depth does not prove historical availability. All seven selected policy series have no `published_at` values; their history was ingested15–16October2026. Many macro histories have the same issue. Some ABS/Stats NZ/StatCan rows retain publication timestamps, but these alone do not certify original first-release vintages. No complete historical expected-policy-path or risk input panel is established. Annual WDI series are not substituted for missing monthly/quarterly inputs. EUR FX uses the retained shared country-linked EUR/USD series; this does not change the separate euro-area economy identity.

### Reproduced test

Fixed formula and gap≥1; seven currencies/21 pairs. Entries use the first common ECB reference of each month. Month exits use the next first reference; quarter entries are January/April/July/October with three-month exits. The frozen inputs end30June2026; primary entries remain2023–2025 and chronological reference2018–2022. These are not untouched holdouts.

| Period | Horizon | Active pair-dates | Decision dates | Direction correct | Descriptive95% interval | Mean signed log spot return |
|---|---|---:|---:|---:|---:|---:|
| 2023–2025 | month | 540 | 36 | 51.9% | 46.4–57.3% | +0.167% |
| 2023–2025 | quarter | 184 | 12 | 54.9% | 43.9–64.9% | +0.515% |
| 2018–2022 | month | 594 | 60 | 50.2% | 44.4–55.1% | -0.131% |
| 2018–2022 | quarter | 196 | 20 | 46.4% | 37.7–55.4% | -0.497% |

Cross pairs share currencies and dates. Pair-dates are not independent trials: the primary quarter result has only12 decision dates. Six-month time blocks resample all pairs together. Signed spot return excludes carry, spread, execution and portfolio construction. It is not strategy P/L.

### Does a larger gap help?

Additional descriptive breakdown after seeing the original outcomes; no threshold was selected or changed.

| Horizon | Absolute score gap | Active pair-dates | Direction correct | Descriptive95% interval |
|---|---|---:|---:|---:|
| month | 1–<2 | 185 | 49.2% | 44.9–53.7% |
| month | 2–<4 | 197 | 48.7% | 42.2–55.8% |
| month | 4–10 | 158 | 58.9% | 45.5–71.3% |
| quarter | 1–<2 | 65 | 46.2% | 40.0–51.6% |
| quarter | 2–<4 | 61 | 55.7% | 44.1–69.4% |
| quarter | 4–10 | 58 | 63.8% | 45.6–82.5% |

Large gaps performed better in this sample, but every interval above includes50%. Shared currency exposure, only three primary years and post-hoc comparisons prevent a reliable-edge claim. The earlier2018–2022 aggregate results also fail to show stable direction.

### Every pair

Primary2023–2025, score-gap rule. Direction follows the stronger score. Pair names use the frozen alphabetical orientation; inverting a quote preserves the signed log outcome. A dash means no active cases.

| Pair | Month active | Month correct | Quarter active | Quarter correct |
|---|---:|---:|---:|---:|
| AUD/CAD | 22 | 54.5% | 7 | 57.1% |
| AUD/EUR | 21 | 42.9% | 8 | 37.5% |
| AUD/GBP | 17 | 47.1% | 5 | 60.0% |
| AUD/JPY | 36 | 55.6% | 12 | 66.7% |
| AUD/NZD | 30 | 43.3% | 11 | 45.5% |
| AUD/USD | 25 | 52.0% | 9 | 55.6% |
| CAD/EUR | 26 | 38.5% | 9 | 33.3% |
| CAD/GBP | 16 | 62.5% | 6 | 50.0% |
| CAD/JPY | 36 | 58.3% | 12 | 75.0% |
| CAD/NZD | 16 | 56.2% | 5 | 60.0% |
| CAD/USD | 19 | 47.4% | 6 | 33.3% |
| EUR/GBP | 36 | 50.0% | 12 | 50.0% |
| EUR/JPY | 36 | 66.7% | 12 | 66.7% |
| EUR/NZD | 34 | 29.4% | 12 | 33.3% |
| EUR/USD | 36 | 41.7% | 12 | 50.0% |
| GBP/JPY | 36 | 75.0% | 12 | 66.7% |
| GBP/NZD | 15 | 60.0% | 6 | 66.7% |
| GBP/USD | 2 | 50.0% | 1 | 0.0% |
| JPY/NZD | 36 | 52.8% | 12 | 58.3% |
| JPY/USD | 36 | 55.6% | 12 | 66.7% |
| NZD/USD | 9 | 33.3% | 3 | 66.7% |

### Next test

Historical plan; the HTF extension below completes the monetary-only1/3/6-month tests. Release/vintage work remains open.

1. Freeze the intended full rating and1/3/6-month evaluation before computing outcomes. Separate score level, score change and pair-gap change. Do not refit the present coefficients to these results.
2. Recover original release dates/vintages and historical expectations where possible. Mark current-vintage reconstruction separately; never infer old availability from a period label.
3. Extend the offline harness to six-month exits with explicit quote orientation, matched-price momentum/policy-only controls, per-year/pair coverage and clustered uncertainty. Keep later observations as a forward record.
4. Only then assess whether a broad directional bias adds useful information. A matching price move does not establish its cause.

### Verification and retained proof

Frozen input/config/engine hashes match. The original DB-export CLI hash has changed since the freeze; this audit did not rerun that exporter. Exact replay reproduced both43680-row CSVs and both full summaries for14-day and1-day lag conventions. A separate Python calculation checked all87360 forward/signed returns and the score formula/cutoffs for score-rule rows. The assumed14-day lag is not historical release proof. No new economic AI interpretation was published.

[Machine-readable inventory, replay and checks](../reports/fundamental-pairs/history-audit-2026-10-17.json). Private audit scripts remain in `/private/tmp/currency-ranking-audit-20261017/`. Database queries used one repeatable-read read-only transaction. No runtime, schema, score, source collection, model call or publication changed.

Official definitions checked17October2026: [ECB reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) are informational; [BIS policy metadata](https://data.bis.org/topics/CBPOL) distinguish policy instruments and effective dates. Those pages do not certify our historical vintages.


## Level, change and pair-gap test — 2026-10-17

**Completed offline. No stable directional advantage established.** This tests the existing monetary score, not a new full fundamental score. Live scores/bias and source infrastructure remain unchanged.

### Fixed rules

- Pair level:`S_A − S_B`; active at absolute gap≥1.
- Currency level:`S_c − 5`; active at absolute deviation≥1.
- Currency change:`S_c(t) − S_c(t−6m)`; active at absolute change≥0.5.
- Pair-gap change:`gap(t) − gap(t−6m)`; active at absolute change≥0.5. This equals the difference of the two currency-score changes, not an independent third factor.
- Currency outcome:mean log return against each of the other six currencies, an equal geometric basket. Pair outcome:quote units per base.
- Horizons:1/3/6 calendar months. First common ECB reference; January-anchored windows do not overlap within a horizon. No forward filling. Zero return is not a successful direction.
- Controls:prior3-month price momentum and sign of policy-rate differential. Compare on the signal’s matched, non-neutral control dates.
- Keep the existing score formula/weights. Main lag14days, sensitivity1day. These assumed lags do not prove original availability.

The protocol/code/input hashes were frozen before each extension run. Original history/outcomes were already inspected, so this is exploratory, not an untouched holdout. Thresholds were not fitted to results. A numerical zero correction separates the rejected first run from the accepted second run; see verification below.

### All21 pairs

Values are correct direction / active pair-dates. Shared currencies and dates make these dependent observations.

| Period | Months | Level | Gap change | Decision dates |
|---|---:|---:|---:|---:|
| 2023–2025 | 1 | 51.9% / 540 | 54.6% / 476 | 36 |
| 2023–2025 | 3 | 54.9% / 184 | 55.5% / 164 | 12 |
| 2023–2025 | 6 | 54.3% / 92 | 63.5% / 85 | 6 |
| 2018–2022 | 1 | 50.2% / 594 | 51.2% / 561 | 60 |
| 2018–2022 | 3 | 46.4% / 196 | 58.8% / 187 | 20 |
| 2018–2022 | 6 | 42.3% / 97 | 50.0% / 94 | 10 |

All primary1/3-month hit-rate intervals include50%. Six-month intervals are withheld:only6 primary and10 reference decision dates, below the fixed12-date minimum. On every active level-rule pair-date, direction equals the higher-policy-rate control:1703 main and1707 sensitivity rows. The present level score did not add a different direction on this sample.

### Is the improvement robust?

Primary pair-gap-change diagnostics:

| Months | Main correct |1-day lag correct | Main mean signed log return |1-day lag mean signed log return |
|---|---:|---:|---:|---:|
| 1 | 54.6% | 52.6% | +0.161% | -0.030% |
| 3 | 55.5% | 52.0% | +0.627% | -0.097% |
| 6 | 63.5% | 61.0% | +1.143% | +1.104% |

At3months, the main mean signed return is+0.627% with a descriptive interval+0.118 to+1.317%. This positive result does not survive the1-day lag in mean return and does not establish incremental advantage over either matched control. No carry or transaction costs are included.

| Months | Matched policy excess, percentage points [interval] | Matched momentum excess, percentage points [interval] |
|---|---:|---:|
| 1 | +0.002 [-0.282 to +0.370] | +0.200 [-0.222 to +0.769] |
| 3 | +0.241 [-0.764 to +1.464] | +0.432 [-0.840 to +2.190] |
| 6 | +0.395 [—] | +2.670 [—] |

Annual change-rule hit rates also vary. At1month:2023 56.7%,2024 63.7%,2025 47.6%. At6months:78.1%,55.0%,54.5%; each annual six-month result has only two decision dates. Higher recent aggregate accuracy is not stable across regimes.

### Each currency against the basket

Primary2023–2025:

| Months | Level correct / active | Score change correct / active |
|---|---:|---:|
| 1 | 50.8% / 124 | 55.6% / 124 |
| 3 | 50.0% / 40 | 55.8% / 43 |
| 6 | 55.0% / 20 | 65.0% / 20 |

The1/3-month currency-change intervals include50%; the6-month65.0% result has only20 active currency-dates across6 decision dates. It is not a calibrated probability.

### AUD/NZD

| Months | Level correct / active | Gap change correct / active |
|---|---:|---:|
| 1 | 43.3% / 30 | 43.5% / 23 |
| 3 | 45.5% / 11 | 50.0% / 6 |
| 6 | 40.0% / 5 | 66.7% / 3 |

The6-month change result is two successes out of three; its mean signed log return is−0.463%. Hit rate alone can hide larger adverse moves. No dependable AUD/NZD bias is established. All other pair/currency/year metrics and neutral coverage remain in the run JSON.

### Verification and reproducibility

- 204 market Node tests pass, including9 new HTF tests. Targeted lint, TypeScript and diff checks pass. No runtime change needs a production build or database migration.
- Independent Python verifies16128 rows and192 decision packets:original IDs/hashes, exact scores/changes, cutoffs,1/3/6-month exits, cross/basket returns, signal/control directions, point summaries and original monthly/quarterly parity.
- Drift is rejected before result writes. Existing run directories cannot be overwritten. No provider, database, model, collection, publication or scheduler runs.
- `2026-10-17-htf-v1/audit.json` rejects the first run:leg-log subtraction counted an unchanged CAD/EUR month as a positive2.176e−14% return. The second run uses direct cross ratios and a fixed numerical-zero tolerance of1e−10 percentage points. A zero-return regression test passes. No economic threshold/weight was adjusted.
- Accepted run:`reports/fundamental-pairs/2026-10-17-htf-v2/`. Retains frozen protocol, completion hashes, observations, original decision evidence, price legs, summaries, skips, report and independent verification. Local bundles are intentionally Git-ignored; this documentation and the harness are versionable.

```sh
npm run fundamental:htf -- --freeze reports/fundamental-pairs/NEW_RUN
npm run fundamental:htf -- --run reports/fundamental-pairs/NEW_RUN
python3 -B scripts/fundamental-htf-verify.py reports/fundamental-pairs/NEW_RUN
```

### Remaining work

The existing score change is worth retaining as a research variable. It is not ready to drive automatic direction. Next:recover as-released policy/statistics and expectations evidence, freeze any broader method before outcomes, and retain genuinely unseen forward observations. No forward evidence exists in this run; historical reconstruction and a simple price match cannot establish causation.


## Policy-date check and monthly delta — completed 2026-10-19

Audit/source checks and live UI acceptance ran17October; completion/build/documentation19October. These dates do not imply refreshed market data on19October.

**Finding:**the14-day lag excluded already-announced/effective policy changes in the disputed cases. Previous-completed-day reconstruction exactly reproduces the original1-day sensitivity. No stable incremental directional edge is established.

### Verified scope

500 changed signal rows (324 in2023–2025), across53 shared monthly decision dates, trace to56 unique rate transitions. These are dependent rows, not500 independent decisions.176 input-boundary effects include current, six-month and twelve-month references. Every annotation binds original current/previous observation IDs and values.

| Currency | Disputed transitions checked |
|---|---:|
| USD |14|
| EUR |10|
| GBP |5|
| NZD |12|
| JPY |3|
| AUD |3|
| CAD |9|

All56 decisions were announced by the effective reference day:49 earlier and7 the same day. Sources are dated central-bank decisions or the RBNZ official announcement timeline, not inferred news dates. Reference/effective dates remain the original BIS/ECB observations. USD band midpoints and Japan’s March2024 midpoint0.05 of the0–0.1 guideline are preserved; the latter is not the0.1 reserve-remuneration rate.

Examples:[BoJ19March2024](https://www.boj.or.jp/en/mopo/mpmdeci/state_2024/k240319a.htm) specifies21March effectiveness; [RBA18February2025](https://www.rba.gov.au/media-releases/2025/mr-25-03.html) announces the4.10 target before the19February reference; [ECB17April2025](https://www.ecb.europa.eu/press/pr/date/2025/html/ecb.mp250417~42727d0735.en.html) specifies23April effectiveness. All56 source URLs and normalized facts are in `data/policy-timing-review-2026-10-17.json`.

### Completed-day replay

2023–2025 pair-gap-change rule, unchanged formula/thresholds/windows:

| Months | Correct direction | Active pair-dates | Shared decision dates | Mean signed log spot return |
|---|---:|---:|---:|---:|
|1|52.6%|456|36|-0.030%|
|3|52.0%|152|12|-0.097%|
|6|61.0%|82|6|+1.104%|

The three-month signed mean changes from+0.627% at14days to−0.097% at the previous completed day. On matching non-neutral dates, its excess over the rate-only control is−0.095 percentage points and over momentum−0.181; both descriptive intervals include zero. Six-month results have only6 primary dates. No weights/thresholds were tuned or production bias changed.

**Limit:**this verifies the disputed event dates, not every historical announcement/revision or original vendor delivery time. The underlying history is still current-vintage. Day-before cutoffs conservatively exclude same-day announcements; no invented intraday availability or ECB execution time. This is not a complete point-in-time simulation, causal attribution or trading P/L.

Retained audit:`reports/fundamental-pairs/2026-10-17-policy-timing/{cases,reviewed-events,summary,audit}.json`. Reproduce with `node scripts/policy-timing-audit.mjs --output NEW_DIRECTORY`. Original studies remain immutable.

### Δ1m in Macro

Added Δ1m beside Δ6m. It is `current score − score reconstructed one calendar month earlier`, using the same seven-currency formula and raw scores before rounding. The prior score needs rates at1m and7m. These come from the shared reader under the same cutoff/snapshot and original knowledge/vintage gates.

The extension lives in `MonetaryBoard.monthlyTrend`; the reviewed packet, its three core observations, fingerprint, score, Δ6m and pair-direction contract remain unchanged. Missing monthly peer history shows an em dash; it neither becomes zero nor hides the valid core table. Original IDs/snapshots remain accessible in the shared board. No model review of the new display-only arithmetic is implied.

Verified17October snapshot:Δ1m AUD+0.3, JPY+0.4, all other five−0.1. Independent Decimal arithmetic reproduces all seven. Core fingerprint still matches the original current publication. These are17October values, not a19October freshness assertion.

**Acceptance:**208 market tests; isolated SQL fixture for monthly arithmetic/missing/future history and unchanged core approval; lint/types/diff; isolated production build. Browser:ENG/light and RU/dark, desktop and390px without page overflow; table cells fit320px. At320px the wider page still measures363px, outside the table’s26–294px bounds; no unrelated page-layout fix was made. Original viewport/language/theme restored. Private proofs:`/private/tmp/policy-timing-20261017/`; build:`/private/tmp/ranking-delta-build-Ld4RZk`. No working observation/publication rewrite, paid call, installed worker or deployment.


## Method and objective audit — 2026-10-19

**Finding:** the implementation supports a narrow test of a nominal-policy rule. It does not yet test a broad fundamental ranking or its value as a filter for Vlad's setups. Failed prediction by this rule does not reject either idea. Previous “no stable edge” statements apply only to the tested rule and outcomes.

### Confirmed diagnostics

Recomputed directly from retained HTF v2 rows; source SHA256 `db42069e4ff33b18e27f060a8ec06fda6a77a5d518e758e02342366a31801400`. No new thresholds or score changes. Previous-completed-day variant,2023–2025:

| Horizon | Gap-change direction correct | Mean signed spot log return | Scheduled dates |
|---|---:|---:|---:|
|1m|52.63%|−0.0297%|36|
|3m|51.97%|−0.0972%|12|
|6m|60.98%|+1.1038%|6|

These are equal-weighted pair-observation means before carry/costs, not portfolio returns. Only35 monthly dates have active signals. Hit rate alone cannot establish positive expected returns.

Across both historical periods/horizons, all1707 active level-rule directions equal the rate-differential direction. The14-day version matches1703/1703. This establishes directional redundancy on selected observations, not uselessness of score magnitude or selection. Matched controls on active dates do not test whether selecting those dates improves on the complete eligible baseline.

Removing JPY gives primary gap-change hits53.67/55.17/62.30% and signed means−0.0148/−0.0093/+0.9095%. Six-month reference2018–2022 hits55.07%, mean+0.4764%. Thus JPY alone does not explain the weak aggregate result. These subgroup checks are post-hoc descriptions, not discoveries or instructions to exclude JPY. Diagnostics:`/private/tmp/currency-method-audit-20261019.json`.

### What the test misses

- The score contains actual nominal policy levels and past changes. It omits expected policy revisions, surprises and risk. Before clipping, pair gap equals `2D(t) − 0.5D(t−6m)`, where D is the policy differential. Its6m change also includes an old12m anchor; it is not simply new tightening. Peer medians affect individual score changes too.
- First-of-month entries and fixed exits are a valid forecast screen, but do not measure improvement in actual setup selection. January-anchored3/6m windows leave other calendar phases untested.
- Twenty-one crosses share seven currencies; pair counts are not independent samples. Six half-year dates cannot support a robust conclusion. Existing block grouping helps but cannot create regimes.
- Current-vintage reconstruction and56 disputed-date reviews are not full historical availability proof. No untouched historical holdout remains.
- Spot direction excludes carry, execution, costs, path risk and sizing. Those omissions limit trading conclusions, not the reported spot arithmetic.

### Proposed next bounded test

1. Freeze the target: relative pair bias over1/3m. Test continuous gap/change against subsequent returns, with a declared primary metric; retain neutral dates and all calendar offsets. Report selection coverage, date-clustered uncertainty and risk-balanced currency exposure. Never select the best offset/threshold after seeing outcomes.
2. If reproducible historical setup entries/exits exist, compare the same eligible setups with and without rating alignment. Keep entry/exit/risk/costs fixed. Report incremental net expectancy in R, drawdown, accepted/rejected counts and currency exposures. If those records do not exist, build the baseline before claiming filter value.
3. Only then test one added hypothesis: changes in relative policy expectations. Check historical data availability first. OIS or2y yields are proxies, not guaranteed predictors; require lagged features and future returns. Contemporaneous correlation is not forecast skill. Keep inspected-history work exploratory and reserve future observations for a frozen forward check.

External context: [Federal Reserve2024](https://www.federalreserve.gov/econres/notes/feds-notes/monetary-policy-and-exchange-rates-during-the-global-tightening-20240510.html) finds roles for relative expectations and risk appetite, with limited explanatory power; it explicitly distinguishes co-movement from causality. [BIS2026](https://www.bis.org/publications/bulletin-124-monetary-policy-transmission-exchange-rates-role-currency-carry-trades) studies state-dependent carry unwinds. Neither validates this score or future-return prediction.

No application/model/data changes, paid calls or new discovery claim. This task checks retained rows and methodology; prior application tests were not rerun.


## Magnitude and fixed-trade filter — 2026-10-19

**Delivered:** `data/fundamental-gap-study-v1.json`, an offline Python runner and independent Node verifier. Frozen before this extension ran; history had already been inspected. No production scoring/bias/UI changes.

Reproduce: `python3 -B scripts/fundamental-gap-study.py --freeze NEW_DIRECTORY`, then `--run DIRECTORY`, then `node scripts/fundamental-gap-verify.mjs DIRECTORY`. `--verify DIRECTORY` checks frozen implementation/input/artifact hashes. Source bundle is unchanged. Current result: `reports/fundamental-pairs/2026-10-19-gap-v1/`.

### Gap magnitude

All monthly entries,1/3m exits, previous-day policy cutoff. Reference2018–2022; primary2023–2025. Period-crossing windows are purged:60/58 reference and36/34 primary entry dates for1/3m. Total3,948 pair-horizon observations;96 retained policy packets. All three quarterly phases remain; none selected for performance.

Primary metric: date-average Spearman correlation between absolute gap and its signed future return, standardized by prior63-session daily cross volatility × sqrt(21×months). Positive values mean larger disagreement preceded better directional outcomes. Currency-basket rank correlations are supplementary. Fixed original thresholds1/.5 and fixed magnitude bins remain; ranks preserve numerical ties. Six-calendar-month bootstrap groups every pair/currency together; overlapping3m outcomes are not independent. These are observations, not equal-risk portfolio returns.

| Feature | Horizon |2018–2022 magnitude IC|2023–2025 magnitude IC|Primary descriptive95% interval|
|---|---:|---:|---:|---|
|Score gap|1m|0.003|0.066|−0.049 to0.181|
|Score gap|3m|0.009|0.136|−0.044 to0.301|
|6m gap change|1m|0.042|0.053|−0.030 to0.143|
|6m gap change|3m|0.090|0.047|−0.039 to0.137|

A concrete predeclared bin: gaps≥2 points at3m had60.4% correct direction and+0.750% mean signed spot log return in2023–2025 (328 correlated pair-dates). In2018–2022:44.1%,−0.500% (272). No stable “larger gap is better” rule is established. The primary3m level magnitude IC is below the simple rate-differential control0.166; this is a point comparison, not a tested significant difference. Currency rank IC for level3m is0.097/0.124 across the periods; both descriptive intervals include zero.

Selection is tested on the full eligible21-pair cohort, with rejected observations at zero. Original change threshold improves primary1/3m signed risk-unit outcome by0.0255/0.0114 per eligible observation; both intervals include zero. Reference changes are−0.0093/−0.0195. Conditional hit/return metrics, bins, phases, neutral counts and controls remain in JSON. No thresholds were optimized.

### Fixed recorded trades

Inspected active System3.0 and trade/audit hubs. Original broker exports are absent; the reset journal contains no trades. Found the retained H1 placement study instead. Its `A_at_block` arm has565 simulated fills, August2025–July2026. Use only BRK/sweep records and the seven-currency universe through30June2026:341 records over11 months. Exclusions:73 no-sweep,121 unsupported currency,30 outside policy history, counted in that order.

Join the score at each recorded **signal day**, using previous-calendar-day policy facts. The source library confirms `day` is signal day. Entry, exit and rounded spread-net R stay fixed; rejected records become zero. Additional one-spread slippage uses each retained risk/spread ratio.

| Filter |Accepted|Spread-net R/fill|Sum of recorded R|R/fill with one extra spread|
|---|---:|---:|---:|---:|
|None|341|0.243|82.79|0.173|
|Level aligned, gap≥1|139|0.229|31.86|0.161|
|Change aligned, gap-change≥0.5|119|0.269|32.02|0.199|

Change alignment mildly improves conditional mean but removes many positive opportunities. Neither filter establishes robust improvement. Eleven inspected months, rounded modeled costs and shared currency exposure prevent discovery claims. This is filled-record reweighting, **not a strategy replay or Vlad's broker returns**: no replacement of busy-skipped setups, original unfilled universe, actual financing/quotes, full personal-rule eligibility, position limits or MTM drawdown. Removed no-sweep fills still influenced the original engine's busy-slot history; this study cannot reconstruct those missing alternatives.

### Verification and next gate

Ten Python guards passed;208 existing market Node tests passed; targeted ESLint/diff passed. Independent Node checks all3,948 rows,96 score packets/source IDs,341 setup features/filters and5,376 original-rule parity comparisons. A separate Node calculation matches16 magnitude-IC/selection summaries and6 setup-arm point summaries. Bootstrap intervals and original H1 execution were not independently replayed. Original input hash is unchanged. No production build needed for offline-only changes.

Next: historical yield-repricing data contract, then one frozen incremental-factor test. Current data audit finds US DGS2 available but no complete comparable seven-currency2Y/OIS panel. See source intake. No missing value was assigned a neutral score; no paid call or new collector.


## Currency direction with FVG/swing entries — 2026-10-19

Owner selected two separate setups: H4 FVG return and D1 swing raid/rejection. Executed both with unchanged nominal-policy scores. Bias is only `sign(base score − quote score)`, without a minimum gap or score-change filter. Previous-day policy cutoff at the H4 entry clock; no future score, AI judgement or price-derived fundamental label.

### Frozen rules and data

Entry window1November2023–30June2026; target2R, maximum20calendar days. FVG: existing three-candle production detector, first return to proximal boundary, stop at formation extreme. Swing: existing strict1-left/1-right D1 detector; first strict H4 raid must close back across the level, then next-H4-open entry, stop at raid extreme. Taken/touched points are consumed even when bias rejects the entry. Confirmation needs the right closed candle/day. These mechanical rules are not the full discretionary system.

Shared PostgreSQL read-only export:85,513 H4/D1 bars across the existing14-instrument registry;11 FX pairs have both ranked currencies. Actual acquisition/source UUIDs remain in the export. Historical signal clocks are reconstructed at bar close, not original arrival times. UTC provider sessions are not verified OANDA NY-close parity. Missing weekday paths are withheld. Prior48-bar median ×25 flags source-range anomalies; affected formations/lifecycles/execution are quarantined without correcting prices. Relevant examples: AUD/NZD6/13August2024 and NZD/USD29April2026.

The first immutable H4 run retains16,300 candidate/delay records and769 policy packets. Delays0/1H4 and0/0.05/0.10/0.20R cost scenarios were frozen before results. Intrabar fill/target and stop/target order remain conservative/optimistic bounds. Neither favourable sequencing nor fewer losing entries is evidence of an edge.

Existing H1 histories cover nine pairs, including AUD/NZD. Four complete H1 bars must aggregate to H4 OHLC within1e−8 and preserve every trigger predicate. Otherwise H4 bounds remain. Closing beyond target without a stop touch proves target after a limit fill and tightens the first run's deliberately loose bound. Signals, score clock, stops, target, costs and prior missing-path exclusions stay unchanged. This measurement refinement was frozen after H4 results; it is not a new untouched test.

### Results: H1-supported nine-pair cohort

Conservative mean R per opportunity/trade; overlapping signals are not portfolio returns.

| Entry |All known|Bias-aligned|Gross without bias|Gross aligned|Aligned after old modeled spread, lower–upper|
|---|---:|---:|---:|---:|---|
|H4 FVG|5,537|2,813|+0.0067R|+0.0267R|−0.0312 to+0.0125R|
|D1 swing-rejection|572|279|+0.0307R|+0.0080R|−0.1445 to−0.0692R|

FVG conditional improvement is+0.0200R; descriptive95% interval−0.0452 to+0.0817R. Gross aligned mean interval−0.0631 to+0.1114R. Neither establishes positive expectancy. At the frozen0.10R cost scenario, aligned FVG/swing means are−0.0733/−0.0920R. One-H4 delay gives−0.0828/−0.1309R. All11-pair, optimistic, yearly and pair results remain in JSON; no winning pair/year was selected for promotion.

FVG still has79 unresolved paths; swing19. H1 was used in5,526/569 known paths respectively. One original known FVG path becomes unknown after an intrahour opening gap through the stop. Original H4 unknown paths were not filled using another source.

Additional **post-hoc cost audit** uses the existing fixed spread table in `morning-digest/backtest_v11_engine.py`, not observed historical quotes. Median aligned FVG modeled cost0.0440R; its conservative mean becomes−0.0312R.388 aligned FVG and134 aligned swing records have stops narrower than10 modeled spreads. This diagnoses execution feasibility; no new cost-floor filter was fitted or applied. Financing, real slippage and portfolio sizing are unavailable. These cannot be called broker returns.

### Verification, recovery and decision

220 market Node tests, including12 new POI guards;6 Python resolution guards; targeted ESLint/diff pass. Independent Python reproduces all11,427 known H4 execution bounds and verifies769 score packets/source bindings, formation and bias arithmetic. H1 refinement has deterministic order/matching/gap regression cases; the full refined engine/bootstrap was not independently reimplemented. Independent Node reproduces primary means and supplies separate absolute-expectancy/cost intervals. All18 original H1 source hashes remain unchanged.

The first refinement run was rejected before H1 summaries: parity caught an opening target credited before an intrabar limit fill. Added a regression guard; corrected implementation passes every H4 record. Retain `2026-10-19-poi-h1-v1/rejected.json` and its exact source snapshot. Economic rules/parameters were not changed to improve returns.

Decision: current score direction mildly improves this FVG sample, does not improve gross swing-rejection selection, and does not establish a usable edge after costs/uncertainty. No production filter or ranking change. This result applies to these fixed mechanical entries and rate-only scores; it does not reject other technical/fundamental methods.

Reproduce H4: `node scripts/poi-bias-study.mjs --freeze NEW_DIRECTORY --prices EXPORT_JSON`, then `--run DIRECTORY` and `--verify DIRECTORY`. Refine: `.venv/bin/python -B scripts/poi-bias-resolution.py --freeze BASE_RUN NEW_DIRECTORY`, then `--run DIRECTORY` and `--verify DIRECTORY`. Current accepted runs:`reports/fundamental-pairs/2026-10-19-poi-v1/` and `2026-10-19-poi-h1-v2/`. No paid API, source refresh, DB write, UI change, installed worker or deployment.
