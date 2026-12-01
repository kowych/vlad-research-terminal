# XAU/USD native D1 source contract — 2026-11-12

**Implemented/offline verified, live boundary not confirmed.** New identity `xau-usd.twelvedata.sydney.d1.v1`, session `td-xau-sydney-day-v1`. No old UTC series/session, bar or history is renamed or used as a new-series candle.

## Evidence and remaining blocker

Official [time_series reference](https://twelvedata.com/docs/market-data/time-series) describes datetime as bar opening time in exchange local time and limits timezone override to intraday intervals. Official [Commodity reference](https://twelvedata.com/exchanges/commodity?group=core) lists Australia/Sydney, 24/7,00:00–23:59. Official [XAU/USD historical page](https://twelvedata.com/markets/300755/commodity/xau-usd/historical-data) lists Sydney and dated weekend rows (Nov7/8 and Oct31/Nov1). Pages read2026-11-12; this is public reference evidence, **not an authenticated native time_series response** proving what a missing metadata field means.

Saved operational receipt inspection: all four available XAU D1 attempts have exchange_timezone=null; rejected raw values were not archived. [Saved evidence](../backups/daily-ai-root-repair-20261112/xau-source-evidence.json). Missing confirmation: a native XAU/USD 1day response with explicit exchange_timezone=Australia/Sydney and date/00:00 opening labels consistent with the documented calendar. No request made to obtain it in this task. `liveBoundaryVerified:false` remains in the source definition. A future ordinary owner Refresh can confirm or expose the same precise metadata blocker; no automatic retry or weakened guard.

## Implemented semantics

Only explicit Australia/Sydney is accepted; null/absent/UTC is not inferred from query timezone, current H4, exchange class or public page. Naive date/00:00 labels map to Sydney civil midnight through the following civil midnight. DST produces23/25-hour days. All calendar days, including documented weekend rows, are contiguous; an absent row is a gap. Date offsets or non-midnight labels reject rather than being reinterpreted.

Only end<=acquiredAt and availableAt<=cutoff closed bars enter native archives/SMA; latest closed day must match current Sydney midnight.20 contiguous closed candles required, arithmetic SMA20 unchanged. Thin/gapped/forming/legacy-session input unavailable; no H4 aggregation. H4 continues its existing intraday UTC-request/Sydney07 research grid independently, including when D1 metadata rejects. Usable H4 with D1 missing remains limited coverage eligible for a supported conditional hypothesis or Unclear.

New namespace `daily:sma20:native:xau-usd:D1` writes existing immutable input/bar archives directly in the same collector transaction, with versioned series definition and DB availability. It avoids the legacy POI writer's UTC series identity. No schema migration. Catalog deployment remains additive at the next authorized ordinary collection; this application does not collect or rewrite market data.

## Verification scope

Synthetic OHLC fixtures exercise the documented contract, DST, closure, gaps, SMA, archive identity, snapshot eligibility and H4 independence on guarded55432 with external transport blocked. They **do not prove** missing-metadata production daily boundaries. [Profile tests](../tests/research/test_xau_source_profile.py), [end-to-end](../tests/research/daily-root.integration.mjs). Historical latest-run snapshot remains incomplete after response correction.
