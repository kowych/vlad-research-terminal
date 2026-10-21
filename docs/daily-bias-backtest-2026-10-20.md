# Daily bias: archive test

2026-10-20 · Current version remains unvalidated.

**No performance estimate is possible yet.** This run audits actual saved outputs; it does not substitute the older policy-only ranking or manufacture A++ signals.

## Findings

| Input | Available history |
|---|---|
| USD / EUR / JPY forward curves | One valuation date each:19October2026 |
| GBP curve |757 dates:20October2023–16October2026 |
| Native H4 / D1 | Approximately3 /5 years; downloaded later, not original arrival vintages |
| Layered context-v13 |8 intraday development versions,20October2026 only |
| Current seven-currency ranking v2 | First saved context20October2026 |
| Geopolitical / execution reviews | No connected historical publisher |

The8 versions contain88 supported pair-state records; all are Wait. Deduplication leaves11 pair-day score directions on **one date**, not88 independent signals. No first sampled decision passes D1 alignment; no complete A++ signal exists. Full readiness is structurally blocked by missing review publishers.

The next H4 entry reference is20October16:00UTC, after the audit cutoff. There are **zero matured outcomes** at1,5 or20 D1 sessions. Win rate and mean return remain null, not zero. These observations cannot establish or reject edge. The earlier253 software tests check implementation; they do not validate trading returns.

## Frozen test

Shared sample: first archived directional decision per supported pair and UTC day. Compare score only, score+D1, score+D1+H4/zone and actual A++. Later intraday versions cannot replace an earlier decision in a favourable direction.

Entry reference: next native UTC H4 open strictly after both assessment and publication. Exit: close of1/5/20 consecutive weekday D1 sessions, including the entry weekday. Missing bars stay missing. No historical risk clearance, same-candle entry, fixed2R target or replacement setup is invented.

Returns are directional spot diagnostics, not executable P/L. No measured spreads, swaps or slippage. Cross-pair dependence and overlapping horizons prevent independent-trial claims. Development contexts lack per-context code hashes; the frozen study code does not prove historical rule identity.

## Required next

Obtain historical6×9m curves for the same USD/EUR/JPY benchmarks. Reconstruct all seven scores with explicit availability assumptions and a frozen method. Then compare each added layer on common dates against score-only and price-only controls. Full A++ also needs retained risk/entry reviews. The existing daily archive supports later forward evaluation; this task installs no scheduler or new collector.

The [Eurex page](https://www.eurex.com/ec-en/clear/eurex-otc-clear/settlement-prices) currently links19October settlement curves. A multi-year public archive was not verified in this task. Missing local history does not prove it is unavailable elsewhere.

## Reproduce

```sh
node scripts/daily-bias-backtest.mjs reports/daily-bias/NEW_RUN
```

Always use a new directory. The command opens a read-only transaction and preserves source code, protocol, input snapshot, decisions, outcomes and hashes. It performs no collection, model call or publication. Final evidence: `reports/daily-bias/2026-10-20-v3/`. Preliminaryv1/v2 are retained. Independent verification found microsecond truncation inv2;v3 preserves exact publication timestamps and ordering. No outcome estimates changed.

Checks:253 market tests, ESLint and diff checks pass. Separate Python checks verify artifact/source hashes,11 unique pair-days, publication cutoffs,33 pending horizon rows and null outcomes. Production logic, source data, scores and Positions are unchanged.
