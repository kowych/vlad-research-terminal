# Daily SMA20

Owner-approved rule and implementation: 2 November 2026, Europe/Warsaw.

**Later Refresh slice (source/test only, not deployed):** [bounded acquisition, BTC/ETH UTC24/7, per-instrument times and side-effect removal](daily-sma-refresh.md). The initial working acceptance below describes the prior deployed build, not these newer changes.

## Calculation

- For each TF independently, SMA20 is the mean of the last20 eligible consecutive closed candle closes, including the final close. Exact numbers determine Long / Short / Sideways using strict above / below / equality. No slope, distance threshold, scoring, economic gate or reversal confirmation.
- H4 is the primary bias. D1 is independent context and can oppose H4 or be unavailable. Unavailable is never Sideways.
- H4 crossover requires21 closed candles: compare the previous close with its own preceding20-candle mean and the last close with its own20-candle mean. Strict below→above gives up; strict above→below gives down. Equality gives no cross. Missing the21st bar does not invalidate a usable20-bar bias.
- The shared calculator selects revisions known by cutoff, excludes forming/future snapshots, validates OHLC and session continuity and never fills gaps. A forming acquisition is not finalized merely by time passing. Equal-time conflicting source revisions cannot supply a candle.
- FX D1 retains the existing07:00 Australia/Sydney session assembled from six complete native H4 intervals, including DST. Native H4 retains the existing Sydney-aligned clock/weekend definition. XAU/USD uses its existing provider UTC D1 archive. This is not a new broker/session-equivalence claim.

## Persistence and reading

`daily-sma.ts` is the one calculator for bias and crossover. `daily-sma.server.ts` selects existing known native interval revisions, stores the exact input windows and outputs in `daily:sma20:current:<instrument>` and separate append-once request history. Per-TF successful results are retained through later failures; an eligible newer result replaces the previous one. Reads validate retained outputs against their frozen input window. Old scenario records are never renamed or interpreted as MA results.

Source reads and writes occur in the explicit manual Refresh `sma` stage, immediately after prices. Optional news/policy/calendar/Macro stages continue for their existing consumers and do not gate SMA. Daily monetary/scenario/pair AI stages now return explicit skipped and never call their old analyst/verifier chains. AI credential/budget/monetary/calendar gates were removed from the owner Refresh launch check; existing provider allowance/credential/concurrency checks and collectors remain unchanged. The old AI-tail policy-renewal loop is no longer scheduled from Daily; ordinary Macro collectors/tools remain intact. Public publication/export retains its previous contract and contains no new owner MA payload.

Owner page/API read saved MA only. Expanding a card has no lazy source/model/HTTP request. Owner Context/Journal links disable navigation prefetch. Existing job polling reads the new board after completion, including when a card remains collapsed. API is owner-only/private-no-store; public export and guest Daily data rights were not expanded.

## Display and event age

Expanded owner cards show H4 bias → D1 context → Last Refresh in Europe/Warsaw. Closed Details retain the original calculation cutoff/date, session,20 closes and failure diagnostics. Displayed prices/means have at most three decimals, without padding; originals stay exact. Previous Daily material remains in a nested closed history section; it never supplies a primary fallback.

Collapsed summary shows `H4 · SMA20 ↑/↓`, the actual candle close time and a bilingual tooltip: possible direction change, not confirmed reversal. Event visibility requires the accepted H4 close to equal the latest expected closed H4 candle at display time. At a subsequent expected close the old marker disappears on the existing UI clock update (also refreshed on focus, visibility and pageshow resume), even if no new Refresh has run; the retained bias remains. There is no second crossover pipeline or new schedule.

## Initial saved-data acceptance (deployed before the later Refresh slice)

The first genuine MA calculations were made exclusively from already saved working OHLC, with each instrument's original known-source cutoff (1 November2026, approximately23:53–23:54Warsaw), and separately dated as calculated on2 November. This was a local calculation/persistence initialization, not Refresh, source acquisition, AI or a promotion of old scenario results.

Both TFs are usable for14 existing FX pairs (EUR/USD, GBP/USD, NZD/USD, AUD/USD, USD/CAD, USD/PLN, USD/JPY, USD/CHF, EUR/JPY, EUR/CHF, EUR/CAD, EUR/NZD, AUD/NZD, AUD/JPY) plus XAU/USD. DXY, WTI, XAG/USD, BTC/USD, ETH/USD, SP500, NAS100, GER40 and EU50 have no configured native interval archive in this MA source contract; their owner cards explicitly remain unavailable. No new collector or class/session mapping was invented. New observations for configured instruments require the next separately permitted owner Refresh.

Reproducible checks: `daily-sma.test.mjs`, `daily-sma-presentation.test.mjs`, existing `manual-refresh.test.mjs` (20 tests total), plus guarded `daily-sma.integration.mjs`, registered in the current DB runner. The DB test replaces every external command/transport and checks real source revisions→calculation→manual stage→JSONB→reader, opposing TFs, later failure, successful replacement, request idempotence, damaged results and zero AI ledger/response rows. Actual provider acquisition was not run for this acceptance.

Final working build `xo0Myn1kj0HAZpwz3Xodi` was accepted on the owner desktop in EN/RU at01:08Warsaw: expired summary events absent, EUR/USD Long with opposing D1 Short retained, original Last Refresh unchanged and Details closed. Desktop/mobile390px bilingual crossover and mock Refresh behavior were accepted in the guarded isolated UI; no working mobile claim. At the actual01:00Warsaw boundary, isolated active UI and later working reader/page all removed the old event without hiding accepted bias. Production restart preserved env, sessions, previous builds, all old cache fingerprints, AI/ledger/job and Position/Journal counts.
