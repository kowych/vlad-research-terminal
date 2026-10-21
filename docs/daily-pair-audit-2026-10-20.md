# Daily pair audit

Snapshot:20October2026,16:33 Warsaw.14 FX pairs;11 have currency scores. This is a diagnostic audit, not a trade recommendation or validated forecast.

## GBP/USD

**The Short label is too categorical for this input difference.** Stored GBP score7.068661 versus USD7.184070 gives−0.115409, displayed7.1 versus7.2. Current Daily assigns direction to every nonzero gap because `minimumScoreGap=0`. Arithmetic and pair orientation are correct; no meaningful-advantage threshold is applied.

The gap decomposes exactly as follows; the common medians cancel because neither score is clipped:

- 6×9m forward contribution:1.5×(4.632075−4.625681)=+0.009591 score points.
- 6m observed-policy-change contribution:0.5×(0−0.25)=−0.125000.
- Total:−0.115409. The backward policy-change term determines the sign despite a slightly higher GBP forward.

GBP forward is dated16October; USD19October. Policy reference dates are12/13October. These asynchronous, nearly equal inputs do not establish a reliable bearish outlook. The score omits inflation-adjusted rates, activity, external balances and geopolitical review. Current monetary publication status is `calculated`, review `method-changed`.

Closed-D1 price is above MA20, but MA20's five-bar slope is negative and swings are mixed. ER10=0.1804; the latest closed H4 has no directional trigger. The previous legacy engine shows Long from price momentum/MA/breadth; its cached forming-D1 input is older. The new Short is solely monetary arithmetic, not three-layer bearish agreement.

## All scored pairs

Δ = unrounded base-minus-quote, rounded to0.001 for the payload. These are current labels, not endorsements. Every pair is Wait; none currently has aligned D1 state.

| Pair | Δ score | Current label | D1 | H4 |
|---|---:|---|---|---|
| EUR/USD | -2.184 | Short | Low ER | No trigger |
| GBP/USD | -0.115 | Short | Low ER | No trigger |
| NZD/USD | -2.689 | Short | Pullback | Supports score |
| AUD/USD | +0.086 | Long | Low ER | Opposes score |
| USD/CAD | +3.689 | Long | Mixed structure | No trigger |
| USD/JPY | +4.200 | Long | Mixed structure | No trigger |
| EUR/JPY | +2.016 | Long | Low ER | No trigger |
| EUR/CAD | +1.504 | Long | Opposes score | Opposes score |
| EUR/NZD | +0.504 | Long | Opposes score | No trigger |
| AUD/NZD | +2.775 | Long | Mixed structure | Opposes score |
| AUD/JPY | +4.287 | Long | Low ER | No trigger |

GBP/USD−0.115 and AUD/USD+0.086 are near-equal scores given categorical labels. EUR/CAD and EUR/NZD have explicit technical opposition to their positive score gaps. AUD/NZD has an opposing H4 candle. NZD/USD has a bearish structural direction and bearish H4, but D1 price remains above MA20: the current rule treats this as a pullback.

USD/CHF and EUR/CHF lack CHF scores; USD/PLN lacks PLN scores. No three-layer currency bias exists for those pairs. Native EUR/CHF structure/H4 are bearish; USD/CHF has low ER and no H4 trigger. USD/PLN retains the legacy Sideways output.

The other10 Daily assets use legacy technical output: DXY, NAS100, SP500, EU50, GER40, BTC/USD and ETH/USD Short; XAU/USD, XAG/USD and WTI Sideways. They have no new two-currency fundamental comparison.

## Wait audit

All14 native POI rows are partial and retain `source-quarantine`. A read-only check finds **zero rejected rows in every latest input batch**, including GBP/USD. The reader checks all historical input revisions; one older rejection keeps the flag active after clean refreshes. This is a readiness defect. Some rows also contain genuine unresolved lifecycle gaps; clearing a stale flag must not erase those gaps or certify unrelated zones.

The calendar is stale, and the older legacy price snapshot exceeds its freshness limit. Geopolitical/entry review publishers are also unconnected. Wait therefore includes data/review restrictions and cannot be read as an individually reviewed trade verdict. Even without those restrictions, no scored pair passes current D1 alignment in this snapshot.

## Proposed correction — not applied

1. Add a neutral zone before assigning score direction. Choose it before performance testing; do not tune it to GBP/USD or recent prices. The monetary config contains `gapThreshold=1`, but Daily v1 deliberately uses0; that config value is not a validated new threshold.
2. Stop carrying obsolete quarantine into current readiness. Validate latest relevant inputs and selected-zone lifecycle; retain actual missing evidence.
3. Distinguish monetary direction from confirmed three-layer bias. Keep missing review states honest.

No score, threshold, source or runtime behavior was changed during this audit. Independent Decimal decomposition and all11 score/direction checks pass. Evidence: `/private/tmp/daily-pair-audit-20261020/`.
