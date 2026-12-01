# Daily SMA acquisition repair — applied runtime, offline acceptance

10 November2026. **Repair applied to the actual running application; live acquisition remains unverified.** No real Refresh/provider/AI/upload was started.

## Actual runtime / demonstrated gap

Before: listener88103, cwd `backups/journal-actions-20261110/runtime`, build `QTO21NjKgeZu_MydXhqU1`. Daily's existing repository starts `scripts/daily-full-worker.mjs` from this cwd; that script loads `manual-refresh.server.ts` via server-module-loader, which executes `.venv/bin/python -B ingestion/daily_sma.py`. No FX_TRACKER_PYTHON or TWELVEDATA_STATE_DIR override in the actual process. The actual Python imports were old collector SHA`6b453809c3fdc17b73bc2ebef7fee96c2385c54b1270ed545a53fcece4bfbefd` and old transport SHA`34adcd9a8dea2fac93defc83364232620407f4d93067603aa1fcb09c09682f8f`.

Job91bf9c88 remains historical/partial with old17-input failures. Its raw responses/final receipts were not saved. The generic source-identity-mismatch does **not** identify the exact failed metadata conjunct of each lost response; no such contents were reconstructed or invented.

[Before and after Python/process probes](../backups/daily-sma-runtime-repair-20261110/runtime-after.json), [original probe](../backups/daily-sma-runtime-repair-20261110/runtime-before.json).

## Applied slice — seven files

1. `ingestion/daily_sma.py`: prepared documented single/GET symbol-map parser, explicit provider/shape/metadata/time/storage failures and safe receipts; completed the narrow crypto D1 profile.
2. `ingestion/twelve_data.py`: existing prepared transport repair, safe HTTP/body-hash/header receipts; local receipt/max_attempts options never become query parameters. Default attempt policy/old acceptance permit/quota ceilings unchanged.
3. `lib/fx-tracker/daily-sma-inputs.ts`: existing optional receiptKey contract.
4. `lib/fx-tracker/daily-sma.server.ts`: existing source-error receipt references; calculator/read/retention behavior unchanged.
5. `lib/fx-tracker/manual-refresh.server.ts`: prepared requested/received/reused/failed summary plus local runtime guard before SMA acquisition. A mismatch becomes a concrete failed prices stage; existing job/quota cleanup remains. SMA is still processed before independent Macro stages.
6. `scripts/check-daily-sma-runtime.mjs`: local-only24-file composition check, used by worker and deploy checks.
7. `data/daily-sma-runtime.json`: reviewed pinned hashes/contract **td-sma-wire-v2-crypto-utc24x7**.

All2631 other runtime source fingerprints preserved; total2638. No wholesale checkout deployment. Existing normalizer, SMA20 arithmetic,20/21-window validity, sessions, market catalog, scope17, source symbols and shared quota implementation unchanged byte-for-byte.

## Time and identity contract

H4 uses its explicit intraday timezone=UTC request for naive opens; exchange timezone is not a universal replacement. Explicit contradictory offsets fail. Existing Sydney07 FX/XAU grid/DST and crypto UTC24/7 normalization remain unchanged. FX D1 continues to derive from the same H4 archive.

D1 does not assume its request override controls the day. XAU still needs compatible explicit UTC exchange metadata; absent/contradictory XAU timezone fails safely. For **only** BTC/USD and ETH/USD native Twelve Data SMA D1 series, absent/null exchange_timezone is resolved by the exact known source profile: provider twelve-data, canonical symbol, exact series ID, timeframeD1, instrument ID, provider-ohlc kind, session crypto-utc-24x7-v1. Wrong/unknown identity fails; present contradictory/invalid timezone fails. No global zone-or-UTC fallback or legacy requested-date substitution.

