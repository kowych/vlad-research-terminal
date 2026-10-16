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
