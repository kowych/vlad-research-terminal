# Daily Refresh failures: old acquisition runtime — 10 November 2026

Read-only diagnosis. No application/code changes, Refresh, provider/AI calls, publication or trading writes. Official API documentation read separately; no market API requested.

## Exact attempt

Job `91bf9c88-8d8b-4625-8eb4-827f3d2b9bca`:13:44:29.560–13:49:52.549UTC /14:44:29–14:49:52Warsaw. Saved stages match owner report: prices partial, SMA17retained/0updated, calendar/news/policy complete, Macro partial US/NZ/JP/EUR, archivedAI/publication skipped.

All17 in-scope SMA current states report H4 `Source attempt failed: source-identity-mismatch`. Native XAU/BTC/ETH D1 also failed with same code. FX D1 derives from FX H4 and is marked unavailable for the attempt after that source failure. Accepted previous results retained; examples EURUSD H4 close5November16UTC/D1close4November20UTC, BTC H4close5November16UTC/D1absent, XAU H4close5November16UTC/D1close31October00UTC. They are historical values, not new calculations.

## Deployment defect proved

Working listener88103 cwd, confirmed with lsof:
`backups/journal-actions-20261110/runtime`.

Its `ingestion/daily_sma.py` is the old collector: it requires `meta.symbol`, `meta.interval`, and `meta.timezone` UTC/EtcUTC together, otherwise emits generic source-identity-mismatch. Its `ingestion/twelve_data.py` lacks repaired receipt support. Runtime has no final receipts for this job. The raw current responses were not retained, so which exact conjunct failed per member cannot be reconstructed.

The project checkout contains the previously researched repaired parser/diagnostics, but runtime files differ:

| File | Checkout SHA256 | Working runtime SHA256 |
|---|---|---|
| ingestion/daily_sma.py |777a4a15c5680c57481f351425ecb139922bf8937a48abf2ffbcf44098ade9d0|6b453809c3fdc17b73bc2ebef7fee96c2385c54b1270ed545a53fcece4bfbefd|
| ingestion/twelve_data.py |b349dd6a03cd558020bd87f9151aec134d33f5526ed6271047f8d407220de97c|34adcd9a8dea2fac93defc83364232620407f4d93067603aa1fcb09c09682f8f|

Old timezone requirement is the previously reproduced defect: official time-series metadata uses exchange_timezone; intraday request timezone and daily exchange-day identity need distinct contracts. See https://twelvedata.com/docs/market-data/time-series and `daily-sma-refresh-contract-repair-2026-11-02.md`. Earlier source repair was not working-runtime acceptance. Later narrow deployments correctly preserved other runtime files, thereby retaining this old collector. Do not assert the raw current response as observed or claim all crypto D1 paths repaired simply by copying checkout: checkout D1 still requires UTC exchange_timezone, and the known crypto missing-metadata profile needs explicit treatment.

The arithmetic SMA is not the failing layer. Acquisition rejection blocks new inputs before calculation; Macro errors are independent.

## Macro: separately recorded failures

- US run failed21: WDI `FP.CPI.TOTL.ZG`21series, request-or-format-error; other US sources updated/unchanged. This run can include shared global dataset checks;21 does not mean21 different US macro indicators.
- NZ: RBNZ b2-daily-ocr HTTP403.
- JP: FRED `IRSTCB01JPM156N` and `JPNCPIALLMINMEI`, no-observations. Other JP data updated/unchanged.
- EUR: ECB dfr request-or-format-error; other series unchanged.

Saved codes do not establish whether request-or-format-error was transport, parsing or an upstream format change. No new live requests were made to resolve them.

## Next scope

Apply the reviewed acquisition repair and its dependencies as an explicit coherent slice to the actual permanent runtime, including the known crypto D1 contract; preserve current Journal changes, provider shared state, budgets, accepted candles/history and diagnostics. Verify actual worker cwd/files, not only checkout tests or Next build. A genuine new successful download still requires a separately authorized bounded live check or the owner's next manual Refresh. Macro repair is separate; do not gate SMA on it or resurrect old AI stages.

## Later implementation — 10 November2026

The historical evidence/proposals above are preserved. The approved acquisition/crypto D1 slice is now applied to the actual journal-actions runtime, with24-file composition guard and full guarded55432 HTTP-path acceptance using its real source/Python. [Current runtime repair report](daily-sma-runtime-repair-verification-2026-11-10.md). No real Refresh/provider request was made; live acceptance remains pending the owner's manual Refresh. Old raw responses were not recovered; calendar and independent Macro repair remain outside this slice.