This profile follows official [Crypto UTC/24x7 reference](https://twelvedata.com/exchanges/digital_currency?group=reference), [asset defaults](https://support.twelvedata.com/en/articles/5745849-timezones) and [time-series contract](https://twelvedata.com/docs/market-data/time-series), rechecked in this task using documentation pages only. The mapping of a crypto D1 date to UTC midnight is the explicit documented-source profile, not a recovered observation of the lost responses. Receipt fields retain exchangeTimezoneState=absent/null/present, timezoneBasis and profile version without fabricating raw metadata.

Midnight/offset, forming/future, OHLC/conflicts, continuity, latest expected close, full SMA20 window/21st cross candle and freshness remain strict. Accepting missing timezone alone does not establish usable candles or a new signal.

## Diagnostics and credits

Existing fx_tracker_cache receipt keys persist planned/request, transport and final per-member outcomes. Failure distinguishes layer/field/expected/observed, including symbol versus interval versus timezone; owner source errors reference exact receipt keys. Raw bodies/provider messages/URLs/secrets are not stored. Body hash/size and bounded safe row-rejection diagnostics remain available. Reserved local credits are distinct from provider-reported usage/left; missing headers remain null, not zero or a fresh account balance. No ledger reset/allowance change/refund or new provider state.

## Acceptance

- **12 Python wire/profile tests PASS**, **4 collector tests PASS**, **26 provider/quota tests PASS**. Single/batch, arbitrary shape/status/member/global errors, metadata/UTC/grid/DST, BTC+ETH absent/null/present timezone and negative identity/profile cases, XAU missing/contradictory timezone, forming/future/invalid OHLC/conflicts, diagnostic privacy/fail-closed storage, local credit/retry guards.
- **3 local composition tests PASS**: complete reviewed slice, stale collector/transport, missing/incomplete manifest and scope/config drift.
- **guarded55432 full HTTP-contract integration PASS**: real request_td/JSON parser/collector CLI+job+lock, isolated durable quota, real archive SQL trigger and common SMA. Only external urllib HTTP is synthetic; quota waiting is virtualized. Full17 instruments/20 native inputs/4 synthetic symbol-bounded requests, FX/XAU/BTC/ETH, single/batch, absent and null crypto D1; member403/429 preserve good sibling; wrong metadata/shape/time/global/HTTP/JSON never manufacture accepted results. Gaps/thin windows fail SMA readiness; forming/future not archived as closed. Existing accepted/history/receipts retained; valid replacement independently accepted.
- **guarded55432 manual pipeline integration PASS**: persisted SMA before failing Macro, healthy17 independently available; no archived AI/publication stages, reuse without extra price requests. Deliberate missing runtime manifest marks job failed with exact prices diagnostic and no candle/Macro acquisition. Both suites ran sequentially after an initial test-only collision on the shared test price advisory lock; no lock policy was weakened.
- **The complete HTTP-contract integration was repeated after deployment using the actual active runtime's Node source loader, collector and Python interpreter**, still solely on guarded research_test/55432 with synthetic HTTP. Output identifies runtimeSource as the active journal-actions directory. This verifies applied worker files, not only root checkout/Next artifacts. [Runtime integration log](../backups/daily-sma-runtime-repair-20261110/working-runtime-http-path.log).
- Scoped TypeScript/ESLint PASS. No browser audit or Next production build: no UI/Next API implementation changed, and detached worker reads these source files on launch. Existing compiled reader remains wire-compatible with the saved state/diagnostic strings.

Logs: [wire/profile](../backups/daily-sma-runtime-repair-20261110/python-contract.log), [collector](../backups/daily-sma-runtime-repair-20261110/python-collector.log), [provider/quota](../backups/daily-sma-runtime-repair-20261110/provider.log), [composition](../backups/daily-sma-runtime-repair-20261110/runtime-test.log), [pipeline](../backups/daily-sma-runtime-repair-20261110/pipeline.log).

## Working application / preservation

Applied **15:50:18 Europe/Warsaw**, same actual cwd **backups/journal-actions-20261110/runtime**, same Next build **QTO21NjKgeZu_MydXhqU1**, new listener89637/parent89606. One quiet same-build restart prevented file replacement racing an owner enqueue; no active jobs/workers interrupted. Existing price advisory lock held during cutover. [Deployment receipt](../backups/daily-sma-runtime-repair-20261110/deployment.json).

Actual Python **3.13.14** from that runtime imports collector SHA`27358989123416d203f385811faecc48b71c4619cca47edbf2eb04b2fb5bb9c0` and repaired transport SHA`b349dd6a03cd558020bd87f9151aec134d33f5526ed6271047f8d407220de97c`; receipt/max_attempts parameters and crypto profile are present. A no-network local parse using this very interpreter accepts an absent-timezone BTC D1 synthetic date as UTC with source-profile basis. Actual runtime's24-file checker passes; source2638 and live unchanged build manifest matched. Daily/Journal HTTP200. [Working acceptance](../backups/daily-sma-runtime-repair-20261110/working-acceptance.json).

Before/after25 protected DB/cache/input groups/env/owner-session hashes exact; accepted SMA, candles, trading records and job91bf9c88 preserved. Actual worker environment and canonical common Twelve Data state path unchanged; credits.json bytes/hash exact. No quota reinitialization, budget change, database migration or source addition. Public pointer59 and Journal unchanged. **0 real Refresh/provider/AI/upload/Git operations or operational fixture writes.**

## Future deployment check / recovery / remaining live control

The authoritative current full source manifest is [deployed-source-manifest.json](../backups/daily-sma-runtime-repair-20261110/deployed-source-manifest.json); the old journal-actions parent manifest describes its historical pre-repair files. Preserve the runtime's manifest/checker and run **node scripts/check-daily-sma-runtime.mjs [target-runtime]** on each future prepared/active target. Do not regenerate pinned hashes from an arbitrary dirty tree. The detached worker repeats the check before acquisition and records a prices failure rather than silently using a stale collector.

Old seven-file presence/hashes and five original files are retained for [recovery](../backups/daily-sma-runtime-repair-20261110/RECOVERY.md), without rewinding build/data/env/sessions/ledger. Checkout WIP before-copies retained.

**Still requires the owner's real manual Refresh:** actual current Twelve Data single/batch envelopes, entitlements, metadata/time boundaries, candle continuity/freshness and resulting new SMA. Offline success does not prove live downloads, especially XAU's actual D1 timezone/profile. On failure, inspect the new per-member receipt/source diagnostic. No old responses can be reconstructed. Macro WDI/RBNZ/FRED/ECB errors remain separate and unmodified; they may still keep the overall attempt partial while SMA succeeds. Calendar repair is not part of this slice. No next stage was started.
