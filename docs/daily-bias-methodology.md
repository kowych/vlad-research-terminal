# Daily bias

Current FX candle contract: `fx-h4-sydney07-v1`. Six confirmed H4 per labelled weekday;07:00 Sydney with DST. No interpolation. This research clock is not a verified native/broker D1 session. Legacy captures keep their original contract. All14 FX market states use the same existing classifier; research direction and execution gates stay separate. See [repair evidence](fx-bias-repair-2026-10-21.md).

Version: `daily-layered-bias-v2` · 2026-10-20

Purpose: HTF pair direction and setup screening. A++ means complete conditions; it is not a measured probability or proven edge. Execution still follows My Trading System 3.0.

## Three roles

1. **Fundamental direction:** unrounded base score minus quote score. Absolute difference below1 point = Neutral; at least1 point = Long/Short by sign. Use the unrounded gap; display rounding cannot cross the threshold. This is the existing1-point convention, not a statistically calibrated edge threshold. Missing scores produce no direction. Current ranking v3 is monetary support: verified 6×9m forwards for USD/EUR/GBP/JPY; observed policy baselines for AUD/NZD/CAD/CHF/PLN. It does not measure full fundamentals or geopolitical risk. This direction is arithmetic, not an independently reviewed trade recommendation.
2. **Technical state — closed D1:** simple mean of exactly20 closes; MA20 change versus five D1 bars earlier, price relative to MA20, ER10 and two latest confirmed swing highs/lows. Higher highs and lows plus rising MA = uptrend; reverse = downtrend. Missing swings = unknown. Mixed MA/swing structure = Mixed; low ER = Range. ER10 ≤0.20 blocks readiness; ER10 has no direction. Price against an otherwise aligned trend = pullback: wait without reversing bias.
3. **Graphical trigger — closed H4:** bullish/bearish body engulfing, directional pin bar or body ≥60% of range. Doji ≤10% produces no trigger. Hammer requires bullish body, lower wick ≥2 bodies and upper wick ≤1 body; shooting star mirrors it. No pattern implies a win probability.

## Location and readiness

A trigger must touch a matching active FVG or D1 swing already confirmed and known before that H4 bar started, then close beyond the zone in the fundamental direction. Zones consumed before the trigger are excluded. Existing POI rules supply FVG bounds, swing confirmation and lifecycle coverage. A candle cannot create its own entry zone.

Technical MA/swing direction must agree with the score direction. Invalidation lies beyond the zone and trigger extreme. The nearest untouched opposing D1 swing is a reference target. Reference R:R uses the closed H4 close, not an executable fill. No fixed 2R rule or replacement execution policy is introduced.

A++ requires all layers aligned, a triggered zone, fresh prices and complete selected-zone evidence, current calendar check, reviewed fundamental publication, explicit geopolitical clearance and verified execution conditions. Calendar assessment expires after90s. Event restrictions produce Avoid. Missing reviews produce Wait; absent news never means clear risk.

## Evidence and limits

- Reuse shared native D1/H4 bars; no interpolated candles or client price calculations.
- Use only closed bars acquired after their interval end and available by the assessment cutoff. A cached forming snapshot cannot become final through elapsed time. Preserve the first unchanged post-close source confirmation. Keep exact bar/input/score and news/calendar revision IDs in the retained context and Positions capture.
- Up to120 bars per interval; require25 contiguous business D1 bars and consecutive trigger H4 bars. D1 close age ≤96h; H4 close age ≤12h. Price freshness/current source checks must pass. A lifecycle gap in an unrelated POI does not veto a selected zone whose own lifecycle is complete. Current quarantine follows the latest canonical H4/D1 batch at the cutoff; historical flags remain in their old cutoffs.
- Reviews must match the full current evidence set, have a cutoff no later than assessment, and remain unexpired. Unknown evidence cannot pass a gate.
- Current deployment has no connected geopolitical/execution review publisher. It shows direction and waiting reasons; it cannot publish A++ until actual reviews are connected. No AI review or paid call is simulated.
- These v1 thresholds are explicit design choices, not backtest-optimised settings. Prediction, costs and out-of-sample edge remain unproven.

Implementation: `data/daily-bias-v2.json`, `lib/market/daily-bias.ts`. Shared context calculation feeds Daily and saved Positions. No new page or source collector.

V1 remains retained in `data/daily-bias-v1.json` and older context captures. V2 uses context-v14 and currency-pair-policy-v4; source scores and ranking formula are unchanged. Neutral cards omit directional-alignment detail.


## MA20 audit — 2026-10-21

All15 native SMA20 values match independent Decimal calculations; three fresh provider samples match the retained windows. Values did not change. Fixed legacy10–19-bar warmup and unconfirmed snapshot rollover. D1 MA type/window/last close and source bar IDs are explicit in the research packet. H4 supplies a confirmed candle, not H4 MA20. Context-v15 preserves previous reviews and captures.

Date-labelled D1 uses a conservative UTC cutoff. The provider's actual daily session bounds remain unverified; Twelve Data ignores the timezone parameter for daily intervals. Do not claim identical candles/MA values across brokers or substitute EMA20. Correct arithmetic is not predictive validation.


## Nine-currency base — 2026-10-21

Active `daily-bias-v3.json` extends currency support to CHF/PLN; thresholds and readiness gates stay unchanged. All14 FX pairs share `fx-pair-data-v1`. Monetary v3 calculates9 scores with the same formula/coefficients and a common9-currency median. Previous11 pair gaps remain unchanged at the audit cutoff; USD/CHF, EUR/CHF and USD/PLN gain comparisons. Current scores are arithmetic, not a new independent publication. Old v1/v2 configs, reviews and captures stay retained. Optional forwards/news remain uneven; missing data cannot clear A++ gates.
