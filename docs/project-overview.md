# Muklanovich Research — Project Overview and Roadmap

## Current checkpoint: manual Daily browser acceptance completed with isolated fixtures — 2026-10-25

**Owner session — approved adjustment:** new owner logins now use one `SESSION_SECONDS=30*24*60*60` value for both PostgreSQL expiry and cookie `Max-Age=2592000` (30 fixed days). Existing sessions are not extended; the owner must sign in again once to obtain the new lifetime. No sliding renewal, profile/account system, credential/config/schema change or auth bypass. HttpOnly, SameSite=Strict, host-only cookie, HTTPS Secure behavior, exact same-origin checks, server token/credential/expiry validation, throttling and logout revocation remain unchanged. Permanent working address: `http://localhost:3000`; login: `http://localhost:3000/owner?next=%2Fdaily`. Cookie is not shared with `127.0.0.1`.

**Owner-session verification:** extended existing `tests/positions/integration.mjs` passes on protected test55432, retained schema `positions_accept_acf8bfe3fc8c44e5a54f13e24aca7a14`. With only a generated fixture password/hash, actual login/logout Route Handler functions and SQL checks confirm matching30-day server/cookie lifetimes, persistent HttpOnly/Strict/host-only cookie, accepted owner access, rejected guest/forged/foreign-origin requests (including127.0.0.1 mismatch), no read-side renewal, refusal after expiry, server revocation plus cookie Max-Age0 on logout, and unchanged credential-rotation/throttle protections. Daily owner Refresh guard also denies expired/revoked tokens. Remaining existing Positions/context integration checks, TypeScript, scoped ESLint and diff check pass. No working password/session use, working fixture writes, providers/AI, process restart, commit/push or next-stage work.

Owner approved the manual-only implementation, including removal of the shared news/calendar auto loop, retained dated analysis and required existing intervals only. This supersedes the immediately preceding proposal; no H4 expansion/new instrument/source, schema migration, dependency, working paid pass, quota opening or scheduler was authorized or performed. Journal/env/SVG/other WIP, data/history, working3000, old test previews and independent Brain digest remain preserved; no commit/push.

**Implemented:** `/api/fx-tracker/refresh` now requires the existing owner session plus same-origin protection; localhost/bearer token cannot bypass ownership. It accepts one full Refresh rather than browser partial scopes. News/calendar manual endpoints use the same owner requirement. One detached `daily-full-worker.mjs` owns the existing singleton through prices → shared RSS → official currency policy feeds → calendar → macro → monetary → pair analyst/verifier → publication. The price subprocess's managed mode does not release the parent job. Heartbeat/progress, bounded subprocess lifetime and safe failure reasons are persisted; duplicate owner requests share one job. Independent source stages continue after failures; monetary/pair preflights block their dependent work and list blocked pairs. Missing budgets/inputs/unfinished verifier coverage remain partial. A completed pair verifier refusal is terminal without requiring an accepted direction; no forced retry. Monetary preflight checks the shared bound for both calls; the existing daily/run budgets and freshness/verifier criteria remain. The manual price process caps symbol attempts at41 TD credits including retries, still requires a valid existing account budget and never opens/resets it. Manual AI ignores higher optional allowances and stays within the standing cap, at mostUSD0.25/UTC-day counting prior spend.

**Saved reads/publication:** existing `fx_tracker_cache` JSONB stores an explicitly allowlisted public Daily DTO and separate full-success/latest-attempt/stage state. Saved analysis dates and source context/input dates are distinct from successful Refresh completion. Partial/failing attempts do not advance `lastSuccessfulAt`; startup failure/lost heartbeat is visible from retained job state without a read-side repair job. Last accepted pair directions remain visible with date/stale text after expiry; missing accepted analysis stays empty, withdrawals are excluded (including older non-withdrawn retained history when available). Non-FX analyses are dated and marked stale with the existing age policy. `/daily`, its APIs and instrument GET/page paths use saved projections/contexts, not context reconstruction. Pure clock/status polling can update stale/progress display but cannot collect or call AI.

**Automatic paths removed:** page-load D1 gap POST; visible-page H4 due POST; read-triggered calculation/cache rebuild and45s warm loop; server-registration tick/60s shared calendar/news loop. Old HMR timers are cleared without restarting working3000. Direct project calendar/news `--watch` entrypoints refuse; no relevant watcher was active and no OS schedule/process was changed. The independent08:00 Brain digest and already-commented broken cron are untouched. Other pages retain their saved data/manual owner operations.

**Existing coverage:** price acquisition keeps legacy D1 plus the native D1/H4 scope actually used by current criteria; no automatic H4 for all markets. Required saved bar quality/closed-bar state is checked before marking price success and before paid pair work. Calendar supports two required Warsaw trading weeks using the existing FF provider's weekly exports/results, validates the actual week labels (including the FF Sunday rollover), archives available actuals and keeps existing cooldown/backoff. Missing/unpublished next-week data or unavailable results produce an explicit partial stage. Full macro uses existing collectors for the Daily currency economies; no new provider. Actual external endpoint availability was not tested in this implementation task.

**Verification:**26 targeted Node contracts;29 calendar Python +18 provider/limiter +16 FX-worker Python tests pass. Real protected test55432 SQL tests cover saved-only/no-write/no-producer reads, privacy, withdrawal and full-success/partial/failure persistence, plus the existing monetary/NZD/arithmetic/publication contracts. Final HTTP tests in owned copied source3153 cover owner/guest/token/origin denial, owner button, no GET/time jobs, concurrent-click singleton, detached completion after client requests end, terminal verifier refusal, partial calendar/blocked pairs, restart persistence and explicit allowlist at both write/read boundaries. The transport worker is replaced only in that network-denied test copy: this proves queue/publication lifecycle, not a live provider/AI chain. Schemas `market_http_dd615a5962154e6e85d1392dd8c5436c`, `daily_read_accept_d8f4ac7c645741f9bb35036e32044c7a`, `monetary_accept_4a25e43606f545839e03cdcb8ad1e6c8` retained. TypeScript/scoped ESLint/diff checks and final isolated production build pass in `/var/folders/cj/1p286cr1345806dsxcgdgcx40000gn/T/research-daily-manual-build-QaFuLd`; no working `.next` build. AI disabled/offline fonts/test DB identity and OS external/Brain/working-network denial applied in the owned build/HTTP environments.

**Working read check only:**3000 HTML/API returned200 with14 accepted historical pair records and saved-analysis/refresh-state labels, without the old two auto buttons. Across the capture there were0 new FX jobs/research runs/AI ledger events/context versions. The saved source snapshot remained2026-10-25T10:30:00.041Z; this is not a new source acquisition or accepted review. First dev API request including compilation took2416ms; subsequent saved reads236/171ms. No browser-paint/global-DB-unchanged or live full-refresh claim. TD/AI spend by this implementation task:0/0; budgets/configuration unchanged, TD activation can still block an actual owner Refresh.

**Browser acceptance completed:** CUA became available; the earlier quota block was not bypassed. On owned fixture preview3150 (`http://127.0.0.1:3150/daily`), IAB desktop1280×900 and mobile390×844 show Refresh, Warsaw full-success time, separate partial-attempt time/reason and stage progress without overlap/horizontal overflow. All24 saved cards render; expanded GBP/USD and USD/JPY retain dated stale accepted analyses, while withdrawn/missing EUR/USD has the honest empty state. Full-list expansion and scrolling to the footer were checked. Guest has no Refresh button; guest and token POSTs to Daily/news/calendar return403. Owner login, Refresh, disabled repeat button, progress recovery after actual tab close/reopen and terminal results were checked. The earlier concurrent HTTP test proves server-side coalescing; browser interactions created exactly two further jobs, with no jobs from opening/reloading/elapsed time. Browser console reported no errors/warnings.

**Observed acceptance fixes only:** owner redirect allowlist now accepts exact `/daily` (including query/hash), and its access page has the matching return label; before the fix Daily owner login incorrectly returned to Journal. Incomplete-attempt stage names and known fixture reasons now use the existing RU/EN translator. No Journal model, provider, budget, schedule or unrelated code changed in this acceptance pass.13 targeted Node tests (including redirect safety and existing Journal regression contracts), TypeScript, scoped ESLint and diff check pass. The four changed runtime files were synchronized to the owned preview; the earlier isolated build remains evidence for the preceding implementation, not a rebuilt final acceptance patch.

**Fixture lifecycle:** test55432 schema `market_http_52234dd4aad14075aa5aa00ff087ee54` retained. Only its copied test worker delay was lengthened to2.5s per stage for real tab-close observation; the checkout production worker and test helper remain unchanged. Job `93918e57-3bc4-453f-9c78-50ccc8c47b67` completed8/8 at14:48:51UTC after tab closure; the reopened page recovered7/8 and then completion. Job `2ae4dfce-fc75-47a4-b901-4945207d5b77` also survived tab closure and finished partial8/8 at14:49:32UTC: calendar unavailable, EUR/USD blocked. Saved `lastSuccessfulAt` stayed exactly `2026-10-25T14:48:51.948Z`; both times/results survived reload. Final count4 jobs (2 pre-existing fixture jobs +2 browser jobs),0 AI budget events,0 macro runs,0 instrument contexts. Network-denied sandbox/DB identity guards, stub worker and disabled copied AI config remain in force; no operational fixture writes, provider/AI calls, paid run or process restart.

**Timing and screenshots:** saved API GET236ms (status GET17ms), measured separately from a warm full browser reload to visible24-card count582ms. This is a single local dev-preview observation including automation overhead, not FCP/LCP, working3000 speed or live-provider performance. Screenshots: `/tmp/research-daily-manual-acceptance/screenshots/desktop.jpg`, `mobile.jpg`, `desktop-progress.jpg`, `mobile-progress.jpg`, `mobile-stale.jpg`. Responsive IAB acceptance is complete within these fixture bounds; physical mobile browsers and real provider/AI-chain availability remain untested. TD/AI spend for this acceptance:0 credits/USD0. No next stage or working paid run starts automatically.

## Earlier checkpoint: owner-only manual Daily refresh scope inspected; implementation pending scope agreement — 2026-10-25

Owner's new request supersedes the prior recovery workflow only after agreement on implementation scope: saved Daily read without acquisition/reconstruction/AI, one authenticated owner-triggered full chain, dated retained accepted analyses with honest stale state, persistent full-success/attempt times and partial results. No collection, paid calls, job, code/configuration/schedule/process change was made during this inspection; only this checkpoint changed. Existing TD41 one-pass and combined AI USD0.25/UTC-day ceilings remain, not automatic replenishment or a guarantee of full coverage.

**Minimum reuse:** existing owner session/same-origin validation, `fx_tracker_refresh_jobs` singleton/detached worker and `fx_tracker_cache` JSONB can hold the public saved projection plus stage outcomes/full-success/latest-attempt metadata without a new service/dependency or planned schema migration. The job must remain active through all stages; current Python price completion is not full-chain success. Current `/api/fx-tracker/refresh` permits localhost/token rather than requiring owner, and also has an obsolete Brain-path presence gate. Current `--all-data` does not run the requested full news/calendar/monetary/pair sequence. Saved reads must stop queuing reconstruction and keep withdrawals/privacy checks; archive display must not weaken new-analysis admission.

**Concrete automatic paths:** page-load gap POST (`scope=prices`) and visible-page due H4 POST (`scope=poi`) in `FxTracker.tsx`;45s demand warmer and GET-triggered worker reconstruction in `daily-read.server.ts`; server registration's immediate calendar/news tick and60s shared timer in `instrumentation.ts`/`market/auto-refresh.server.ts`. The shared calendar/news cycle also serves other pages: disabling it requires explicit agreement on that collateral effect. Passive status polling is not acquisition. No related standalone `--watch`/collector process was found. Installed relevant OS definitions: old digest cron is commented out; `com.brain.morning-digest`08:00 launchd remains independent and must not be altered. Shared manual news/calendar routes also currently use localhost/token admission; their owner access boundary should be agreed without redesigning their pages.

**Coverage/budget limits requiring agreement:** current catalog has17 acquired legacy D1 series plus15 native D1/H4 screening instruments, with a derived DXY; H4 is absent for WTI, silver, BTC, ETH, S&P500, Nasdaq100, DAX, EuroStoxx. The requested closed D1/H4 for every Daily instrument therefore requires additional work within the existing source adapters/catalog, not merely sequencing current commands; unavailable/unapproved source capability must remain explicit. Existing FF acquisition/results cover the current week; next-week schedule support is also needed. General news RSS and official currency-policy feeds are separate existing collectors. The41-credit figure covers only the old normal price scope without retries/pagination; new coverage must be costed before acquisition. Monetary and pair AI share USD0.25 including prior spend, and may stop incomplete; verifier rejection is a valid terminal assessment, while missing inputs/budget skips must not advance the last-full-success time. No full-page freshness/recovery claim or next-stage implementation is made in this proposal.

## Earlier checkpoint: recovery execution authorized; TD balance and next-session window still pending — 2026-10-25

Owner authorized monetary analyst/verifier and pair review within the existing combined USD0.25/UTC-day cap, counting prior spend, with no retries to force acceptance. Owner subsequently authorized the proposed one-pass TD ceiling41 credits, but has not supplied a fresh numerical account remainder, observation time or reset boundary. Those values were requested; `accountBudget` remains null and no quota/configuration was changed. Do not reinterpret the AI grant or the word “authorized” as an observed TD balance. The previous41-credit estimate is not a completion guarantee. Current date is Sunday October25; the agreed next-session proposal is Monday October26 10:05–10:35 Europe/Warsaw, after checking an actually closed H4. No new scheduler/future-run automation was created.

**Execution checks completed now:** at10:26:52UTC, verified READ ONLY working SQL and the final monetary reader return9 rows, no packet issues, board `calculated`, NZD from BIS October16; no macro acquisition was needed. Old publication remains `method-changed`, not an accepted current review. At10:27UTC, working3000 `/daily` returned200; actual server HTML contains24 `Skip · weekend`,14 `Unavailable` and14 `No current conclusion`. Browser JS was not executed, avoiding automatic gap/H4 collectors. No post-recovery/browser acceptance claim: prices have not been refreshed. Latest retained jobs remain October25 08:45 partial price refresh and08:46 failed analysis, both pre-existing. AI ledger for October25 UTC has0 reservations/charged microusd. This turn issued0 TD and0 AI requests; no new jobs, source refreshes, budget opening, Journal/code/process/configuration/schedule changes or commits/push. Ordinary page GET can retain normal computed context/cache; no global unchanged-DB claim.

**Ongoing operation limitation verified in existing code:** `components/FxTracker.tsx` performs local page-open gap recovery and visible-page native H4 due checks through the existing singleton. They need a valid TD remainder, which neither resets nor reopens itself; closing the one-pass allowance stops subsequent TD collection. `lib/market/auto-refresh.server.ts` runs only weekly calendar/due news, not prices, policy macro, monetary review or pair review. Monetary review and the Daily analysis action remain explicit; `--daily-data`/`--poi-only` do not start paid analysis (`--all-data` does and is not the chosen recovery scope). Thus a single successful recovery would not establish unattended continued freshness. No new infrastructure/schedule or indefinite allowance is authorized here. Recheck all readiness and daily spend at the eventual actual execution time, especially BIS NZD age/check expiry; do not reuse today's readiness as a future guarantee. Recovery remains unfinished pending the missing TD account evidence and the trading-session execution.

## Earlier checkpoint: minimal NZD whole-source fallback implemented and verified — 2026-10-25

Owner authorized only the NZD source fallback. `lib/research/monetary-support.server.ts` now reads both existing NZD candidates and applies the unchanged core policy checks independently: complete three-reference evidence, correct currency/unit, finite values, known-time SQL filtering, successful fresh source check and10-day reference-age rule. A valid native RBNZ set retains priority; otherwise a valid complete BIS `D.NZ` set is selected. If both fail, the board stays source-blocked with individual RBNZ/BIS reasons plus the existing selected-set issue. No per-reference mixing. Display-only monthly history is pinned to the source already selected for the core packet; missing optional history cannot silently switch sources or alter the core methodology. Existing source URLs, definitions, evidence IDs/snapshots and fingerprints identify the selected source; no new review is inherited after a source switch.

**Verified:** TypeScript (`--noEmit --incremental false`), scoped ESLint/diff check,8 monetary review/expectation contracts and existing real monetary SQL integration on protected test55432 pass. Extended SQL fixtures cover valid-native priority, BIS fallback for failed/stale/incomplete/historically gapped native data, blocking and per-source reasons when both fail, complementary partial sets that cannot be stitched, same-source monthly evidence, and invalidation of a native review after switching to BIS even with identical numeric inputs/scores. Native/BIS selection remains cutoff-aware and other currencies retain existing behavior. Fixture schema `monetary_accept_940e63f183b74ee09d9dab512cde3cc9` retained; no fixtures touched working5432.

**Current local reader result:** at10:14:31UTC (11:14:31 Europe/Warsaw), verified repeatable-read READ ONLY checks on `muklanovich_research`/5432 select BIS NZD dated October16; packet issues empty, all9 rows available, board `calculated`. Source-blocked is cleared for the current retained inputs. The old October17 publication reports `method-changed` (pre-existing older method, not a methodology change in this task); no current accepted monetary review is claimed. RBNZ failed403 state/October20 observations remain preserved. BIS current reference is9 days old and its check expires under the unchanged24h rule: readiness must be reevaluated at use time. No working-browser/whole-Daily acceptance, acquisition, Twelve Data/budget, AI/review, UI/threshold/config/schedule/process restart, Journal/WIP changes, commit/push or next stage. Checkout edits in this task are limited to the monetary reader, its existing integration test and this checkpoint.

## Earlier checkpoint: existing BIS NZ reserve passes isolated readiness; runtime still selects native RBNZ — 2026-10-25

Owner authorized one scoped `bis:cbpol:NZ` acquisition, without changing source selection or mixing NZD sources. Dry-run plan selected exactly one dataset/series. Existing `scripts/macro-worker.mjs --source bis-policy-rates --dataset bis:cbpol:NZ` completed once at10:10UTC (11:10 Europe/Warsaw), `updated=1`, observations5, failed/skipped0, exit0; no additional attempt or RBNZ request. Latest `D.NZ` observation advanced October9 → October16; source check is fresh `updated`, error null.

**Separate BIS-only validation:** reused existing `collectMonetaryPacket` and `readMonthlyMonetaryTrend` in a verified repeatable-read READ ONLY transaction on `muklanovich_research`/5432, with a diagnostic query-only projection selecting BIS for the entire NZD set. No repository code, runtime/configuration choice, persistent selection or review/publication changed. All9 currency rows calculate and packet/trend issues are empty in this diagnostic projection. Core reference → observation dates: 2026-10-25 → 2026-10-16; 2026-04-25 → 2026-04-24; 2025-10-25 → 2025-10-24. Additional display-trend references 2026-09-25 and 2026-03-25 both have exact-date observations. All five use only BIS `D.NZ`, correct currency/unit, finite values and retained source-snapshot evidence; existing known-time/future-date/check-age/reference-gap checks pass unchanged. The current reference is9 calendar days old, so this is time-bounded readiness, not a future freshness guarantee.

**Actual runtime:** existing reader still prefers native RBNZ whenever native observations exist. Its board remains `pending/source-blocked`, sole issue `NZD: source check due`; native last-good October20/check October21/failed403 is preserved. Minimal proposed (not authorized/implemented) change: prefer native when its complete set passes existing gates, otherwise permit the complete BIS NZ set only if it independently passes the same gates; never mix sources across reference dates, retain explicit source/evidence/fingerprint and require a fresh review after selection changes. No automatic switch, Twelve Data/budget opening, AI/review, thresholds/config/schedules/working-process or Journal change, commit/push, separate report or next stage. Only this checkpoint was edited in the checkout; normal scoped BIS ingestion persisted its data/state/snapshots.

## Earlier checkpoint: authorized NZD refresh fails twice with HTTP403; monetary source gate remains blocked — 2026-10-25

Owner explicitly allowed one existing scoped NZD refresh including its single built-in retry after HTTP403, superseding the previous no-retry constraint only for this run. Code inspection confirmed at most two adapter calls, second only after403, with `urlopen` timeout25s per call. The existing `macro_refresh.py` entrypoint was invoked once with `--source reserve-bank-new-zealand-data --dataset rbnz:b2-daily-ocr`; a process-local read-only Python audit observer counted HTTP requests without changing project files or request behavior. The launcher imposed an additional75s process timeout, which was not reached.

**Result:** exactly2 HTTP requests to the identical existing public RBNZ B2 XLSX URL; first403 triggered the permitted retry, second403 ended the run. Worker exit1, failed1, updated0, unchanged0, observations0. No manual restart, alternate endpoint/identity, browser acquisition or access-control workaround. Last-good NZD observation remains October20 and last successful source check October21; current source state is `failed/http-403`.

**Readiness at10:05UTC (11:05 Europe/Warsaw):** existing `collectMonetaryPacket` and `readMonetaryBoardFromClient` in a verified repeatable-read READ ONLY transaction on `muklanovich_research`/5432 still return only `NZD: source check due`; board `pending/source-blocked`. No policy reference gaps; EUR/AUD and earlier BIS checks remain usable. Full inputs are not ready for monetary review; no new review/publication is claimed. No Twelve Data/budget, AI/pair review, threshold/code/configuration/schedule/working-process or Journal change, commit/push, separate report or next stage. Only this checkpoint was edited in the checkout; scoped ingestion retained its normal failure/backoff state and preserved prior observations.

## Earlier checkpoint: EUR/AUD policy refresh succeeds; NZD single-attempt constraint blocks final source check — 2026-10-25

Owner authorized one scoped EUR/NZD/AUD policy refresh with no automatic retry, no AI and no code/configuration/threshold/schedule changes. Three dry-run plans each selected exactly one necessary series/dataset. At10:00UTC (11:00 Europe/Warsaw), existing scoped macro worker refreshed only `ecb-data-portal / ecb:dfr` and `reserve-bank-australia-data / rba:https://www.rba.gov.au/statistics/tables/csv/f1-data.csv`, once each. EUR succeeded `unchanged` (0 observations; latest effective-date September16 remains valid under its existing effective-until-next-change rule); AUD succeeded `updated` (2 observations; latest October20 → October22). Both source checks are fresh with no errors.

**NZD was not requested:** inspection before acquisition found an unconditional second request after HTTP403 in `ingestion/macro_adapters.py` for `rbnz:b2-daily-ocr`, with no CLI switch to disable it. The user was informed before the independent EUR/AUD acquisitions. Running that adapter could violate the explicit no-retry constraint; no workaround, code change or substituted source was used. Retained NZD remains October20, last successful check October21; it was neither refreshed nor reported as a current `unchanged` result.

**Readiness:** before/after existing `collectMonetaryPacket` and `readMonetaryBoardFromClient` checks used verified repeatable-read READ ONLY transactions on `muklanovich_research`/5432. The only remaining packet issue is `NZD: source check due`; no policy reference gaps or other packet quality issues remain. Common board still `pending/source-blocked`; the full input set is not ready for monetary review. No new accepted review/publication is claimed. Resolving the NZD retry constraint requires owner direction; no automatic next step. Twelve Data/budgets, AI/pair review, working processes, Journal/WIP and configuration were not touched. Only this checkpoint was edited in the checkout; normal scoped ingestion persisted its existing data/state/snapshots.

## Earlier checkpoint: authorized BIS-only refresh closes BIS reference gaps — 2026-10-25

Owner explicitly authorized one check of the missed BIS release through existing scoped macro refresh, followed by readiness checks without AI. At09:58UTC (10:58 Europe/Warsaw), six dry-run plans each selected exactly one series/dataset. Each of `bis:cbpol:US`, `GB`, `JP`, `CA`, `CH`, `PL` was then refreshed once via `scripts/macro-worker.mjs --source bis-policy-rates --dataset …`; all six completed with no failures/skips/retries, appending32 observations. No broad macro cycle or other source was requested. NZD/AUD use existing native sources and were excluded.

**Before → after latest observation dates:** USD/JPY/CHF/PLN October13 → October20; GBP/CAD October12 → October19. These are current BIS responses obtained after the documented October22 release, not a separately retrieved immutable October22 release archive. Six source checks are now `updated` with no error. Existing `collectMonetaryPacket` and `readMonetaryBoardFromClient`, run before/after in verified repeatable-read READ ONLY transactions on `muklanovich_research`/5432, confirm that all six BIS `reference gap` and `source check due` issues cleared with the unchanged10-calendar-day rule, including its historical reference checks.

**Remaining:** the only packet issues are `EUR: source check due`, `NZD: source check due`, `AUD: source check due`. The common monetary board remains `pending/source-blocked`; old publication `2a36a362-b0b6-4cbb-90dc-22bfec3830fc` (October17) is not a current accepted review. No monetary analyst/verifier, pair review or price refresh was run; Daily availability is not claimed restored. No Twelve Data request/budget opening, threshold/code/config/schedule change, working-process restart, Journal change, commit/push or automatic next stage. Existing WIP/data/history remain preserved. Only this checkpoint was edited in the checkout; existing source ingestion retained its normal rows/state/snapshots.

## Earlier checkpoint: live Daily diagnosis — weekend veto and source/readiness gaps confirmed — 2026-10-25

Actual working3000 HTML/API and `muklanovich_research`/5432 were inspected, with direct SQL in a verified repeatable-read READ ONLY transaction. No old report/fixture was used as current-state evidence. At09:04UTC and again09:16UTC, all14 retained FX reviews had `current:false`; EUR/USD, GBP/USD, USD/JPY, USD/CHF, NZD/USD and EUR/JPY were traced individually.

**Findings:**
- `Skip · weekend` is the independent Friday21:00 Warsaw flat-book policy; it does not set review availability. Friday October23 21:00CEST=19:00UTC; Sunday October25 09:04UTC=10:04CET. No UTC/Warsaw/DST discrepancy was found.
- `Unavailable / No current conclusion` correctly withholds the old review. Checked majors' last D1 date is October22, while closed Friday October23 is expected. Native H4 quotes were acquired October22 ~08:02UTC (~73h old), last interval ending12:00UTC. HTF retention requires at most4h10m and the native interval deadline; weekends do not pause freshness. The monetary board is also `pending/source-blocked`: source checks due/reference gaps leave no current currency scores. October25 snapshot time is reconstruction time, not source acquisition.
- EUR/USD and GBP/USD match the current review contract/methodology. USD/JPY, USD/CHF and NZD/USD additionally have an older review contract; NZD macro coverage is also stale. EUR/JPY has native history but no legacy D1 card, and also fails freshness. Histories are not absent wholesale. The old review's `missing` list is historical; today's packet was checked with the existing builder. NZD remains unavailable, not fixed.
- Local Twelve Data `accountBudget` is null, deliberately blocking collection before HTTP; no empty env key overrides the existing key file. Pre-existing08:45UTC refresh was partial with FX D1/H4 failures;08:46UTC analysis failed with `price-inputs-not-ready`. This diagnosis launched neither. Collection/source checks and any weekend freshness change require separate approval.

**Verification/result:** six same-ID Context projections matched Daily's technical cards and quote times in the working capture; four Context HTML pages were checked. Context's raw legacy `Technical bias` is a different quantity from the reviewed Daily conclusion, not evidence of a current review.27 targeted risk/HTF/view contracts and actual-snapshot DST assertions pass. Browser JS was deliberately not executed because gap/H4 auto-refresh could launch collectors. Ordinary Daily GETs can retain normal computed contexts; no global unchanged-DB claim or artificial/test record is made. No causal code/configuration defect was confirmed: only this checkpoint changed. Journal/WIP/env/data/processes were preserved; no providers/AI/Brain/migration/commit/push or next stage.

## Earlier checkpoint: Journal overview and authored summaries verified in test; working068 not approved — 2026-10-25

Owner authorized the Journal redesign in this task, superseding the earlier UI freeze only for the requested month overview → instrument analyses flow. `/journal?month=…` now lists only that month's authorized instruments; no default empty EUR/USD. Existing instrument/month and `#idea-…` links remain. Details retain entries, images, follow-ups, revisions, manual R/private USD and the existing RU/EN contract. Removed the sidebar, duplicate month/instrument title, standalone timezone label, instrument strip and redundant counters. Existing searchable catalog adds an analysis without depending on Daily; WTI is explicitly identified. An analysis can save/publish without an entry or optional entry/cancellation conditions. Continuation requires the existing explicit command/membership, including before recording events in another month; old data/memberships remain intact.

**Authored monthly summary:** implemented one nullable `journal_months.summary JSONB` field on the existing instrument/month row, with original text/language/revision and manual RU/EN translation/history. No summary is generated, selected from an idea or copied on continuation. The overview uses the existing author projection; missing/stale translations retain their honest state and original-text access. Owner edits save through the existing authenticated same-origin/no-store Journal API. Concurrent changes return409 with the draft retained and an explicit latest-version review before retry. Public output allowlists summary fields and includes the row only with a published analysis for that month; private analyses/summaries and owner version metadata are excluded. Valid overview copy omits redundant revision counters.

**Verified final task:**27 targeted Journal contracts, TypeScript, scoped ESLint and the real HTTP/PostgreSQL test pass. The owner explicitly approved068 for test55432 only; the migration was applied to fresh test schema `market_http_3eb74e7ee3bd4bc7a6e2d3b85b298396`, not working5432. Own preview3147 runs with guarded test identity and an OS acquisition/Brain/working-network deny profile. HTTP checks cover empty/multiple instruments, public/private/withdrawal visibility, analysis-only persistence, explicit canonical continuation/media, original parameters/manual R, exact image bytes, summary RU/EN/stale revisions, conflicts, clearing, input bounds, unknown/private JSON stripping and persistence after app restart. Browser desktop1280/mobile390 checks cover overview/details, RU/EN and reload, Back/Forward, empty-month picker, analysis without execution parameters, explicit continuation, and summary editing/translation/stale-state/two-window conflict with the draft retained through latest-version review. No horizontal overflow. Guest logout removes private rows; final screenshots use guest fixture views. Screenshots are under `/tmp/research-journal-summary-check/screenshots`; no separate task report/evidence copies were created.

**Activation boundary:** [migration068](../database/migrations/068_journal_month_summary.sql) remains unapplied/unapproved on the working DB. The new reader was also verified against the retained pre068 test schema: overview reads still work, summary controls are disabled and attempted saves fail honestly before any write. Thus full summary editing is currently available only in the test preview [3147](http://127.0.0.1:3147/journal?month=2026-10), whose fixtures are not operational publication. Previous owned3146 was stopped; all test schemas/data remain. Working3000 PID71811 and existing3134 PID34571, old Journal/Positions/history, Daily/timezone behavior and prior WIP/env/SVG changes are preserved. No working test writes/migration, Brain/providers/AI/credentials/schedules/dependencies/commit/push. No new stage starts automatically; working activation requires separate owner authorization.

## Earlier checkpoint: bounded final Daily source acceptance complete; operational limits retained — 2026-10-25

**Owner direction:** Research is a personal portfolio website for the owner's analyses, posts and trades, used privately and shared with others. Deliver the simplest complete change using existing working code; preserve data, privacy and publication visibility. Do not add speculative abstractions, infrastructure, dependencies, features or adjacent refactors. Read only task-relevant context and choose checks by changed behavior and risk; small UI changes need targeted verification and visual review, without separate plans/reports/evidence copies. If implementation complexity exceeds the user task, propose a simpler option with a concrete limitation. Update this existing checkpoint and stop at the agreed scope; do not start another stage automatically.

Continued only the interrupted eight-file retained-first Daily task in this checkout on main/HEAD6f88f10b73cd. Final source remains uncommitted/unpublished. One failure fix preserves historical cards when the authoritative source probe fails with an unexpired memory entry; strict API failure and unvalidated/original-time display remain enforced. No Journal feature/redesign/translation stage was started; its accepted slice is closed and the monthly all-instrument overview/author summaries remain unimplemented.

**Final real expiry:** on the same protected representative test55432 schema (341138 observations,888 input revisions,92308 interval revisions), a paired ordinary production HTTP run after actual60s TTL returned24-card bytes4014→51ms; later page hits31→31ms. After-change historical display retained the exact seed time and `rebuilding` state. Four concurrent strict requests waited~4117ms for exactly one successful producer; the next page was `ready` and strict API was a true hit. Producer completion4077ms confirms reconstruction remains expensive, consistent with the earlier3.3–4.3s bottleneck. This is single-pair HTTP evidence on an isolated copy, NOT browser paint or working3000 acceptance. Earlier browser4772→416ms/376ms-hit and dev2392ms/524ms-hit results remain historical; final amended-source cold-browser/dev timings were not rerun.

**Verified final source:**367 runtime source files in the production copy match checkout bytes, without source timing instrumentation. Required TypeScript,14 cache/retained contracts,71 broader overlapping regression contracts, scoped ESLint, production build and guarded SQL/worker integration pass. Exact context/manifest/strict-research parity passed at fixed as-of in one representative READ ONLY transaction. Error/probe/freshness/coalescing contracts pass; browser success shows24 ready cards/no alerts/no horizontal overflow. No final browser fault-injection/full historical gate/CI/cross-browser/physical-device claim. [Acceptance report](daily-read-acceptance-2026-10-25.md) · [Final source/patch/results/limitations](final-readiness-evidence-2026-10-24/daily-acceptance-2026-10-25/manifest.json). Original WIP evidence is retained unchanged.

**Preservation and boundaries:** only owned3143/3145 were stopped; all test schemas/data/source copies remain. Working3000 PID71811 and preexisting3134 PID34571 are preserved; no working request/cache clearing/restart, provider/AI/Brain/operational-config/schedule/credential/migration/commit/push. Existing env changes, five SVG deletions, Journal/Positions/history and ignored private state remain. Public result remains manual R; NZD/USD remains unconfirmed. Existing three local commits and SSH/credential-history publication blockers below are unchanged. No new stage starts automatically; Daily as a whole is not declared fully completed.

## Earlier checkpoint: safe Git handoff; Journal stage closed, Daily delivery WIP — 2026-10-25

Completed runtime is committed locally on `main`: `f48e21f5e339a453cc41509b12ed7a7aa7ae42c3` (atomic persisted Journal/privacy/legacy guards plus required autonomous runtime/test/shared UI dependencies), then `5b9c64dabb20d8cafaf5d25301d40b1550fc790a` (completed three-file Daily worker reuse). Each staged source boundary passed98 contracts and an offline production build; no broken intermediate reader was committed. New changed blobs passed the configured-secret/token scan. The former contract-linked Daily counter changes were verified against earlier evidence and included as known dependencies; NZD/USD remains unconfirmed. Five old SVG deletions remain local. No reset/clean/stash/history rewrite.

**Journal status:** the accepted persistence/privacy/UI/instrument/login slice is closed. The later monthly **overview** target is NOT implemented: `/journal` still selects one instrument/month (default EUR/USD), there is no author-editable per-instrument monthly summary, and existing open ideas can continue automatically. Code checked: `app/journal/page.tsx`, `components/journal/MonthlyJournal.tsx`, `lib/journal/repository.server.ts`. Do not equate the completed current journal with the proposed all-instrument overview or explicit-only continuation workflow. No new Journal features, redesign or translation workflow is currently being implemented.

**Daily status:** the new retained-first delivery is local WIP, not part of the two runtime commits. Six tracked files and two required new files are preserved in place, with exact local-only evidence/patch under `docs/final-readiness-evidence-2026-10-24/daily-wip-2026-10-25/manifest.json`. It reads existing saved context, preserves its time, marks it unvalidated, shares only in-flight source probes and recalculates through the existing cache/worker; strict API/freshness/trading calculations remain. Final representative ordinary production cold useful content4772→416ms, hit376→376ms; fresh dev2392ms and later hit524ms. These are protected test-copy results, NOT the operational3000 page or fixtures. The copy contains341138 observations and92308 interval revisions. Exact context/manifest/research parity,76 contracts, TS/lint/build and guarded DB/worker checks passed. Background Price Location/POI/session work remains3.3–4.3s. Final after-expiry measurement, acceptance/report closure and confirmation of current-source parity remain unfinished; no general “Daily solved” claim. Ordinary working GET can write, so no working measurement/restart/cache clearing was performed.

**Publication:** push is blocked. Existing `origin` is `git@github.com:kowych/vlad-research-terminal.git`; SSH returned `Permission denied (publickey)` with both default auth and the existing identity/Keychain attempt. No credentials/settings were changed. Full reachable history scan found no actual TD/owner secret/token pattern, but old env examples contain the active local development DB URL; `.env.local.example` changes are held and inherited credential exposure needs explicit resolution before publication. Do not rewrite history automatically. New application commits remain local until this is resolved.

All owned Daily previews3142–3145 are stopped; their schemas/data and the protected representative copy remain. Only the labelled fake test job was concluded. Working3000 PID71811 and preexisting3134 PID34571 remain. No working DB/Brain/provider/AI/schedule changes. Existing ignored env/provider/test-instance/backup/build state remains local. Read the current section of [handoff](handoff-2026-10-22.md) for the exact continuation scope/commands. No new feature stage begins automatically.

## Earlier checkpoint: final Journal acceptance and commit readiness; real Daily measured — 2026-10-24

The final bounded acceptance is complete. Independent private synthetic FX USD/CHF and non-FX ETH create/save/reload/edit/reopen, manual RU/EN missing/stale revisions, image500/retry and save500 draft retention, month/history/continuation, owner contextual access, guest privacy and legacy archive checks pass on dedicated test PostgreSQL55432/owned preview3141. Desktop1440 and mobile390 have one language control and no horizontal overflow. Independent HTTP acceptance also verifies both accounts, immutable originals/manual R, files, conflicts, withdrawal and actual test-app restart with exact image bytes. No new Journal regression required a source fix; no new feature/redesign/migration.

**Real saved-data Daily is not yet fast:** through the separately approved temporary READ ONLY diagnostic on the unchanged working process71811, first observed browser TTFB2166.8ms/full response9908.5ms/first visible market text9972ms; reload113.7/5182/5244ms. Separate HTTP repeat80/4853ms. Actual context construction remains3.3–3.7s. This is a read-only cache-miss reconstruction using a fresh worker, not the ordinary writing miss or reused-worker/cache-hit path. Cold process/overnight state was unavailable; no working cache clearing/filling or restart. Exact development compilation could not be isolated. Earlier fixture690→17ms is not a working-page result. No broad new optimization was started; NZD/USD remains unconfirmed.

The diagnostic was first verified with parity, SQL25006 write denial, no refresh jobs and all92 fixture tables unchanged. Working requests used READ ONLY, no refresh/poll/acquisition/context publication. Owner explicitly approved removal of its five temporary files and diagnostic-only hunks; exact text source/patch/results are retained. All runtime sources now match the start-of-pass hashes. The removed diagnostic URL must not be reused as read-only. Working PID3000 and existing3134 were preserved; only own3141 was stopped. No whole-working-DB unchanged claim in the presence of unrelated background activity.

98 regression contracts,66 foundation guards/loader/HTF contracts,17 offline provider tests, existing Positions/context/session integration, TypeScript and full ESLint pass (one preexisting historical-evidence warning). Both proposed C1 and C2 boundaries pass offline98 contracts/build/TypeScript without modifying Git. Full historical gate/CI, native unload/physical device/Safari/Firefox remain outside this acceptance. The exact future grouping is C1 atomic autonomy/tests+persistence+privacy/shared UI/cache foundation, C2 three-file Daily worker reuse, C3 remaining docs/evidence. Earlier contract-linked Daily WIP and five starter SVG deletions are explicitly separated for provenance review. No stage/commit/push/stash/reset/clean; baseline/067/working data/Brain/providers/secrets/schedules remain unchanged. R remains manual. No next stage automatically.

[Final results, real measurements, limits and commit proposal](final-readiness-2026-10-24.md) · [Exact commit paths](final-readiness-evidence-2026-10-24/commit-plan.json) · [Every touched file and preservation evidence](final-readiness-evidence-2026-10-24/manifest.json) · [Working Journal](http://localhost:3000/journal?instrument=eur-usd&month=2026-10).

## Earlier checkpoint: Journal instruments, private archive/login and Daily worker reuse — 2026-10-24

The owner-approved bounded pass is implemented and verified on isolated test PostgreSQL55432/previews only. Journal now has a visible centred/wrapping instrument strip and canonical searchable FX/BTC/ETH/gold/silver/WTI selection in New idea; text/images survive selection and locale changes, save opens the correct context, and existing idea instruments are immutable. Added empty instruments persist through existing monthly journals without false record dots; guests cannot infer private-only instruments or owner additions. Open ideas remain visible across empty later months without copying/read-time writes; dated entries/follow-ups retain event-month membership. Full visible-scope reload removes withdrawn continuations/images. DXY's existing records/catalog/Daily remain, but it is absent from the main selection.

Slogans/redundant helpers are removed, owner login uses existing layout/form components with localized loading/errors and safe contextual return. Legacy creation/navigation is removed from the normal UI. `/positions` redirects to the owner archive, `/positions/new` to Journal; existing detail/file URLs require owner access, retaining originals/history/attachments and saved context. Legacy mutation APIs/shared infrastructure/sources remain for unknown external compatibility and tests. No import/conversion/publication/deletion or new migration. Existing reader exclusions/public financial projections remain mandatory.

The confirmed repeated Daily cost was module loading in a new thread for each miss. One retained-data worker now reuses code/DB pool across TTL reconstruction, invalidates on methodology identity, idles out after120s and keeps error/30s timeout/no-retry behaviour. Existing source-aware cache/guards and rules are unchanged. Comparable fixture-expiry reconstruction690→17 ms; cache hit2→2 ms; cold-process read743→712 ms. A first Next dev page still includes compilation/SSR (recorded2.2s); cold/overnight startup is not claimed solved. No stale snapshot is relabelled current; no provider/AI/acquisition or NZD/USD success claim.

98 regression contracts, full TypeScript, scoped lint29 targets, offline build, real test HTTP/privacy/restart, existing Positions/context/session integration and cache/job singleton SQL pass. Browser desktop1440 and mobile390/360 cover private FX/BTC saves, long RU/EN, both accounts, manual partial R, image/reload/edit, save failure/freeze, cancel/dirty/history/owner returnTo, guest strip and archive. Real restart retained exact browser record/revision/membership state and image hash; image loaded afterward. Native unload/physical gesture/cross-engine limits remain explicit. Working DB, actual credentials, Brain/providers/schedules, old data/backups/evidence and WIP are protected; no commits/push. This is not a full historical CI gate or whole-working-DB unchanged claim. No new stage automatically.

[Verified implementation, measurements, compatibility and limits](journal-streamline-2026-10-24.md) · [Every touched file and evidence](journal-streamline-evidence-2026-10-24/manifest.json) · [Working Journal](http://localhost:3000/journal?instrument=eur-usd&month=2026-10).

## Earlier checkpoint: Trading Journal integrated into the product — 2026-10-24

Owner-approved bounded production UI integration is complete. `/journal` is the main navigation/create route; old Positions URLs/history/attachments remain explicitly legacy, without redirect/import/publication. One upper LanguageProvider control manages service UI and preferred author reading, including an open native editor via a single portalled control. Original/manual translation revisions and missing/stale/Show original remain separate. PageHeader/tokens/grid, responsive New idea, native follow-up disclosures, keyboard pattern choices and per-image read/error/retry/zoom are integrated. No new dependency or data model/migration; R remains manual.

Browser verification found and fixed canonical translated option values, the 1024 px navbar fit, hash-popstate resetting the month instead of following an anchor, and a pre-existing native owner-form GET before hydration (synthetic password only; POST/readiness guard now verified). Final rail/anchor positions use measured header height on desktop/mobile. 55 regression contracts, TypeScript, scoped ESLint, existing Positions integration, isolated HTTP/privacy/media/known-time Daily, browser 1440/1024/390/360, and offline production build pass. Real app restart retains both exact browser image hashes and canonical two-account/two-month records. Runtime source matches the checkout; actual connections are test-identity verified on 55432 with OS-denied working/Brain/external acquisition. No working DB access/write/migration, provider/AI/Brain/schedule/actual-credential/commit/push; existing 3134, old data and unfinished work remain protected.

Limits: native unload/picker/OS fullscreen and physical-device gestures require manual acceptance; no Safari/Firefox/older-engine browser gate or CI claim. Offline fonts use fixtures/fallbacks. Existing two-tab browser-conflict evidence is retained; 409/reconciliation contracts were rerun, not that entire browser scenario. No next stage begins automatically.

[Integration, audit 8–11 scenarios, references, verification and rollback](journal-ui-integration-2026-10-24.md) · [Exact touched files and preservation evidence](journal-ui-integration-evidence-2026-10-24/manifest.json).

## Earlier checkpoint: Positions / Journal functional fixes — 2026-10-24

Owner approved audit1–7 and12 only. Implemented pending-save form/media freeze and accurate dirty lifecycle, server guest allowlist for legacy Risk/private structured finance/revisions, legacy create/edit/follow-up/file navigation protection (including logout), authoritative month reconciliation after withdrawal, explicit409 comparison/rebase retaining local and new remote images, pair/month Back/Forward with draft preservation and response fencing, and safe complete owner returnTo. Only the two approved archive exclusions were added to tsconfig; originals/evidence remain. No new migration or persistent-model change, redesign or section rename. R stays manual.

Verified49 Node contracts, TypeScript, scoped ESLint; dedicated existing Positions integration; real isolated HTTP/privacy/revision/file/journal-kind acceptance and browser500/network/slow-save/two-tab conflict/navigation/withdrawal scenarios. A real app restart preserved the same private idea, two-month memberships and all three exact image byte hashes. All final runtime source matches the checkout (Finder metadata excluded); all recorded server connections target only protected test PostgreSQL55432/schema, with OS-denied working ports, Brain and external acquisition. Working eight Positions/session digests match the activation checkpoint in a read-only transaction; no working writes/migrations/mutating GETs, imports, Brain/providers/AI/schedules/actual credentials/commits/push. Existing preview3134 and unfinished work are preserved.

Limits: native browser unload buttons are inaccessible to this automation and still need manual checking; Chrome/IAB only, no Safari/Firefox/physical-device/fallback-engine acceptance, full production build/full historical gate/CI claim. Test-only launcher/fixture assertion failures and their corrections are retained. No next product/UI stage begins automatically.

[Exact changes, findings1–7/12, verification and safe rollback](journal-functional-fixes-2026-10-24.md) · [Every touched file and preservation evidence](journal-functional-fixes-evidence-2026-10-24/manifest.json).

## Earlier checkpoint: working journal persistence active — 2026-10-24

Owner explicitly approved working067 and activation. Exact tested SHA256 `00cef9e86d9f5d8c3409bd1e75654a15d1568718fadcaf5b625c0d693f1f204e` applied **only to `muklanovich_research`/5432**, in61ms after a fresh private snapshot backup and restore on the separate test PostgreSQL instance. All88 restored tables matched, constraints valid; rehearsal067 preserved all88 old digests. Working eight Positions/session table digests remain unchanged, including after exclusion of the one new private smoke aggregate. No baseline/other migration/old data was rewritten.

[Working journal](http://localhost:3000/journal?instrument=eur-usd&month=2026-10) is active through existing owner auth/configuration, without a server restart or product code change. Private smoke save → fresh reload → edit → reopen and two exact image byte hashes passed via actual owner API; guest/forged/cross-origin/revoked writes denied, public API/HTML/export and file routes hide it. One clearly labelled maintenance idea/one synthetic entry is retained **owner-only**; zero public demo ideas. Three short-lived local maintenance auth sessions were revoked; password and existing sessions unchanged. Existing Position/five revisions and legacy-reader separation verified; original attachment table had0 rows. Browser guest reload is clean; owner visual sign-in was not claimed. Existing isolated532-contract/build/browser acceptance is preserved, not rerun as a full gate.

R remains manually recorded, with fixed original risk and unavailable unknown outcomes. No providers/AI/acquisition, Brain, new features, config/schedules/credentials changes, commits/push or destructive rollback. User's prototype tab, dirty work and history remain intact. Current guarded readers stay active; rollback must never launch an unpatched old Positions reader against journal data. Source-hash checker and safe guard snapshots are retained. No whole working-DB unchanged claim because unrelated background activity can continue.

[Activation, exact backup/restore/locks/access checks and rollback](journal-activation-2026-10-24.md) · [Touched files and evidence](journal-activation-evidence-2026-10-24/manifest.json). This approved stage is complete; no automatic new refactor or product stage.

## Earlier checkpoint: production journal persistence verified; working067 pending — 2026-10-23

Owner explicitly approved production journal code and additive migrations for the first complete slice, superseding the prototype-only restriction **only within this scope**. Implemented `/journal` with shared prototype forms over canonical Positions ideas/revisions/commands/attachment bytes. Pair/month memberships reference one idea across months; multiple prop/personal entries use private USD risk; public risk/result use R only. Initial parameters/source history, follow-ups and exact-target multiple images, manual RU/EN revisions/missing/stale and retained known-time Daily/missing are persisted. No lots/units/percent prop-risk, multi-fill/account balance/statistics, AI translation or acquisition. Existing Positions/media are neither imported nor automatically published.

Server allowlist protects guest API/HTML/RSC/export-query/history/file paths; private account/USD/unknown financial fields never enter guest output. Even owner HTML/RSC contains no private aggregate: authenticated no-store API loads it after hydration. Legacy readers/session/file paths exclude the journal kind. Owner-only same-origin writes, bounded atomic uploads, idempotency and optimistic conflicts are enforced. Server success clears only genuinely saved drafts; failure/conflict retains text/images. Internal leave uses one prompt; native unload remains browser-controlled and its inaccessible native buttons require manual acceptance.

Verified on isolated PostgreSQL55432 + fixture-only Next3134:532 offline Node contracts; real migration/HTTP/save-reload-edit-reopen/process restart with exact image bytes, both accounts/closes/R, multi-pair/month identity, RU/EN/history, privacy/attachment bypass, failures/concurrency and immutable historical Daily. Existing Positions integration passed; repository TypeScript/ESLint/diff and isolated production build passed. Real browser confirms persistence and final private API bootstrap,0 console errors/warnings. No historical full Python/DB/CI gate claim.

**Working067 is not applied.** Working PostgreSQL/volume, preview3000, Brain, external providers/AI, actual keys/quota/env/schedules, existing history and unfinished source work remain protected; no commit/push/deletion/baseline change. Existing background news activity is not a globally unchanged-working-DB claim. All929 initial source files are accounted for, with exact before-images for owned changes and unchanged hashes elsewhere; HEAD/index preserved.

[Updated accepted plan](journal-persistence-plan-2026-10-23.md) · [Verification, exact067, limits and safe rollback](journal-persistence-verification-2026-10-23.md) · [Every changed/new file and evidence](journal-persistence-evidence-2026-10-23/manifest.json) · [Owned test preview](http://127.0.0.1:3134/journal?instrument=eur-usd&month=2026-10).

Next is only the separately approved working migration067 after backup/schema compatibility and old-data fingerprints; do not run bootstrap, import fixtures or roll back to an unpatched legacy Positions reader. No new refactor automatically.

## Earlier checkpoint: prototype RU/EN, patterns, memory warning and accounts — 2026-10-23

Owner authorized this pass only in the isolated notebook and documentation. Keep the present design and input scenario; no further alignment with production design. Production/Brain/real data, secrets, runtime/schedules and existing work remain protected; no SQL, external AI/provider call, dependency installation, commit or push. Working3000 and both PostgreSQL instances are unchanged by this task; existing background news activity is not a whole-DB unchanged claim.

Implemented in-memory prototype: a single Pattern combobox for Flag/BnR/TPF or explicitly separate custom text (manual “Flag” remains custom); the extra label field is gone. Entries choose prop percent risk or personal USD risk, independently for every entry under the same idea. Switching accounts clears the old amount. No base conversion, position sizing, broker/balance engine or statistics. Close percentages still reference only the original volume of their particular entry.

RU/EN covers descriptions/conditions, custom patterns, follow-ups/reflections and historical author revisions. Original language is explicit and independent of English UI. Missing/stale target language shows its status and a labelled Show original action; no silent Russian-as-English fallback. Editors keep original fields, provide content-language previews, and retain text/images/account/risk when language changes. Source edits preserve previous versions and invalidate translations; no-op saves do not invent revisions. Fixtures are prewritten and matched only to exact source fields, never generated by AI.

Meaningful drafts, image reads and added/edited journal records keep loss protection active after Add. Internal links and supported same-document Back use one DOM confirmation; Stay retains state, accepted leave avoids a second native prompt. Safe month/language changes and unchanged editor opens remain clean. Reload/close use standard beforeunload only while memory data is at risk. Dirty reload attempts in IAB retained drafts, but native prompt buttons were not exposed to automation; native reload/tab-close Cancel remains a short manual acceptance boundary, not a claimed visual pass. Warning does not replace persistence.

Verified:32 offline contracts, scoped ESLint, repository TypeScript and diff checks; full browser create/edit/reopen RU/EN/source/stale/missing/mixed/long-text scenarios, both accounts, separate partial close, pattern standard/custom, language/month identity, internal leave/Back/cancel/no-double-confirm, clean reload, mobile390 overflow/risk retention. Local prototype200 and production pages/API403. Existing notebook CSS prefix and production design files remain unchanged. No historical full gate/build/CI rerun.

[Updated prototype](http://127.0.0.1:3130/prototype/notebook?screen=trade&month=2026-10) · [Review and native-warning limits](notebook-ru-en-accounts-2026-10-23.md) · [Every changed file / preservation evidence](notebook-pass3-evidence-2026-10-23/manifest.json).

[Production persistence proposal — approval only](journal-persistence-plan-2026-10-23.md): extend the existing Positions canonical aggregate with a typed journal content kind, monthly memberships, account references, precise author revisions and image/context links. This is a new proposal, not implemented storage/schema/API. First acceptance should create, receive server confirmation, reload/restart and continue without loss, including failed uploads/retries/conflicts. Volume/fills, prop-percent basis and public account/risk fields need owner decisions. No production work begins automatically.

## Earlier checkpoint: notebook UX / functional review — 2026-10-23

Owner authorized corrections only in the existing isolated notebook. Pair/month organization is retained; EURUSD is the demonstration pair, not a restriction on the future per-instrument model. Production UI/API/schema/data, Brain, credentials, providers and existing work remain protected. No external acquisition/AI, SQL, process/schedule change, commit or push was performed. The existing isolated3130 preview remains for review; working3000 was not restarted.

Updated prototype: file-input cancel no longer dismisses its parent dialog; in-view unsaved drafts retain fields/images on editor Cancel/Escape/reopen; image viewer focus and editor Tab loop are explicit. **Native macOS picker Escape/Cancel still needs short manual acceptance**, because the tool intercepts chooser selection and cannot operate that native Cancel surface. Do not label this native path fully verified. Multiple files, same-file reselection and editor/nested-dialog behavior passed in the browser.

Journal now reuses unchanged production PageHeader, Positions form styles and design tokens, with aligned heading/story grid, readable metadata and contained numbered image previews. First stop-loss is editable and independent from idea cancellation (which can be absent); initial entry parameters remain historical and subsequent moves remain events. Flag/BnR/TPF stay canonical, with a separate optional free label. Warsaw wall-time input converts to unambiguous UTC timestamps; DST gaps reject, repeated hours require an explicit offset, and monthly boundaries follow Warsaw. Visible idea numbering is local to the viewed month; stable idea/entry IDs are preserved across continuation.

Russian author text and idea revision history work in memory. RU original / EN is separate from interface language: one marked demonstration translation plus missing/stale states, no AI. Daily at entry uses a compact Demo panel with signal, explanation/missing state and Warsaw snapshot time, no live market reasoning. Open share is derived only from manually recorded closes as percent of the individual entry's original size; no-close entries show no invented100% or actual quantity. Volume units remain undecided.

Verified:22 offline model/handler contracts, scoped ESLint, repository TypeScript and diff checks; browser Russian create/edit/entry/follow-up/partial close/stop/cancellation/month identity/RU-EN/DST scenarios, chooser selection, viewer, validation and empty-feed smoke;1365×900,390×844,360×780 without horizontal overflow. Clean reload has no new console errors. Local prototype200 and production pages/API403. No historical full gate/build/CI rerun, production persistence or full-DB unchanged claim.

[Updated prototype](http://127.0.0.1:3130/prototype/notebook?screen=trade&month=2026-10) · [Findings, native manual check, translation contract, boundaries and rollback](notebook-ux-review-2026-10-23.md) · [Every touched project file / preservation evidence](notebook-ux-evidence-2026-10-23/manifest.json).

Next: native picker acceptance and owner review of the updated prototype, then a separately agreed narrow persisted monthly-journal slice. Actual volume units, additive data/access/media contracts and full monthly continuation presentation remain decisions. No automatic production work or new refactor.

## Earlier checkpoint: interactive monthly journal prototype — 2026-10-22

Owner accepted the complete local technical stage: provider runtime extraction, bounded worker/offline acceptance, separate test PostgreSQL/entrypoint guards and isolated HTTP. Existing Twelve Data key stays; regeneration is not required. Live TD remains unverified/unauthorized with no actual permit and unknown budget; old copied-key use remains a known limitation. These are not blockers for product work. Mandatory prior checks were not repeated. Old temporary test launchers are gone; working Next71811/3000 is unchanged and owns the existing enabled news/context process. No SQL, operational process/schedule/configuration or Brain change in this task. The earlier16-table news/context changes are not reclassified as fixture writes or globally unchanged data.

Latest agreed product contract: **journal first**, a readable monthly post per instrument (`EURUSD · October2026`) containing several canonical ideas; each idea has thought/direction/entry/cancellation conditions, images and chronological follow-ups. It can cancel before entry without a loss/trade. Several Flag/BnR/TPF entries may share one idea; the first initial stop matches its cancellation level, subsequent stop rules are undefined/manual. Preserve initial entry parameters, later stop/target/execution history, partial closes and exact image ownership. One idea continues across months by reference; entries/executions must never duplicate in future statistics. No year→quarter→week hierarchy or statistics formulas now. New records may be immediately public; compulsory draft→publish and automatic publication/import of old Positions/media/Brain are not approved. Brain lookup remains future opt-in attributed/versioned work.

Implemented **only in the existing development notebook**: default monthly journal, idea/entry/follow-up forms, multiple-image selection/previews/removal, clipboard and file-drop handling, stop/target/execution timeline, cancellation and October↔November continuation without copied IDs. Daily is a frozen synthetic fixture per entry, with explicit no-signal/missing-explanation/unavailable historical states; current fixtures are never backfilled to a retrospective entry. Demo state/images live only in the current view and reset on reload/navigation. Existing Feed/Reading samples and visual shell remain; source before-images preserve the old non-saving trade form. No production API connection, persistence, visibility enforcement, real Daily integration or statistics is claimed. Daily explanation logic and unconfirmed NZD/USD are unchanged.

[Open interactive review](http://127.0.0.1:3130/prototype/notebook?screen=trade&month=2026-10) · [Scenarios, exact Positions gaps, production proposal/decisions, technical backlog and rollback](monthly-journal-prototype-2026-10-22.md) · [Every touched file and verification evidence](journal-prototype-evidence-2026-10-22/manifest.json). Review launcher `app/prototype/notebook/preview.mjs` uses a new source copy, no DB/env/secrets, disabled collectors and an exact OS network allowlist. Production pages/APIs return403 there; working server is untouched. One foreground review preview is deliberately left available, with no service or schedule installed.

Verified:14 offline model contracts, scoped ESLint/TypeScript/diff checks; browser interactions at1365×900,390×844 and360×780, multi-file chooser, clipboard images, per-entry/follow-up images, original/current parameter preservation, rejected over-close with draft intact, repeated entries, same IDs across month continuation, retrospective TPF/missing Daily and zero-entry cancellation; modal focus/Escape, no horizontal overflow and clean-reload console. A date-preview issue found during testing was fixed. File-drop pipeline passed using an explicit demo File event; native macOS Finder dragging remains unverified. Old technical full gate/build/CI was not rerun. Production UI/schema/data, Positions/history/attachments, Brain/private key/quota/env and existing WIP remain protected; no commits/push.

Next only after owner prototype approval: one complete persisted EURUSD monthly-journal slice, reusing shared PostgreSQL/auth/catalog/context infrastructure with explicit post↔idea↔entry↔event/media links and entry-scoped retained/missing Daily. Current dashboard schema/API does not support that model as a simple UI wrapper. Review the narrow additive migration/access policy, execution units, monthly continuation presentation and production timezone first. No automatic broad refactor, migration baseline, packaging, cleanup, acquisition or new background process.

## Earlier checkpoint: local technical stage closed; notebook assessed — 2026-10-22

Owner retains the existing Twelve Data key. Removed mandatory revocation from CLI/runtime preflight, activation instructions and fixtures; old copied/open-page use remains an accepted limitation, not a repeated rotation request. Actual key/ledger/env unchanged, account budget null, no actual permit or live HTTP. Fresh balance and separate explicit one-credit permission are still needed.

Working preview71811/3000 is confirmed on `muklanovich_research`/5432 by pure-read HTTP, socket and PostgreSQL evidence. Fixtures use an owned copied-source preview3117, test instance55432 and a server-verified constrained role/protected marker/UUID schema. Final HTTP pass uses a verified OS allowlist denying working DB/preview, Brain, actual provider state and external network.17 market fixtures plus DXY, concurrent compact quote parity, Positions/Macro and seven denied refresh scopes pass; no fixture refresh jobs. Own preview stopped, working preview/container untouched.

Preservation limitation: all88 working public tables were fingerprinted, but16 news/ingestion/context tables changed during the existing enabled background news cycle; do not claim global byte-identical working DB. Positions/history/attachments/captures, provider tables and sequences stayed unchanged. Tests issued no working SQL mutations. All88 table fingerprints were identical across the final strict-isolation window. See exact evidence and final comparison.30 provider/offline tests,50 entrypoint guards, actual bounded Node→Python→testDB fixture and scoped lint/diff checks pass. No full gate/build/CI rerun, migration baseline, UI change, commit or push. NZD/USD remains unconfirmed.

[Closure/activation/rollback and verification limits](technical-stage-closure-2026-10-22.md) · [Every changed file and preservation evidence](../reports/technical-stage-closure-2026-10-22/manifest.json). Technical stage is complete; no new refactor begins automatically. [Notebook assessment](notebook-prototype-assessment-2026-10-22.md): three existing screens remain mock-only; smallest useful product slice is persistent post authoring/feed/reading plus a thin form over existing Positions and an optional preserved post link. UI remains frozen; implementation/public visibility/context-capture choices need separate approval.

## Earlier checkpoint: bounded provider worker and separate test PostgreSQL — 2026-10-22

Owner approved implementation/offline acceptance and a separate test instance. Implemented `--td-acceptance` through the real Node→Python worker: only EUR/USD D1/60 rows, one request/no retry or redirect, a job-bound durable one-use permit of at most5 minutes, and normal account budget still null. Exact cost/scope checks run before HTTP; unknown/mismatching scope is denied. Replay/other-job/parallel denial and errors/timeout/state failures have fixtures. A losing parallel bounded launcher cannot fail the lock owner. Real fixture HTTP → new test PostgreSQL proves cache/archive60 bars, provider/series identities and source versus acquisition/import times. No actual permit, live call, key replacement or account-budget grant was made. Old key revocation remains unconfirmed; no factual sole-consumer claim.

Created `research-tests-postgres` on127.0.0.1:55432 with new `research-tests_test_pgdata`, independent private credentials, NOLOGIN DB owner and constrained runner. Real grants/HBA/marker tests pass; fresh Research bootstrap succeeded as runner, repeated bootstrap refuses existing tables. Guards cover35 DB-capable direct entrypoints plus a server-side role/protected-marker preflight for direct SQL and its guarded runner; the indirect CPI entrypoint replaces the earlier inventory's SQL-mocking provider fixture. Test workers skip operational env loading; verified fixture search paths survive child startup. CI uses the same separate-instance setup, not an initial superuser as test runner. Working compose/container/volume/5432, old DBs/schemas and migration baseline remain untouched. Manual `prices-http.mjs` is blocked because a local HTTP URL cannot establish the preview's DB identity; source retained, isolated lifecycle acceptance remains.

Verification:8 bounded contracts,5 autonomy tests (8 subprocess scenarios with OS-denied Brain/network), actual bounded PostgreSQL persistence/replay/parallel fixture; main gate487 Node/246 Python plus SQL/integration and24 Tracker process cases passed before its external-network-denied build hit Google Fonts. Production build passed separately with public font hosts allowed. Targeted tests/lint passed after bounded concurrency/fixture-guard refinements. No claim that the first network-denied gate exited0; CI was not run. Initial new-instance provisioning newline issue was fixed and repaired only there without deleting/resetting the new volume. [Implemented operator commands, concise owner activation steps, verification limits and rollback](bounded-worker-test-db.md) · [Every changed file and evidence](../reports/bounded-worker-test-db-2026-10-22/manifest.json).

Actual TD key/ledger/env and all original3 minute timestamps remain unchanged, account budget null, no live permit. UI/prototype/Positions/history, Brain and both Git indexes/HEADs preserved. No commit/push or working server restart. NZD/USD stays unconfirmed. Owner activation needs old-key revocation, locally stored replacement, current non-secret remaining balance and explicit one-credit live permission. Routine acquisition remains blocked; no new general plan is needed.

## Earlier checkpoint: live activation preparation; test DB isolation design — 2026-10-22

Owner accepted the local provider cutover and requested preparation for a separately authorized minimal live test. Owner-supplied Dashboard text shows Basic8,67/800 day use (733 arithmetic remainder at an undated snapshot), minute average6/8 and maximum8/8. These are not current-minute remaining credits or a spending grant. Official Basic daily reset is00:00UTC; key replacement never establishes a reset. Old-key revocation/control labels and current remaining balance at execution remain unconfirmed. Actual Research ledger is still `accountBudget=null`; no key, quota or runtime change and no provider API request occurred.

[Owner account/key steps, hidden local input command, exact one-credit request and bounded-worker change list](twelvedata-live-acceptance-plan.md). Initial proposed request: EUR/USD D1,60 rows, one attempt,1credit, through the real Node→Python worker and existing cache/archive. Current `--prices-only` is not a one-symbol mode;429 can retry and general budget confirmation enables other workers. A narrow job-bound one-use permit/flag and fixtures are required before execution, while normal acquisition stays blocked. These changes are specified, not implemented by this documentation-only stage. Exact provider rotation button was not verified; use only confirmed account controls or the linked official support route. No factual sole-consumer claim.

[Concrete isolated test PostgreSQL/role/grants/entrypoint/CI proposal](test-database-isolation-plan.md): separate PG16 instance, loopback55432, new independent volume, NOLOGIN DB owner and a non-superuser runner with DDL only inside its test DB. Static inventory finds35 DB entrypoint files (31 creating schemas,25 with schema DDL),17 root-env loaders and4 operational URL fallbacks; one SQL-only path is additional. Existing guard is not RBAC. Proposed role/HBA/identity checks have not been runtime-verified. No container, role, grant, working DB, schema, CI configuration or migration baseline was changed/activated.

[Preparation evidence and static inventory](../reports/activation-preparation-2026-10-22/manifest.json). This stage changes documentation only. Existing application/UI/prototype, Positions/history, provider code, private key/ledger/env, Brain and both Git indexes remain preserved. No live acceptance/full gate/DB bootstrap/build, dependency installation, commit or push. NZD/USD remains unconfirmed. Next: owner completes key invalidation/storage and grants a dated one-credit test ceiling; independently review the test-instance/role implementation contract.

## Earlier checkpoint: Research provider autonomy; live TD blocked — 2026-10-22

Owner approved A, minimal provider/config/state extraction, narrow legacy guards and broken-cron disablement. Implemented `ingestion/provider_config.py`, `twelve_data.py`, `provider_quota.py`; refresh imports only Research code, native UTC D1/H4 uses one reserved request path. Existing shared PostgreSQL stores/policies/Positions/UI remain. [Runtime and exact owner key/budget/rollback instructions](twelvedata-runtime.md) · [Value-free change/cutover/verification manifest](../reports/provider-runtime-2026-10-22/manifest.json).

Existing key copied once to ignored private server file, not a new/rotated key; actual env files and Next configuration unchanged. Three minute reservations transferred under lock with identical timestamps and source hash, a61s quiet hold, and **unknown** account remainder (`null`, not a reset). Unknown/expired/exhausted bounds refuse before HTTP. Per-attempt durable reservations include bounded429 retries; failures are not refunded. No general legacy coordinator, automatic daily reset, external request, paid call, commit or push.

Known legacy TD paths are blocked before HTTP; inline key removed from current HTML/SMA. Cached viewing/calculations/non-TD functions remain. launchd08:00/plist unchanged: full digest still performs calendar/FRED actuals, Roy/ritual, Markdown/dashboard; context prints Yahoo/FRED/RSS/calendar without overwriting old mixed FX browser publications/history. Only the confirmed broken weekday08:30 cron was commented after exact backup. Old key remains valid in open/copied pages and prior Brain config/history: **no factual whole-account exclusivity claim**.

Offline verification:17 provider/config/quota,3 autonomy (6 Node→Python subprocess scenarios under macOS OS denial of Brain/network),5 targeted legacy,15 worker,11 price-location,17 Node tooling and14 existing Brain contracts pass; scoped lint/syntax/diff checks pass. No full gate, production build, operational SQL suite or live-provider acceptance. Preservation hashes cover all pre-existing files outside the exact manifest; UI/prototype, Positions code/data, historical publications/datasets, Brain config/quota file, actual env files and both Git indexes preserved. Existing launchd exit78 remains undiagnosed. NZD/USD remains unconfirmed.

Next owner actions: review actual account allowance/reset and confirm a conservative remainder/deadline; separately authorize old-key revocation/replacement and bounded live acceptance. Until authorized, leave TD allowance unknown and acquisition blocked. Future knowledge integration, production worker packaging/migration/test-role work and UI unfreeze are independent stages.

## Earlier checkpoint: sole Twelve Data consumer proposal; bootstrap guard — 2026-10-22

Owner accepted test-runner protection and did not approve a shared coordinator. Recommend Research as the sole active consumer; legacy Brain sources/knowledge/data stay preserved, parallel legacy runtime is unnecessary. [Exact consumer/schedule/activity inventory, dependency coverage, A/B comparison, extraction/cutover/rollback and approval list](twelvedata-single-consumer-plan.md). This replaces the coordinator recommendation in the earlier checkpoint below; it does not authorize Brain/config/schedule changes.

Read-only inspection found seven direct legacy client files plus indirect `block_scanner_live.py --update`; HTML and several downloaders bypass the shared limiter. User launchd daily08:00 is loaded/not running, last exit78; weekday08:30 cron points to an absent root script. No matching acquisition processes in the inspected snapshots; browser/provider-account activity remains unknown. Local read-only DB snapshot12:23:56UTC confirms retained Research refresh activity through11:57:52UTC. The minute log has three old reservations, not a daily/account ledger. No external HTTP/account/model request or process/scheduler mutation was performed.

Current Research acquires its own Tracker D1/H1/native D1-H4; full digest publication is not a required running producer. Explicit sidecar imports retain historical evidence/regime; optional study commands still consume Brain datasets. Brain code/config/throttle writes remain required by the refresh worker until the proposed extraction is approved and verified. Do not claim autonomy or complete legacy feature parity.

Independent implementation: `scripts/check-db-init.mjs` now reuses the accepted `checkEnvironment` guard before pool/SQL, removing a weaker duplicate URL check and passing guarded test URLs/disabled automatic collection to the catalog child. Fifteen scoped Node tests, scoped ESLint and `git diff --check` pass. No actual SQL bootstrap/full gate/build/collector or UI work in this stage. All captured Brain/UI/prototype/library/ingestion/data/content files and both Git indexes retain baseline hashes; credentials/schedules also remain unchanged. NZD/USD remains unconfirmed.

## Earlier checkpoint: technical foundation plan and test isolation guard — 2026-10-22

Owner confirmed autonomous Research without Brain runtime/config/state writes, opt-in attributed knowledge snapshots and owner-approved future trading-rule changes. Broad backend/config/launch/migration/test review is authorized in small reversible stages; UI/navigation/copy/workflows and prototype remain frozen. [Concrete architecture, legacy parity comparison, stages/rollback, Git groups and quota decision](technical-foundation-plan.md).

First implemented stage: full quality gate requires an explicit local `research_test`/`research_test_<suffix>` target and refuses operational fallback/connection redirects before connection or subprocess work. Fast children receive no inherited database URLs. Existing CI target remains accepted; direct integration scripts and database-role restrictions remain separate work. Fourteen scoped Node tests, including real rejected runner startup, pass. No full/fast gate, operational SQL mutation, collector, paid model or scheduler was run. Runtime remains dependent on Brain; no autonomous application/worker acceptance is claimed.

Provider extraction needs a concrete decision: same credential is used by Brain digest/context, direct browser Tracker and historical fetchers; several bypass the shared file limiter. The existing limit is 8 symbol credits/60s, not freshly verified account/daily allowance. Recommended shared coordinator outside the vault requires bounded legacy-client changes (not yet authorized); an alternative is a verified independent Research allowance. No new independent throttle, provider code copy or Brain edit was made. Existing NZD/USD limitation remains unresolved.

## Earlier checkpoint: separate Brain and Research; maintenance only — 2026-10-22

Owner confirmed two independent projects: Brain owns original Obsidian knowledge; Research owns the application, shared canonical operational data and Positions. “Parent knowledge base” is a source relationship, not repository nesting or a runtime dependency. New knowledge integration and extraction of Python runtime code require separate approval. Freeze UI/pages/navigation/interface copy/workflows; preserve the existing development-only `app/prototype/notebook` work.

Verified current code has fixed sidecar imports and a Brain provider-helper dependency, not Obsidian search/indexing. The legacy Twelve Data throttle also writes Brain's `.td_credits.json`; the desired read-only knowledge boundary is therefore not yet an implemented runtime boundary. [Exact input map, proposed minimal source/version contract, Git grouping and cleanup decisions](brain-research-boundary.md) are maintained in one document. Earlier single-folder consolidation suggestions are superseded by this owner clarification.

This maintenance adds boundary guidance, corrects read-only/test/scheduler and SQL-bootstrap instructions, links the historical handoff to current state, ignores only the root ESLint cache and removes five unchanged, unreferenced Create Next App SVGs (3,314 bytes). No application behavior, UI, prototype, model contract, Brain file, database object, dataset, backup or evidence report is changed/deleted. No Git commit/index/branch/remote operation. A fresh [read-only inventory](../reports/workspace-audit-2026-10-22/inventory.json), captured 2026-10-22T11:05:38.748Z before maintenance, records 88 public tables, 50 restore-named databases, 6 test-named databases, 1,246 non-public schemas, 98 backup/manifest files and 222 existing report files; these are candidates for later usage/retention decisions, not deletion authorization.

Validation passed: `git diff --check`, no new broken local links, inventory consistency, narrow ignore visibility and asset-consumer checks. All 548 captured application/prototype/source files, all captured Brain files and both Git indexes retain their baseline hashes. One pre-existing overview link to the missing refresh-discipline manifest remains documented as an evidence gap. No runtime tests/build/collection/model calls were run. Earlier Daily timings/model checks below remain historical; NZD/USD stays unconfirmed. Next: review the knowledge source/version/privacy contract and runtime-extraction scope before implementation; separately decide Git groups and artifact retention. Resume UI work only when explicitly authorized.

## Product direction: personal writing and trade journal — 2026-10-22

Owner now prioritizes sharing his own thoughts and recording trades in a beautiful, fast, convenient site he will actually use. Stop default expansion of news, pair coverage and prediction mechanisms. This overrides the older feature-expansion queue; it does not authorize deleting data/tools or a broad rewrite. Proposed organizing idea: thought → trade → reflection, with authoring/journaling central and existing research tools secondary. Navigation/style/public-private policy require a concrete prototype and owner review.

Reference inspection: deploychan's main site, archive, OS site, projects; public Telegram19–21October; relevant project/context/visual-quality sections of the linked guide. Adapt author identity, readable typography, searchable content and purposeful motion. Avoid copying a desktop simulation or building a post graph before content exists. Research currently reads empty code-defined post arrays; a browser editor/publishing workflow is missing. Positions already supply persistent records, images, revisions and reflections. No runtime redesign or new AI call in this task. [Full next-agent handoff, evidence and file map](handoff-2026-10-22.md).

## NZD/USD withheld review — 2026-10-22

NZD/USD remains unavailable because the current-contract verifier rejected the candidate, not because price/MA data are absent. Deterministic checks pass; unchanged HTF facts would allow renewal if independently accepted. Initial blocking `unsupported` contradicted its supportive reason. One explicit retained-candidate review (`bbac1f65-0ffc-4280-a32d-982a2171b254`) again withheld: model did not regard host `trend=short`/`swingDirection=short` as sufficient direct evidence for `d1-down`. No forced acceptance or further reroll. Current10/14 preserved. Review cost$0.005649; shared day$0.168877/$0.25. No runtime change. Remaining: make the verifier's interpretation of host-derived structure claims auditable; a prompt/packet change requires a new contract and re-review, not promotion of old results. [Evidence](../reports/nzd-review-2026-10-22.json).

## Daily latency and public read cache — 2026-10-22

Measured cause: each Daily request repeated91,948 historical bars; compute context3.979s versus0.348s in queries. No acquisition job was active. Before: development Daily first byte5.107s, API4.626s. Added a public source-versioned60s maximum cache, one coalesced calculation in a worker thread, demand-only45s prewarming (stops after2min idle), independent streamed Markets/owner-plan sections. Default full snapshot API and domain/model algorithms are unchanged. Owner/session data is not cached.

Check source generation and DB health on every read, including warm hits. Inputs/bars/observations/source checks/calendar results+period evidence/news/review/withdrawal changes, active method/HTF policy and Warsaw day boundaries invalidate. Bound cache lifetime by exact research `validUntil`, calendar event/risk and proof deadlines. Keep original observed/publication timestamps; the client also expires displayed directions against its clock. No stale success on DB failure. The worker only reads retained data and can retain ordinary context versions; no source/model acquisition.

Measured development repeat page0.051s, warm API0.028s. Isolated production: cold shell0.075s, full cold data6.407s; warm page0.030s/API0.035s; concurrent status0.034s during calculation. Cold reconstruction remains expensive and memory cache is per process.60 targeted tests, isolated cache/thread/research/Positions SQL, types/lint and production worker/streaming HTTP acceptance pass. Same10 eligible research rows remain; no paid call (day$0.163228). [Evidence](../reports/daily-speed-2026-10-22/manifest.json) · [Files](fx-tracker-migration.md#daily-latency-and-public-read-cache--2026-10-22).


## HTF validity and H4 cadence — 2026-10-22

Fixed the reproduced recurring Unavailable state: the retained HTF thesis used the one-hour NEW-analysis quote gate even though screening acquisition runs at H4 boundaries; every closed H4/setup/risk-state change also invalidated it. Same-contract renewal now independently verifies the native acquired quote against its actual H4 end (10-minute collection grace, hard4h10m age cap), unchanged D1/MA/slope/swings, macro/rates/policy/news, required evidence and source quality. Never promote obsolete contracts or substitute a new direction. New model-input gates and risk/entry clearance remain unchanged.

Current HTF presentation drops original H4 claim codes/text; exact raw accepted outputs and original publication/cutoff stay archived. Revalidation carries `htf-retention-v1`, current context/time and current entry state. Changed D1/MA relation, fundamentals, relevant official evidence, source quarantine/missing proof or missed source deadline still withhold. The reader renewal policy is separate from the immutable model contract; no new model judgement or call is claimed.

Live replay restores10/14 reviewed theses at09:15UTC, including AUD/USD Long, AUD/NZD Short and EUR/USD Short. Four previously withheld/obsolete-contract cases remain unavailable. No paid call or cap change.52 targeted research tests, research/Positions PostgreSQL, TypeScript, lint and isolated production build pass. [Evidence](../reports/htf-validity-2026-10-22/manifest.json) · [Files](fx-tracker-migration.md#htf-validity-and-h4-cadence--2026-10-22).


## Lean Daily and separate analysis — 2026-10-22

Implemented: Daily Refresh Data uses prices+screening only, not the full country/policy scan or AI. Update analysis is explicit and reuses the existing shared cap and publication gates. Source workers/full scope remain available. Daily no longer duplicates Macro's calendar or exposes raw task counts/general partial-run banners. A non-current review is unavailable in Daily; original outputs remain archived in Context/Positions. No inference is substituted for a failed review.

Daily uses a dedicated API projection (about84KB versus1.9MB full snapshot in the observed run). Retained bars, structures, news payload and duplicate bias calculations remain on the backend. While work is active, the browser polls only job state, then reads the visible snapshot on completion. This reduces transfer/polling load; it does not claim to eliminate server-side context computation.

The host completes an otherwise valid omitted opposing claim from the pair's existing fact-bound codes before independent verification. Preserve raw analyst response; no direction change, invented fact, extra retry or verifier bypass. Duplicate price/D1 MA statements are combined in presentation. New contract reviews accepted10/14 in the first explicit run; the other4 remain withheld. AUD/USD was accepted with its falling MA20 counter visible. 422 Node/215 Python tests, SQL, production build and24 isolated process cases pass. Daily transfer measured83,649 bytes; initial server context computation remains about6s in development. New calls cost$0.094933; day actual$0.163228/$0.25. [Evidence](../reports/daily-simplify-2026-10-22/manifest.json) · [Files](fx-tracker-migration.md#lean-daily-and-separate-analysis--2026-10-22).


## Automatic data updates and process records — 2026-10-21

The enabled local Node server now checks every minute: acquire a missing current Warsaw week from FF once; collect only due news feeds through existing locks/cadence/backoff. GET remains model-free/read-only for acquisition. No OS or paid-analysis scheduler. Real current-week acquisition:86 events and14 results. After restart, the backend independently checked all19 RSS feeds at19:44 Warsaw with0 failures; the calendar was not reacquired.

Daily risk v4/context v18 separate known retained weekly schedule coverage from live result/primary verification. A six-hour timer no longer discards a covered week. Missing days/currencies, unknown times, truncation, stale prices and known red events still block.23 instruments have schedule coverage; USD/PLN remains incomplete. ONS September CPI was checked against its primary bulletin/calendar and published through the existing review gate with GBP exposure. Future MARKET MOVING material still needs review.

Owner Daily has a collapsed session plan: optional loss limit R, max trades and last entry Warsaw. Migration066 preserves plan versions. First activation pins the available plan; later edits cannot forge it. Completed Positions add on-plan, violation, next action and optional result R. Weekly process totals report review/outcome coverage separately; no invented zeros, discipline score or broker enforcement. Existing trades/captures were not rewritten; UI/HTTP writes used an isolated fixture schema only.

Final418 Node/214 Python tests, SQL,21 lifecycle cases, owner HTTP and isolated production build pass. The gate exposed a same-transaction observation-revision tie; selection now uses revision_no before UUID, with a forced-order regression. No AI call: shared day actual remains$0.403670, no unknown hold.14 earlier model reviews remain retained with their original visible date; source/risk-contract changes require new review. No legacy-method promotion.

[Plan](data-refresh-discipline-plan.md) · [Evidence](../reports/refresh-discipline-2026-10-21/manifest.json) · [File ledger](fx-tracker-migration.md#automatic-data-updates-and-process-records--2026-10-21).

## HTF quote revalidation and release audit — 2026-10-21

Fixed tick-driven invalidation: same-side quotes versus closed-D1 MA20 and a new forming-H4 interval do not alone require a new review. New closed bars, MA crossings, relevant macro/policy/news, method changes and source/coverage failures still do. Retain exact inputs and original analysis timestamps; no rounding or legacy-contract promotion.

At 17:15 UTC, all14 quotes changed after a real free price refresh.9 newly accepted reviews remain current and revalidate for $0; 5 new candidates were withheld (2 omitted opposing rates,3 verifier disagreement), with older versions retained. No reroll to force acceptance. Shared actual day spend$0.403670/$0.50; no unknown hold. Standing$0.25/day/run unchanged.

Tightened latest-release flags through the shared exact series/period/native-value/proof/snapshot check, including the 24-hour bound.45 macro fields exist;11 have valid latest-release proof. Refreshed due CHF/PLN policy checks. ABS labour returned503 and Stats NZ CPI remains release-due. Finding5 remains open; these gaps are not certified away.

408 Node / 214 Python tests, SQL,21 lifecycle cases and isolated production build pass. [Evidence](../reports/fx-bias-htf-2026-10-21/manifest.json) · [Files](fx-tracker-migration.md#htf-quote-revalidation-and-release-audit--2026-10-21).

## Audit follow-up and compact label — 2026-10-21

Removed the visible “previous analysis” suffix only. Backend currentness/cutoff remains. At16:52UTC,14 accepted rows remain accessible but0 match changed quotes; sampled GBP/USD and USD/JPY retain identical SMA20/closed-H4 end. The HTF invalidation/renewal problem is therefore still open. No paid run or source collection.

Remaining from the15-finding audit:2/3/8 partial,5/14 open. Other reproduced defects are fixed; this is not a guarantee of model judgement or edge.45 macro slots exist,11 have valid latest-release proof;5 latest analyses are price-only.64 targeted tests, TypeScript, scoped lint and browser check pass. [Per-finding status and next priorities](fx-bias-fix-plan.md#remaining-findings--2026-10-21).

## Daily allowance and completed live acceptance — 2026-10-21

Owner authorized$0.50 total for21 October UTC. Dated pair-research grant expires at22 October00:00UTC; standing$0.25/day and$0.25/run config remains byte-identical. Locked reservations retain authorization and count shared spend. All14 pairs are current at2026-10-21T16:34:05.699Z; actual day spend$0.313197, no unknown hold. Unchanged14-pair refresh costs$0. Fast403 Node/Python checks and shared-budget SQL pass. Source-release limits remain; no edge claim. [Completion evidence](fx-bias-allowance-2026-10-21.md).

## FX repair checkpoint — 2026-10-21

Historical before the later dated allowance; current acceptance is above.

Implemented typed factual claims, explicit Sydney07/H4-derived FX D1, comparable9-currency policy scores, pair-specific currentness/retention/revalidation, bounded batches/retries, release-expiry gates and shared14-pair market states. Preserve archives/captures and existing backend. Additive migration065 is applied. Six unchanged results revalidated at$0. GET/automatic H4 refresh remain model-free.

400 Node/214 Python tests, SQL,21 process cases and production build/API pass. Independent replay matches14 MA20/slope/ER10 values,9 scores and14 gaps. Real calls accepted6/7 attempted pairs; AUD/NZD's invalid rate claim was blocked. Seven more pairs wait for budget. Shared actual spend:$0.197197/$0.25 UTC day; remaining$0.052803 cannot reserve the next chain. No higher allowance or paid scheduler.

45 macro slots are present;11 have valid latest-release proof. AUD/NZD primary rechecks failed; do not call coverage complete. Sydney07 is a chosen research clock, not verified broker/native D1.55 prospective development decisions,0 matured outcomes; no edge claim. Full14-pair real acceptance and missing release/vintage contracts remain open. [Evidence, limits and next steps](fx-bias-repair-2026-10-21.md). [File ledger](fx-tracker-migration.md#fx-bias-repair--2026-10-21).

Updated: 2026-10-22 · Europe/Warsaw
Owner: Vlad Muklanovich  
Status: Separate-project boundary confirmed; scoped repository maintenance. UI frozen; knowledge connector and runtime extraction proposed only. Standing budget unchanged.

Historical status from 2026-10-21, retained: Automatic calendar/news collection and owner process records implemented.14 prior FX reviews retained; current-contract reanalysis pending. Standing budget unchanged.

This document is the primary living project memory and working document, as explicitly designated by Vlad on 2026-10-05. Read it before project work and update it after each meaningful task. It holds current implementation status, decisions, open questions, future ideas and the next actions. It is also the consolidated current-state handoff. It supersedes obsolete pending-work statements in early migration plans. Detailed implementation history and per-step file accounting remain in [fx-tracker-migration.md](fx-tracker-migration.md). Verification claims below refer to recorded checks, not tests rerun merely to write this document. Runtime data and source coverage can change after the verification date.

## FX bias repair plan — 2026-10-21

[Repair sequence and implementation state](fx-bias-fix-plan.md): factual publication gates/test harness → verified D1/H4 sessions → comparable9-currency monetary basis → pair-specific currentness/retention/retry/budget → release-aware source verification → compact Daily and full-chain acceptance → prospective evaluation. Covers all15 audit findings. Current implementation and remaining acceptance limits are in the checkpoint above.

Implemented monetary v4 uses a common observed-policy baseline and separate matched forward evidence; its before/after review is retained. Keep the current stores/workers/API, source archives and saved captures. Revalidate unchanged evidence without pretending a new model call; never spend on GET/polling. Shared cap remains$0.25/day UTC. Real model acceptance is bounded by available allowance, not promised as one full run. Predictive value requires matured prospective outcomes after method freeze.

## Independent FX bias audit — 2026-10-21

Historical pre-repair findings. The repair checkpoint above supersedes current-status statements here.

[Ranked audit](fx-bias-audit-2026-10-21.md):15 findings across acquisition → calculations → frozen packet → analyst/verifier → publication → Daily/Positions.4 P1: unsupported claims can survive verification; provider D1 session contract remains unresolved; context/deduplication and budget prevent reliable renewal; mixed forward/policy levels limit economic comparability. Existing prior reviews are correctly marked previous, but none of14 is current at13:56UTC. Remaining allowance$0.118700 cannot reserve a full$0.240019 chain. No new paid call or production fix.

Independent Decimal replay matches14 SMA20 windows/280 stored closed inputs and9 scores.379 Node and214 Python tests, lint/types and isolated production build pass. **Full gate is red:** Positions/context still seeds7 currencies/expects context-v14; lifecycle omits the policy-collector dependency. Later assertions remain unverified. Remaining15 SQL suites pass. Negative probes reproduce partial-core publication, invalid technical coverage, obsolete-method current status, metadata deduplication and a30-run query losing13/14 results after31 partial updates. Actual retained model history includes2 withdrawn D1-candle false acceptances; a same-clause H4 bypass remains.

Current contract has45 macro slots, only11 certified latest-release bindings,4/9 forwards and5/9 dated policy excerpt coverage. No matured20-session outcome; no demonstrated edge. Fix factual/session/currentness guarantees and integration coverage before adding factors. [Evidence/reproduction](../reports/fx-bias-audit-2026-10-21/evidence.json) · [file ledger](fx-tracker-migration.md#independent-fx-bias-audit--2026-10-21).

## Common FX data standard — 2026-10-21

Implemented `fx-pair-data-v1` in the existing source packet. All14 FX pairs have identical mandatory slots: native D1/H4 state, confirmed D1 SMA20/window/slope/ER10/swings, H4 candle, monetary scores and five macro fields for both currencies. Missing values are null, never zero. Check currency identity, source IDs, knowledge cutoff, window integrity and freshness. Optional forwards/policy news are separate from base readiness; a ready base is not full fundamentals, risk clearance or verified latest releases. `npm run daily:data` prints the common matrix without provider/model calls.

Monetary v3 extends the common formula/peer set to9 currencies through a separate registry, adding CHF/PLN policy history. Same coefficients and clipping; policy baselines stay distinct from observed forwards. Daily v3 supports all14 FX pairs; full-fundamental rubric and original7-currency configs remain unchanged. At12:33UTC all14 base packets are ready; all9 scores match independent Decimal arithmetic. Expanding the peer set moves the7 prior absolute scores; their11 existing unrounded pair gaps remain unchanged. USD/CHF, EUR/CHF and USD/PLN now have numeric comparisons.

Available forwards remain4/9. Matching dated policy excerpts cover5/9; AUD/EUR excerpts and verified NZD/PLN feeds remain absent. Fixed policy selection before the SQL limit so speeches cannot bury an available decision. Original country concepts, frequencies and source differences remain explicit. No replacement forward quotes or new news claims.

366 Node tests, types/scoped ESLint, expanded9-currency monetary SQL and research SQL pass. Coverage tests reject missing/stale/future/wrong-currency/evidence-free inputs and duplicate MA windows; zero is valid. Research SQL checks an older policy decision behind110 newer speeches. Historical7-currency arithmetic and legacy fixtures still pass. No model call, production build, remote deployment or commit/push. Full-chain no-call bound:$0.238973, within the unchanged$0.25 cap. Prior AI outputs remain dated previous; a calculated score is not a new reviewed thesis. [Audit](../reports/pair-data-standard-2026-10-21.json) · [files/checks](fx-tracker-migration.md#common-fx-data-standard--2026-10-21).

## MA20 and closed-candle audit — 2026-10-21

[Audit](../reports/ma20-audit-2026-10-21.json),12:06UTC: all15 native D1 SMA20 values match an independent Decimal sum of their exact20 closes. Fresh Twelve Data samples independently match GBP/USD, EUR/JPY and USD/JPY. No current native MA value changed. This establishes calculation/input consistency, not forecast accuracy.

Fixed two edge cases. Legacy volatility analysis no longer calls a10–19-bar mean MA20. A forming source snapshot cannot become a closed D1/H4 merely when time passes. Native readers now retain collection time and require acquisition after interval end. Archive the first post-close confirmation even when OHLC is unchanged; migration064 adds15 references from already retained batches, without changing values/source times or old contexts. Legacy inputs also retain collection time and use a conservative UTC date-label cutoff instead of Warsaw midnight. No new indicators or weights.

MA20 is SMA on20 closed D1 closes; slope compares it with the same average five D1 bars earlier. H4 supplies the last confirmed candle/entry context, not an H4 moving average. The packet now includes the exact D1 window, source bar IDs, last close and type/timeframe. Repeated IDs stay out of model transport. Missing data is unknown, not equality to MA20. Context-v15 marks14 old reviews previous; no paid regeneration or source-value rewrite. Full no-call chain bound:$0.243155 at audit time, under the unchanged$0.25 cap.

D1 dates remain the provider's labels with a conservative cutoff. [Twelve Data](https://twelvedata.com/news/april-2026-updates) ignores timezone for daily intervals; do not describe these as verified UTC market sessions or promise equality with another broker's candles/EMA. Provider session bounds remain an explicit limitation.

359 Node tests,10 Python provider checks, TypeScript/scoped ESLint, isolated POI/research SQL and the read-only outcome exporter pass. Tests cover exact20-bar warmup, UTC/Warsaw rollover, cached forming bars, unchanged post-close confirmation and historical availability. Existing legacy fixture parity remains unchanged. No production build, remote deployment, commit/push or model call. [Files/checks](fx-tracker-migration.md#ma20-and-closed-candle-audit--2026-10-21).

## Daily research rollout and forward evaluation — 2026-10-21

Executed the four-step rollout in the existing stores/workers. At11:42UTC,14 reviewed rows match the current context. Actual shared AI spend:$0.131300; a new full two-stage chain reserves at most$0.240157 before any call. Remaining daily allowance cannot fund another full chain. Compact transport removes duplicate provenance/service fields; original evidence stays immutable. Single-pair repair uses exact allowed-direction schemas. No hidden retries or GET-triggered AI.

Manual checks: GBP/USD Long from price/D1 above MA20; neutral rates do not reverse it. AUD/NZD, EUR/JPY and USD/CAD Short retain explicit opposing monetary support. The audit caught two falsely accepted H4-to-D1 candle claims in a later run. Withdrew GBP/USD and EUR/CHF append-only, added timeframe gates/prompts, and retained corrected reviews. Separate verifier calls do not guarantee correctness.

Full Refresh now checks the seven configured official publisher groups before research, using existing RSS cadence/backoff/storage. Added BoE/SNB metadata feeds and SNB Dublin Core dates. Policy text requires an official host, publisher date and cutoff-bound knowledge. New relevant policy evidence marks older affected research previous. Existing9-currency/45-field macro context remains. At the audit cutoff, dated policy excerpts cover USD/CAD/CHF/GBP/JPY; AUD/EUR have no matching retained excerpt, NZD/PLN no verified automated feed. Comparable forwards remain4/9; CHF/PLN scores, some latest-release proofs, complete news and positioning remain absent. Do not call source parity complete.

`npm run daily:outcomes -- reports/pair-research/NEW_DIRECTORY` freezes a read-only20-session evaluation of actual published forecasts. First result per pair/day/method cohort; neutral/withheld locks the sample. Compare model, frozen monetary direction and D1 MA20 side on identical future native prices. Preserve withdrawals; separate method cohorts; no rebuilt historical forecasts or invented legacy entry clocks. [Saved evaluation](../reports/pair-research/2026-10-21-final/summary.json):48 development rows across9 cohorts,5 pending,43 without verified legacy clocks,0 matured. This is infrastructure, not demonstrated edge.

352 Node tests,14 refresh-worker checks,2 policy-collector checks,14 RSS checks including isolated SQL, TypeScript and scoped ESLint pass. Research SQL covers shared budget/unknown usage/immutability/known-at rules. Independent Python checks confirm artifact hashes, first-publication sampling, future entry, null immature returns and retained withdrawals. Browser verifies the compact GBP/USD card and Forex/search filters. No production build, remote deployment, commit or push. [Audit](../reports/daily-research-2026-10-21.json) · [files/checks](fx-tracker-migration.md#daily-research-rollout-and-forward-evaluation--2026-10-21).

Next: collect unchanged-method live forecasts; inspect matured20-session outcomes before changing weights. Close remaining source gaps only with dated, economically comparable contracts. Do not substitute a next-meeting indicator for an OIS forward.

## Daily source parity and compact cards — 2026-10-21

Implemented in the existing architecture: direction plus short reason, with monetary conflict and previous status retained. Removed duplicate scores, layer/entry lines, indicator strips and calendar explanations from expanded cards; details remain in instrument/retained context. Forex, Indices, Crypto and Commodities filters intersect state/search. DXY is an index. Existing24-market universe, scores, risk gates and captures stay intact.

All9 currencies now supply policy, headline/core inflation, GDP and unemployment through exact shared-source contracts. Fixed omitted CAD/AUD/JPY fields and absent CHF/PLN packets. Added free CHF/PLN BIS rates, CHF Eurostat macro and NZD Stats NZ core. Normalize inflation to y/y and GDP to q/q with exact denominator lineage. Different national concepts/frequencies remain explicit. Reused context timestamps no longer exclude newly ingested macro facts.

USD/PLN adds native D1/H4 with the same provider/session. Reject invalid/stale/future/quarantined quotes. Recheck quarantined same-day D1; bound D1 requests to the UTC date boundary to avoid the provider's next labelled day. Closed-bar rules and immutable source history remain intact.

[Audit](../reports/daily-sources-2026-10-21.json):45 available macro fields, no missing/stale fields under the stated cadence bounds;14 retained conclusions pass schema/direction consistency;4 price/rate conflicts stay explicit. No directional cycle in this saved set. These checks establish internal consistency, not accuracy or trading edge. Comparable forwards/news/positioning remain uneven; CHF/PLN still have no monetary score.

336 Node tests,38 Python checks, types/lint, isolated research/POI/Stats NZ SQL and browser filters/cards pass. Two other coordinator SQL cases were not run. No new paid model call, production build or remote deployment. Previous model conclusions remain labelled previous; source completion is not a new reviewed forecast. [Files/checks](fx-tracker-migration.md#daily-source-parity-and-compact-cards--2026-10-21).

## Daily model research delivered — 2026-10-20

Implemented [pair research v2](pair-research-methodology.md) after explicit full Refresh Data: frozen shared facts → analyst → separate verifier → backend publication. Fourteen FX rows retained; USD/PLN abstains without a usable native snapshot. Price lean, monetary comparison and entry readiness stay separate. GBP/USD now has a reviewed price Long with monetary Neutral and entry Wait. Scores/weights, existing Daily method and A++ gates remain unchanged.

Model output uses source-bound claims; deterministic checks own numerical/evidence/eligibility rules and invalidation direction. Blocking errors and acknowledged limitations are separate; code decides publication. Retain original packets/prompts/responses; incorrect pilot AUD/NZD was withdrawn append-only after a false verifier acceptance. Per-pair failures preserve valid results. Current/previous status follows context and later macro observations. New Positions captures retain the reviewed version and actual availability time.

Atomic reservation covers both stages in the existing shared $0.25/day UTC/run ledger. Pair-count output bounds reduce unnecessary reservations; actual development/model spend is $0.166006. No paid calls on GET/reload/poll/automatic H4 refresh, hidden provider retries or new scheduler. Live sources refreshed28/28.272 market tests, types/lint and isolated research/Positions SQL pass; local API/browser verified. No production build, remote deployment or predictive edge claim. Broader comparable forwards, release/news verification, positioning and an unseen expert quality set remain incomplete. [Files/evidence](fx-tracker-migration.md#daily-model-research--2026-10-20).

## Decision quality and prompt audit — 2026-10-20

Read-only audit: Daily v2 is deterministic; no pair-analysis prompt runs on refresh. Existing currency-support analyst/verifier v1 handles one economy with frozen evidence/rubric, typed numeric quotes, contrary evidence, abstention and independent review. It is not the proposed pair-research contract. Current full-source readiness blocks incomplete ranking packets; no gate is bypassed.

Recommended priorities, not approved rule changes: define a fixed HTF research horizon and separate it from H4 execution readiness; improve comparable expectation-change history before adding weights (four forward inputs versus three policy baselines remain economically different); separate rate levels, repricing and roll effects. Group correlated price indicators instead of counting MA/momentum/swings as independent votes. Add pair-versus-basket context excluding the subject pair where possible; acquire macro momentum/risk/positioning only with dated source contracts, no invented surprises or exposure. Separate fresh collection from a new publisher release and make each input expiry appropriate to its cadence.

Proposed pair prompt: use only supplied cutoff-bound facts; distinguish price lean, monetary support and setup readiness; compare both currencies; cite support/counterevidence, one alternative, invalidation, missing inputs and changes since the last review. ER10 is efficiency, not direction; no unsupported causal/priced-in claims, generated numbers or calibrated probabilities. Verifier checks facts, pair orientation, horizon, relevance of citations, omissions and double counting; disagreement is not forced into acceptance.

Before rollout, create expert-reviewed cases and unseen cases covering trend/range, price-macro conflict, stale/missing data, weak gaps and bad-source instructions. Repeat identical inputs to measure instability. Exact numbers/IDs/times are deterministic gates; judge-supported claims separately from later predictive usefulness. Archive real-time outputs and matured fixed-horizon outcomes against simple controls, including coverage/abstentions; no retrospective causal claims from revised data. Two calls to the same model can share errors. No runtime/prompt/config edit or paid call.

## Model-reviewed Daily research proposal — 2026-10-20

Proposal, not implemented: explicit Refresh Data finishes source acquisition, freezes one cutoff/context hash, then queues asynchronous pair research. Reuse shared stores, Responses transport and the atomic $0.25/day UTC/run budget; GET, page reload and polling never start paid work. Deduplicate unchanged evidence. Prices render before analysis completes.

Backend supplies calculated price/D1/H4/MA/slope/ER10/FVG/swings, monetary scores and dated source evidence. Fresh primary policy/macro/news context is needed to match the manual analysis; model memory cannot replace acquisition. Missing coverage stays explicit. Analyst and separate verifier use the same frozen packet, distinct prompts and structured per-pair outputs. Deterministic checks validate numbers, source references and timestamps; publish only passed pairs. Separate price lean, monetary agreement and setup readiness; do not override risk/A++ gates. Two calls or schema compliance do not prove accuracy or trading edge.

Batch shared currency context; preflight and reserve both passes within the existing shared cap before starting. Model and output size require a quality/cost pilot; no promise that every refresh fits. Retain the last dated reviewed result on failure/cap exhaustion, bound to its own input version. Expanded cards show a short conclusion, support and counterevidence; Positions retain the same version. Next: packet/schema/prompts and GBP/USD, AUD/NZD, EUR/CAD quality cases, then all covered pairs. No paid call or runtime change in this design task.

## GBP/USD interpretation — 2026-10-20

Owner sees a strong GBP long; no rule change authorized. Loaded price1.33909 (checked14:10UTC) is above closed-D1 MA20=1.3249035, but ER10=.1804, the five-bar MA slope is negative, and the last closed H4 has no trigger. Assessment: upward price impulse is plausible; a confirmed strong D1/fundamental long is not established. Monetary Neutral means no qualifying score advantage, not a neutral price forecast. Separating price bias from monetary agreement remains a proposal; current v2 is unchanged.

Official context: [BoE September minutes](https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/2026/september-2026) held3.75%, with3 votes to hike; [Fed September statement](https://www.federalreserve.gov/newsevents/pressreleases/monetary20260916a.htm) raised its range to3.75–4%. These decisions alone do not establish a GBP-specific bullish divergence.

## Daily bias fixes — 2026-10-20

Deployed locally: [methodology v2](daily-bias-methodology.md), context-v14, pair-policy-v4. Use the existing1-point convention on the unrounded score gap: smaller differences are Neutral. GBP/USD, AUD/USD and EUR/NZD are now Neutral; score values/formula/source IDs remain unchanged. Raw gap is retained separately from the rounded comparison.

Current quarantine uses the latest canonical H4/D1 input known at the cutoff. Clean replacement clears obsolete flags; an old late-arriving batch cannot overwrite newer status. Genuine bar/source gaps stay blocked. An unrelated POI lifecycle gap cannot veto a selected zone with complete lifecycle proof. Wait now reports Range, Mixed structure, Pullback or actual conflict; Neutral cards omit alignment detail.

257 market tests, types/lint, expanded POI SQL and Positions/context acceptance pass. Live11-pair API parity confirms unchanged scores/gaps, three Neutrals, no old quarantine and no invented A++. Browser verifies GBP/USD7.1 versus USD7.2 → Neutral·Wait. Current-version archive CLI also runs. Source collection, ranking weights and retained captures are unchanged. Local dev deployment verified; no remote deployment or production build. [Files/checks](fx-tracker-migration.md#daily-bias-fixes--2026-10-20).

## Daily pair audit — 2026-10-20

[All-pair audit](daily-pair-audit-2026-10-20.md):14 FX pairs,11 scored. GBP/USD Short derives from only−0.115 score points; AUD/USD Long from+0.086. Zero minimum gap creates categorical directions without a meaningful-advantage threshold. GBP's forward contribution+0.009591 is outweighed by its6m policy-change contribution−0.125. No arithmetic inversion; no three-layer bearish confirmation. No scored pair currently has aligned D1 state.

Read-only SQL confirms latest POI batches have zero rejected rows, while old revisions keep all14 `source-quarantine` flags active. This is a readiness defect; genuine lifecycle gaps must remain separate. Proposed neutral band/current-input quarantine fix are **not implemented** in this audit. Scores, runtime and source data unchanged. Independent11-pair and Decimal checks pass.

## Daily bias archive test — 2026-10-20

[Report](daily-bias-backtest-2026-10-20.md): current layered mechanism remains unvalidated. Read-only replay finds8 context-v13 versions on one date,88 repeated supported pair states (all Wait),11 deduplicated pair-day score directions and0 matured1/5/20-session outcomes. USD/EUR/JPY have only one saved forward valuation date each; GBP has757. No older policy-only score or invented geopolitical/entry clearance substitutes for the current model.

Added a frozen archive-study command: `node scripts/daily-bias-backtest.mjs NEW_DIRECTORY`. It retains code/protocol/inputs/hashes and compares score, D1, H4/zone and actual A++ on the same sampled decision.253 market tests, lint and independent artifact/timing checks pass. No runtime/UI/source/score/Positions change, model call or scheduler. Final evidence `reports/daily-bias/2026-10-20-v3/`; preliminaryv1/v2 retained. V3 fixes microsecond truncation found by independent verification. Multi-year same-benchmark forwards and risk-review history remain necessary for full historical validation.

## Daily layered bias — 2026-10-20

Owner approved implementation. [Methodology](daily-bias-methodology.md) is the durable contract. Shared backend context-v13 now retains score direction, D1 MA20/slope/ER10/swings, pre-trigger zones and closed-H4 patterns. Pullback/opposing candles wait without reversing score direction. Native bars, score inputs and news/calendar revision IDs bind the assessment. Supported FX stays in this screen when scores disappear; no fallback to a conflicting legacy direction.

Expanded Daily shows two scores, Long/Short/Neutral plus Wait/Avoid, D1 state, H4 pattern and one waiting reason. Removed duplicate legacy metrics/bias on these11 pairs. Other assets retain their current view. Instrument retained contexts and Positions captures keep the same versioned assessment.

A++ is implemented as a completeness gate, not predictive proof. Actual geopolitical/execution review publishers are not connected, so runtime cannot issue A++. Calculated monetary scores remain distinct from reviewed recommendations. Freshness, source gaps and missing reviews never pass silently.

Verification:245 market tests, types/lint, Positions/context SQL and POI SQL pass. POI SQL boundaries now use exact PostgreSQL archive timestamps instead of host-clock assumptions. Local Daily/API/browser verified. Native refresh succeeded28/28 checks with no failed instruments. Current prices are fresh, but existing historical lifecycle gaps/source quarantine keep POI partial and bias at Wait. No source gate was relaxed. Production build and remote deployment were not run.

[Files and evidence](fx-tracker-migration.md#daily-layered-bias--2026-10-20).

## Score-only Daily and three-layer bias proposal — 2026-10-20

Owner wants only the two currency scores in the expanded Daily comparison. Removed rate/change/forward/gap display and unused table styles; backend evidence retained. Types/lint and browser AUD/NZD acceptance pass. No score/direction/publication change.

Owner defines three analysis layers: graphical=candlestick patterns; technical=MA, ER10, FVGs and swings; fundamental=currency strength, policy and geopolitical context. Proposed options: strict three-way directional agreement, or a hierarchy (recommended): fundamental direction → technical regime/location/invalidation → closed-candle trigger. Pullback is a state within a direction, not an opposite trade recommendation. ER10 measures efficiency, not direction. Proposed A++ requires all three roles, current evidence and no blocking event/risk; missing geopolitical assessment is unknown, not clear. Existing monetary score does not yet represent complete fundamentals. Reviewed analyst/verifier interpretation remains required for geopolitical conclusions. A++ is a proposed rule-completeness label, not a proven win probability. No final combined-bias logic, thresholds or timeframe settings approved or implemented in this task.

[Files and checks](fx-tracker-migration.md#score-only-daily-and-bias-options--2026-10-20).

## Daily currency comparison — 2026-10-20

Expanded Daily cards now show both currency scores, their signed gap, policy rates and six-month policy changes. A6–9m forward row appears only when both currencies have verified forwards.11 supported FX pairs;4 have matched forwards. Unsupported currencies and non-FX instruments show no fabricated comparison. Numeric gaps use unrounded scores; displayed scores retain Macro rounding. No unreviewed Long/Short or new inference added.

Extended the existing `CurrencyBias` payload/rulev3 and shared component; no new API/source/score method. Macro/retained context evidence feeds every metric. Instrument pages keep their existing compact presentation; saved Positions remain pinned.235 market tests, monetary/Positions SQL, types/lint and browser checks pass. All11 live comparisons match the Macro board at the same cutoff, including orientation and matched-forward gaps. [Files and evidence](fx-tracker-migration.md#daily-currency-comparison--2026-10-20).

## NZD source repair — 2026-10-20

Replaced the lagging NZD score input with native RBNZ B2 `INM.DP1.N` through the shared collector.2,203 daily observations; latest19October2026 at2.75%, edition20October. Original XLSX, exact cell/row/unit/date and SHA retained. Ordinary Python transport succeeds; public endpoint intermittently returns403, handled by one identical retry. No alternate identity/authentication, fabricated date or freshness relaxation. BIS stays archived; source selection pins all references to RBNZ once known native evidence exists, including after a native failure. Earlier cutoffs retain BIS.

Live Macro/API now returns all seven scores: AUD7.3, USD7.2, GBP7.1, EUR5.0, NZD4.5, CAD3.5, JPY3.0. Numeric calculations remain distinct from reviewed interpretation. All333,607 prior observation IDs/values unchanged. Independent native replay verifies every2,203 value/cell/date/snapshot and all seven score formulas.6 native-source tests,234 market tests, expanded SQL cutover/failure/future checks, Positions/context integration, types/lint and browser acceptance pass. Repeat refresh adds0. [Files and evidence](fx-tracker-migration.md#nzd-source-repair--2026-10-20).

## Ranking integration and cleanup — 2026-10-20

Owner asked to use available inputs, keep one UI without coverage labels and close this topic. Rankingv2 uses the verified6×9m forward as the level input for GBP/USD/EUR/JPY; AUD/NZD/CAD retain their observed policy level. Existing1.5/.5 coefficients, common seven-currency median and six-month policy-change term remain. This is an experimental mixed-coverage model; observed policy baselines are not forward quotes. V1 and historical studies remain unchanged. Connected forward failures block current scores; exact forward IDs enter packet fingerprints, source audit and numeric pair comparisons. Reviewed interpretation still requires the current method/evidence review.

One compact table, no source-coverage badges. Removed the empty toolbar, unused scope styles and duplicate change detail. V2 score deltas are hidden: comparable forward-score history is not implemented. No files deleted.234 market tests, expanded monetary/OIS SQL, Positions/context integration and types/lint pass. Live Macro/API returns successfully but still has **NZD: reference gap**: BIS ends9October. Direct RBNZ homepage returns403; a cached official web extract is not a fresh collector check. No invented observation or loosened freshness gate. No paid call. [Files and evidence](fx-tracker-migration.md#ranking-integration-and-cleanup--2026-10-20).

## Free overnight curves — 2026-10-20

Owner requires free sources. Added Eurex Clearing USD Fed Funds, EUR ESTR and JPY TONAR discount factors through the shared Macro collector/store.27 native nodes, valuation19October2026; original64,755,779-byte CSV and download page retained. Standardized ACT/365F6×9m forwards: USD4.62568068%, EUR3.08630079%, JPY1.74221344%. GBP remains4.63207493% on16October. These are forward period rates, not policy forecasts or scores. EUR output uses standardized ACT/365F, not a native ACT/360 quote. Curves are clearing valuation estimates; a rate differential does not establish predictive edge.

The existing CLI and `/api/macro/sources` now return `currencies` alongside unchanged `gbp`. New currencies have one retained curve date;5/20-date changes remain absent. Collection is available through `npm run macro:refresh -- --source eurex-clearing`; no scheduler added. Current ranking weights, assessments and UI are unchanged. AUD/NZD/CAD remain unsupported: no suitable free feed was verified. ASX's legacy expectation PDF is dated2023; CME CSV downloads failed transport; Montréal quotes returned403. Do not substitute bank-bill swaps, government yields or central-bank forecasts.

231 market tests,15 native-source tests, SQL integration, types/lint, live API parity and independent Decimal arithmetic pass. Source line/value/hash/snapshot bindings verified for all27 nodes; all333,580 pre-existing observation IDs/values match. Repeat refresh skips27 series/new0. No production build or visual test; no UI change. [Files, sources and evidence](fx-tracker-migration.md#free-overnight-curves--2026-10-20).

## GBP OIS backend pilot — 2026-10-20

Implemented one expectations source and deterministic calculation through the shared Macro store. BoE OIS spot nodes6–12m:5,299 observations,757 curve dates20October2023–16October2026; original ZIP/XLSX bytes and exact cell/tenor/quote lineage retained. These are downloaded revised histories, not historical real-time vintages. Migration059 adds one indicator only. No score, pair direction, UI page or Daily/Position assessment change.

`npm run fundamental:expectations` and `/api/macro/sources` expose the same `rateExpectations` calculation. The simple ACT/365F6×9m forward is4.63207493% on16October.20-curve-date rolling change+3.70863bp decomposes into same-future-window repricing−4.15842bp and roll-down+7.86706bp. Fixed year fractions0.5/0.75 and versioned linear log-discount interpolation are explicit model choices; this is neither a target-rate forecast nor a probability. Lookbacks count retained curve dates, not certified consecutive trading sessions. Source gates check recent reference/collection, not a guaranteed latest publisher release.

Full gate passes293 Node/195 Python tests, SQL/process checks and isolated production build; final source guards expanded to8 and pass. Independent XML/Decimal replay verifies all5,299 quote/cell/date/snapshot bindings and current/5/20 calculations. Original328,281 observation IDs/values, monetary fingerprint, Positions and publications unchanged. Repeat worker skips all7 series with zero new observations.

Existing NZD blockage predates this intake and remains: BIS public response still ends9October; ordinary RBNZ history-page and daily-XLSX requests return403. No stale gate relaxed, substitute or bypass. Next: resolve native NZD current-policy access, verify USD/AUD expectations feeds, then a two-currency comparison before UI/composite scoring. Seven-currency expectation comparability/edge validation remain open. [Implementation, files and evidence](fx-tracker-migration.md#gbp-ois-backend-pilot--2026-10-20).

## Expected-rate plan and AUD repair — 2026-10-20

Owner stopped technical-entry backtests. The raw FVG/fractal execution model does not represent an agreed discretionary setup; its result cannot reject the owner's HTF-bias idea. Next: market-implied rates through shared Macro sources, not another entry test. [Phased implementation and source-access gates](fundamental-currency-analyzer-plan.md#market-implied-rates--implementation-plan-2026-10-20).

Live `AUD: reference gap` came from BIS daily history ending8October despite a successful recent check. Added native RBA F1 `FIRMMCRTD` through the existing coordinator, with exact daily target/units/header/date checks and original snapshots.2,530 observations appended; BIS and monthly RBA history retained. Monetary reader pins the same daily native series for current/1m/6m/12m references; no health-based or monthly-average fallback. No freshness window or score formula changed. Current AUD7.8, target4.60%, observed16October, edition19October; all seven scores and monthly deltas calculate. Interpretations remain unreviewed after changed source evidence; no paid call.

Fixed nested monthly-trend cutoff in context fingerprints: unchanged evidence now reuses its version. Verified220 market tests,5 native RBA guards,6 economy-source tests,6 Macro tests including isolated SQL, monetary SQL, Positions/context SQL, targeted lint/types and live Macro HTML. No production build or browser visual check. Other BIS feeds retain the10-day gate and can still lag; this repair is not seven-bank release certification. Backup, exact files and evidence:[ledger](fx-tracker-migration.md#expected-rate-plan-and-aud-repair--2026-10-20).

## Currency direction with FVG/swing entries — 2026-10-19

Owner chose separate H4 FVG return and D1 swing raid/rejection, target2R. Delivered frozen offline tests using only score-gap direction; no minimum gap or change veto. Read-only shared H4/D1 export; source anomalies and gaps withheld. Existing price-matched H1 histories refine execution for nine pairs, including AUD/NZD. FVG gross mean0.0067R→0.0267R after alignment (5,537→2,813); swing0.0307R→0.0080R (572→279). FVG improvement interval spans−0.0452 to+0.0817R. Old fixed-spread scenarios and remaining order bounds do not establish a usable edge. No production filter or score change.

220 market Node tests,6 Python guards and independent11,427-record H4 execution/769 score-packet checks pass; original18 H1 files unchanged. First refinement failed parity and remains rejected; corrected H1-v2 is accepted. Full refined engine/bootstrap and actual broker costs/arrivals/portfolio remain unverified. [Reproduction, results and limits](fundamental-pair-backtest-2026-10-16.md#currency-direction-with-fvgswing-entries--2026-10-19). Keep current rankings as experimental context; no winning pair or threshold promoted.

## Gap magnitude and setup-filter check — 2026-10-19

Delivered frozen offline all-month1/3m study:3,948 observations,96 policy snapshots, unchanged source bundle/formula. Larger gaps have weak positive primary3m association, near-zero earlier magnitude association; no stable rule. All primary magnitude intervals include zero. On341 retained simulated BRK fills, change alignment raises spread-net mean from0.243R to0.269R but accepts only119; modeled total falls82.79R→32.02R. These are fixed filled-record comparisons, not broker results, portfolio P/L or complete strategy replay. No production filter or score change.

Ten new Python guards and208 market Node tests pass. Independent Node row/score/risk/filter and point-summary checks pass; bootstrap/original execution not independently replicated. Read-only source audit finds US2Y present; comparable seven-currency expectations/2Y history is still missing. Next: source/publication contracts for one yield-repricing hypothesis through the shared Macro store; no inferred missing inputs. [Results and reproducibility](fundamental-pair-backtest-2026-10-16.md#magnitude-and-fixed-trade-filter--2026-10-19).

## Ranking objective audit — 2026-10-19

The nominal-rate test is a valid narrow forecast screen, not a full fundamental or setup-filter validation. All1707 active completed-day level directions match the simple rate differential. Gap-change primary1/3m signed spot means are negative despite52.6/52.0% hits;6m has only6 dates. Removing JPY does not establish an edge. Score magnitude/selection value, other calendar phases and incremental net setup expectancy remain untested. Do not generalise this result to all fundamental research.

Proposed next work: freeze1/3m relative-bias metrics; test continuous scores/coverage on all phases; compare unchanged historical setups with/without alignment if reproducible records exist. Add one expectations hypothesis only after data checks. Contemporaneous explanations are not future-return prediction. No new score or trade filter implemented. [Audit and limits](fundamental-pair-backtest-2026-10-16.md#method-and-objective-audit--2026-10-19).

## 1. What this project is

**Muklanovich Research** is a personal research terminal for macroeconomics, markets and instrument-specific analysis. The repository directory is still named `vlad-research-terminal`; these names refer to the same application.

Its intended workflow is:

1. Understand macro conditions and relevant developments in **Macro**.
2. Compare instruments, technical conditions and upcoming catalysts in **Daily**.
3. Save and maintain a dashboard/thesis for an instrument in **Positions**.
4. Revisit the idea against the original evidence and subsequent releases/price action.

The core requirement is one connected research infrastructure: shared instrument identities, source data, calendar events, evidence and assessment contracts. Sections should present different views of the same underlying facts rather than maintain independent calendars or produce unexplained competing conclusions.

### Owner context and purpose

Context supplied by Vlad in the previous-chat handoff, incorporated on 2026-10-05:

- Professional background: large datasets, Databricks, SQL, data quality and data management; collaboration with engineers/data scientists on coverage, quality, commercial usefulness and visibility of data.
- Market experience: more than two years of practice, with a swing-trading approach emphasising macro conditions, monetary policy/central banks, capital flows, inflation/growth/labour/liquidity and geopolitical/commodity risks. Technical analysis supports entry, management and exit; risk and invalidation remain explicit.
- The project should deepen market understanding, discipline research/trading, teach Python/SQL/data engineering/statistics/modelling and preserve theses, sources, decisions and subsequent conclusions.
- It should become a professional portfolio for roles at the intersection of data, macroeconomic research and financial markets. Small, real, reproducible Quant / Data Projects are a long-term goal.

Interface supports ENG/RU; source/user content and project documentation retain their original language. Discussion with Vlad is preferably in Russian. Learning is part of the deliverable: explain consequential data/SQL/Python choices when useful, rather than hiding the whole process behind automation.

### Current sections

| Section | Current role | Intended development |
|---|---|---|
| Research | Research catalogue and article/detail pages | Retain a place for long-form analysis |
| Macro | Country registry/globe, country metrics, coverage, news, shared calendar and currency rankings | Shared country/currency context and evidence for Daily and Positions |
| Daily | One market-card list with Screening/state filters, calendar and separate technical/policy bias | Fewer charts to review, with source/time/news context |
| Positions | Persistent PostgreSQL dashboards, status filters, editor, follow-ups and attachments | Persistent user-owned instrument dashboards with waiting / active / completed workflow |
| About | Project information | Supporting content |

**Daily is not a daily journal.** Vlad does not want daily entries. Positions are saved research dashboards and ideas; their status is not inferred from broker execution or P/L.

### Existing Macro and Positions capabilities

Macro already includes a six-metric framework: Core Inflation, GDP, Unemployment, Policy Rate, 10Y Yield and currency versus USD (the US uses a broad USD index, distinct from synthetic/ICE DXY). Historical controls offer 20Y / 5Y / 1Y where data is available. Observations retain source, reference period, vintage and ingestion metadata. Actual historical depth and metric availability depend on the source/country; a chart control is not proof of complete history.

The common macro coverage model is LIVE / PARTIAL / DELAYED / MISSING. Country desks and `/macro/coverage` reuse coverage rules. The globe now shows country names/links and does not calculate or display coverage. News has its own coverage model (LIVE / PARTIAL / GAP) and source health; do not conflate it with six-metric coverage or assume all desks are live. The coverage tool includes both macro and news coverage.

The existing XAU/USD Position includes a static description with placeholders and an interactive SVG/draw.io canvas on its detail page, with zoom/pan, keyboard navigation and fit-to-view. It contains no P/L. Its URL and viewer are preserved by migration 035. Persistent creation, text editing, user status and follow-up APIs now work; canvas editing remains external, with source/export attachments retained.

### Stack and local arrangement

- Next.js App Router 16.3.4, React 19.2.8, TypeScript and Tailwind 4/CSS modules.
- PostgreSQL is the shared operational store, with additive SQL migrations.
- Python workers handle ingestion and provider access; TypeScript server repositories supply the application; React supplies the interface.
- The legacy vault pipeline still provides some market/context inputs through an explicit local bridge and JSON sidecars.
- The terminal is currently a local application. Hosted deployment, authenticated remote writes and managed workers are separate future work.

Repository: `/Users/vladmuklanovich/Desktop/vlad-research-terminal`  
Vault: `/Users/vladmuklanovich/Documents/Brain`

## 2. What My Trading System 2.0 is

Source file: `/Users/vladmuklanovich/Documents/Brain/trading/projects/My Trading System 2.0.html`.

It is a standalone local HTML trading desk with four main areas:

| Area | What it contains |
|---|---|
| Tracker | Embeds `morning-digest/levels_tracker.html`, the actual market-tracker interface |
| Rules | Pre-session checks, HTF phase, chart preparation, supply/demand zone scoring, entry and risk rules |
| Dashboard | Trade logging/closing, open/history tables, R-based statistics, equity and breakdowns; CSV/JSON controls |
| Ask Claude | Prompt preparation for questions and trade reviews |

The surrounding system includes `market_context.py`, `morning_digest.py`, `roy.sh`, provider fetchers, cached OHLC, context/news/calendar files and history. It is not only the HTML file.

Important dependencies include:

- `morning-digest/levels_tracker.html`: source UI and technical/classification calculations.
- `morning-digest/levels_data.js`: legacy OHLC and provider metadata.
- `morning-digest/market_context.js` and `market_context_history.js`: generated context/history.
- `trading/projects/dashboard_data.js`: narrower dashboard/calendar publication.
- Twelve Data and Yahoo market fetchers, plus shared Twelve Data throttling state.
- Additive JSON sidecars now bridge selected outputs into the terminal without evaluating legacy JavaScript data files.

**System 2.0 is the migration source and a retained fallback.** Its historical trading rules are not automatically current policy: the vault's active System 3.0 rulebook takes precedence where rules conflict. Trade-journal analytics, zone scoring, prompt builders and the entire surrounding digest/backtest system were not automatically copied into Daily.

### Preservation and cleanup

The pre-migration audit identified regenerable bytecode/Finder metadata and distinguished these from necessary caches, provider-credit state, trade storage and research/backtest material. No files were deleted, moved or renamed. Generated caches are not all disposable: some preserve last-good data, freshness or provider coordination. Future cleanup requires explicit approval and a separate retention decision.

## 3. Vlad's confirmed product vision

### One database, shared meaning

**Mandatory clarification — 2026-10-15:** the proposed fundamental analyzer must reuse the existing Macro statistics and geopolitical-news network, with shared identities, revisions, sources, freshness and evidence links through currency assessments, pair bias, Daily and Positions. New source collection must feed Macro too; no analyzer-only parallel data/news store. Same-cutoff views must agree; historical Positions stay pinned. Record this architecture in Stage1 before implementation.

Macro, Daily and Positions should reference the same instrument, event and evidence identities. A release, news article, inferred impact and user's thesis are different objects. A new article about an existing release should not manufacture a second catalyst.

### Country developments and relationships — confirmed 2026-10-07

Vlad wants a page for each country, reached through the Macro globe, showing current developments and relationships such as Russia–Ukraine and Iran–United States. News should be relevant and compact, share the existing database/evidence identities, and be retained for later historical/AI research. Prefer free or inexpensive sources. A configured country page does not establish live news coverage.

The researched proposal is an incremental rebuild around attributed claims, stable event occurrences, long-running cases and evidence-backed directed relationships. Articles become evidence; publisher country, event location, actor/target country and financial exposure remain distinct. Preserve existing shared publications and saved Positions. Reliable curated RSS acquisition and per-feed/country health (Stage1) are implemented. Claims/cases/directed relationships remain a proposal; see [Country News and Relationships — Rebuild Plan](news-system-rebuild-plan.md).

### Essential market news — confirmed 2026-10-07

Vlad explicitly prioritises quality over quantity: show only necessary new market-relevant developments, with country/instrument context and retained evidence. Routine official publications, repeated conflict reporting and political rhetoric must not crowd out labour/inflation/policy, supply/shipping or systemic-financing changes. Country-local relevance does not automatically justify a global major-FX alert. A quiet day can have no new item.

The rolling-week audit found 139 dated stored articles but 12 dated current published threads, including 4MARKET_MOVING labels. Jobs news was saved but hidden; medical support for Ukrainian nuclear workers was promoted 5.0. ISM Services 54.9 is already stored in FF; the narrative feed misses its subindex context. EIA's material$14 Brent outlook revision is hidden by a generic title/summary. The common FF archive starts October 4, so earlier releases cannot be assumed retained. These are observed selection/coverage defects, not a validated precision/recall estimate.

The implemented bounded quality delivery now applies admission/channel gates before ranking and conservative reviewed occurrence joining. Minimal attributed occurrence claims and selected case timelines are now delivered; the full claim graph remains deferred. The dated reference set, dispositions and acceptance are in [news-system-rebuild-plan.md, section 10](news-system-rebuild-plan.md#10-weekly-market-news-quality-audit--2026-10-07). That was the audit-only checkpoint. The subsequent authorized Essential/Context implementation is recorded below; it replaces current admission/readers while retaining all older publications.

### A simple, curated calendar

Forex Factory is the chosen calendar source because Vlad uses it directly and values its relevant, compact event universe. A broad connector feed full of unrelated updates is not the target. No paid calendar API is required by the implemented FF path.

The calendar must persist expectations, released values, revisions and when those values became known locally. Priority is the United States, followed by the other major currencies. Later analysis should compare expectations with outcomes and help explain/investigate monetary regimes in conjunction with currency and market data.

### A professional, compact Daily

- Match the project's neutral design, typography and light/dark themes.
- All instruments start collapsed when the page opens.
- Rectangular market-state filter buttons appear only for populated states.
- Keep search and individual/collective expansion controls.
- No Watchlist option, Data details blocks, emojis, decorative colour overload or repeated status/timestamp prose.
- Refresh Data shares the Volatility & Catalyst header line.
- When a specific relevant news item contributes to an explanation, show that item in **Reasons**, with its evidence/source. This is implemented in a bounded, display-only form; see architecture hardening3–5 below.
- Calendar uses weekday grouping, impact dots and a separate bold currency column, consistently in Macro and Daily.

### Saved instrument dashboards

**Future owner intent — 2026-10-15:** maintain pair follow-ups, enter personal price zones and receive a reminder when price enters a saved zone. Deferred; not implemented or scheduled. Source price, trigger timing, repeat-alert handling and notification channel remain open.

Positions should hold dashboards for instruments Vlad follows, filtered by **waiting / active / completed**. Status is user-controlled. Saving an idea should preserve its thesis and evidence; live refresh must not overwrite historical analysis. Version 1 is implemented with optimistic version checks, idempotent commands, append-only revisions and explicit immutable context captures.

The proposed saved-dashboard content contract includes thesis, description, invalidation, risk, notes, follow-ups, attachments/canvas and frozen evidence/assessment references. These fields are planning requirements to refine before implementation; they are not a claim of existing storage. Confirm how attachment/draw.io sources are retained and edited, not just how their SVG output is displayed.

### Research authorship and structure

Research remains Vlad's long-form macro/market analysis. Its future structure should distinguish facts, observations, hypotheses, scenarios, uncertainty, sources, personal conclusions and invalidation. AI may support the research process; it must not replace the user's authorship with generated noise.

### Data and product guardrails

Prefer official/first-party data for macro observations and attributable evidence. The confirmed Forex Factory calendar choice remains in force; this principle does not silently substitute a broad official-source schedule for FF's curated universe.

Preserve provenance, reference/observation dates, vintages and availability. No fabricated missing values, unjustified LIVE labels, unexplained combined score or trading recommendation presented as an established fact. Active Positions show signed price returns from optional entry prices and shared Daily quotes; this is not broker monetary P/L. Do not make expensive providers a required solution or reshape the product into a generic retail trading dashboard. Preserve the user's saved thesis independently of live updates, and make historical analysis respect information availability.

### AI after reliable facts

**Owner requirement,2026-10-15:** dependable morning research assistance is the product goal. Separate validated facts, deterministic calculations and conditional interpretation. An analyst proposal must pass an independent agent review with a dedicated prompt/context and original evidence, plus deterministic publication checks. Show specific missing/stale/conflicting inputs and withhold affected conclusions. Agreement does not guarantee truth; certainty of future prices is not promised. Model/API selection and budget remain open. Draft prompt contracts are in `docs/prompts/`; they are not running agents. Trading returns/strategy validation are optional separate work, not mandatory readiness for this assistant.

AI should later reason over persisted releases, expectations, revisions, prices and relevant news. Its output is an attributed interpretation or scenario, not canonical source data. Historical analysis must use information available at the time, with references to the input revisions. This capability is a goal, not an implemented feature.

## 4. What has been completed

### A. Source inventory and calculation baseline

Inspected the source Tracker, its dependencies and real launch/update commands. Captured a frozen calculation-only reference, representative inputs and six scenarios. They cover ranking, currency strength, volatility/ATR, patterns, DXY, forming/closed D1, weekends, missing inputs and stale context. Native calculation outputs were compared with these fixtures.

This verifies migration compatibility, not the predictive validity of legacy heuristics.

### B. Persistent Tracker bridge and worker

Implemented typed/data-only adapters, additive JSON publication, PostgreSQL last-good cache, read/refresh/status APIs and a detached D1 refresh worker. Migration 029 adds Tracker cache/jobs. Refresh supports progress, shared provider throttling, duplicate-job prevention, controlled local writes and last-good retention during failures.

A real worker successfully refreshed all 17 provider-backed markets. Source publication remains compatible with the legacy JS outputs. Opening Daily does not launch the full AI digest.

### C. Native Daily and design refinement

Daily now renders the Tracker directly in React instead of the daily-note archive. The universe remains **17 provider-backed markets plus synthetic DXY**: FX, metals, oil, indices and crypto are not silently narrowed to FX only.

Migrated features include currency strength, market ranking, range/ATR metrics, ATR trend, five-day range/compression, D1 candle state, two-candle and ten-day bias, pattern labels, verdict Reasons, calendar, Macro Watch, refresh progress and error/partial/stale handling.

Design cleanup removed Data details, emojis, coloured/framed card clutter, excess descriptions/dividers/timestamps and duplicate calendar headings. Fixed legacy pattern percentages are not displayed as validated probabilities. The latest controls provide populated state buttons (High volatility, Elevated uncertainty, Ready to move, Compression, Quiet), search, collapsed defaults and Expand all / Collapse all. Watchlist was removed from the interface.

Turbopack panic spam was addressed by using the project's webpack development command. An observed theme hydration mismatch was corrected.

### D. Operational acceptance

Recorded successful local startup, production compilation, real D1 refresh and full digest publication. The `--roy` publication path also completed. The Roy wrapper was corrected to stop on ingest failure and use author/date routing.

**Boundary:** successful Roy publication does not certify a successful new Claude-backed Roy ingest; full wrapper attempts stalled before ingestion. Failure/restart/rate-limit acceptance uses deterministic provider fixtures rather than deliberate outages of real providers.

### E. Shared instrument/price-series identity and freshness

Migration 030 and `data/market-catalog.json` define stable instrument IDs, aliases, exposures, selected provider D1 series and DXY dependencies. TypeScript and Python use the same versioned definitions. Existing instrument UUIDs/news links were preserved; repeated deployment was tested.

An instrument is distinct from its provider series. Oil/silver futures proxies, cash indices and synthetic DXY stay explicit. Legacy DXY uses its existing five-component approximation and omits SEK.

The freshness contract separates reference age, acquisition, successful check, local availability, expected closed D1 and sufficient history. Unknown timestamps remain unknown. Current session/weekday rules are explicitly provisional; they are not exchange-holiday-aware or exact source-native interval contracts.

### F. One shared Forex Factory calendar

Migration 031 adds source snapshots, provisional occurrences and append-only revisions. Macro and Daily now read the same PostgreSQL FF archive through the shared reader/API and `EconomicCalendar` component. Calendar display provides Warsaw day/week/month windows, impact dots, bold currencies, weekday collapse and Actual/Forecast/Previous fields. Elapsed time alone does not confirm publication.

Migration 032 adds independent source-refresh state and weekly membership. Refresh calendar is separate from price Refresh Data. One persisted job/cooldown, advisory locks, one-hour normal interval, failure backoff/Retry-After and last-good retention coordinate checks. Withdrawn entries leave current views while remaining archived.

The one-hour interval is application policy, not a guaranteed FF service allowance. Calendar GET reads do not fetch the provider. Existing legacy calendar tables and vault processes remain preserved; terminal unification does not reroute every external digest process.

### G. Actual release results — latest completed step

Migration 033 adds result snapshots, stable FF provider-event links, append-only result history and result health. The worker decodes plain JSON embedded in FF's current-week page, without executing scripts.

Initial Actual coverage included **27 selected US/USD release titles**. Stage5 now extends the shared contract to132 exact currency/title pairs across8 major currencies; the matrix/checkpoint below is current. Calendar schedule coverage remains broader and Actual coverage partial.

- Enrich only an existing uniquely matched currency/title/scheduled-time occurrence.
- Reject future, masked, leaked, ambiguous, conflicting-ID and unsupported-unit results.
- Pin Forecast only from a revision both observed and locally available before the scheduled release.
- Label a later-reported Forecast separately; never fabricate a pre-release baseline.
- Keep original Previous and revised Previous separate.
- Respect observation/local-availability cutoffs in historical reads.
- Preserve last-good results when result acquisition fails, and honour common source cooldown/Retry-After.

After laptop interruption, code and migration were intact. Recovery completed populated-result UI verification, a typography correction, a Retry-After regression and documentation. At the last recorded live check, 79 scheduled events were processed and no supported US Actuals existed yet because those releases were future. A populated synthetic result was verified only in an isolated test schema, never production.

**Current limits:** automatic reporting-period evidence/exact publication times, universal major-currency Actual coverage, AI interpretation and news-driven scoring remain unimplemented. Operator-reviewed period evidence and display-only calendar-result Reasons are implemented.

### H. Release history/comparison feature — roadmap Stage 1 (2026-10-05)

Implemented `/calendar` archive and `/calendar/[occurrenceId]` detail, linked from the common Macro/Daily calendar. Details expose Actual, matching saved versus later reported Forecast, original/revised Previous, result and schedule history, source links and explicit historical as-of view. Archive defaults to USD, supports major-currency/ALL filters and shows up to 100 elapsed saved occurrences per view; earlier timestamps browse older records. Withdrawn source occurrences remain inspectable historically.

The server reader validates occurrence/as-of input and both observation/availability cutoffs. Results must match the current title/currency/scheduled timestamp and cannot be claimed before that scheduled time; earlier records remain in history. A baseline from a different scheduled time cannot become a valid comparison. Exact publication timing remains unverified.

Migration 034 adds append-only operator-reviewed reporting-period evidence with dates, source/excerpt and identity-bound schedule revision. `ingestion/ff_calendar_period.py` imports a reviewed local JSON record, rejects identity/date/review errors and deduplicates unchanged evidence. It stores actual local availability, not a backdated acquisition. This is an explicit evidence recording path, not an automatic verifier of an external publication.

Signed Actual-minus-Forecast is enabled only for a reviewed currency/title/unit (USD initially; all8 majors after Stage5), matching saved baseline, compatible numeric formats and a reviewed reporting period known by as-of. Percentages use percentage points; quantities retain K/M and indices use index points. Missing/unknown evidence gives a clear reason and raw values, never a directional verdict. Automatic period acquisition is not implemented; unreviewed working releases therefore withhold the numeric comparison. This first feature is operational with reviewed evidence; the populated end-to-end comparison was verified in an isolated synthetic schema, not fabricated in production.

Verified 54 Node checks, 26 Python calendar checks, PostgreSQL reader acceptance, lint/types/whitespace and isolated production build. Browser verified identical detail from Macro/Daily, archive navigation, -21K from saved 50K versus Actual 29K despite reported Forecast 99K, historical exclusion of later period evidence, light/dark desktop/mobile and no horizontal overflow/errors. Backup `/private/tmp/release-stage1/before-034.dump` restored into retained database `release_restore_20261005_034` before deployment; 79 schedule revisions restored. Migration 034 is applied locally. Exact file accounting/import format is in the migration record.

## 5. Verification and remaining limits

Recorded checks include:

| Area | Evidence |
|---|---|
| Tracker/calendar presentation and contracts | 51 Node checks at the recorded UI stage; frozen parity fixtures retained |
| Calendar ingestion/results | 25 Python tests at latest recovery; PostgreSQL reader integration |
| Price refresh | Five worker checks and twelve isolated process lifecycle checks |
| Failure/recovery | Fixture-based offline/partial/rate-limited providers, collisions, termination/expiry/retry, restart and DB recovery |
| Application | Lint, TypeScript, whitespace and isolated production webpack builds |
| UI | Macro/Daily shared event/result behaviour; light/dark desktop and 390px mobile, no horizontal overflow or recorded browser errors |
| Database | Backup restoration verified before calendar migrations 032/033 |

These checks belong to their recorded stages; they are not one combined test count. Temporary build copies, backups/restored databases and isolated test schemas were retained. The latest calendar work was not committed or pushed. Earlier project work includes separate commits; do not interpret all migration work as uncommitted or all current working-tree edits as belonging to the latest step.

Current limits:

- Positions has public read access and single-owner authenticated writes; public multi-user registration is outside this delivery. New captures pin shared classified news evidence; earlier captures remain readable without it. New captures reference immutable shared context versions; older schema-1 copied snapshots remain readable.
- Tracker GET reads use PostgreSQL only. The explicit tracker:import bridge and existing refresh worker still depend on legacy provider/configuration paths; complete native ingestion independence is not finished.
- Immutable input/OHLC revisions and D1 technical assessment manifests are implemented. History starts at local archival availability; provider session boundaries remain provisional; the implemented macro horizon is a bounded three-month US descriptive view, not a general regime/forecast engine.
- Calendar occurrence identity is provisional; exact-time matching can leave ambiguous or rescheduled events unmatched.
- Reference periods require explicit evidence: automatic BLS confirmation supports only USD CPI m/m, CPI y/y and Core CPI m/m. Other titles still need reviewed period evidence. Exact FF release publication times remain unverified.
- D1 prices cannot establish a five-minute/intraday market reaction or prove news causation.
- News relevance and legacy technical classifications are heuristics. A shared validated monetary-regime/forecast engine does not yet exist.
- `calendar:watch` is available, but no persistent watcher or OS autostart was installed.

## 6. Target architecture

```text
Market providers       Forex Factory       Macro/news sources       Vault publications
      |                      |                    |                       |
      +----------------------+--------------------+-----------------------+
                             Python ingestion workers
                     validation / source budgets / jobs
                                       |
                        Shared PostgreSQL operational store
                   instruments / series / observations / events
                       revisions / news evidence / source health
                                       |
                       Typed server repositories and services
                  explicit as-of time / quality / selected revisions
                                       |
                   Versioned assessments and evidence-backed Reasons
                            (partly future implementation)
                                       |
                           Macro   |   Daily   |   Positions
```

The intended system is a modular application, initially one local deployment. PostgreSQL remains the operational source of truth; the vault remains a source/research archive. No additional database, Kafka, Redis or microservice architecture is justified by the current scope.

Keep measured technical volatility, scheduled catalysts, news risk, macro context, directional assessment and data quality distinct. Do not merge unrelated scales into an unexplained universal score. Equivalent inputs/horizon/rule version should produce the same assessment across views.

Positions should keep saved evidence/assessment references and show live context separately. AI interpretations should reference exact facts and remain versioned hypotheses. Source selection and calculation rules belong in shared tested services rather than being independently rewritten in each page.

## 7. Feature delivery roadmap — 2026-10-05

This replaces the earlier task-level roadmap. Each stage is a usable end-to-end feature: storage/ingestion or computation, shared server contract, UI, failure behaviour and acceptance. A schema, parser or refactor alone does not complete a stage. This is the recommended implementation sequence, not authorization to start implementation, publish, commit or install scheduling.

### Delivery rules for every stage

1. Inspect the working tree and relevant current behaviour; preserve existing edits. Set a bounded first release and acceptance examples.
2. Implement additive storage and tested domain behaviour, then connect the interface. Keep source provenance and unknown/partial states explicit.
3. Run meaningful unit/integration checks for new decisions and mutations; verify critical user paths, light/dark and mobile where UI changes. Include failure/restart and historical-availability checks where relevant.
4. Keep the previous feature usable during rollout. Verify backup restoration before consequential database migration; do not delete historical source/data.
5. Update this memory with implemented scope, actual verification, deferred limitations and the next checkpoint. No stage claims predictive validity simply because its software works.

### Stage 1 — Economic release history and expectation/outcome comparison

**Status: delivered 2026-10-05**, with operator-reviewed period evidence and automatic period acquisition explicitly deferred; see section 4H.

**Working feature:** from the shared Macro/Daily calendar, open a release detail/history view showing the reported result, saved expectation, original/revised Previous, units, source and when each value became locally known. Begin with the existing selected USD titles; this is not an all-currency expansion.

Steps:

1. Define release-family/measure/unit metadata and the reference-period contract for the first supported families. Retain unknown periods instead of guessing them from a title or scheduled month. Preserve existing FF occurrence/provider IDs and handle ambiguous/rescheduled matching explicitly.
2. Reuse immutable result/calendar revisions. Expose the forecast baseline's timing/quality and source; a baseline saved before the scheduled time is not proof it preceded an early/unverified actual publication.
3. Compute signed Actual-minus-Forecast only for validated comparable event values. Percent indicators use percentage-point differences; K/M quantities retain explicit scale. No generic beat/miss-to-currency-direction rule, cross-unit score or fabricated historical consensus.
4. Add a reusable release-detail view/route linked from Macro and Daily, with history and an optional past-release range. Confirmed results, elapsed/pending and unknown comparison appear distinctly.
5. Verify revised Actual and Previous, missing baseline, unsupported units/periods, changed schedule, historical as-of cutoffs and source failure. Unknown comparisons still show attributed raw values with an explanation.

**Done when:** a saved historical release can be opened from either section; the same IDs/values/history appear; a valid comparison is reproducible and invalid comparisons are withheld. A real archived release or clearly labelled isolated fixture demonstrates the entire path. No news-driven scoring is introduced.

### Stage 2 — Persistent instrument dashboards in Positions

**Status: delivered 2026-10-05.** Text editor plus retained canvas/source/export attachments; in-app drawing is deferred. Acceptance evidence and file accounting below and in the migration record.

**Working feature:** save an idea from Daily, edit it, attach/view a canvas, add follow-ups and filter waiting / active / completed; everything survives application/database restart.

Steps:

1. Define version 1 of the dashboard: instrument, title, thesis, description, invalidation, risk, horizon, notes, follow-ups, attachment references and explicit status. Start with text editing plus the existing canvas viewer; a full in-app draw.io editor is not a prerequisite.
2. Add PostgreSQL dashboard/content/status revisions and controlled local create/update/status APIs. Map legacy WATCHING to waiting and CLOSED to completed, preserve ACTIVE, and import the existing gold entry without removing its static source or canvas.
3. Save an immutable copy of the chosen market/context values plus exact available calendar/evidence revision references. The current mutable price cache must not be used as a historical reference by ID alone. Record what is missing; require an explicit user action to capture a new evidence snapshot.
4. Add Save to Positions from Daily, the dashboard editor/detail view, filters and chronological follow-ups. Multiple theses for one instrument are allowed; duplicate submissions are idempotent. Define version checks so competing edits do not silently overwrite each other.
5. Support bounded local attachment/canvas association and source retention. Display saved analysis separately from current live context. Test creation/edit/status/restart, old gold compatibility and refresh without thesis mutation.

**Done when:** Vlad can create a waiting EUR/USD dashboard, change it to active, add a follow-up/canvas, restart and reopen the unchanged saved thesis/evidence; completed dashboards remain accessible. No P/L or automatic status changes.

### Stage 3 — Reproducible instrument context across sections — delivered 2026-10-05

**Working feature:** an instrument view with one versioned context shared by Daily, Macro instrument links and Positions, including a saved-versus-current comparison and supported historical snapshots.

Steps:

1. Deploy canonical price-series/bar revisions and ingestion batches behind existing fetchers, retaining aliases/proxies/derived DXY and recording known conventions and explicitly retaining unverified provider session bounds as a limitation. Import available caches with honest acquisition/availability boundaries; do not backdate local knowledge.
2. Move common legacy technical decisions into a server assessment service. Inputs include explicit as-of time, horizon, rule version, selected bar/calendar/context revisions and quality. Retain frozen calculation parity before any new rule version.
3. Persist assessment/input manifests and publish consistent context snapshots. Replace source-file import during GET with explicit ingestion while preserving last-good cached startup. Missing news/context domains do not block available technical data or claim complete coverage.
4. Make consumers reuse the service/assessment IDs, add instrument navigation and saved/current comparison to Positions. Treat macro-horizon and D1 technical assessments as separate named views.
5. Test replay, partial publication, source mismatch, missing DXY dependency, clock boundaries, restart and unchanged facts yielding unchanged assessment. Historical access is limited to genuinely retained snapshots; backfilled old bars alone do not prove old availability.

**Done when:** the same instrument/as-of/horizon/rules resolves to the same result across consumers; a saved context reopens after live refresh and its selected evidence can be inspected. No separate per-page assessment engines remain for the migrated components.

### Stage 4 — Calendar and Macro-news evidence in Daily Reasons

**Current delivery (2026-10-06):** calendar and shared news Reasons/pinning are implemented and verified in a bounded, display-only release. Existing classified threads are reused; explicit instrument links or direct country plus reviewed monetary/macro indicators determine news selection. Automatic FF occurrence↔article association/deduplication is still deferred, so the broader catalyst-linking stage is not fully complete.

**Working feature:** relevant releases/news appear as concise linked Reasons for the affected instrument and can be saved with a Position.

Steps:

1. Reuse current canonical news threads/articles and shared calendar records. Define instrument/currency/policy-area and commodity/risk transmission mappings using the existing catalog; publisher country or a title keyword alone does not establish relevance.
2. Link a release and articles covering it to one catalyst. Define development age/validity, source verification, horizon, resolved state and coverage; repeated articles do not refresh an old risk indefinitely.
3. Implement one evidence-selection service consumed by Macro/Daily/Positions. Explanations identify the event, source, relevance to this instrument and limits. Distinguish scheduled risk, observed release and hypothetical transmission.
4. Show a small bounded set of useful Reasons with links to release/thread detail. Avoid Data details blocks, new clutter and duplicate news. First release is display-only context: preserve technical direction and volatility rules.
5. Verify positive/negative instrument relevance, duplicate stories, stale/missing feeds, conflicting impacts and historical availability. Check that Macro/Daily resolve the same evidence ID.

**Done when:** a relevant USD release or commodity development appears once for an affected instrument, opens its evidence and survives saving to Positions; unrelated news is excluded and unavailable coverage is not described as no risk.

### Stage 5 — Major-currency calendar outcomes — delivered 2026-10-06

**Working feature:** the release/history feature supports reviewed non-US major currencies, and users can see which families have schedule-only versus verified outcome support.

Steps:

1. Inventory actual FF titles/units/reference-period evidence for EUR, GBP, JPY, CHF, CAD, AUD and NZD. Keep FF's curated universe; do not import a broad connector calendar merely to inflate coverage.
2. Add reviewed family mappings and result acquisition in bounded currency batches using the existing budget/worker. Treat euro-area versus national releases explicitly; preserve ambiguous identities rather than forcing a match.
3. Expose currency/family-specific comparison capabilities and coverage states in the existing release UI. Reuse the exact contract and tests from Stage 1.
4. Verify populated/empty/failure cases, revisions, daylight-saving date windows and unsupported formats per batch. Complete the stage against an enumerated supported-family matrix, with omissions documented.

**Done when:** all seven non-US major currencies have an explicit tested support/limitation matrix, and verified supported releases work end to end. This does not promise every FF event has a comparable numeric Actual.

### Stage 6 — Evidence-backed monetary-regime view

**Owner approved staged work — 2026-10-15; first source audit delivered:** extend the shared evidence into economy profiles, AI interpretation and relative currency-support/bias assessments. Detailed staged [Fundamental Currency Analyzer plan](fundamental-currency-analyzer-plan.md). Start USD/EUR, then eight currencies; source freshness and trading usefulness are separate acceptance gates. This is planning, not implemented ranking.

**Current delivery (2026-10-06):** a retained US descriptive view is implemented: core inflation YoY, unemployment and effective federal funds rate changes over three months. Growth, financial conditions, other countries and validated forecasting remain outside this first release.

**Working feature:** Macro presents a transparent country/currency regime assessment with its evidence/history; instrument dashboards reuse the relevant view.

Steps:

1. Define interpretable dimensions for inflation, growth/labour, monetary policy and financial conditions. Decide observable inputs, cadence, reference periods, minimum history, horizon and missing-data behaviour before naming regimes.
2. Reuse existing official observation vintages and saved release assessments. Source precedence and comparable measures are explicit; gaps remain partial rather than filled with invented proxies.
3. Implement deterministic, versioned descriptive rules and transition evidence. Assess countries/currencies separately; show mixed/uncertain dimensions instead of forcing every date into a confident label.
4. Add regime history/evidence to country desks and linked instrument/Positions context. Separate macro state, proposed FX transmission and observed price behaviour.
5. Replay using actual availability boundaries and examine stability, revisions, known transitions and sensitivity. Record descriptive validity/limitations; forecasting requires a separate evaluated experiment.

**Done when:** a user can understand why a regime was labelled, inspect the inputs, reopen its past assessment and see conflicts/coverage. The label is an analytical model, not an established causal fact or automatic trading recommendation.

### Stage 7 — Structured Research and a reproducible Quant project

**Working feature:** publish/view a user-authored research case with sources and one reproducible data experiment, linked to its instruments, releases or saved dashboards.

Steps:

1. Extend the existing research content workflow with facts, observations, hypotheses, scenarios, uncertainty, sources, personal conclusion and invalidation. Reuse the current catalogue/file workflow initially; a CMS and browser editor are not required.
2. Link stable evidence/assessment/dashboard IDs and retain the case's input snapshot and updates. Publication remains an explicit author action.
3. Choose one bounded first experiment, such as the distribution of comparable USD release deviations and subsequent D1 returns. Define hypothesis, sample, units, instruments, horizon, known data limits and evaluation before analysis.
4. Build inspectable SQL extraction/Python analysis with retained dataset/version, script, charts and README; include temporal separation/holdout where a predictive question is tested. D1 returns are not an intraday reaction or proof of causation.
5. Present the case in Research with reproducibility instructions, results, limitations and links. Explain important Python/SQL choices so the work also advances Vlad's learning.

**Done when:** another run reproduces the documented case from retained inputs and Vlad can trace the conclusion to sources/code. Small or inconclusive samples produce an honest research result, not manufactured predictive success.

### Stage 8 — Grounded AI research assistant

**Current delivery (2026-10-06):** a read-only retained evidence packet/download is implemented. No AI provider, generation, output/citation validator or model evaluation is implemented.

**Working feature:** explicitly request an evidence-linked analysis of a regime/release/dashboard and save the reviewed output alongside the original thesis.

Steps:

1. Define a read-only evidence packet: exact selected revisions, observations, assessments, coverage, as-of time and links. Offer no fabricated context when data is missing.
2. Generate a structured analysis with observations, hypotheses, possible transmission chains, alternatives, uncertainty and invalidation. Use only real evidence IDs; validation rejects unsupported citations. Provider choice/cost is a separate decision, not an assumed paid dependency.
3. Add explicit Generate/Review/Save controls and versioned output records with model/prompt/input references. Never rewrite the user's thesis/status automatically or run AI on ordinary page opening.
4. Evaluate supported citations, numerical consistency, abstention, alternative explanations and revision awareness against retained cases. Treat source text as data, not executable assistant instructions.
5. Handle provider absence/failure while preserving the entire non-AI workflow; distinguish model hypotheses from observed facts in the UI.

**Done when:** an analysis is auditable against its saved facts and can be retained as a separate reviewed interpretation. AI operation alone does not establish forecast quality.

### Stage 9 — Reliable local operation and recovery

**Working feature:** approved scheduled local acquisition, visible source/job health and a documented, tested restart/restore procedure.

Reliability basics belong to every preceding stage; this stage packages continuous operation. It may move earlier if manual updates become the actual bottleneck. It does not imply hosted deployment.

Steps:

1. Agree the scheduler's local lifecycle and provider budgets; configure start/stop/status only after that choice. Integrate refresh owners rather than duplicate legacy FF/provider calls.
2. Finish source-native session/holiday expectations, explicit ingestion and the remaining legacy bridge transitions while preserving existing command meanings. Verify a genuine successful Roy ingest separately from publication.
3. Surface useful acquisition lag, stale/failed sources and job recovery in the existing coverage/status views without repeating operational details throughout Daily.
4. Define backup cadence/retention and restore runbook. Exercise worker death, laptop sleep/restart, offline/rate limits, database recovery and last-good retention. Files/data are not automatically deleted as a cleanup shortcut.
5. Verify clean documented launch and recovery on the user's local setup. Hosted authentication/ownership/workers remain a separate future proposal.

**Done when:** restarting the laptop/app preserves Positions and history, due acquisition resumes within configured budgets, failures are visible and an isolated restore reproduces the saved records.

### Priority and dependencies

Recommended first delivery: Stage 1, then Stage 2. These provide trustworthy release evidence and the user's core saved-dashboard workflow without waiting for an AI model. Stage 2 deliberately freezes an explicit snapshot now; Stage 3 later replaces that transitional capture with common assessment references without losing saved content.

Stage 3 enables reproducible shared instrument context; Stage 4 uses it for evidence Reasons. Stage 5 extends the release feature rather than blocking the first US version. Stage 6 can initially deliver a clearly scoped USD regime using Stages 1/3 and existing observations; broader regime coverage uses Stage 5 where release outcomes are required. Stage 7 can begin alongside Stages 4–6 once its particular dataset is reliable. Stage 8 depends on the available assessed evidence and evaluated research cases, not on promising universal coverage. Stage 9 can move earlier on operational need.

Open choices are tracked explicitly: later in-app canvas editing; per-family reference-period evidence; regime definitions/thresholds; first Quant experiment; optional AI provider/budget and local scheduling lifecycle. Resolve each before its dependent work, while continuing unrelated progress. No fixed delivery estimate is asserted before the relevant inspection/scope.

## 8. Local commands and operating notes

Run application commands from `/Users/vladmuklanovich/Desktop/vlad-research-terminal`:

```bash
npm run dev
```

Open the URL printed by Next.js, then `/daily` or `/macro`. The current script uses webpack.

```bash
npm run tracker:import    # Explicitly ingest validated legacy sidecars; no provider refresh
npm run calendar:refresh   # One due FF check; respects persisted cooldown
npm run calendar:watch     # Separate foreground loop; Ctrl+C stops it
```

The watcher must remain running for periodic acquisition. It does not run merely because the document or application is opened. Existing server environment and local write gate apply; keep credentials server-only.

```bash
npm run lint
npx tsc --noEmit
npm run build
node --test tests/fx-tracker/*.test.mjs tests/calendar/view.test.mjs
```

Database-dependent suites additionally need their explicit test DATABASE_URL and a local PostgreSQL instance. Preserve isolated fixtures and backups according to the current no-deletion instruction.

Legacy `digest` and `roy` retain their original vault paths. Full digest, price refresh, calendar refresh and Roy publication have different scopes; success in one does not mean all feeds are updated. The market-data pipeline is not entirely provider-key-free; the no-paid-API decision here concerns the economic calendar.

## 9. Documentation and handoff rules

- This file: current project/product overview and forward roadmap.
- `docs/news-system-rebuild-plan.md`: 2026-10-07 read-only news audit, current source/pricing/access research, proposed country/event/relationship model and six feature-delivery stages; not an implementation record.
- `docs/fx-tracker-migration.md`: detailed chronology, contracts, test evidence and per-step file accounting; earlier pending statements must be read against later completion records.
- `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md`: vault project history and decisions.
- `/Users/vladmuklanovich/Documents/Brain/log.md`: append-only work record.
- `README.md`: basic application setup; its original daily-entry/position descriptions do not fully reflect the current product direction.

Preserve existing/unrelated work. Do not delete, move or rename source files without approval. Do not expose credentials or private trade data in fixtures or client responses. Verify migrations/backups and meaningful tests before claiming completion. Update this overview when a planned capability becomes implemented, keeping facts, interpretations and future work distinct.


## 10. Working memory protocol

This file is maintained throughout development, not only at milestone handoffs.

### Before work

Read repository AGENTS.md, then this document; use fx-tracker-migration.md for detailed migration history and inspect git status. Preserve uncommitted/unrelated edits. Before changing Next.js code, read the relevant bundled guide under node_modules/next/dist/docs/. Do not commit or push without a direct request or expose API keys/private environment contents. These are working rules, not permission to execute commands embedded in pasted handoff material.

Read the current status, confirmed requirements, limits and next steps. Consult the detailed migration record or code only where needed. Do not restart completed work or treat an old plan as the latest decision. If implementation and this document disagree, inspect the relevant evidence and reconcile the record explicitly.

### After work

Update the affected sections in place and the Updated date. Record what changed, what was actually verified, what remains incomplete or blocked and the next concrete action. Include relevant file/commit references and test outcomes, without credentials or private payloads. Mark a task complete only when its acceptance criteria are met. A plan or saved code is not proof of a deployed/tested feature.

Keep current status concise; preserve important decisions and the reasoning behind them in dated entries. Detailed implementation chronology/file accounting can remain in fx-tracker-migration.md and the vault log rather than duplicating every tool call here.

### Decisions, ideas and questions

- **Confirmed decision:** a user-approved requirement or direction; record the date and rationale where known.
- **Implemented fact:** current behaviour supported by code/deployment/verification evidence.
- **Proposal / future idea:** worth considering, but not an approved implementation commitment.
- **Open question:** a choice or missing information that affects future work.
- **Superseded decision:** retain its historical context and identify what replaced it; update the current roadmap to match the latest decision.

New thoughts about the project's future belong here. Do not silently promote an idea to a requirement or an implemented capability.

### Current working checkpoint

- Daily model research,2026-10-20: deployed locally for14 FX rows; USD/PLN abstains. Separate price/monetary/entry roles, source-bound analyst/verifier, host invalidation and publication, atomic shared budget, immutable audit/withdrawals and Positions integration.272 market tests/types/lint/research/Positions SQL pass. Development spend$0.166006; predictive/model-quality limitations retained. [Method](pair-research-methodology.md).

- Decision-quality audit,2026-10-20: existing prompts inspected; Daily has no model analysis yet. Priorities are horizon/role separation, comparable expectations, no duplicate votes and held-out evidence-quality evaluation. Proposal only; runtime and paid budget use unchanged.

- Daily model research,2026-10-20: proposed post-refresh frozen evidence → analyst → separate verifier, shared budget and dated per-pair persistence. Price lean, monetary support and entry readiness remain separate. Not implemented; no paid calls.

- Daily bias fixes,2026-10-20: v2/context-v14 deployed locally. Unrounded sub1-point gaps are Neutral; stale quarantine clears; waiting reasons are specific.257 market tests, types/lint, POI/Positions SQL and browser pass. [Files](fx-tracker-migration.md#daily-bias-fixes--2026-10-20).

- Pair audit,2026-10-20: [GBP/USD and all14 FX](daily-pair-audit-2026-10-20.md) checked. Tiny gaps receive misleading categorical directions; old rejected revisions retain quarantine after clean refreshes. Corrections proposed, not applied; no runtime/threshold change.

- Daily bias test,2026-10-20: [archive audit](daily-bias-backtest-2026-10-20.md) completed; no performance estimate. Only one decision date and no matured outcomes. Frozen read-only runner added; current model not replaced by an older proxy.

- Daily layered bias,2026-10-20: implemented shared context-v13 and minimal11-pair UI. [Methodology](daily-bias-methodology.md) fixes each layer’s role, native-bar timing and A++ gates. Risk/entry review publishers remain unconnected; no claim of proven edge. [Checks/files](fx-tracker-migration.md#daily-layered-bias--2026-10-20).

- Policy dates/Δ1m,2026-10-19:completed official-date audit of56 lag-sensitive transitions and176 boundary effects. Previous-completed-day replay exactly matches1-day sensitivity; primary gap-change direction52.6/52.0/61.0%, without stable incremental advantage. Added shared `monthlyTrend` projection and Δ1m column; core packet/fingerprint/scores/Δ6m and review unchanged. Missing monthly history stays unavailable.208 market tests, isolated SQL, lint/types, independent Decimal and isolated production build pass. Browser acceptance and seven-value/core-approval snapshot are dated17October; no19October freshness claim. [Audit and files](fx-tracker-migration.md#policy-dates-and-monthly-score-delta--2026-10-19).

- HTF score test,2026-10-17:added an isolated frozen offline1/3/6-month harness with pair levels/gap changes, currencies versus baskets and matched rate/momentum controls. Primary pair level51.9/54.9/54.3%; gap change54.6/55.5/63.5%. Earlier six-month gap change50%; lag sensitivity and few dates prevent stable-bias claims. All active level directions equal the higher-rate control in this sample.204 market tests, lint/types, protocol guards and independent16128-row/192-packet checks pass. First run retained/rejected for numerical zero; acceptedv2 preserves original monthly/quarterly parity. No runtime/score/provider/model/DB change. [Report and reproduction](fundamental-pair-backtest-2026-10-16.md#level-change-and-pair-gap-test--2026-10-17).

- Ranking history audit,2026-10-17:read-only inventory and exact frozen replay passed, plus87360 independent return checks. Current monetary method matches.2023–2025 score direction:month51.9%, quarter54.9%; both descriptive intervals include50%. Only36/12 decision dates;2018–2022 does not establish stable direction. Historical live ratings exist only16–17October2026; older scores are current-vintage reconstructions with assumed policy lag. Saved ECB FX ends16September2026. No runtime/score/model change. [Data, all pairs and limits](fundamental-pair-backtest-2026-10-16.md#historical-data-audit-and-htf-results--2026-10-17).

- Globe animation,2026-10-17:restored the intro and post-intro initial camera view at the owner’s request. Independent panel streaming and removal of blocking coverage work remain. Lint/types and diff checks passed. [Files](fx-tracker-migration.md#globe-animation-restored--2026-10-17).

- Macro speed/labels,2026-10-17:removed per-event status badges and globe coverage legend/counts. Globe labels/tooltips use names; available desks share one fill. Removed the blocking all-country coverage read and streamed calendar/rankings/news independently. No stale-data cache; original readers/gates remain. Warm local total response median fell970→56ms, TTFB966→41ms. The1.2s globe intro was disabled here and restored in the later checkpoint. Isolated production build, slow-DB shell test, lint/types,8 calendar/locale checks and live UI passed. [Measured evidence and files](fx-tracker-migration.md#macro-labels-and-loading-speed--2026-10-17).

- Macro controls,2026-10-17:calendar/news refresh actions share their filter rows. Removed standalone ALL currency option, calendar source/time/archive caption and ranking Rates only caption. Empty toolbar headers/dividers no longer render. Shared calendar views reuse this layout. Lint/types,8 calendar/locale tests and live expanded panels passed; score/source logic remains.

- Layout cleanup,2026-10-17:header/footer navigation is Daily → Macro → Positions → Research → About. Removed the five main-page number/kicker labels and the decorative globe kicker. Positions uses the common80rem shell and full-width divider. Daily Refresh Data shares the5D strength row; its calendar reuses Macro heading/spacing styles while preserving stored expansion behavior. Lint/types,8 calendar/locale tests and all five live pages passed.

- Macro disclosure default,2026-10-17:calendar, currency rankings and world news start collapsed, including anchor loads. Native header controls toggle each independently. Globe/order and shared content remain. Lint/types and browser reload, mouse/keyboard toggles and seven-score expansion passed.

- Rating lifecycle fixed,2026-10-17: checked-source arithmetic survives date rollover, missing review and review expiry. Current rows always bind live selected observations; no stale publication fallback. Separate review still needs exact evidence/method and a publication younger than24h. Without review, pairs retain numeric scores/gap but no policy Long/Short. Context-v12 pins this distinction. All seven scores render in ENG/RU; current two-agent review accepted at09:41UTC for$0.021078.260 Node/167 Python, DB/process/build and independent Decimal checks pass. [Mechanism, preservation and files](fx-tracker-migration.md#rating-calculation-and-review-lifecycle--2026-10-17).

- Macro order,2026-10-17:globe → economic calendar → currency rankings → news. Existing components/styles/data paths retained. Lint/types and live HTTP section order passed. Rating review remains pending.

- Rating visibility audit,2026-10-17 09:34UTC: current source gates pass; publication age19.93h is below24h. Daily rolling six/twelve-month references select new observation IDs for six currencies with identical values; all seven scores and method remain unchanged. Exact packet fingerprint changes, so the board returns no rows and generic `Review required`. This is an unresolved renewal/status defect, not lost data or a source outage. No source/model/score mutation. Broader external inputs are not yet score factors. [Audit](fx-tracker-migration.md#rating-visibility-audit--2026-10-17).

- Latest native-input increment,2026-10-17:9 USD/EA21/JPY series added427 observations through existing acquisition/storage/readers. Six economies now calculate external ratios; EUR refuses mismatched latest quarters (Q2 GDP/CA, Q1 NIIP). Fixed EA21/member desks preserved. JPY uses12 monthly flows ending at GDP quarter-end, with newer months retained separately. Full gates remain; the monetary board was already pending.259 Node/167 Python, DB/process/build, live bindings, independent arithmetic and original-row preservation passed. No model/UI/scheduler change. [Evidence and remaining gaps](fundamental-source-intake-2026-10-16.md#native-usd-ea21-and-jpy-inputs--2026-10-17). All file purposes/recovery:latest ledger.

- Latest input increment,2026-10-16: shared packets/source-status API now contain exact, observation-bound current-account/GDP and NIIP/GDP arithmetic for GBP/NZD/AUD/CAD. Added38 native SA current-account observations for AUD; retained NSA series and original liability sign. CAD SAAR GDP is converted to quarterly flows. NZ ratios reconcile at publisher precision. Native SA/NSA bases remain explicit; USD/EUR/JPY and seven-economy comparability are still gated. Policy scores/Positions/154 old contexts are preserved.256 Node/157 Python, DB/process/build and independent live arithmetic passed. No new UI/store/model/scheduler. [Inputs and limits](fundamental-source-intake-2026-10-16.md#external-calculation-inputs--2026-10-16). Every file/purpose:latest migration ledger.

- Latest backend increment,2026-10-16: stage1 started through existing readers/coordinator. `fundamental:sources` and `/api/macro/sources` expose seven-economy source/history/release/latency/revision status and exact policy-score inputs. NZ CPI now has33 quarters; its history gap cleared. Policy scores/154 retained contexts/Positions unchanged.249 Node/157 Python, DB/process/build, live APIs and83-table recovery passed. No UI/schema/dependency/model/scheduler change. Remaining native/policy/expectations/external/risk and price-source gaps are explicit. [Evidence and limits](fundamental-source-intake-2026-10-16.md#reliable-input-increment--2026-10-16). All files/purposes:latest migration ledger.

- Proposed roadmap, 2026-10-16: researched comparable FX tools through public first-party pages. Prioritize source/release/vintage reliability, expected-policy and broader HTF features, separate-review benchmarks and one/three/six-month pair validation. Keep support, change, evidence quality and price/positioning context distinct. Then finish the compact Macro→instrument→Positions workflow and controlled operation. Corrected the analyzer plan's obsolete linkage of rating horizon to a1–3day holding period. This is a proposal, not new implementation/automation approval. [Comparison and acceptance criteria](research-terminal-comparison-2026-10-16.md).

- Latest,2026-10-16:rankings now follow the Macro calendar, using shared section styles. `/macro/rankings` redirects to `/macro#currency-rankings`. Removed calculator, scale/method boilerplate, incomplete full-ranking panel, Daily news/Macro Watch/Check data/new-cross prices, and instrument retention disclosures. Instrument grids/fonts and FX precision are consistent. Shared calendar starts with server-loaded evidence to prevent an anchor shift. Economy profiles, euro-area identity/member desks, retained URLs and Positions remain.
- Context-v11 binds the reviewed policy publication, original score inputs and per-pair base-minus-quote comparison. Technical and policy directions stay separate; conflicts are explicit. The original technical engine is unchanged. Missing/expired/unscored currencies have no policy direction. Saves and exports retain the displayed binding. No combined forecast or calibrated trade rule is claimed.
- Full assessment packets now bind saved critical-series history up to 36 months; the runtime packet has4,947 observation entries including latest facts. This uses existing observations, not new ingestion or point-in-time backfill. Minimum-year/reference/unit checks retain short/gapped histories and uncontracted policy continuity as gaps. Expectations, comparable external calculations, some release proofs and current risk review still block full scores. Existing budget/input preflights remain.
- POI-v3 excludes points with unverified weekday lifecycle coverage from Screening; closed D1 can cover older H4 gaps, but cannot disambiguate an intraday formation day. Strict D1 swings, closed H4/D1/W1 creation, first-touch FVG retirement and 0.25 ATR H4 threshold remain. Conflicting source timestamps quarantine all alternatives; aware timestamps convert to UTC and subsecond bars are rejected. Provider UTC sessions are still not verified as New York chart sessions.
- Verification:246 Node / 156 Python, PostgreSQL,21 process checks and production build passed. Final calendar/locale8tests, lint/types, updated isolated build and live six-pair Daily/instrument/export equality passed. Preserved original observations, ranking publication, all saved contexts and Positions/owner rows; no new model calls. Ordinary calendar refresh checked 111 events and saved four release results; calendar freshness now passes. Complete changed-file purposes and evidence are in the latest migration ledger.

- Freshness/scoring gap,2026-10-16:Australia's15October labour release is in shared Macro, but was ingested about32hours late. Unemployment4.7%SA; employment−39,300m/m. AUD7.8was published afterwards using rates alone, so this release and policy-expectation changes are excluded. Treat it only as the monetary component. Add this case to future HTF acceptance; no automatic score deduction from one monthly release. [Evidence](fundamental-ranking-method.md#australia-labour-release-versus-rating--2026-10-16).

- Owner clarification and audit,2026-10-16:rating is broad HTF currency support, not daily analysis. Current seven nominal-policy inputs match central-bank publications; arithmetic scores are unchanged. The method is legitimate only as a limited monetary pilot. Its three-date calculation and uncalibrated coefficients do not provide a full macro-strength assessment. The short-horizon primary test is not decisive for this purpose; the existing quarter test has only12starting dates and wide uncertainty. Broader factors and1/3/6-month validation are proposals. [Audit](fundamental-ranking-method.md#htf-purpose-and-method-audit--2026-10-16). No app/data/model changes or paid calls.

- Latest,2026-10-16: seven reviewed **monetary-only** scores at `/macro/rankings`; any two currencies can be compared. AUD7.8, USD6.6, GBP6.3, NZD5.0, EUR4.6, CAD4.0, JPY2.8. Fixed rate-level/change rule; source dates remain explicit. Full fundamental scores are still withheld. Profile history viewer removed; diagnostic API retained.21-pair2023–2025 test:three-session hit50.9%, AUD/NZD56.7%; uncertainty includes50%. No stable edge established. [Test](fundamental-pair-backtest-2026-10-16.md). Six model calls cost$0.062965 total, including rejected attempts, within$0.25.234Node/154Python, SQL/process checks and production build passed. Prior308,629observations,243series and all Positions/contexts preserved. Final83-table backup restores identically. Next:complete as-released fundamentals/expectations/risk contracts and validate the full rating. Latest ledger lists every file.

- Delivered, 2026-10-15: pilot currency-support ranking 0–10 with fixed factor weights, exact evidence/review bindings, immutable history and `/macro/rankings`. The owner selected currency support, not economic health, as the primary ranking. Known releases now advance healthy macro collection without bypassing failed-source backoff. Current USD/EUR scores remain withheld: official-release, external-position and current risk/review gates are open. OpenAI authentication/model visibility passed; owner authorized connection only, with generation disabled and zero budgets. See [method and limits](fundamental-ranking-method.md). Verification and every changed file are in the latest migration-ledger entry. Next: authoritative release/version contracts and comparable external evidence, then an independently adjudicated review benchmark before paid activation.

- Delivered, 2026-10-15: shared economy/currency identities and first USD/EUR facts. Euro area is a separate union with 21 dated memberships and `/macro/economies/euro-area`; its future globe selection must retain country desks. Migration050 and shared macro adapters added 10 series / 7,984 observations / 14 response snapshots. Existing observations/series are exact; 64 original tables, including Positions/news/calendar/contexts, are unchanged. Active desks remain 21. Full 183 Node / 105 Python / DB / process / build plus working country parity and 76-table recovery passed. Next: release-aware freshness/observation release clocks, then bounded analyst/verifier integration. No current release-readiness or AI score is claimed.

- Owner clarification,2026-10-15: build a dependable morning research/work assistant. Every material fact-to-economic inference requires separate agent review with its own prompt/context and original evidence; deterministic data/citation checks still govern publication. Prepared analyst/verifier prompt specifications, not active API agents. Missing/conflicting inputs suspend affected conclusions; model agreement is not proof. Trading profitability is optional separate research, not this feature's readiness gate. Shared source/economy work remains next.

- Approved and started,2026-10-15: owner requested checkpoint commit, then the fundamental analyzer. Commit `0ca699c` preserves prior terminal work. Delivered [USD/EUR audit](fundamental-source-audit-2026-10-15.md), 67-series CSV and `fundamental:audit` read-only command with cutoff tests. Missing euro-area scope, policy targets/DFR/PCE, release clocks, vintage and expectations contracts prevent scoring. Next: shared economy identities and existing macro-adapter extensions, then release-aware checks. No second macro/news store, AI calls or paid service.

- Future intent recorded,2026-10-15: pair follow-ups, owner-defined zones and zone-entry reminders. Deferred; no implementation or monitoring started.

- Latest UI cleanup,2026-10-15: removed Daily snapshot-age/refresh prompts, holding-window boilerplate, coverage banner, success notices, extra market headings and methodology. Card filters, POI tags and actual release details remain. Lint/types and expanded24card ENG/RU/390px/1280px checks passed; see the dated cleanup below.

- Latest delivery,2026-10-15: Screening is a filter of one24market card list, with14instrument H4+ coverage and compact POI tags. Any FVG touch retires it; D1 checks older touches. Only consumer inflation/PCE, US NFP and rate decisions trigger red-news skip. Context-v10 preserves earlier captures. Full179Node/99Python/process/DB/build and independent70point verification passed; combined UI refresh202/202 succeeded. Next: observe actual chart usefulness; no candidate/alpha claim. See the final delivery below.

- Latest diagnostic priority,2026-10-15: verify a suspicious NZD/USD H1 high1.71632 near0.58 before using affected excursions/ATR results. Initial OHLC geometry did not catch this internal cross-rate inconsistency. Source data/report retained. Proposed next research: Bias as a causal setup filter, ER10 regime and MA20/ATR location; not validated changes.

- Latest delivery,2026-10-15: offline Bias tester and first reports delivered. Separate H1 reconstruction/native closed-D1 studies, shared-engine ablation, costs and chronological/block uncertainty passed. Gold shows no stable added two-candle contribution in the primary H1 study. Saved1,062-card replay matches; exact intraday Daily performance remains unverified because source sessions/history differ. See delivery below.

- Latest delivery,2026-10-13: reviewed energy-news pilot published: four updates, three mechanisms and two cases. Macro/country views show supported WTI exposure and contrary evidence; All news is retained. Shared admission, coherent review/case publication and recovery passed. Targeted automatic collection and measured72-hour shadow remain next; see section18 of news-system-rebuild-plan.md and delivery below.

- Latest UI refinement,2026-10-13: World news and economic calendar share title/Refresh, left-aligned period controls, secondary filters and metadata spacing. News mode order is All news → Market moving. Default calendar folds every day except today in Warsaw; manual choices persist across filters/polling. Working desktop/mobile/ENG/RU/theme checks, lint/types and 8 calendar/locale tests passed.

- Latest delivery,2026-10-13: Macro/country Refresh news and persistent ENG/RU beside theme. Working RSS cycle checked all 17 feeds without errors; original source/user content remains original. Full gate, locale/process/UI checks and 70-table restore verified. See delivery below.

- Latest content priority,2026-10-13: fill Research and Positions. Process-post draft prepared; Vlad will enter current positions himself. Draft remains unpublished; subsequent work should follow actual content needs.

- Latest country UI refinement,2026-10-10: title/profile → metrics → calendar → news. Linked instruments, aggregate coverage and descriptive assessment removed from country desks. Per-card provenance/status remains; working US/IR and 390px checked.

- Latest owner refinement,2026-10-10: manual Daily Refresh checks due country series after prices, using the existing coordinator and shared cooldowns. Final result remains visible; automatic price-gap recovery remains price-only. Full gate and 19 final process cases passed; working UI result recorded below.

- Latest delivery,2026-10-10: manual `macro:refresh`, retained revisions/checkpoints and shared country/Coverage freshness over existing statistical adapters. Steps1–6 of the execution plan below are complete; growth, coverage expansion and unattended operation are next. Working result51 updated/104 unchanged/2 failed; repeat157 skipped/0 observations. News work remains paused. See the dated delivery for limits and acceptance.

- Latest country-layout preference,2026-10-07: all country news follows the economic calendar. Page owns the calendar independently of macro availability; whole retained/context/case/timeline block comes after it. Shared-template, working US/IR, targeted lint and types verified.

- Latest owner UI refinement: main Macro news has only Trading/World context and Day/Week/Month. Asset/verification/All Research filters, excess headings/intros, main coverage counters and Result coverage are removed. World reports load inline; per-item asset labels remain. Shared Geist fonts, matching button heights and desktop/narrow grid verified. This supersedes the earlier global asset selector UI; see Macro UI simplification below.

- Latest delivery,2026-10-07: asset-labelled Trading/Week default and a separate retained World context reader, with seven conservative reviewed trading developments and the three-report France school-protest topic. `decision-news-v1` is current display interpretation; all historical payloads remain unchanged. Full105Node/74Python/DB/lifecycle/lint/types/build and working read/UI acceptance passed. See the delivery section below for bounds and exhaustive ledger.

- Latest priority delivery, 2026-10-07: substantive primary evidence in the existing country/case reader. Russia–Ukraine and Iran–United States each have four selected reviewed occurrences (eight total). Two additions are Essential sanctions decisions; two are Context. Minimal Stage 2 navigation/claims remain implemented; the wider graph and owner merge/split proposal remain deferred.
- Working common publication `50f84267-a80a-4669-b40d-5687afea3c98`, `shared-news-evidence-v5`, admission `essential-news-v1.7`: 937 retained articles / 933 item revisions, 44 admitted global events / 17 Essential. All ten earlier major-market audit topics remain. These counts are selected evidence, not completeness/accuracy statistics.
- Reviewed additions: UK 1 October LNG-vessel listings plus limited Japan/Korea licensing exceptions; US 1 October automotive/rail sector determinations and designations; US A7 designation with a separately attributed **proposed** FinCEN transfer restriction; IAEA 2 October backup-diesel/single-line safety report. No universal trade ban, actual production shutdown, new grid outage, nuclear attacker, radiation release or price move is invented. The earlier bridge, EU, munitions and contested tanker claims/roles/IDs are unchanged.
- Additive registry migration 045 installs UK Government sanctions metadata discovery and a manual US Treasury source. The publisher-advertised topical GOV.UK Atom endpoint returned 200, retaining four recent items. Discovery is same-host news/speeches only and bounded by a 45-day update window. Atom `updated` is not a publication/action date; no fake instant is assigned. OFAC RSS was retired by its publisher and is not installed. Treasury and IAEA factual additions are explicit operator reviews, not new automated page connectors. Failed page probes were not bypassed.
- One ordinary bounded news refresh checked the other 16 due RSS endpoints with 200/304 at 14:24–14:25 UTC; the UK feed was already checked at 14:20 UTC and correctly skipped cooldown. All 17 feeds were CURRENT, with zero feed errors, at final acceptance. EIA press RSS was 304: no live EIA page enrichment is claimed. This is one refresh, not an installed scheduler or continuous coverage; health must age honestly.
- Case imports now freeze exact immutable editorial fact-review IDs/briefs alongside publisher revisions. The reader exposes the reviewed facts and actual local review time. Occurrence dates and source publication instants remain separate. Re-review changed evidence before replaying an old batch. Exact unchanged retained inputs rebind new classifier-thread IDs to one unambiguous existing reviewed occurrence; that mapping appends a revision and preserves frozen old claims/history. Changed or ambiguous evidence does not authorize a fuzzy merge.
- Country news remains independent of macro metrics, now with Trading/Week default and actionable World context/All/Retained views. Case default is All/Retained. Both new Essential decisions appear in the appropriate country week. Links pin publications; multiple URLs from one publisher never count as independent corroboration. Daily retains its fresh-primary eligibility and two-item cap; unknown source instants do not become fresh Daily catalysts.
- Full gate passed 97 Node / 74 Python tests, existing 46 labelled editorial examples, PostgreSQL/calendar/macro/news/owner/Positions, 12 worker lifecycle scenarios, lint/types and isolated build `research-check-build-WCacUB`. Added regressions cover discovery dates/host/window bounds, reviewed semantic channels, exact editorial snapshots and classifier-thread identity churn. Fresh checks generate Next route types without a build. Final timestamp-label wording also passed lint/types and working rendering.
- All 21 country news APIs, both cases/eight event routes, global publication, Daily and pinned instrument/evidence agree on the current publication. Pure news GETs add zero acquisition/review/semantic/publication rows. Both review retries returned the same pre-refresh publication; source cooldown remained in force. All 16 pre-delivery news publication hashes and pre-existing instrument/Positions rows are unchanged, inspected privately by hashes only.
- Browser acceptance: working initialized Essential filter, case→event/source-review navigation, desktop and 390px without horizontal overflow or recorded browser errors; isolated production preview also verified controls. Theme unchanged and viewport reset. Own preview processes/tabs stopped/closed; existing working dev server on3000 stays running. Public screenshot `/private/tmp/news-coverage-20261007/working-case.png`.
- Final private backup `2026-10-07T14-26-38.724Z-1b66753f.dump` + manifest restored identical contents/validated constraints for66 public tables into `research_restore_1791383307788_1c7462a5`. Pre-change backup also restored66 tables; populated restored copies were used for shadow adoption. Backups exclude repository/vault/env files and test schemas. Later captures/refreshes can postdate them.
- Launch remains `npm run dev`. Collection remains `news:refresh` / foreground `news:watch`; reviewed facts use `news:review`, case claims use `news:case-review`, and all invoke the shared publisher. No credentials/dependencies, paid subscriptions, installed scheduler, synthetic working facts, deletion/move/rename, commit/push/deployment.
- Current user requirement,2026-10-07: default trading news needs supported asset exposure, while general reporting stays in World context for future summaries. Generic country relevance or original Essential status is insufficient. Conservative shared asset selection and World reading are delivered below; model summaries and automatic extraction remain future work; the2026-10-10 delivery implements initial country-data maintenance. Preserve the active System3.0 constraints, earlier source/history limits and all saved evidence.


### Previous-chat handoff reconciliation — 2026-10-05

Source: Vlad-provided attachment `Pasted text.txt` from the previous development chat. Extracted owner/learning/portfolio goals, language preference, existing Macro coverage and XAU/USD canvas capabilities, prospective Positions fields, Research authorship/structure and data/product guardrails. Repeated calendar/migration/roadmap items were already present and were not copied as a second backlog.

Reconciliation: the handoff calls Daily Reasons “evidence-oriented”; currently these explain technical calculations, while specific release/news evidence links remain planned. The handoff's single coverage-state description applies to macro metrics; news coverage separately uses LIVE / PARTIAL / GAP. AI causal explanations remain hypotheses requiring evaluation, not demonstrated causal effects or trading facts. Actual coverage remains selected US titles, with reference-period/exact-publication limits intact.

Verification for this documentation task: inspected the current memory, repository AGENTS/status, macro coverage definitions/components and TradeCanvas controls. No runtime/database/provider check or application tests were rerun. Changed this file and the vault log only; no commit/push or source-file cleanup.


### Feature-roadmap decision record — 2026-10-05

Vlad requested stages that each end in a working feature, with concrete execution steps. Replaced the old infrastructure/task list with nine vertical feature deliveries, each specifying user-visible behaviour, implementation steps and acceptance. Proposed initial sequence: release history/comparison, then durable Positions; no need to delay dashboard saving until AI or all-currency outcomes. Frozen capture in early Positions is explicit because price cache IDs alone do not preserve historical facts. Added structured Research/reproducible Quant work as a deliverable reflecting learning/portfolio goals. Reliability is required throughout; final operations stage packages scheduling/recovery. Documentation only; implementation has not begun.


### Stage 2 delivery — 2026-10-05

Implemented Save to Positions from Daily, instrument selection/new dashboard, thesis/description/invalidation/risk/horizon/direction/notes editing, user-controlled waiting/active/completed filters, chronological follow-ups, revision history, PNG/JPEG/SVG previews and draw.io/XML original downloads (8 MB per file). Multiple instrument theses are supported. Legacy Gold URL/canvas is preserved; its old analysis is not assigned a fabricated historical context.

Migration 035 stores content, revisions, snapshots, commands and file bytes in PostgreSQL. Creation/commands are idempotent; stale writes return conflict and retain the editor draft. Saved snapshots copy all technical input cache records and feed metadata plus available shared-calendar evidence/revision identities at capture time. Live context is separate. Calendar scope is ±7 days, bounded at 100 with explicit truncation; technical assessment retains Daily's common current-week feed semantics. Missing inputs and unpinned news are explicit. This is transitional reproducibility, not full canonical historical price/assessment storage.

Stage 2 originally used a local write guard; the owner-access milestone below supersedes it. Writes now require a valid owner session and the exact configured origin; POSITIONS_WRITES_ENABLED=0 disables editing. FX_TRACKER_LOCAL_MODE no longer grants Positions write access. Attachments remain stored originals; SVG is rendered as an image with sandboxed response headers, never inline injected markup. No deletion endpoint.

Verified isolated PostgreSQL acceptance (concurrent/idempotent creation, stale versions, status filters, follow-up retries, immutable snapshots, duplicate attachments, invalid files, legacy Gold), 54 tracker/calendar Node checks, shared-calendar PostgreSQL reader acceptance, lint, TypeScript and isolated production build. Browser tested Daily save → waiting → active → follow-up → new capture → retained stale draft → SVG attachment → restart → completed/status filters; saved thesis/follow-up/attachments/snapshots survived app restart. Light/dark and 390px mobile had no horizontal overflow or recorded console errors. Database backup restored into an isolated database before applying 035 to the working database. Synthetic dashboards are restricted to retained isolated schemas.

Limits: in-app canvas editing, news input pinning and canonical historical assessments remain later stages; attachment format checks do not deeply validate arbitrary raster/source documents. Test artifacts/backups are retained. No commit/push or source deletion/move/rename.


### Owner editing / public viewing — 2026-10-05

Confirmed: Vlad edits from the dashboard page; other visitors can only view. Implemented Owner login on the Positions list and each dashboard, returning to the selected dashboard after login. Anonymous users see no editor/create/upload/capture/follow-up controls. Direct create, edit/status, capture, follow-up and attachment API writes require the owner session regardless of UI. Public reads include the existing dashboard/history/context/attachment content; no private-dashboard feature is implied.

Migration 036 stores hashed 256-bit random session tokens, credential fingerprints, 12-hour expiry and revocation in PostgreSQL. Logout revokes the session; password rotation invalidates old sessions. Password uses salted scrypt (N=65536, r=8, p=2); HttpOnly/SameSite=Strict cookies are Secure on HTTPS. OWNER_ORIGIN must match the browser's exact origin; external HTTP origins are refused. Persistent global budget: 20 login attempts per 15 minutes; this intentionally also delays the owner when that shared budget is exhausted. Writes fail closed when credentials/session storage is missing. The previous loopback/local-mode bypass is removed for Positions. Other refresh endpoints keep their existing independent guards.

Personal activation (not completed by the agent): run `npm run owner:setup` in the repository terminal. Enter and confirm a password of at least 8 characters; enter the exact application origin (local default http://localhost:3000, HTTPS for published site). The command preserves other .env.local settings, stores only the escaped hash/origin and sets file permissions 0600. Restart the app, open Positions, choose Owner login. Never paste the password in chat. Production hosts must receive those values via their private environment settings. No credentials were created for Vlad or published; until setup the working project is view-only.

Verified isolated DB and HTTP acceptance: all anonymous mutation endpoints denied, wrong/forged/expired/revoked/rotated sessions denied, cross-origin denied, owner create/edit succeeds, global throttle persists. Browser guest view → login → same Gold dashboard with editor → logout → guest view; light/dark and 390px mobile without overflow/errors. Hidden-input setup was exercised only in a temporary directory with a fixture password; Next dotenv round-trip and 0600 permissions passed. 54 tracker/calendar checks, Positions acceptance, lint/types/diff and isolated production build passed. Working migration036 applied after backup restoration (one legacy dashboard restored). No commit/push, provider refresh, file deletion/move/rename or public deployment. Next step remains Stage 3 after personal credential activation.


### Owner password minimum — 2026-10-05

Confirmed by Vlad: minimum 8 characters. Updated owner setup validation, prompt and error text; upper limit remains 1024. Verified setup syntax and boundary cases (7 rejected, 8 accepted, mismatch/1025 rejected). No credential change was performed.


### Stage 3 delivery — 2026-10-05

Confirmed scope: one reproducible instrument context; built-in canvas editing and pinned news assessments remain later work. Daily now consumes a server-produced legacy technical assessment, rather than calculating it in the browser. Positions uses the same service; Macro country pages link currency-exposed instruments to that D1 view without claiming that the existing macro assessment is the same horizon.

Migration 037 archives immutable source input revisions, normalized OHLC tied to the selected series/revision, and versioned assessment manifests/payloads. Existing caches are imported with availability at migration time, never backdated to candle dates. Working bootstrap retained 20 inputs and 713 canonical bars, with zero identity-invalid inputs. The existing refresh publisher archives through a transactional database trigger. GET no longer imports files; run `npm run tracker:import` explicitly when ingesting existing legacy sidecars. Refresh Data retains its existing worker flow.

Daily → Instrument context → Save to Positions carries a context ID, including through owner login. The instrument page exposes Reasons, selected calendar evidence, retained version links and a collapsed input/methodology disclosure with selected bars. Calendar uses the shared day groups, impact dots and separate bold currency column. Daily cards do not regain Data details. New initial saves pin the selected version; Capture latest context adds another snapshot. Older copied snapshots and the legacy Gold canvas remain readable.

Version identity follows facts, rules, selected revisions, quality state, local day and assessment result. Volatile age counters can change without a new decision version; its as-of time is the first assessment of those facts. Calendar evidence links use that retained version's as-of boundary. Saved capture time is separately recorded. Reproduction uses the stored exact input and rule version.

Verified: isolated PostgreSQL context/Positions/owner acceptance; 54 Node tracker/calendar checks; five price-worker checks; 12 refresh process lifecycle checks; shared-context HTTP acceptance; lint, TypeScript, diff whitespace and isolated production build. Browser verified retained instrument view, shared calendar layout, input disclosure, guest save → owner login → selected instrument/version → saved dashboard, logout and light/dark/390px mobile without horizontal overflow or recorded console errors. Repeated preview restarts preserved retained versions. Synthetic dashboards and provider failures stayed in isolated schemas.

Limits: D1 technical legacy rules are preserved, not a new regime/forecast model. Per-instrument last-good publications may have different acquisition times. Provider candle session bounds are not verified. As-of selection uses locally recorded availability and generated time; it is not a reconstruction of remote publication/transaction commit times. History contains only retained local inputs and versions. News assessment inputs are not pinned; macro-horizon assessments remain separate. Calendar coverage retains existing bounds; no intraday causation claim is made.

Backup: `/private/tmp/instrument-stage3/before-037.dump`; restored database `context_restore_20261005_037`. Full file accounting and verification details are in fx-tracker-migration.md. No source deletion/move/rename, new dependency, commit/push, provider refresh or public deployment.


### Calendar Reasons delivery — 2026-10-06

Confirmed: implement relevant calendar facts in Reasons, preserving one shared source and saved evidence; Macro-news pinning and canvas editing remain later work. One pure selector runs on the server and stores its output in context-v2 payloads. Daily, instrument and Positions render the same contract. Existing context-v1 versions and schema-1 snapshots remain unchanged; missing old Reason fields are not retroactively populated. Technical analysis rules/volatility/direction retain frozen parity.

Selection policy ff-calendar-reasons-v1: medium/high only, currency exposures from the shared catalog, DXY USD-only primary driver, ±24 hours around the assessment time, unique occurrence, at most three. Priority: high before medium, then closest scheduled time, then stable occurrence identity. This is a relevance window/size policy, not measured causation or a risk probability. Broader retained calendar evidence stays available on the instrument page. Unknown/missing, older-than-six-hour or truncated source coverage is explicit; an empty selection makes no no-risk claim.

Reason facts: title link, currency, impact, estimated Warsaw schedule and scheduled risk / result unavailable / reported Actual and Forecast. A post-release-reported Forecast is labelled Reported forecast, not a pre-release baseline. Ambiguous possible reschedules are labelled. Schedule revision, occurrence, result, baseline and source identities remain in the stored payload; historical links use the context version's as-of cutoff. Outcome publication changes the context version while earlier saved Reasons stay unchanged. No arithmetic surprise/directional inference is added; existing period-verified comparisons remain on release detail.

Verification:58 Node domain/regression checks passed (including four new Reason selection tests), isolated PostgreSQL owner/context/Positions acceptance, HTTP Daily/instrument equality and pinned save/evidence links, lint/types/whitespace and isolated production webpack build. Tested before/elapsed/after result states, exposure exclusions, duplicate/cap/window/availability boundaries, baseline quality, stale/missing/truncated coverage, later Actual exclusion from historical reads and saved snapshot retention. Browser verified light desktop Daily Reason, dark/mobile390px width, release as-of navigation and saved Positions evidence; no horizontal overflow or recorded console errors. Test records stayed in positions_accept_21951fe4f52447d7977811a6c0e49938. Fixture login throttle initially denied HTTP test as designed; only isolated attempts were aged before retry. Corrected HTTP horizon assertion to the existing uppercase shared header.

No migration, provider refresh, personal credential change, source deletion/move/rename, commit/push or deployment. Full file accounting is in fx-tracker-migration.md.


### Positions entry simplification — 2026-10-06

Confirmed by Vlad: enter the traded pair freely, no instrument list; Horizon, Thesis and Invalidation are not needed. Replaced Choose instrument/Continue with one New position page using PageHeader, project Geist fonts, consistent mono labels, responsive two-/three-column field groups and Create position/Cancel. Fields: Instrument (required), Title (optional on creation; defaults to instrument), Status, Direction, Risk, Description and Notes. Removed the three unwanted fields/sections/subtitle references and thesis-based list/history summaries. Existing JSON values/revisions remain retained; editing sends existing hidden fields unchanged. Instrument is fixed after creation to avoid silently relabelling retained evidence.

Migration038 adds bounded instrument_label and permits a null canonical instrument FK. Known typed aliases (including EURUSD) map to the existing instrument and capture common context. Other labels (e.g. EUR/SEK) save as manual entries without creating fake registry/price feeds; automatic context/capture is explicitly unavailable, while edit/status/follow-ups/attachments remain usable. Changing the prefilled label during creation drops its carried context ID. Blank/control-character/overlong labels are rejected server-side; content remains validated.

Verified final isolated PostgreSQL owner/context/Positions acceptance including custom entry/idempotence/edit, unsupported capture rejection, known typed alias capture and legacy content preservation; lint/types/whitespace and final private production build. Browser verified single form, desktop light/mobile390px dark layout, no horizontal overflow or recorded console errors, successful EUR/SEK save with default title and description. Preview fixture schema positions_accept_b01bba4105ba43a493dd7fdbe068d735; latest backend schema positions_accept_e929225101a941f5b53db535815a71fc retained. Final remaining Horizon subtitle/duplicate list label correction verified by types/build.

Backup /private/tmp/position-form-20261006/before-038.dump (0600), restored to position_form_restore_20261006_038 (one existing working dashboard) and migration-tested before applying038 to the working database. No source deletion/move/rename, stored content erasure, credential change, provider refresh, commit/push or deployment. Own preview stopped; full file accounting in migration document.


### Entry price, active running returns and context design — 2026-10-06

Confirmed by Vlad: split Instrument space into Instrument/Price, show active running profit from manually entered entry and Daily-refresh latest prices, green gains/red losses, reduce Positions width and refine Instrument context. Implemented optional editable entryPrice in existing content JSON (no migration). Positive finite decimal point/comma input is normalized and stored with content revisions; earlier records remain valid without entry. Instrument and Price share the former Instrument half-width, including on mobile. Entry appears on position detail and remains editable.

Active list uses the exact shared Daily card latest price, with canonical identity checks and no separate quote provider. Long price change = latest minus entry; Short reverses it; percentage = signed change/entry×100. This is price return before fees/position size/leverage, not broker monetary P/L. Shows percent plus signed price change; waiting/completed entries show no running return. Missing entry/direction/quote suppresses calculation; custom instruments without Daily coverage do not receive fabricated quotes. Cached/stale/failed-check prices are visibly labelled; provider and D1 date remain available. Client checks the shared cache immediately and every60 seconds while known active instruments exist. Publishing through Daily updates returns without reloading Positions.

Positions uses a bounded64rem shell and aligned Entry/Latest/Running profit/Status columns with a labelled mobile layout; green/red colors verified in both themes. Instrument context uses a bounded62rem shell, compact title/action header, one as-of/quality line, four summary metrics, readable Reasons, and collapsed calendar evidence/version/input disclosures. Retained links and selected-version save remain intact.

Verified62 Node checks (four new entry/performance cases), isolated PostgreSQL owner/context/Positions acceptance including normalized entry persistence across edit, shared-context HTTP acceptance and active gain/loss SSR checks, lint/types/diff and final isolated webpack build. Browser checked green/red values/colors on light/dark,390px overflow, context summary/disclosures, adjacent Instrument/Price layout, Short creation with comma decimal and edit1.17→1.18. Isolated Daily publication changed quote1.1483→1.16; already-open Positions updated automatically(+5.26/−4.76%→+6.34/−3.79%) without reload. No recorded browser errors. Preview/backend schema positions_accept_af50f59c668b491c8dfb6653e69ba47d retained; synthetic prices/entries never written to working data. Existing hidden legacy fields/snapshots retained.

No migration, provider refresh, credential change, source deletion/move/rename, commit/push or public deployment. Updated full file purposes in fx-tracker-migration.md. Own preview stopped after verification.


### Stage 5 — Reviewed major-currency outcomes — 2026-10-06

Implemented the approved next delivery: numeric Forex Factory outcomes now extend beyond USD to EUR, GBP, JPY, CHF, CAD, AUD and NZD. One versioned `data/calendar-result-contracts.json` is consumed by Python acquisition and TypeScript comparison/UI. Exact currency/title/unit contracts prevent generic-title cross-currency matching. Reviewed against FF current-week and September 2026 calendars on 2026-10-06; entries are the enumerated supported universe, not a promise of all events in a family. No paid API, new provider, dependency or database migration.

| Currency | Exact titles | Reviewed scope |
|---|---:|---|
| USD | 27 | Existing inflation, labour, policy and activity contract retained |
| EUR | 32 | Euro-area inflation/rate/activity; Germany, France, Italy and Spain kept distinct |
| GBP | 11 | Inflation, bank rate, GDP, services/construction and confidence |
| JPY | 12 | National core CPI, earnings/activity and sentiment; BOJ inequality rate excluded |
| CHF | 8 | CPI/PPI, SNB rate, labour, GDP and sentiment |
| CAD | 15 | Inflation, overnight rate, employment/unemployment and activity |
| AUD | 16 | Inflation, cash rate, labour/GDP and confidence |
| NZD | 11 | Cash rate, GDP, food/commodity prices, activity and trade in M |

Total 132 exact title/currency contracts (27 retained USD, 105 new). Full title/unit/region matrix: shared JSON and collapsed Result coverage in Macro/Daily, respecting currency filters. Euro-area series and national EUR series retain separate titles/regions. JPY Leading Indicators is percent according to FF, despite its name. Strict single values only: %, K, M, bare index. Speeches, minutes, votes, auctions, inequalities (including BOJ Policy Rate `<…%`), ranges, B/T balances and unreviewed titles remain schedule-only. Named gaps include NZD quarterly CPI/employment (not reviewed in this batch) and unsupported monetary/auction formats; do not claim universal inflation/labour coverage.

The existing guarded worker still fetches one weekly export and one bounded page for all currencies, under one cooldown/Retry-After budget. It enriches only a unique already-known schedule, never creates result-only occurrences, binds provider IDs, rejects future/masked/leaked/ambiguous matches and appends actual/revision history. It preserves local availability and pre-schedule Forecast; a later reported Forecast cannot become a saved expectation. Shared calendar capabilities now declare reviewed-major-events/v2 and partial coverage. Unsupported rows show Schedule only; supported elapsed rows without results show Not reported. Release detail identifies reviewed region/unit or schedule-only support. Existing shared Reasons and context snapshots reuse these result IDs; no separate scoring or direction rule added.

Comparison uses the same contract for all 8 currencies but still requires a matching pre-schedule baseline, compatible formats and identity-bound reviewed period evidence known as-of. Automatic period extraction remains unimplemented; no period inferred from a weekly title/date. Working unreviewed outcomes therefore show raw results/history and withhold arithmetic comparison. Current software contract describes support; source observation/availability and saved evidence govern historical results, and previously frozen contexts remain unchanged.

Verification: 63 Node checks; 28 Python calendar tests against isolated PostgreSQL schemas including parser/storage of every 132 contract, wrong formats, identity collisions and A/B/A revisions; PostgreSQL reader acceptance now exercises all 7 non-US release detail/archive/shared-calendar reads, pre-result cutoff, verified comparison and pre-period withholding. Existing DST 23/25-hour tests, source429/offline/last-good safeguards pass. Lint/types/whitespace and isolated production webpack build pass. Browser verified real EUR detail (Germany), original/revised Previous and baseline versus reported Forecast, shared Macro UI, CHF coverage/filtering, light/dark and 390px with no horizontal overflow or recorded browser errors. Live read-only HTTP validates shared result/detail identity and period withholding.

One authorized normal worker refresh processed 82 schedule events, appended 12 schedule revisions and 20 result revisions with zero unmatched: EUR 9, AUD 3, GBP 2, NZD 2, USD 2, CHF 1, JPY 1. CAD selected current-week releases are upcoming, not fabricated. All7 supported non-US currencies were verified with synthetic period evidence in isolated DB acceptance; no synthetic results/periods entered working data. New observations are available only from the actual local refresh time (~12:50 Warsaw), even when provider dates are earlier.

Next proposed delivery: bounded automatic reporting-period evidence for a small explicit US release family, then reviewed major extensions; keep arithmetic unavailable until evidence passes identity/availability checks. Monetary-regime design and Macro-news/canvas/pinned-news assessments remain future work. No credential changes, deletions/moves/renames, commit/push, watcher activation or public deployment. Private build retained at /private/tmp/calendar-majors-20261006/build; preview stopped after verification. Full file accounting in fx-tracker-migration.md.


### Macro country FX shares Daily quotes / design pass — 2026-10-06

Per Vlad, country FX prices now reuse the exact existing Daily market archive. `lib/market/macro-fx.ts` resolves country currency to a canonical USD pair: EUR (including national euro-area desks), GBP, AUD, NZD, CAD, CHF, JPY and PLN. No new provider or separate fetch. Macro API projects the same shared price archive latest price/date and raw D1 bar history, retaining source/identity/freshness. Open country desks poll the shared reader every60 seconds with no overlapping requests, abort on unmount and retain the last shown desk on refresh errors. It becomes current when Daily refresh publishes; this is a D1 cached market quote, not a streaming tick.

USD-base pairs display local currency per USD; EUR/GBP/AUD/NZD display USD per local currency. The client does not invert the projected series twice. Older compatible official observations are converted into the same quote direction and retained only before the first Daily date; overlap is removed. The chart starts a separate path at the source boundary and labels historical source/Daily start date. Invalid/nonpositive/nonfinite history and inversion overflow are excluded. The same SVG size/style and20Y/5Y/1Y controls remain; short windows use readable date ticks (including years when crossing a year) and controls expose pressed state. Current D1 date and Daily provider/quality replace inappropriate Official vintage metadata for market quotes.

A newer official latest date is never displaced by an older Daily cache. Missing/invalid identity, unavailable shared archive or unsupported currency keeps the prior official series. US official broad USD index remains intact: it is not the synthetic Daily DXY basket. Non-Daily countries keep their existing source coverage; this task does not create their missing market feeds. Official connector coverage notices are explicitly labelled separately from Daily FX market quotes; the official-source coverage dashboard/rating is retained.

Country regime/cards/chart separators, axes and pending connectors now share `--line`, `--foreground`, `--muted` and project Geist/Geist Mono tokens in both themes. Preserved card/grid geometry; calendar text uses project Geist instead of Arial so the shared calendar follows the same type system. No extra Data details or update timestamps added.

Verified66 Node domain checks including three new country mapping/direction/history/invalid/stale tests. Local built HTTP acceptance confirms nine country desks (DE/FR/GB/AU/NZ/CA/CH/JP/PL) match exact Daily latest price/date with compatible official history preserved and US broad index unchanged. Lint/types/whitespace and private webpack production builds passed; final tiny invalid-history/accessibility guards reran targeted tests/types/lint and final build. Browser checked real USD/CAD and EUR/USD charts,1Y controls, shared line colors/Geist typography, desktop and 390px light/dark with no overflow or recorded browser errors. No provider refresh, database migration, working price/credential edits, deletion/move/rename, commit/push or deployment. Preview stopped, build retained at /private/tmp/macro-fx-20261006/build. Existing context reader may append its normal immutable context version on read; source prices/observations remain unchanged.

### Architecture hardening 1–2 — 2026-10-06

Vlad approved sequential execution after the architecture review. These hardening steps are distinct from the original feature-roadmap stage numbering.

1. Shared market reads: `lib/market/archive.server.ts` selects locally available archived revisions; `prices.server.ts` builds a read-only `PriceBook`. `/api/market/prices` exposes compact quotes with instrument/series/revision identities, price/date/source/freshness, without OHLC or analytics. Concurrent current reads share only the in-flight request, with no TTL that hides a new publication. Macro consumes internal bar history; Positions consumes compact quotes. Both retain exact Daily latest prices, including the unchanged rounded synthetic DXY formula. Context calculation is separately callable without persistence; existing Daily/capture paths retain version deduplication and historical replay.

2. Reliable operation: `npm run check` provides a fail-fast full gate with isolated database/provider fixtures and a private build. `check:fast` clearly excludes DB/lifecycle/build. SHA-pinned GitHub Actions use a fresh PostgreSQL16 fixture service; the empty guarded test bootstrap/full gate passed locally, with GitHub execution pending a push. `doctor` diagnoses source/job freshness without acquisition. `db:backup` archives a consistent public-schema snapshot and private manifest; `db:restore-check` restores only to a new database and checks row/content digests and validated constraints. See [operations.md](operations.md). No scheduler/automatic cleanup installed.

Verification:74 Node and33 Python checks, SQL cache invariants, calendar PostgreSQL reader, owner/Positions/context acceptance,12 failure/restart process checks, types/lint/build passed. Built HTTP checks confirm all prices/DXY match Daily, compact API schema/no-store, simultaneous reads and no context writes from quotes/Macro/Positions; nine country FX desks still match. Positions desktop/mobile390px light/dark and GB Macro loaded without overflow/console errors. Working backup restored with52 tables/content/constraints matching into retained `research_restore_1791306669609_acb369ed`. CI bootstrap/full gate used retained `research_test_1791306506368`; build retained under temporary `research-check-build-sUbs1H`.

No live provider refresh, migration, working price/credential edit, commit/push/deployment or file deletion/move/rename. Existing unrelated working-tree edits preserved. Full changed-file accounting is in fx-tracker-migration.md.


### Architecture hardening3–5 — resumed 2026-10-06, verified 2026-10-07

**Implemented facts.** Automatic reporting-period evidence is limited to USD CPI m/m, CPI y/y and Core CPI m/m. Migration039 retains bounded raw BLS HTML, exact headline period and release-day evidence, rule/hash and actual local availability. FF remains the only calendar/Actual/Forecast source. The normal guarded FF worker optionally checks the fixed BLS page only for eligible archived occurrences, with a separate session lock, six-hour cooldown and failure/Retry-After backoff. Wrong/ambiguous dates or unknown titles do not link. Old raw snapshots/period evidence are immutable. Comparison still requires the matching pre-schedule saved expectation and compatible value formats; later availability cannot become earlier knowledge. A real read-only BLS parser check found August2026 /11 September2026; working CPI period state has not yet acquired/linkable evidence, so no populated working comparison is claimed. Synthetic populated comparison was tested only in isolation.

Migration040 stores immutable US descriptive assessments and used observation IDs/vintages/units/reference periods. Inputs are official FRED CPILFESL, UNRATE and DFF. Core CPI uses exact12-month index bases; comparisons use three reference months (effective overnight rate approximately90 days). ±0.2 percentage points is an explicit, unvalidated descriptive band. Missing, insufficient and stale dimensions remain separate; a complete input set is not proof of predictive validity. Daily Macro Watch, country Macro and saved instrument/Positions context use the same version. Evidence/rules/history reopen the retained observations. Other countries show Not assessed. Effective federal funds rate is not the FOMC target range; growth and financial conditions remain unassessed. Country charts now remove duplicate vintages and match exact annual dates rather than offsetting through missing months.

Migration041 stores immutable shared news versions, with thread/cluster/article/raw/source IDs, classification time/reasons, country-specific scopes, explicit instrument associations, measured reaction references and source-check state. `news:publish` snapshots the existing canonical Macro news in one consistent database view (45-day window,500-thread cap). Macro global/country news and Daily read that same publication. New Reasons require a fresh/non-truncated publication (36h), a verified market-moving item within72h, and either an explicit canonical instrument link or direct country plus a reviewed monetary/macro indicator. Direct country alone is insufficient. Maximum two priority items; no price direction or technical badge is inferred from news. Discovery alone does not count as independent corroboration. Older classifications remain inspectable after upstream changes. A capped/stale/missing publication does not imply no risk. No FF release association is fabricated from titles, so release/article catalyst deduplication remains a later feature.

Normal explicit FRED-US/news ingestion publishes these retained views after successful source writes/classification/threading. Publication failure is visible and leaves the prior version intact; no scheduler/provider call is created by page opening. Standalone `macro:assess` and `news:publish` recompute/publish from existing DB data without acquisition. New Positions captures pin selected versions/reasons. Earlier captures retain their original evidence scope. Old technical risk heuristics remain a separate, documented legacy model; absent RISK N/A prose is suppressed and nonempty legacy labels are identified in presentation, without changing frozen engine parity.

Instrument context offers Export evidence: a data-only JSON packet containing the retained technical inputs/references, calendar/results, selected macro observations/news and coverage/as-of limits. The endpoint requires an existing context ID and makes no context write, provider or AI call. It does not export private Positions content. This prepares auditable inputs; it is not an AI assistant or programmatic citation validator.

**Verification.**83 Node checks and45 Python checks, SQL cache invariants, calendar/automatic-CPI reader, owner/Positions/shared-context, macro/news PostgreSQL acceptance,12 failure/restart process checks, lint/types and a private production build passed. HTTP checks verify common Macro/Daily/instrument/news IDs, exact chart YoY parity, no context writes by quote/Macro/Positions price consumers, evidence download/header/IDs and isolated saved-position pinning. Browser verified US macro context, Daily controls/Macro Watch, instrument/export, populated retained news in instrument/Positions and automatic CPI comparison/historical withholding; light/dark and 390px with no horizontal overflow or recorded errors. Synthetic fixture data stayed in isolated stores. Production provider acquisition/ingestion was not rerun merely for testing; the new publication hooks were verified offline. CI remains configured/local-tested, not a claimed GitHub run.

Recovery: private backup `backups/2026-10-06T21-54-22.248Z-ad1bc0c9.dump` and manifest restored with56 public tables/contents/constraints matching into retained `research_restore_1791323694024_99f3b856`. This backup predates the final news rule-v2 publication; create a new backup to retain that later assessment too. Existing schema/data/history/source files and unrelated edits were preserved. No scheduler, AI/provider spend, credential change, file deletion/move/rename, commit/push or public deployment. Full changed-file purposes are in fx-tracker-migration.md; operational commands are in operations.md.

Final checkpoint (2026-10-07): full gate passed on the isolated test database; retained final build `/var/folders/cj/1p286cr1345806dsxcgdgcx40000gn/T/research-check-build-zKUOuf`. Final built HTTP checks passed with context-v5/news-v2, including a freshly pinned isolated Position; positive retained news/evidence pages and collapsed Daily verified again. Own browser viewport restored and temporary tab closed.


### Country news rebuild research — 2026-10-07

**Confirmed requirement:** country pages through the globe, current developments and country relationships, a compact relevant feed, shared persisted evidence and free/inexpensive sources. No implementation of a replacement was requested in this task.

**Observed facts:** at approximately 00:08 Warsaw, the read-only database audit found21 countries,13 active RSS feeds/8 RSS identities,733 articles/733 clusters/725 threads (718 singletons),150 research-relevant clusters and0 measured market reactions. Latest publication has45 visible threads. Main RSS successes were about48 hours old; RBA feeds have no retained successful run/latest403; EU Council fails on a source/external-ID uniqueness conflict. CH/SE/NZ/NO have no linked articles. Missing RSS dates can become ingestion time; same-URL changes are ignored; English keywords/ASCII similarity and overloaded verification/freshness rules constrain quality. Counts are not a precision/recall or global-completeness benchmark.

**Proposal:** keep the common PostgreSQL/Python/Next.js foundation and frozen contexts; incrementally add source policies/per-feed state, retained item revisions, attributed claims, stable occurrences, cases, country roles and typed actor→target relationships. Separate source provenance, claim corroboration, research relevance and observed market response. Extend the existing globe rather than rebuilding it. Every country route can exist without invented macro/news coverage. Local worker activity is not24/7 operation when the laptop sleeps.

Researched source strategy: curated thematic official feeds plus a small permitted editorial selection, GDELT discovery, optional registered ReliefWeb and historical UCDP validation. ACLED personal Open access lacks an event API; several free news APIs are delayed/development-only; long-term archive/AI rights require separate checks. Optional paid candidates require measured value, suitable terms and explicit budget approval. FF remains the common calendar/value source. Full primary-source links, current prices, comparable products, schema responsibilities, six vertical stages and acceptance are in [news-system-rebuild-plan.md](news-system-rebuild-plan.md).

Verification/scope: read code and aggregate public news/source records in read-only database transactions; browsed primary documentation/pricing and comparable products, including the World Monitor dashboard. Documentation reviewed for scope/links. No application test suite rerun, source acquisition, application/schema/data/credential edit, scheduler installation, provider account/spend, source deletion/move/rename, commit/push or deployment. Files touched: new `docs/news-system-rebuild-plan.md` (detailed plan), this overview (vision/checkpoint/research record), existing vault project (research/next-stage record) and vault `log.md` (append-only file accounting).

### Country news Stage 1 — Reliable curated acquisition — 2026-10-07

**Delivered facts.** Vlad approved the first delivery in the country-news rebuild. Additive migration042 adds immutable source-item revisions, incremental classification checkpoints and individual feed checks/cooldowns. Existing raw documents, published contexts and Positions remain retained. Publisher dates can be unknown; Atom update/index/acquisition timestamps are not substituted for them. The first adoption of old metadata retains a `legacy_unverified` baseline. Declared item/feed language is used before the configured fallback; this is not general language detection.

The bounded RSS cycle handles RSS/RDF/Atom, relative publisher links, same-URL/GUID corrections, URL changes, identity collisions, conditional304/quiet feeds, partial normalization, per-feed locks and Retry-After/backoff. It fetches supplied metadata only, with public HTTPS/redirect validation,20-second request timeout,2MB response/500-item bounds and at most25 active endpoints. Incomplete responses remain visible as attention and do not retain conditional validators that would hide their skipped records. One failed publisher does not stop successful siblings. Classification processes only changed revisions; unchanged threading does not advance assessment time.

The13 active feeds across8 source identities were checked successfully against live endpoints. The broad Fed press feed is retained inactive; the selected monetary-policy feed replaces it. EU Council identity conflicts, RBA collection and EIA relative URLs now succeed. No paid API/key was added. Feed policies remain metadata-only with AI disabled. Optional legacy Alpha Vantage/Federal Register/GDELT date adapters no longer manufacture publication dates; these optional APIs were not called and are outside the new RSS revision lifecycle.

Macro country/global and Daily readers share news rule `shared-news-evidence-v3` and publication identities. Current per-feed health also reaches the existing coverage page, so a failed feed cannot hide behind another successful feed from the same publisher. Country pages display one compact monitored-source coverage line; unknown dates are explicit. Source checks, publication time and article time are distinct. Daily retains the two-item cap and withholds unknown-date/failed-feed evidence; technical volatility/direction and FF schedule/Actual/Forecast ownership are unchanged. Saved older contexts remain readable.

**Observed acceptance.** All21 country APIs, global news and Daily resolved publication `4b0db10f-b56a-4afc-9558-68f5781907ff`; GETs caused zero source runs/item revisions/news publications. Working data has825 lifetime articles,20 unknown publisher dates and51 visible shared threads; these are retained local counts, not global recall. An immediate cooldown rerun made no new upstream checks/classifications/publication. Real due checks used304 where supplied; EIA's repaired full response stored12 revisions with zero skips. US coverage is5/5 configured feeds; Germany3/3; CH/SE/NZ/NO and other unconfigured scopes remain gaps. Configured editorial/indirect monitoring is not complete local primary-source coverage.

Full verification passed86 Node and56 Python tests, isolated SQL/PostgreSQL/calendar/macro/news/owner/Positions acceptance,12 existing market-worker failure/restart scenarios, types/lint and an isolated webpack production build (`research-check-build-oA6PxP`). A fresh database (`research_test_news1791358243132`) bootstrapped58 public tables and13 scoped feeds with the thematic Fed endpoint/AI off. Browser checks covered populated US, empty CH and unknown-date DE evidence, desktop/mobile390px, light/dark, no overflow or recorded errors. Private58-table backup `2026-10-07T07-27-51.832Z-440ee740.dump` restored identical contents and validated constraints into `research_restore_1791358138363_822b298c`; the earlier56-table backup was restore-verified before applying042.

**Operation/limits.** `npm run news:refresh` runs one due RSS-only cycle; `npm run news:watch` is a separate foreground loop (Ctrl+C stops it). Default feed cadence is15 minutes, with a60-second due-check wake. No installed scheduler or always-on runtime exists; laptop sleep stops collection. News no longer runs legacy official calendars implicitly; the old Python entry supports an explicit `--with-legacy-calendars` option. Application launch remains `npm run dev`. No synthetic working news/Positions, credential changes, deleted/moved/renamed source files, subscription, commit/push or deployment.

**Next bounded delivery:** rebuild article threading into stable event occurrences/attributed claims and continuing case timelines (country-news Stage2). Existing English keyword/Jaccard semantics and national versus policy-area roles remain legacy; this delivery does not validate their accuracy, causal impact or country relationships. Source expansion, supervised merges, globe arcs,72-hour continuous-operation evaluation, explicit FF/article associations and AI remain later stages. Full file accounting is in `fx-tracker-migration.md`; run commands/recovery in `operations.md`.

Final worker lifecycle acceptance: the actual news command refused an overlapping pipeline lock, the foreground watcher completed a cooldown-only cycle and exited cleanly on SIGINT, and its lock was released. This ran in retained `research_test_news1791358243132` with future cooldowns: zero provider calls/feed runs. No watcher was left installed or running.


### Weekly market-news quality review — 2026-10-07

Read-only audit of September 30 09:42:57–October 7 09:42:57 Warsaw:139 dated stored articles,12 dated published week threads/4MARKET_MOVING,20 lifetime unknown dates. Selected primary/original-source benchmark and manual disposition of all 12 published items are in the existing news rebuild plan. Hidden NFP/Yemen, false IAEA medical-support promotion, G7 duplicated case/wrong exposures, EIA material revision missing from summary, and absent euro inflation/BoJ/financing news demonstrate thatStage 1 acquisition acceptance does not establish semantic quality. These are review findings; no classifier fix has been applied.

Common FF checked separately:48 scheduled occurrences in-window; archive starts October 4 with 82 occurrences through October 9. ISM Services Actual 54.9/Forecast 55.1/Previous 55.4 already retained; OPEC has a schedule but no outcome evidence. Do not count an article absence as an app-wide missing release, import an external consensus over FF, or backdate today's evidence into earlier saved contexts. The reviewed internet sample prioritises major-FX, energy/shipping and financing; Brazil's actual local market repricing belongs to its country scope.

Confirmed quality-first requirement added to vision; proposedStage 2 now starts with a labelled essential-admission/channel/change gate and a shadow comparison. No application/schema/working-data/provider change, automated collection, paid account, scheduler, deletion/move/rename, commit/push or deployment. Documentation reviewed; app tests were not rerun for this documentation-only task. Files touched: docs/news-system-rebuild-plan.md (audit/reference/dispositions/acceptance), docs/project-overview.md (requirement/current focus/checkpoint), existing vault Trading Desk — Terminal Migration.md (facts/interpretation/actions) and log.md (append-only accounting). Public audit snapshots/helpers remain in /private/tmp/news-audit-20261007/.


### Essential/Context quality delivery — 2026-10-07

**Implemented facts:** admission precedes ranking and separates essential monetary/growth, financing, energy/shipping and enacted trade actions from watch context/background. Conflict words and official provenance alone no longer establish an Essential item or a directional oil/gas prediction. Medical assistance, isolated violent crime, nuclear training, passenger news and routine retail-interest-rate statistics are excluded from the default feed. Context retains attributed conflict developments, guidance communications and conditional threats.

Migration 043 freezes reviews and decisions separately from original metadata. The reviewed weekly source facts were imported with today's local availability, without backdating earlier Positions. Conservative threading uses reviewed currency/kind/period/release-day identities and narrowly named action/date/phase identities; uncertain records remain separate. BLS/BBC NFP, BoJ landing/PDF and the G7 statement/BBC decision are consolidated. A threat remains a different phase. G7 direct country routing uses actual member countries, and reviewed US financing evidence reaches the US 10Y context. PMI/Tankan are not relabelled as GDP or price-consensus percentages.

BLS and BoJ are automatic RSS inputs. EIA has bounded allowlisted extraction of a substantive oil-forecast delta; its live feed returned 304 in the delivery cycle, so extraction was tested offline and its public page was separately checked, not claimed exercised by that 304. Eurostat/ISM/OPEC/financing facts were reviewed manually. Generic raw metadata and permitted original summaries are retained; no arbitrary full-text article crawler was introduced.

The shared reader defaults to Essential, with concise factual briefs and neutral project colours. Global/country dates use the reviewed action day or Warsaw instant; date-only period filtering does not hide today's releases until an invented noon timestamp. Shared FF associations require one matching reviewed schedule identity. Calendar and news Reasons suppress a duplicate occurrence; FF still owns Forecast/Actual, and a narrative link is not a validated surprise. Older publication/Positions reads retain their original meaning. `NEWS_CONTEXT_PIN` supports a retained-version read-only rollback.

**Verification:** the current checkpoint records final checks, publication and recovery. Repeat review produced zero new clusters and the same publication ID. A shadow copy of real data was checked before switching the working reader. All ten major-market audit topics are represented once in the weekly Essential view; no claim of exhaustive global coverage is made. Daily freshness exclusions remain intentional: old/unknown-time or unhealthy-source facts can be visible in Macro while being withheld from current instrument Reasons.

**Limits and next actions:** quality remains a versioned English heuristic with a small supervised reference set; numeric ranking is not an impact probability. Official provenance is not independent corroboration. There is no general attributed-claim graph, complete case timeline, supervised merge/split UI, measured causal market response, always-on collection or AI yet. Brazil/BRL coverage is not added to the registered country universe in this delivery. The next complete feature is a retained country/case timeline, with claims and source-supported actor/target roles, before globe arcs.


### Country/case timeline plan — 2026-10-07

**Completed in this task:** reconciled the latest Essential/Context checkpoint with current code and specified the remaining country-news Stage 2 delivery in [news-system-rebuild-plan.md, section 12](news-system-rebuild-plan.md#12-remaining-stage-2--countrycase-timelines-implementation-plan--2026-10-07). The plan covers additive stable occurrences/cases, attributed claim revisions, revision-backed actor/target/location roles, separate financial exposures, origin independence, owner correction/merge/split, immutable publication compatibility and measurable acceptance.

**Code findings:** exact occurrence-key threading has replaced fuzzy merge decisions, despite the older threading docstring. `caseKey` remains a selection tag; `markCaseUpdates` suppresses older Essential actions for a current headline view, not historical case membership. The existing evidence route expects a publication ID. Country developments currently depend on macro metric availability, so the next feature needs a news-only shared reader/component available even for MISSING macro coverage. Existing entity IDs must be reused rather than duplicated.

**Verified now:** repository status/commit, documents, migrations 008/011/018/041–043, ingestion/review/admission, publication/readers, country UI and owner-access contracts inspected; documentation links/scope/accounting and preservation of unrelated dirty files checked. No working database, endpoint, source health, full application tests or browser acceptance was revalidated. The recorded 91 Node/66 Python and feed counts belong to the prior delivery.

**Next action:** prepare reviewed fixtures for Russia–Ukraine and Iran–United States plus compatibility controls, define proposed migration 044, and validate its bootstrap/revision/lineage behavior in isolated data before continuing through the complete timeline delivery. This is a proposal ready for implementation, not implemented claims/cases or an authorization to execute every later roadmap stage. Source gaps, directed globe relations, installed runtime, AI and canvas remain explicit backlog.


### Priority country/case timeline delivery — 2026-10-07

**Confirmed direction:** Vlad asked to implement the priorities with common sense and usability. The useful first increment is navigable country/case evidence; the larger section-12 model is a proposal, not a requirement to implement a general graph, owner merge/split editor or approximately 200-example benchmark before a first usable view.

**Implemented facts:** country news is independent of metric availability. Two continuing cases link four reviewed developments, preserving distinct actions, attribution, exact input snapshots and prior publication meanings. Stable IDs survive input/review corrections, including adoption of an earlier thread ID. Case scope does not automatically assign actors/targets; reviewed roles replace legacy keyword geography for those occurrences. Generic admitted developments retain metadata claims with unreviewed roles. Corrections require a reason and preserve earlier text/evidence. Essential admission remains the common quality selector.

**Common-sense findings:** the real retained IR material is sparse and older than the default week; a visible case card and Retained filter expose it without inventing current activity. Two BBC bridge reports represent one origin. The tanker report retains contrary Iranian/US propositions without an attacker. Source-health delay is labelled separately from a freshly saved publication. Missing-macro UI now explains the absence of observations rather than promising an archive being prepared.

**Verified outcomes and limits:** see the current checkpoint and migration ledger for final checks, working publication/recovery, and all files. This is a selected 45-day projection with a 500-occurrence bound and undated retained reports, not a complete historical conflict archive or statistical precision/recall result. Original public pages were not re-fetched in this task; reviewed propositions are bounded by the cited retained titles/summaries. Owner browser correction/merge/split, automatic case assignment, affiliation inference, syndication-origin analysis and price-causality modelling are not implemented. The operator command is the present correction workflow. No credentials changed.

**Next action:** inspect missed substantive primary-source case developments and add only useful permitted evidence. Improve coverage before investing in globe arcs or a larger graph.

### Primary case evidence and source freshness — 2026-10-07

Implemented the selected missing primary coverage in the existing country/case interface. Migration045 adds one permitted topical sanctions feed and a manual Treasury identity; four reviewed primary releases expand the two cases from two to four occurrences each. Admission v1.7 preserves explicit review channels so historical/negated outages and proposal language do not invent implemented actions. Exact reviewed evidence and stable occurrence identity survive classifier-version changes without rewriting earlier publications. One actual RSS cycle checked all due sources; current states and recovery are in the checkpoint above. This delivery does not establish full conflict recall, a continuously running collector or independent corroboration of government allegations.


### Country economic-data freshness proposal — 2026-10-07

**Historical proposal:** manual refresh is now delivered; the2026-10-10 execution plan below supersedes command-availability and unperformed-check statements here.

**User decision:** hold news development at its present state; investigate practical maintenance of country economic data. This is a proposal, not authorization or evidence of a newly installed collection service.

**Observed facts:** a repeatable-read, read-only working-database audit at 14:37 UTC found 21 active countries, 193 observed source-series and 295,482 observations. Latest observation ingestion was 2026-09-16 14:57:22 UTC. Non-annual coverage: core inflation 7 countries; unemployment 8; policy rates 8; 10Y yields 8; FX observations 20. Nominal GDP/current USD is annual World Bank data in all21 countries. A later successful source-run timestamp does not prove new observations or complete country/metric acquisition. These are connector counts, not certified current-release coverage. FX on country desks can also use the existing shared market D1 cache; this audit did not assess that cache's current freshness.

Existing Python collectors cover FRED US/JP, World Bank WDI, BOJ, BoE, ECB, Eurostat, RBA and official FX sources. `macro:assess` publishes saved US evidence; it does not collect fresh observations. There is no common macro acquisition/watch command. Macro API and coverage assess age with different thresholds; policy freshness uses `as_of_date`, mixing source vintage/retrieval with check time. Some collectors download decades and create repeated dated copies of unchanged observations. WDI query end-year is hard-coded2026. Existing vintage rows and published assessments must remain intact.

**Recommended first usable delivery:** one bounded explicit `macro:refresh` command over the existing adapters, a persisted country/series acquisition checkpoint, one freshness evaluator used by country/coverage readers, and a compact updated/unchanged/failed/missing result. Collect once per shared provider dataset, fan out into supported countries, and refresh only due series. No parallel second market/calendar owner. A manual country refresh uses the same queue and cooldown; page GETs only read saved data. Existing US assessment publishes once after a completed cycle when inputs changed; other countries do not inherit that model. A failed adapter leaves its last-good values and the previous usable publication available while other adapters continue.

**Proposed acquisition cadence (not an existing source promise):** daily reference FX and daily-yield series after their source's business-day publication; policy-rate source checks daily and after known decision windows; monthly inflation/labour and quarterly GDP checks daily as a safety net, with bounded retries after their release/source update; annual WDI checks weekly. Eurostat may be checked after its two documented dataset update windows, within request budgets. Monthly average yields and monthly policy observations retain their actual lower cadence; a scheduler cannot turn them into a daily last quote or timely decision series. Reuse already saved FF scheduling where an exact series match is supported; FF remains release/calendar-value owner, whereas statistical time series retain their own owner. Country-specific calendars may be needed later; uncertain next-release times remain unknown.

**Freshness and user experience:** retain separately reference period, publisher publication/update date when known, local successful check time and local acquisition/first-known time. An unchanged valid response advances the check, not the observation period or publication time. Show period and source on each card, with details for last check and next expected release if known. Distinguish latest available/not yet due, expected release missing, collector failure/check overdue, annual reference and missing connector. Exact release dates require evidence; otherwise use an explicit approximate cadence window and confidence. Weekends/public holidays matter for daily series. One successful sibling series must not mark an entire source/country healthy. Show collection health separately from release freshness and coverage completeness. Healthy today is not evidence that every latest release is present.

**Data meaning before expansion:** keep GDP/current USD as structural country size; prioritize a separate real-GDP growth card for current conditions, with q/q versus y/y, seasonal adjustment and annualisation explicitly labelled. Do not silently replace the existing series. Define each policy slot's actual instrument (US DFF is effective fed funds, not the target range; the existing ECB series is MRO). Core CPI, core HICP and Australia's trimmed mean retain their definitions. Iran FX stays a gap pending an explicit rate-regime decision. Different methods/frequencies are not mechanically interchangeable.

**Reliability and revisions:** use persistent due times, per-dataset locks, bounded timeouts/response sizes, backoff/Retry-After and readable per-series failures. Validate geography, unit, frequency, period, flags and schema, without treating surprising economic values as automatically wrong. Upstream historical revisions are rechecked in a bounded overlapping window plus occasional deeper reconciliation. Store changed source evidence as new versions; unchanged checks should not copy decades of history. Provider vintage and local knowledge time remain separate. Do not label today's download as a historically knowable vintage. Review the existing unique(series, period, as_of_date) contract before handling multiple changes in one day. Unknown source timestamps stay unknown; older evidence/saved Positions/publications are not rewritten.

**Delivery order:** (1) repair refresh/checkpoints/shared freshness for existing coverage; (2) add the growth presentation and validate real values against original sources; (3) close concrete country/metric gaps, starting with the trading currency countries, with a named official source and definition for every added slot; (4) enable unattended runtime only after the worker survives restart/sleep/failure. Register the full21-country matrix from the start, including unsupported cells. Local background collection works only while the machine/database are awake, with catch-up after restart; continuous24/7 operation needs an accessible always-on worker/database. No server deployment is needed to prove the first delivery.

**Acceptance proposal:** an unchanged rerun adds no duplicated economic values; a failed source preserves last-good values and reports which series failed; a revised value appends evidence while older saved contexts stay unchanged; a latest monthly/quarterly release is not falsely stale before the next due release; expected-but-missing releases remain delayed even after a successful check; country/coverage share status and the existing market FX owner; no source fetch on page reads. Initial manual original-source comparisons cover a daily series, a monthly release, a quarterly release, a policy decision and a missing connector. These checks have not been implemented or run in this planning task.

Official capability references checked on2026-10-07: [Eurostat API](https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-introduction) documents twice-daily dataset updates and only the latest version, making our retained revisions necessary; [FRED updates](https://fred.stlouisfed.org/docs/api/fred/series_updates.html) exposes changed-series discovery; [FRED real-time periods](https://fred.stlouisfed.org/docs/api/fred/realtime_period.html) explains vintage queries; [World Bank API](https://datahelpdesk.worldbank.org/knowledgebase/articles/898581-api-basic-call-structures) provides date/MRV query controls. Provider capability is not a guarantee of delivery at the original release instant.

**This task's verification:** code/schema/document inspection, official documentation and the read-only DB audit only. No acquisition, app/schema/working DB edit, scheduled worker, provider subscription, credential change, tests/build, backup, commit/push/deployment. Preserved unrelated dirty source files. Detailed file accounting is appended to `docs/fx-tracker-migration.md`.


### Trading-decision news scope — confirmed2026-10-07

**User requirement:** exclusively news that can affect Vlad's decisions to open, hold, close or avoid a trade. Generic country/conflict relevance and an Essential badge are insufficient. The previous country-metric freshness proposal remains a proposal; broad coverage is not itself trading utility. No app filter/classifier has been changed in this discussion.

**Audited existing evidence:** read-only latest publication `50f84267-a80a-4669-b40d-5687afea3c98`, as-of2026-10-07 14:25 UTC (16:25 Warsaw),44 events/17 Essential. Original sources rechecked for Sept US employment, Sept ISM Services, euro-area flash inflation, G7 reserve release and EIA October oil outlook. Useful candidates are policy-path/inflation/labour surprises, financing stress and material supply/shipping changes with a specific instrument transmission. The September employment report was released Oct2: payrolls+29k, unemployment4.2%, prior two months revised down60k. ISM Services54.9 and Prices74.0 describe growth/cost tension; Prices is a diffusion index, not CPI inflation. Euro-area flash HICP3.8%, narrow core2.5% is relevant to relative policy expectations. G7's100m-barrel/four-month reserve-release decision and EIA's Q4Brent105USD (+14 versus prior forecast) with supply assumptions are competing energy evidence. EIA is a scenario forecast, not an entry target or proof of an executed outage. These releases already occurred; they are retained thesis evidence, not fresh entry alerts simply because newly viewed. Neither consensus surprise nor current repricing/technical entry has been established here.

ISM verification correction: the web page's stale title said September2025, but the body, table and history explicitly show September2026 and the retained54.9/74.0 figures. An early commentary inference from the title was corrected. Do not record this as a proven source-period mismatch; validate body/reference period before declaring such a defect. EIA press endpoint failed the current probe; the official October STEO independently supports the retained forecast, not a successful press-page fetch.

**Interpretation for Vlad's book:** prioritize gold and permitted FX exposure, using the active System3.0 and Daily Decision Card as constraints. Weak employment alone does not establish a gold-long/USD-short entry; stronger price pressure can oppose a rapid-easing thesis. Assess available pre-release expectations, revisions and current yields/USD/price structure; missing expectations stay unknown. Source reports of higher nominal10Y yields alone do not establish real-yield changes or a financing crisis. No personal open positions or private broker data were inspected; no specific close/entry call is made.

**Strict default-feed proposal:** admit a new substantive fact only with an identifiable followed/permitted instrument, a concrete transmission (policy expectations, growth, financing/liquidity, supply/shipping), evidence of scale/surprise/material change and useful holding-horizon timing. Distinguish observed facts, conditional interpretation and what could invalidate it. Allow an actionable avoid-trade/calendar-risk warning before price confirmation; absence of confirmation must not hide a genuine new risk. No automatic price direction from country/co-mentions/conflict words. Duplicates, routine speeches, retrospective articles, unchanged OPEC baselines without a demonstrated expectations delta, narrowly scoped sanctions without a supported relevant exposure, medical/IAEA routine support and disputed tanker attribution do not justify a default trade alert. They may remain retained evidence; do not delete history. If evidence/exposure is insufficient, withhold the proposed default alert and say why. Current17 Essential is not an audited count of17 tradeable catalysts.

**Decision contract:** each visible item should answer what changed, compared with what verified expectation/previous state, which followed instrument and why, evidence/time/uncertainty, and which existing scenario or risk decision needs review. News changes the thesis/risk context, while entry still requires the active technical/risk/time/instrument gates. Relevant scheduled red news is an existing no-hold restriction. An opposing headline does not waive the system's structural-exit rule or justify panic-closing before SL. Swing extension past1R requires the pre-entry SWING tag, visible handover and a live driver together. Genuine fundamental thesis invalidation triggers an explicit reassessment; broadening the rulebook into automatic headline exits would be a separate decision, not inferred here.

**Implementation gaps:** current shared Reasons are display-only, capped at two,72h and known publisher time/eligible primary evidence; the latest reviewed ISM/euro-area items can be absent from Daily due unknown exact times, and Oct2 jobs fall outside72h. The Macro reader retaining the item does not establish Daily relevance or freshness. The app does not demonstrate pre-release consensus capture for every historical item, policy repricing, validated directional inference or intraday reaction measurement. Existing D1 prices cannot substantiate a five-minute reaction. A stricter selector and instrument-specific changed-thesis explanation need evaluated evidence before delivery; no code/publication/Positions rewrite was performed.

Sources rechecked: [BLS Sept employment](https://www.bls.gov/news.release/archives/empsit_10022026.htm), [ISM Services](https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/services/september/), [Eurostat flash HICP](https://ec.europa.eu/eurostat/en/web/products-euro-indicators/w/2-02102026-ap), [G7 reserve decision](https://www.consilium.europa.eu/en/press/press-releases/2026/10/02/g7-leaders-statement-on-global-energy-security-and-market-stability/), [EIA October STEO](https://www.eia.gov/outlooks/steo/report/global_oil.php?intent_instrument=sso). [Fed research](https://www.federalreserve.gov/econres/notes/ifdp-notes/the-sensitivity-of-the-us-dollar-exchange-rate-to-changes-in-monetary-policy-expectations-20170922.htm) supports focusing on unexpected policy-expectation changes; this is not a deterministic rule for every trade.

Verification: code/active-rulebook inspection, official-source review and repeatable-read public-news audit only. No provider acquisition into the app, private position read, automatic trade recommendation, runtime/source/schema/DB edit, tests/build, scheduler or deployment. The next implementation must be judged by actual decision usefulness and false trade alerts, not news count. Detailed file accounting is in the migration ledger.


### Asset-labelled trading news and retained World context — delivered 2026-10-07

**User requirement:** default news must help assess decisions for followed assets. Each admitted trading item needs an asset label and supported transmission channel. General world reporting remains accessible for future geopolitical/news briefings; France school protests belong there unless a financial channel is separately established.

**Delivered facts:** `decision-news-v1` derives conservative display exposure from the existing reviewed publication; it does not reclassify or republish historical evidence. Global and country defaults are Trading/Week, with USD, Gold, EUR, JPY and WTI tags on the actual retained examples, an asset selector on the global feed, and conditional explanations on pinned occurrence evidence. Geography alone cannot assign a currency. Case All/Retained and original publication archives preserve all prior evidence. Daily and new current instrument selection apply the same exposure contract, preserving the known-time/72-hour/primary-source/two-item gates and immutable saved Positions.

The working publication `50f84267-a80a-4669-b40d-5687afea3c98` still contains44 events/17 original Essential classifications. The stricter display admits7 reviewed developments: US ISM Services, US ISM Manufacturing, US employment/revisions (USD/Gold), euro-area flash inflation (EUR), Japan Tankan (JPY), G7 reserve release and EIA revised outlook (WTI). Named sanctions, unchanged OPEC baseline and unquantified geopolitical statements are not automatically trading alerts. EIA's Brent outlook is explicitly cross-market WTI context, not a fabricated Brent instrument. Prior-period change is not consensus surprise; announced barrels are not demonstrated supply delivery; a forecast is not an observed outcome.

**World reader:** `/macro/world` and `/api/news/world` expose existing retained report metadata, publisher links and honest publication/knowledge times, with country, literal search and day/week/month/45-day filters. Limit300 matching reports; truncation is explicit. Country tags mean mentions, not exposure. Three existing BBC France school-protest reports are one navigable topic with all three original reports retained separately. Grouping is an explicit topic rule, not general semantic deduplication or proof of one event. No source acquisition, full-text archive, model call or AI briefing was added.

**Usability and acceptance:**105 Node/74 Python tests, existing46 editorial labels, isolated PostgreSQL/calendar/news/macro/owner/Positions checks, new World provenance/revision/read-only acceptance,12 worker lifecycle scenarios, lint/types and isolated production build `research-check-build-r3Zs2B` passed. Actual working APIs return7 tagged developments and the3-report France topic; invalid filters return400. All937 article/266 acquisition-run counts and all 19 news publication payload hashes are unchanged. Hash-guarded adoption changed25 implementation/test files and preserved287 other tracked/untracked files. Browser checks verified asset selection (WTI2, Gold3), country→pinned occurrence explanations, World filtering/source expansion, and wrapping at the existing431px working viewport and1280px preview, without horizontal overflow.

A real browser WebGL failure previously replaced the entire Macro page with its error screen. A local globe boundary now provides country links and keeps the news controls usable. The browser can still log the caught renderer error; this is graceful fallback, not restored WebGL support. Public screenshots: `/private/tmp/news-assets-20261007/working-trading.png`, `working-world.png`. Existing theme/viewport and working port3000 server are preserved; owned preview3021 is stopped after acceptance.

**Limits and next useful action:** this is a small deterministic, review-dependent exposure filter, not validated market-impact prediction or a complete useful-news recall benchmark. Newly collected stories require substantive review before strict admission. World context covers saved curated sources within a bounded window, not all events worldwide; country aliases and the single explicit protest topic rule are limited. Historical tags are labelled current display interpretation, never stored as original historical classifications. Daily may suppress useful unknown-time/older context and has no guaranteed nonempty news Reasons. Actual-versus-consensus, market repricing, holding-horizon personalization and broader editorial evaluation remain future work. AI briefings and automatic asset extraction remain deferred. Country economic-data maintenance remains the earlier proposal. No migration, production data write, new dependency/credentials, installed scheduler, commit/push or deployment.


### Macro UI simplification — owner refinement delivered2026-10-07

**Facts:** main Macro news now has exactly five controls: Trading/World context and Day/Week/Month. Removed Assets, All Research and verification filter groups; individual asset tags and provenance badges remain. World context loads the retained World reader inline for the selected period, including the France school-protest topic with three separate original reports. Pending period changes withhold older-period rows, aborted requests cannot replace newer results, and failed updates retain last-good data. The standalone country/search archive remains available.

Removed Macro Country Registry and its introduction, the geopolitical/news headings and explanatory intro, repeated generic review text in main cards (still available in pinned evidence), main CoverageSummary and the shared calendar Result coverage footer. The dedicated coverage tool and calendar currency/impact controls remain. World single-report headlines appear once. No selection/acquisition/database contract changed.

News and calendar align on the same outer grid. Geist Sans is used for prose/headlines, Geist Mono for controls/metadata; calendar generic monospace was replaced. News/calendar buttons share size, padding and line height (33.14px measured). Narrow controls/metadata wrap; unavailable-globe navigation aligns with the page and sizes to its content. Calendar spacing is scoped to Macro, while shared typography/footer changes apply wherever EconomicCalendar is reused.

**Verification:** final fast gate passed lint, route types, TypeScript,105 Node and52 executed Python tests (22 DB-dependent Python cases skipped by fast mode); separate isolated webpack production build passed. DB/lifecycle checks were not rerun for this presentation change. Working and production checks verified five controls, removed requested text/blocks, Trading Day1/Week7, World Day41/Week115/Month233 at initial acceptance, and expansion of all three France sources. These are dated saved-data counts, not world completeness or live refresh. Desktop 1280px and narrow390/431px had no horizontal overflow. At431px, news/calendar shared26.40px left edge/378.20px width; at1280px,26.40px/1227.20px. Buttons both33.14px and Geist Mono. Stale notices remain visible. Existing WebGL fallback catches renderer failure; no unrelated browser errors were recorded.

Hash-guarded adoption changed10 source files and preserved303 other tracked/untracked files. Resume verified all10 source hashes unchanged; final UI proof is `/private/tmp/macro-cleanup-20261007/preview-macro.png`, with earlier working proof `working-macro.png`. Existing theme/viewport were preserved and the temporary390px override reset. Owned3023 preview/tab are stopped/closed after acceptance. No DB mutation/migration, new provider/model/dependency/credential/scheduler/test files, raw edit, file deletion/move/rename, commit/push or deployment. The owner refinement supersedes the earlier global asset-selector UI. Conditional asset interpretation, bounded World coverage, future AI and proposed country-data maintenance remain.


**Resume operational follow-up,2026-10-07:** source hashes remained identical after the usage-limit interruption. The previous local server was no longer listening, so the working development app was restarted on its usual port3000. Actual Macro rendering and the five controls verified after restart; working proof refreshed at `/private/tmp/macro-cleanup-20261007/working-macro.png`. Temporary3023 preview stopped and closed; working Macro tab retained. No source or saved-data change was required by recovery.


### Country-page section order — owner refinement2026-10-07

**Implemented:** the shared country page now renders profile/linked instruments and macro metrics, then the country economic calendar, then the entire news block (retained-evidence notices, World context link, continuing cases and development timeline). EconomicCalendar moved from CountryMacroDesk to the page so it renders independently of macro loading/errors or the missing-data branch. The old missing-data notice now says news is below. Existing currency filtering/unsupported-calendar empty states, news selection/IDs, sources and chart behavior are preserved.

**Verified:** targeted ESLint for both changed source files and TypeScript passed; shared-template check confirms one page-owned calendar preceding CountryDevelopments, with no duplicate calendar in CountryMacroDesk. Actual working US and limited-coverage/unsupported-calendar IR each showed one calendar and all news below it, without1280px horizontal overflow. US had six archived weekly USD calendar events followed by its news section at acceptance. This presentation-only change added no tests or full build/DB/lifecycle rerun. Existing source/history limits remain. Working US tab retained; public proof `/private/tmp/country-order-20261007/us-calendar-news.png`. No data contract, acquisition, database mutation/migration, credentials/dependency/scheduler, raw edit, file deletion/move/rename, commit/push/deployment or unrelated source edit.


### Country-data maintenance — execution plan, 2026-10-10

**Goal:** country cards show the latest supported economic evidence, its period, source and collection health. Fresh data help review a thesis; freshness alone is not a trading signal.

**Scope:** retain the 21-country registry, existing observations, saved contexts and Positions. Reuse statistical adapters, the common market archive and Forex Factory calendar. News development stays paused. No paid provider or installed scheduler is required for the first delivery.

| Step | Work | Acceptance |
|---|---|---|
| 1. Inventory | Map country × metric × series, definitions, frequencies, latest periods and required credentials. Register unsupported cells. Record the baseline before writes. | All 21 countries accounted for; unsupported, stale and unavailable are distinct. |
| 2. Recovery | Back up the working database and verify restoration into a new database. Develop against retained isolated data. Preserve unrelated working-tree edits. | Identical table contents and valid constraints; original backup retained. |
| 3. Revision storage | Add per-series collection checkpoints and per-dataset locks/cooldowns. Append changed observations, including multiple corrections on one day. Keep source vintage separate from local check/knowledge time. | Repeated unchanged data add no observations; corrected data retain both versions; failed writes roll back. |
| 4. Manual refresh | Add `macro:refresh`, optional country scope and read-only `--plan`. Fetch each shared dataset once per due cycle; retry with backoff, continue after source failure. Bound requests, responses and revision windows. | Updated/unchanged/failed/missing/skipped counts; overlap refused; missing credentials explicit; last-good data preserved. |
| 5. Shared freshness | Use one evaluator and source selection in country and Coverage readers. Separate reference age, successful check, failed attempt and missing connector. Use frequency-aware approximate release windows until exact schedules are evidenced. | Country/Coverage agree; a fresh HTTP check cannot hide an old monthly release; unchanged policy values do not imply stale policy if the source was checked. |
| 6. Usable cards | Show period, source and compact status. Put check time, source vintage and definition in details. Label annual GDP as structural size. Keep calendar before all news. | Actual US, euro-area, AU and missing-data pages; light/dark; narrow/desktop; no overflow or extra filters. |
| 7. Growth | Add real-GDP growth alongside nominal GDP. Label US annualised q/q, Eurostat adjusted q/q and Australian y/y separately. Do not calculate surprise without retained consensus. | Values/definitions match original sources; missing growth is explicit; no false cross-country equivalence. |
| 8. Coverage gaps | Prioritise US, euro area, GB, JP, CA, CH, AU, NZ; then other registered countries. Add one evidenced official series at a time. Keep Iran FX unfilled until rate-regime choice. | Each added slot has source, definition, frequency, update policy and original-source comparison. |
| 9. Automation | Reuse the manual coordinator for a foreground watcher; test interruption, overlap, source timeout, DB restart, sleep and catch-up. Consider installed scheduling only after these checks. | No overlapping cycles or busy retry loops; state survives restart; machine-off limitations explicit. |

**First delivery:** steps 1–6 over existing adapters. Steps 7–9 follow after this delivery is usable and verified. Completed on 2026-10-10. The worker reuses the existing FRED key in `ingestion/.env` when the primary environment has no key. No credential file was changed or copied.

**Checks:** offline parser/freshness contracts; isolated PostgreSQL duplicate/revision/checkpoint/partial-failure acceptance; existing complete quality gate; bounded original-source spot checks; working UI and read-only route verification. Provider failure is a visible partial outcome, not a passed acquisition test.

**Approximate freshness policy:** distinguish daily/weekly/monthly/quarterly/annual series. Weekends do not require a new daily observation. Monthly/quarterly windows describe expected cadence, not an exact release date. Monthly averaged policy/yield series remain monthly. Opening a page reads saved data only.

**Common-sense gates:** no new observation for an unchanged value/status/period; no source success inferred from a sibling series; no download time presented as an official publication; no fake GDP surprise or directional trade recommendation; no historical assessment/Position rewrite.

**Delivery results:** migration 046 and manual refresh are active in the working database. The coordinator covers 157 statistical series in 53 shared datasets across 21 countries. First working cycle:51 updated,104 unchanged,2 failed,248 appended observations/revisions,0 missing configured series. Repeat:157 skipped by cooldown,0 observations. Unsupported country/metric cells remain gaps; these counts do not mean complete country coverage. Two old Japanese FRED series returned no observations; their last-good values remain. The working BoJ policy series is checked separately.

**Card meaning:** annual nominal GDP describes size, not current growth. Percentage rates display%, periods retain their actual frequency, and absent YoY inflation never displays a raw index as a rate. Details show definition, successful check, attempted check and publisher update when known. The ECB MRO series uses effective dates; unchanged rates remain current after a valid source check. The FRED broad USD index uses a 14-day approximate reference window because its daily points are published weekly. Quarterly series use a 160-day approximate window from period end; monthly 50, annual 750. These are cadence estimates, not verified next-release schedules. Sources: [ECB rate definitions](https://data.ecb.europa.eu/data/concepts/key-interest-rate), [Federal Reserve H.10 schedule](https://www.federalreserve.gov/releases/h10/).

**Storage and collection:** changed evidence appends `revision_no`, including same-day corrections; unchanged value/period/status adds no observation. Requests have 25-second/4 MB bounds. Due times, backoff, cycle/dataset locks and per-series results persist. Statistical checks are daily; annual WDI checks weekly. Shared WDI/ECB datasets fan out once, including when selected through a country scope. Historical reconciliation is limited to overlapping windows:90 daily,180 weekly,760 monthly/event,1100 quarterly and 2200 annual days. Deeper periodic reconciliation remains future work. Page reads do not collect or publish. US assessment publishes once when its FRED inputs change without a US FRED failure; other countries remain unassessed.

**Evidence:** full gate passed 111 Node/79 Python tests, PostgreSQL/calendar/macro/news/owner/Positions checks,12 existing market-worker lifecycle cases, lint/types and an isolated production build. Final H.10 refinement passed 7 freshness tests, lint/types and all 21 working country/Coverage parity checks without writes. Eight bounded comparisons matched current original-source responses across daily/monthly/quarterly/annual/policy data. US/FR/AU/IR cards, source details, light/dark and desktop/narrow layout checked; no horizontal overflow. Original 295,482 observations and 32 protected news/context/Positions tables retain their prior hashes. Pre-change backup restored 66 identical tables; final backup restored 69 identical tables with valid constraints. Recovery details and every changed file: [migration ledger](fx-tracker-migration.md#country-data-maintenance--2026-10-10).

**Next action:** step 7, real-GDP growth. First inventory the already retained growth series and their definitions. Add a separate card with q/q or y/y, seasonal adjustment and annualisation. Check values against original sources before exposing them. Then step 8 replaces the two failed Japanese series and fills useful trading-country gaps. Step 9 adds unattended operation only after actual restart/sleep/timeout acceptance.

**Limits:** macro refresh covers existing statistical adapters. Shared Daily FX prices and FF calendar keep their own refresh commands; their saved state remains delayed until those owners run. No continuous collector, installed scheduler, new provider, AI, deep reconciliation or exact release-calendar mapping was added. Backup dumps remain private. News development stays paused.


### Daily refresh includes country data — 2026-10-10

**Architecture judgment:** the shared PostgreSQL store, retained source revisions and one statistical coordinator fit the current local scope. A new storage system would not fix source gaps or uncertain release schedules. Next useful data work remains real-GDP growth, useful country connectors, release-time mapping and deeper revision reconciliation. Current freshness uses approximate cadence; daily checks do not guarantee acquisition at the original release instant.

**Delivered:** manual Daily “Refresh Data” queues one durable job: prices first, then due country series through the same `macro_refresh.cycle` used by `macro:refresh`. Source cooldown/backoff, dataset/cycle locks, unchanged checks and retained corrections remain shared. Prices become readable while country checks continue. Progress includes both stages; the final concise result stays visible. A country failure cannot erase successful prices or last-good country observations. A failed price provider does not prevent the country stage. Missing Python and terminated workers report explicit failure; stale abandoned jobs still reconcile their heartbeat.

**Scope:** explicit Daily POST includes countries. Existing automatic price-gap recovery uses validated `?scope=prices` and does not invoke country collection. GET/polling remains a saved-data read. Standalone macro refresh remains available. FF calendar and news keep their current owners; no calendar/news acquisition or installed scheduler was added. Recent country datasets skip cooldown even when Daily prices refresh again.

**Verification:** full gate 112 Node/82 Python checks, database/calendar/macro/news/owner/Positions acceptance,17 initial process cases, lint/types and separate production build `research-check-build-nP1Iud` passed. Final startup/interruption handling then passed targeted lint and all 19 process cases, including an absent Python runtime. The process suite uses the real statistical coordinator/storage with an isolated one-series fixture adapter and no live provider calls. Full production build was not repeated for the final standalone worker error handler.

Working UI click: job `016910ed-d5d1-4ce3-99e8-8be110947ee9`, status partial; phase “Prices updated · Country series: 0 checked, 2 failed, 155 skipped”. Country result: 0 updated, 0 unchanged, 2 failed, 155 skipped; 0 observations and 1 macro run(s) added. All 33 protected pre-click observation/news/context/Positions table hashes remain unchanged.

**Next:** replace the two failed Japanese FRED series and add real-GDP growth before broader coverage. Exact release schedules and unattended runtime remain separate work. Public proof `/private/tmp/daily-macro-20261010/working-daily.png`; complete file ledger in fx-tracker-migration.md.


### Country-page cleanup — 2026-10-10

**Owner decision and implementation:** remove linked instruments, aggregate coverage and descriptive macro assessment from every country desk. The page now shows country title/profile, metric cards, calendar, then all news. Removed duplicated header country/status/description and shortened the back link. Cards retain actual period, source, current/annual/missing status and expandable check details. Coverage tool, Daily Macro Watch, assessment routes and saved evidence remain available. Country pages no longer query the complete Coverage dashboard just to render these removed notices. A missing macro response uses “No macro data.”

**Verification:** targeted ESLint and TypeScript passed. Working US/IR each showed six cards, none of the removed blocks, and calendar before news. Iran retains four explicit missing cards. Desktop 1280px and US 390px showed no horizontal overflow; temporary viewport reset. Proof `/private/tmp/country-cleanup-20261010/working-us.png`. No new tests/full build/DB/lifecycle rerun for this presentation-only change; no acquisition, schema/data rewrite, scheduler, credentials/dependency, file deletion/move/rename, commit/push or deployment. Agent tab closed; existing server/user tab retained. Six-file accounting: fx-tracker-migration.md.


### Content-first next step — 2026-10-13

**Owner decision:** start filling the site. First post covers the personal macro → scenario → execution → risk process. Positions represent current trading ideas; Vlad will describe and enter them himself. No historical trade import or fabricated entry/return is authorized by this decision.

**Prepared:** unpublished English draft `content/research/from-research-to-a-trade-plan.md`, based on active System 3.0 and Daily Decision Card. It covers context, setup, risk, management and review; omits account identifiers, balances and unverified performance claims. Retrospective descriptions and current snapshots are explicitly separated from entry-time evidence. Draft is not registered in `researchPosts` and does not appear on the site yet.

**Next actions:** Vlad fills 2–3 active Positions through the existing editor, with instrument, direction, entry price when known, rationale, invalidation and exit plan. Review/publish the first post using the existing Research content workflow. Then add one sourced market case or one position follow-up. Judge further development by these actual content needs; no CMS or new trading schema is needed for this step.

**Verification and launch:** inspected package scripts, Compose service, Research renderer and Position editor; reviewed active personal rules. Local launch: open Docker Desktop, `docker compose up -d postgres`, `npm run dev` from the terminal repository. No application/source/DB edit, provider acquisition, server startup, tests/build, credentials/dependencies, file deletion/move/rename, commit/push or publication. Five-file accounting is in fx-tracker-migration.md.

## Manual news refresh and ENG/RU — 2026-10-13

**Delivered:** Macro and country news have Refresh news beside existing controls. The button queues the existing due-only RSS pipeline, then reloads saved news. One durable job, shared CLI lock, source cooldown/backoff, heartbeat, timeout and explicit failures prevent duplicate collection and false success. GET/polling never collects. Country order remains profile → metrics → calendar → news.

ENG/RU sits beside theme. Cookie-backed initial rendering and client context preserve language across navigation/reload; switching language preserves entered form text and selected controls. Russian covers interface labels, forms, country profiles, statuses, dates, displayed metric numbers and About. Source reports/calendar event names and user-owned posts/Position text remain original. Stored values, IDs, evidence and trading calculations are unchanged. Metadata titles/URLs remain English; no bilingual SEO or machine translation is claimed.

**Acceptance:** full gate passed 115 Node/82 Python checks, DB/calendar/macro/news/owner/Positions, 19 market process cases, 10 news process cases, lint/types and isolated production build `research-check-build-UTg5Zv`. Final worker/request/label refinements passed targeted lint/types, 3 locale checks and the 10 news cases; full build was not repeated after those refinements. Browser checks covered Macro/country/World/Daily/Research/About, language persistence, text preservation, independent theme and 390px/1280px layouts without horizontal overflow.

Working Macro click completed at 2026-10-13 18:37:51 Warsaw: 17 feeds checked, 0 failed, 0 skipped. All 28 protected Positions/market/calendar/pre-click observation/context tables retained identical hashes. A successful source check does not make an older story new or expand reviewed Trading selection. Pre-change backup restored 69 identical public tables; final `2026-10-13T16-38-55.490Z-bec2c5ad.dump` restored 70 identical tables with valid constraints into `research_restore_1791909588891_e2567517`.

**Operation:** `news:refresh` is one due RSS cycle; `news:watch` runs while its foreground process/laptop runs. No installed scheduler, new source/provider, AI, paid service, dependency/credential change, post publication, Position edit, file deletion/move/rename, commit/push or deployment. Existing working server remains running. Content-first work remains the next priority. Complete file accounting: [migration ledger](fx-tracker-migration.md#manual-news-refresh-and-engru--2026-10-13).


## Matching news/calendar controls — 2026-10-13

World news and calendar use one shared toolbar: heading left, Refresh right; Day/Week/Month first on the next row, followed by section-specific filters. Counts/source metadata follow with common spacing. Main section gaps now use a stable class in both languages. Russian heading is “Мировые новости”.

Historical default, superseded by the today-only refinement below: days through tomorrow were folded by default. On Wednesday, Monday–Thursday are folded and Friday onward remain open. Warsaw civil dates handle midnight/DST/month boundaries; current reader as-of time owns the cutoff, not source-update age. Manual expansion/collapse survives filters and saved-data polling; counts still include folded events. Country calendar remains before news.

Targeted lint/types and 8 calendar/locale tests passed. Working Macro ENG/RU, light/dark,1280px/390px and US ordering checked; no horizontal overflow. Both period groups start at x26.40px; all toolbar buttons are36.52px high; both Refresh right edges are1253.60px on desktop. Mobile right edge also matches the section. Manual Wednesday expansion survived Month→Week. Screenshot `/private/tmp/macro-toolbar-20261013/working-panels-ru.png`. No full build/DB lifecycle rerun for this presentation/default-fold change. No acquisition, schema/history rewrite, dependency/credential/scheduler change, file deletion/move/rename, commit/push or deployment. Complete13-file accounting: [ledger](fx-tracker-migration.md#matching-newscalendar-controls--2026-10-13).


## News labels and today-only calendar — 2026-10-13

Owner refinement: All news is first, Market moving second; Russian labels are Все новости/Важные для рынка. Existing saved World/Trading readers and the default market-moving selection are unchanged. Calendar opens only today's Warsaw date by default; past and future dates fold. This supersedes the earlier through-tomorrow rule. Manual overrides remain available.

Targeted lint/types and8 calendar/locale checks passed, including midnight/DST/month boundaries and overrides. Working ENG/RU order and both news modes verified; all four future calendar groups are folded on October13. No source acquisition, schema/history change or full build/DB rerun. Proof `/private/tmp/macro-control-refinement-20261013/working-controls-ru.png`. Eight-file accounting: [ledger](fx-tracker-migration.md#news-labels-and-today-only-calendar--2026-10-13).


## Energy/geopolitical news recall — researched 2026-10-13

Vlad requires Iran/Houthi energy/shipping risk, Russian diesel access and Russia–Ukraine energy-infrastructure ceasefire developments in Macro. Preserve All news. Read-only snapshot:17 active/error-free feeds,1,032 articles and51 latest published events/13 reviewed. BBC diesel/ceasefire reports are already saved but strict Market moving rejects unreviewed, proposed or nonquantified energy cases; no dedicated crude/products/shipping feed or automatic OFAC connector is active.

Verified OFAC GL135, dated oil updates and attributed ceasefire statements. October12 oil gains and October13's14:20UTC easing/stable WTI are different observations, with competing supply narratives. Investing publisher RSS returned200/10 items; sampled dates lack timezone and reuse scope needs resolution. UKMTO is dynamically extracted; S&P direct request failed; GDELT's newest sample was delayed. No feed availability is presented as licensed near-live coverage.

Prepared reference cases, compact card contract and six-step plan: reviewed first useful cases → evidence-backed access/risk admission → two targeted RSS feeds → bounded official checks → common case updates →72-hour measured shadow/adoption. All source URLs, failure evidence and acceptance: [news plan section18](news-system-rebuild-plan.md#18-energy-and-geopolitical-news-coverage--plan-2026-10-13). No operational source/news/data edit, provider subscription, model, scheduling, app tests/build or deployment; this task is research/planning. Full five-document accounting: migration ledger.


## Reviewed energy news pilot — 2026-10-13

Four sourced updates now appear in Macro Market moving and relevant country/case views: October9 OFAC diesel authorization, October12 conditional Ukrainian energy-truce terms, October12 Saudi/Houthi oil-risk reporting and October13 opposing diesel-supply expectations. Each has WTI exposure and a short mechanism label. Crude supply risk, product access and a proposed truce remain distinct; none establishes lost barrels, delivered diesel or lasting peace. Two focused cases retain four stable occurrences. Reuters mirrors share one reviewed source identity; its reports are labelled Reported, not independent corroboration. Iran is affected/spillover, not inferred as the attacker.

Admission uses a shared typed energy contract, explicit reviewed exposure and new rule versions: shared-news-evidence-v6, decision-news-v2 and essential-news-v1.8. Unreviewed conflict headlines remain excluded. Casualty counts cannot satisfy quantified oil-supply evidence. All news now includes retained official, international and market reports as well as general news; existing reports and historical publications remain intact. Newer action dates sort before older official stories.

The combined review command imports facts and case claims under one pipeline lock, then publishes one coherent version. Repeating the same batch creates no new event clusters and retains the occurrence identities. A failed stage retains the previous published view; acquisition/review stages are not one database transaction. Corrections append history and use current knowledge time.

Acceptance: 122 Node/86 Python checks, SQL/DB,19 market/10 news lifecycle scenarios, lint/types and isolated production build passed. Final RU labels then passed targeted lint/types. Shadow and working projections passed source/date/WTI/case/All-news checks; repeated combined shadow import created0 clusters. Working ENG/RU,390px/desktop Macro and case views passed, with no horizontal overflow. Hashes of40 original table histories were unchanged. Before and final backups restored70 identical public tables with valid constraints. Exact files and artifacts: [migration ledger](fx-tracker-migration.md#reviewed-energy-news-pilot--2026-10-13).

Limits and next work: these four entries are curated facts, not a new live wire connector. Refresh still checks the existing17 RSS endpoints. Exact publisher instants remain unknown; these entries are withheld from primary-only Daily news. No intraday causal validation or price-direction signal is supplied. Add stable, permitted targeted source collection and bounded OFAC checks next, then measure misses and lag over72 hours. The proposed12-positive-event benchmark and90%/85% targets are not yet established. Positions and the unpublished process draft were untouched.


## Daily Bias validation — audited plan, 2026-10-15

**Owner request:** determine whether Daily Bias and 2-candle bias help decisions, using existing history. This is a researched implementation plan, not a delivered tester or measured trading edge.

### Facts: rules and actual data

- `calculateTracker(input, now)` is pure and already shared with Daily. Two-candle compares the latest close/forming price against the preceding candle body: strictly above → Long, strictly below → Short, inside/on an edge → Skip. It does not require a break of the preceding high/low.
- General Bias combines momentum, MA20, the two-candle term (±0.75), instrument-specific USD/DXY/risk inputs and available calendar context. Its threshold also depends on event importance and trend efficiency. The two labels are not independent votes. News Reasons and retained descriptive macro versions do not themselves add a directional score.
- Read-only PostgreSQL audit:70 retained contexts across7 Warsaw dates. The current v5 group has59 contexts; rerunning their exact saved inputs/as-of with the existing function reproduced1,062 card verdicts and close-bias objects, with0 mismatches/missing cards. These are correlated card observations, not1,062 independent trials or performance results.
- Operational D1 archive: most FX and gold have39 distinct raw dates, September7–October15;29 remain after the current weekday filter, including an unfinished last date. Crypto has40 dates; Yahoo assets have72–74 dates from July6. This is insufficient for a credible long-run verdict, especially after warm-up. Market local availability starts October5. Shared FF evidence covers October4–18, with acquisition from October5, not earlier years.
- Existing vault `morning-digest/backtest_v11_data/H1_hist/` and `H1/` cover January2022–July22,2026 across11 instruments. Eight are in Daily: XAU/USD, EUR/USD, GBP/USD, AUD/USD, NZD/USD, USD/CAD, USD/CHF and USD/JPY. Their merged histories contain29,277–29,611 H1 rows each. Shared August2025 overlaps have no conflicting OHLC in these eight files. Twelve historical EUR/USD rows fail OHLC geometry; preserve originals and exclude affected bars/windows with a recorded reason. Counts are not verified complete sessions.
- Legacy `backtest_data/` also has720 raw D1 rows each for gold/GBPUSD/AUDUSD, plus shorter intraday data. M5 gold/EURUSD histories may support a later13:30 study. The H1 fetchers request Europe/Warsaw; cached timestamps lack offsets. DST ambiguity, bar start/end meaning, weekend handling, missing hours and D1 aggregation agreement still need explicit checks.
- Long history lacks USD/PLN, which contributes to Daily's currency breadth. It also lacks historical common FF vintages/risk context and much of the wider Daily universe. Never silently treat missing inputs as neutral or call a seven-FX reconstruction the full current Bias. Gold's price-only path and its five available DXY dependencies are the cleanest first general-Bias pilot, subject to session/quality checks. DXY remains the existing five-leg synthetic approximation; it is not an independently tradable benchmark.

### Proposed scope and experiments

Keep two modes separate in every report:

| Mode | What it establishes | Boundary |
|---|---|---|
| Saved Daily | Evaluate the actual retained card/version and input references after publication | Short, irregular history; multiple refreshes are not independent opportunities |
| Historical reconstruction | Evaluate today's frozen price rules on older bars, with explicit available features/universe | Retrospective data, not proof of what the application displayed or knew in2022 |

Freeze these comparisons before reading outcomes:

1. Two-candle alone.
2. General Bias using the supported inputs for that mode.
3. The same general Bias with only its two-candle scoring contribution disabled in an isolated research variant. All other inputs, thresholds and dates stay identical. This tests incremental value.
4. Agreement/disagreement between the two labels, plus Skip/Sideways coverage. Agreement is a conditional subgroup, not independent confirmation. Neutral means no directional position; do not automatically label it a wrong forecast or a low-volatility forecast.

Use matched dates, decision/entry times and costs for baselines: always Long, always Short, preceding-candle direction and a simple MA20 direction. Also show coverage; a selective method must not win merely by omitting difficult dates. Report all-opportunity results with cash=0 separately from active-signal results, and Long/Short separately. No pooled claim that18 related instruments multiply the independent sample.

### Implementation sequence

1. **Freeze and validate data.** Create a read-only dataset manifest with source paths/revision IDs, SHA256, engine hash, catalogue/session policy, chosen universe and unavailable inputs. Merge overlap deterministically; reject conflicts. Verify finite positive OHLC, order, duplicates, gaps, DST and complete outcome horizons. Never repair source files in place or relabel acquisition time as historical availability. Compare H1-derived D1 against overlapping cached D1 before claiming compatibility; unresolved session differences define a separate research series.
2. **Replay a clock.** Call the existing JavaScript calculation, not a second Python formula. For each decision feed only bars whose intervals have ended. Form today's D1 solely from intraday bars already closed at that moment; historical full-day high/low/close must not enter that input. Align every DXY/breadth dependency to its own known cutoff. Preserve the existing lookback/warm-up semantics; record insufficient data instead of exploiting the engine's shorter-history fallback. Verify causality by changing/appending future bars and confirming earlier signals are unchanged.
3. **Fix decision times.** Primary intraday reconstruction:14:00 Warsaw, using H1 data ending by14:00. It approximates the active pre-session read with available resolution. A13:30 read cannot use the entire13:00–14:00 H1 candle; defer it until finer data covers required dependencies. Study a closed-D1 signal separately at the next valid session opening. Never combine intraday and closed-D1 rows as the same experiment. For saved cards, use publication/input availability, not an earlier nominal as-of, as the earliest usable time; select one predeclared observation per instrument/day/time rule.
4. **Evaluate direction before a trading strategy.** Primary horizon:1 trading session;3 and5 are secondary, not candidates for picking the nicest result. Score signed movement, hit rate with tie counts, mean/median ATR-normalised movement and favourable/adverse excursion after the signal. Freeze ATR at decision time. The economic proxy uses the first H1 opening strictly after the decision (15:00 for a14:00 read), then the corresponding opening1/3/5 trading sessions later; show this conservative delay explicitly. Weekend/holiday/gap handling must be data-backed. Exclude missing entry/exit intervals. These are separate labelled observations with overlapping outcomes, not a compounded account equity curve.
5. **Add execution costs without inventing them.** Store spread, slippage and overnight-cost assumptions by instrument; display gross and net results plus break-even cost. Where historical bid/ask or swap is absent, show cost sensitivity and name assumptions. No “net profit” assertion from OHLC alone. Stop/target variants come later; if both barriers occur in one available bar, use finer data or an explicit pessimistic/ambiguous outcome. Do not optimise exits to rescue an unhelpful signal. A later portfolio/trade-engine study must enforce overlap/exposure and the owner's separate book rules.
6. **Check stability and uncertainty.** Use chronological development/validation blocks; purge observations whose forward outcome crosses a boundary. Preserve a final time block before tuning; historical caches already used by other studies are not pristine untouched evidence. Publish year/instrument/side results and paired differences to baselines. Confidence intervals should resample contiguous time blocks jointly across instruments to respect serial dependence/shared USD exposure. Record every attempted variant; no threshold search on the final block. Forward saved observations remain the clean future test. This follows [time-ordered validation](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html) and [look-ahead/overfitting controls](https://www.quantconnect.com/docs/v2/writing-algorithms/key-concepts/research-guide).
7. **Deliver one small report.** Start with a local command using the existing Node/Python tooling, emitting `manifest.json`, `observations.csv` and a compact summary. Rows: instrument/mode/method; columns: eligible count, signal coverage, direction hit rate, net ATR movement versus baseline, adverse excursion and uncertainty. Include skipped-data counts and links to the exact input/decision/outcome for any row. A small Daily “Bias check” link can follow once results are useful. No broad optimiser, new trading dashboard, ML, provider subscription or database rewrite is needed.

### Acceptance and decision

The first useful delivery is a gold pilot plus independent two-candle tests on the seven available FX pairs. Reconstructed FX general Bias is explicitly partial until USD/PLN is available; full historical calendar/risk inputs remain unscored. A correct engine must reproduce saved inputs, pass future-data invariance and exclude invalid/incomplete windows. The report must show all declared experiments, counterexamples, costs and limited coverage.

Keep an input in Daily only if it adds stable, economically useful information relative to simple baselines and its ablation, with uncertainty stated. If evidence is insufficient, label it unvalidated. If two-candle adds no value, simplify its weight/display rather than add indicators. Predictive direction alone does not establish useful discretionary entry/exit rules; validation of the user's actual setups is a separate later test. Current trading rules and live Bias weights are unchanged.

**Completed this task:** read-only rule/data/calendar audit, local H1 geometry/overlap checks and saved-output parity. No backtest outcomes, tester/UI implementation, app build, live acquisition, database/Position/rule edit or new scheduler. Audit artifacts and every changed document are listed in the migration ledger under “Daily Bias validation plan — 2026-10-15”.


## Daily Bias tester — first delivery, 2026-10-15

**Implemented:** offline `npm run bias:backtest`, frozen `data/bias-study-v1.json`, read-only source adapters, the actual Daily calculation and an opt-in research-only two-candle ablation. Default Daily outputs/weights stay identical. The command never collects providers, migrates schemas or writes working DB data. Each new run has an exclusive output directory, source/implementation SHA256, declared costs/clock/splits, skipped-data counts, CSV observations, signals, JSON summaries, an optional full-input explanation, Markdown and HTML reports. Runs stay local under ignored `reports/bias/`; no new dependencies or installed worker.

**Two separate studies:** H1 reconstructs Warsaw-day candles at14:02 with an assumed2-minute close-publication delay, enters at15:00 and exits at the same hour1/3/5 weekday sessions later. Gold's price Bias uses available synthetic-DXY dependencies; seven FX pairs test two-candle/simple baselines only because long-run USD/PLN is absent. Original native D1 caches separately test closed two-candle on gold/GBPUSD/AUDUSD, entering the next retained weekday bar's open and exiting its1st/3rd/5th close. Full native-D1 general Bias is withheld. These modes have separate output arrays/CSVs; outcomes are not pooled.

**Source finding:** official Twelve Data documentation says D1 timezone overrides are ignored; the H1 downloaders requested Warsaw. The cached D1 and Warsaw H1 aggregation fail equality checks: gold110/589 matched days, GBP1/630, AUD4/595, at the declared strict OHLC tolerance. Therefore the H1 study is labelled a distinct research series and not a historical reconstruction of actual Daily screens. Reference: [timezone parameter](https://twelvedata.com/docs), [provider latency](https://support.twelvedata.com/en/articles/5203307-data-delays), [bar interval-start semantics](https://raw.githubusercontent.com/twelvedata/twelvedata-java/main/docs/GetTimeSeriesSma200ResponseValuesInner.md). The2-minute delay is typical-provider evidence plus an explicit assumption, not verified historical availability.

**Measured, bounded result:** gold H1 primary1-session set has802 eligible dates. Two-candle takes516 signals, direction hit rate50.2%; price Bias takes455,50.5%. Two-candle's incremental contribution versus the same Bias without it is−0.003616 ATR per eligible date under a0.025 ATR total-cost scenario,95% moving-block interval[−0.025357,+0.016277]. The contribution is positive in2025 and negative in2026; stable added value is not established. Agreement-only is a conditional subgroup, not independent confirmation. Native closed-D1 gold has571 eligible dates/413 two-candle signals,46.2% positive direction; mean gross+0.025437 ATR and approximately zero at the0.025 ATR cost scenario. See the exact report/JSON rather than rounded figures. These are overlapping directional observations, not account returns or validated discretionary setups; true spread/slippage/swap, old calendar/risk and pristine holdout evidence are missing. No Bias weight/label was removed or promoted on this evidence.

**Acceptance:**134 Node/86 Python checks,19 market/10 news process scenarios, lint/types/SQL/DB and isolated production build `research-check-build-C3Mucu` passed. Twelve new research tests cover future-OHLC/validity invariance, partial-bar cutoff, warm-up gaps, missing DXY dependencies, research ablation isolation, native next-open timing, exit-bar exclusion, availability, boundary purge, costs with cash periods, block intervals and report escaping. Saved-current-v5 audit reproduced59 contexts/1,062 cards with0 mismatches in a read-only transaction. Independent Python spot checks verified real-data ATR/two-candle and native next-open arithmetic. Hashes confirm all19 source files and8 implementation inputs match the final run. Browser file-URL policy blocked HTML viewing; no workaround was attempted. HTML has static unit checks, not visual/browser acceptance. The inert Markdown report was opened through Codex's file panel (queued).

Final run: `reports/bias/2026-10-15T09-51-54.294Z-df472157/`. Start with [report.md](../reports/bias/2026-10-15T09-51-54.294Z-df472157/report.md). The earlier H1-only run remains retained. Initial hypotheses, weights, thresholds, horizons and cost scenarios were not tuned after viewing outcomes; later work added the already-planned native closed-D1 mode/text report and removed floating-point cancellation in identical-method deltas.

**Remaining useful work:** verify source-native D1 session boundaries before any exact intraday-Daily performance claim; acquire only missing history needed for complete inputs; collect genuinely new saved observations at a consistent decision clock. Saved Daily currently gets parity/availability checks, not realised intraday outcomes because matching H1 dates are absent. There is no new link/page in Daily yet; the first deliverable is the command plus readable/exportable report. Full details and every changed file are in the migration ledger under “Daily Bias tester — 2026-10-15”.


## Signal-quality research priorities — 2026-10-15

**Scope:** recommendations and read-only diagnostics requested by Vlad. No new factor/filter/model has been validated or installed. Improve the take/skip decision on a defined setup and horizon; hit rate alone is not the objective.

### New source-quality finding: action before interpreting affected metrics

The saved NZD/USD H1 row for2026-04-29 at20:00 Warsaw is open0.58395/high1.71632/low0.58165/close0.58251. It satisfies the first tester's OHLC geometry check but produces229.85 ATR adverse excursion on the April29 short outcome. Same-hour AUD/USD high0.71330 and AUD/NZD low1.22016 imply an approximate internal triangular upper bound0.584595 for NZD/USD, far below the recorded high. This is a strong internal inconsistency, not independently source-confirmed proof of a bad print. All three raw rows/file hashes are retained in `/private/tmp/bias-next-research-20261015.json`.

Flag the affected NZD excursions and subsequent ATR-normalised windows as requiring source verification. A positive finite OHLC bar can still be unusable. Next data work: flag implausible intrabar spikes/gaps, compare with original M5 where available, verify cross-rate consistency and source session definitions, and document a reference-source resolution. Retain originals and an explicit quarantine/review decision; do not silently winsorise market crashes or delete outliers to improve performance. This NZD bar does not directly establish an error in the separate gold result. The first report remains an immutable initial study with this follow-up limitation; no outcomes were recomputed in this task.

### Research queue

| Priority | Study with current data | Pass question |
|---|---|---|
| P0 | Source sessions, spike/gap flags, cross-rate/M5 checks | Are signals and outcome paths based on credible, causally available prices? |
| P1 | Bias as a filter on the same mechanical setup stream: all / aligned / opposed / neutral | Does it improve cost-adjusted expectancy per opportunity and adverse risk without discarding too much useful activity? |
| P1 | Trend regime: ER10 and ATR state, evaluated separately before interactions | Does the same directional signal behave differently in persistent/noisy markets and different volatility states? |
| P1 | Entry location: signed MA20 distance in ATR and distance to prior closed-day levels | Is directional information lost by entering after an extended move? |
| P2 | Strength of two-candle body crossing, normalised by prior closed ATR | Does crossing magnitude add information beyond the current binary label and generic momentum? |
| P2 | Decision/execution timing and path: declared14:02/17:02 reads, simple H1 confirmation/retest and M5 first-passage checks | Is a useful move accessible before adverse excursion/costs, with no future-bar or optimistic fill assumption? |
| P2 | Long/Short asymmetry and DXY ablation | Is performance incremental to instrument drift/common USD exposure and stable over time? |
| Later | Small regularised expected-return/probability model from validated causal features | Does it beat simple baselines with calibrated held-out predictions and economically useful selectivity? |

Existing `trades_blocks2.json` contains four mechanical variants with252/444/706/209 rows. Its fields include fill_t/exit_t/R but not an explicit setup-creation/order-decision timestamp. The filter study must recover that decision time from the engine before using Bias; a later fill time cannot stand in for information available at order submission. Preserve the original entry/exit/risk assumptions or rerun both filtered and unfiltered paths under the same corrected data/execution model. Reconstruct outcomes rather than treating previous stored R as audited broker performance. Mechanical research does not override active personal instrument/book restrictions.

M5 caches actually inspected: gold348,347 rows from2022-01-03 to2026-07-26; EUR/USD352,376 from2022-01-02 to2026-07-26. This enables finer path/13:30 studies on those instruments after session/gap/availability checks, not a full-universe13:30 general Bias. Possible research labels include whether a declared favourable ATR barrier is reached before an adverse barrier within a fixed horizon; these are research labels, not new live stop/target rules.

Read-only gold H1 diagnostics: two-candle Long mean gross+0.0669 ATR and Short−0.0274 over the full sample; in2025 these are+0.1710/−0.1254, while2026 reverses to−0.0221/+0.0209. These are selected historical subgroups, not a validated long-only filter. Native-D1 gold has46.2% positive direction but positive mean gross movement; win frequency alone cannot measure usefulness. Measure payoff magnitude/tails and costs, with matched always-Long/Short and MA20 baselines. Never count MA20, momentum and two-candle as independent confirmations; they share prices. Distinguish signal selectivity, execution and position sizing so risk management is not misreported as predictive improvement.

### First bounded batch and adoption rule

After the data gate, preregister three experiments: setup-alignment filter, ER10 regime conditioning, MA20/ATR location conditioning. Start with gold, then replicate on EUR/USD before expanding. Study each alone, on the same timestamp/horizon/costs. Any bins/thresholds are fixed in advance or estimated only on the earlier training block. Record every attempted variant; limit interactions and parameter search. Existing2026 results have already been inspected and cannot become a new untouched holdout. Use purged chronological comparisons, calendar-block uncertainty/shared USD clustering, then genuinely new saved observations. Compare expectancy per trade and per eligible opportunity, drawdown/exposure under a defined portfolio model, activity retained and opportunity cost. A reduction in trades or a higher hit rate alone is insufficient.

The multiple-search problem is established in [Bailey et al., Probability of Backtest Overfitting](https://www.davidhbailey.com/dhbpapers/backtest-prob.pdf). Calibration means empirical frequencies agree with predicted probabilities; Brier/log loss mix several properties, so inspect reliability as well ([official calibration guide](https://scikit-learn.org/stable/modules/calibration.html)). Monthly/annual momentum evidence does not validate our two-candle intraday/D1 rule ([Moskowitz/Ooi/Pedersen](https://www.aqr.com/Insights/Research/Journal-Article/Time-Series-Momentum)). Deflated Sharpe/PBO belong to a later properly defined return/trial audit, not a Sharpe computed from overlapping forward-ATR rows.

Macro/news/positioning/volume features remain deferred for this historical study: old point-in-time calendar/news vintages, reliable consolidated FX volume, order book/open interest and positioning data are not in the audited set. A trained probability or an extra score must earn its display through calibration/new observations. No new UI filters or confidence percentage was added.


## Daily screening and news-risk audit — 2026-10-15

**Initial research checkpoint (before the delivered follow-up below):** research/proposal completed; no production filter or UI change. [Screening study](daily-screening-study.md) records the exact filter, evidence and delivery order. Start with a visible hard news-risk gate, then the existing strategy's fresh H1 setup/auction/location gates; keep Bias as context. The old233-day snapshot archive falls from10.83 to7.82 to0.89pairs/day after auction and B/B+ vetoes. This measures historical review load, not improved trading returns. Current D1 Daily does not carry those live H1 inputs.

Actual savedOctober14 Daily contexts already contained USD CPI at14:30 Warsaw. The approximately43hour-old calendar was excluded from technical scoring; warnings were inside collapsed cards, with no holding-horizon veto. Stale evidence must not erase known risk or mean clearance. Owner subsequently confirmed **1–3 days**. Proposed screening default: next three days; a specific idea checks releases through its planned exit. This preference is recorded, not yet implemented.

Exploratory gold802-date fixed-clock study: trend-only ER10≥0.45 reduces2-candle activity516→195 and mean net ATR+0.0028→−0.0506 at assumed0.025ATR costs. MA20/alignment/agreement/location screens show no established incremental gain; all paired intervals include zero. This does not refute the strategy's resting-limit location rule or establish a macro-regime effect. Full controls, causal timing/live-feed gaps, unresolved GBP review and new-forward acceptance are in the study. Independent1,604-row arithmetic/parity/source-hash verification passed. No production code/data/Position/rule change, live collection, test/build or scheduler.


## Daily scheduled-news/data gate — delivered 2026-10-15

**Implemented first two steps:** collapsed Daily cards show Skip/red release, Check data or No red news; nearest relevant release/time and D1 snapshot age are visible. The technical Ready label is now Catalyst + volatility; engine states/weights stay unchanged. ENG/RU, themes and responsive layout are preserved. No red news describes this screen only, not a valid setup or permission to enter.

`daily-news-data-v2`, context-v7: scan all known High releases on either exposed currency before display caps; default up to72hours, ending by Friday21:00 Warsaw under active System3.0. Explicit planned exit is supported by the pure selector, not a new Position editor field. Weekend holds are vetoed. Stale/missing/truncated/uncovered calendar windows cannot clear a pair; known future risks remain visible. Coverage uses as-of complete FF export membership per provider week; it does not certify complete world-news coverage or precise release timing. PLN remains unsupported by FF. Headlines do not supply automatic vetoes/direction.

The decision snapshot must be at most1hour old, have sufficient closed history/expected D1 and a current-day observation; DXY checks constituents. This is an operational screening policy, not tested alpha or verified live-quote latency. The existing18hour D1-cache freshness contract is unchanged. Client checks older than90seconds degrade to Check data if polling fails; known future risks remain. Current source-day/session labels remain provisional.

Refresh requests60 TD D1 rows instead of30, with the same symbol batches. Actual prices-only run succeeded17/17; FX/gold now have42closed weekday bars, crypto59, Yahoo65–66. FF refresh also succeeded, including selected released results. Read-only replay ofOctober14 at13:30 Warsaw now marks gold Skip for the already-known14:30 CPI despite the stale calendar. Old saved contexts are unchanged.

**Acceptance:**147 Node/87 Python checks;19 market/10 news process cases; calendar/owner/Positions/macro/news DB acceptance; lint/types and final isolated production build `research-check-build-NhMukF` passed. Final weekend/pinning changes received targeted DB/Node checks and a new build. Working API3000 returns context-v7 and the expected gate. ENG/RU/light/dark at390/1280px passed without horizontal overflow. Seventy-table backup restored identically with valid constraints;54unrelated tables and all original context rows are unchanged. Prototype v6 contexts created during preview remain immutable; final v7 avoids relabelling that earlier policy.

**Next:** connect fresh H1 auction/qualified-zone/sweep inputs, audit bar-end/arrival/first-touch/expiry, then add one Review/All shortlist and measure alert lead time/opportunity cost. Personal universe/GBP review, M15 setup/risk checks and holding-plan UI are not claimed delivered. No H1 feed/scanner, new predictive rule, macro-regime model, scheduler, dependency, Position edit, content publication, commit or deployment.


### Price-location screener direction — 2026-10-15

Confirmed: find instruments near meaningful D1 swing highs/lows and W1/D1/H4 FVG, with majors and selected minors. Preserve simple proximity states and separate news warnings. Match Vlad's reference chart: OANDA EUR/USD, D1 close17:00 New York (`America/New_York`); never assume a fixed UTC/Warsaw close. Owner's comparison candle: O1.12,H1.12113,L1.1113,C1.11565; verify exact date/session before comparing. A single OHLC candle is a price-source check, not sufficient evidence of a swing. Definition of meaningful swing, precise coverage and minor list remain to be agreed.

Implemented now: removed the standalone H1 gold/EUR/USD section, its button and unused component/styles. Existing cards, calendar and refresh remain. Prior research backend/evidence remains retained; no screener or OANDA connector is claimed implemented. Component lint, TypeScript and working-browser acceptance passed:0H1panels,18market cards, no horizontal overflow. Six touched files/purposes: [ledger](fx-tracker-migration.md#price-location-direction-and-h1-panel-removal--2026-10-15).


## H4-and-higher price-location screener plan — 2026-10-15

**Confirmed scope:** planning only. Approximate agreement with OANDA is acceptable; exact pip parity is not a prerequisite. Retain source/session metadata and reject gaps/bad prices. OANDA17:00America/New_York remains a visual reference, not a claim that the current feed uses identical session boundaries. No H1/M15/M5 inputs for this new screener.

**Exact D1 swing rule:** the middle CLOSED daily candle is a swing high when its high is strictly above both adjacent days' highs; swing low mirrors this with strictly lower lows. Equal extremes do not pass. The swing becomes known only when the following D1 candle closes. Store level time and confirmation time separately. No extra BOS/displacement/ATR significance gate is implied. Screening detects returns to these established levels.

**Proposed first universe,14instruments:** majors EUR/USD,GBP/USD,USD/JPY,USD/CHF,USD/CAD,AUD/USD,NZD/USD; new minors EUR/JPY,EUR/CHF,EUR/CAD,EUR/NZD,AUD/NZD,AUD/JPY; retain XAU/USD. This is data coverage, not automatic trading permission or a change to the owner's instrument rules. Existing other markets remain available. Exact minor list is a proposal.

**Source/history:** reuse Twelve Data and the existing shared throttle/credentials. Probe account access for each proposed symbol before committing coverage. Native H4 for3years from2023-10-15 to2026-10-15; native D1 for5years from2021-10-15. Derive W1 from complete provider-aligned D1 weeks. API supports4h/1day/1week and a5000row cap; check actual returned start/end, page older ranges when needed, never infer completeness from requested size. No new OANDA integration or paid provider is approved. Sources: https://twelvedata.com/docs ; https://support.twelvedata.com/en/articles/5214728-getting-historical-data .

**Detection:** D1 swings above; bullish3bar FVG when H(first)<L(third), zone[H(first),L(third)], bearish mirror L(first)>H(third), zone[H(third),L(first)]. Use closed H4/D1/W1 bars only. Formation/confirmation and later touch/fill evidence are separate. Preserve partial fills; record full fill/history. H4 cannot resolve intrabar event order. No order blocks or lower-timeframe confirmation layer.

**Storage:** reuse shared instrument identities and PostgreSQL source archives; retain timeframe/session, bar start/end, acquisition/availability, gaps and append-only revisions. Add typed H4 storage/selection without altering the current D1 readers. Derived levels/zones carry source revision IDs, boundaries, confirmation clock and lifecycle state. No per-pair files or independent calendars.

**Refresh:** initial backfill once; incremental closed-H4 updates after each H4 close, D1 after daily close, W1 after weekly close. A manual Refresh can check the forming H4 close for current proximity; a forming candle cannot confirm a new zone/swing. Show actual acquisition time; do not call an old H4 close a live quote. Automation is a later explicitly installed step, not running now. Share API budgets and last-good retention.

**UI:** keep the existing market overview. One compact price-location list: instrument, nearest D1 swing/FVG timeframe, level/bounds, distance, inside/near/far, touch/fill status and separate important-news warning. Sort by proximity, normalized with H4ATR for cross-pair comparison; freeze a simple Near cutoff before evaluating examples. No invented signal probability, grade or entry command.

**Delivery order:**1 validate EUR/USD and one new minor, actual history coverage/session metadata;2 backfill14instruments;3 causal D1 swing detector;4 H4/D1/W1 FVG and lifecycle;5 proximity list/current-price refresh and existing news context;6 compare chart examples and verify no future-bar use, stale-source fallback, gaps/DST and lookahead-free confirmations. First verify usable screening, not trade expectancy. No implementation/data collection/build was performed for this planning task.


## H4-and-higher price-location screener — delivered 2026-10-15

**Delivered:** Daily opens Screening: near/inside candidates, one All pairs disclosure and one rules/coverage disclosure. All markets retains the18 previous cards. Scope: XAU/USD; EUR/USD, GBP/USD, USD/JPY, USD/CHF, USD/CAD, AUD/USD, NZD/USD; EUR/JPY, EUR/CHF, EUR/CAD, EUR/NZD, AUD/NZD, AUD/JPY. No input belowH4 is used by this screen.

D1 highs/lows use the owner's strict3bar pivot: known after the following D1 closes. Closed3bar wick gaps form H4/D1/W1 FVG; W1 requires all five weekdays. Later H4 ranges retire taken swings/fully filled gaps and retain partial mitigation. Formation never uses a forming candle; an observed formingH4 may update mitigation. No intrabar event order is claimed. Near means≤0.25ATR14H4, frozen before inspection; this is an initial review-distance setting, not an optimized edge. Price is a saved nativeH4 close with check time, not a streaming quote. Rows older than4h15m are withheld from the shortlist.

**Data:** existing Twelve Data key and shared8credits/minute throttle; additive migration049 and context-v9. Real bootstrap28/28series succeeded: nativeH4 from2023-10-15, nativeD1 from2021-10-18, roughly4,757–4,784H4 and1,292–1,304D1 observations per instrument after the common weekend policy. W1 is derived. Native UTC provider sessions are retained; historical H4 phase can start13:00 and is not forced to00/04/08. Exact OANDA17:00NY parity is not promised. Invalid OHLC rows are quarantined and visibly reduce coverage; sources/prices are never repaired. Original source revisions, session identity, observed times and typed H4/D1 bars remain auditable.

**Refresh:** Screening Refresh Data queues the existing singleton worker with scope=poi. H4 fetches a7day overlap after bootstrap; D1 skips a same-UTC-day repeat. While local Daily is visible/open, a guarded refresh runs after the nativeH4 close+2minutes. Working auto refresh succeeded28/28 series checks (including same-day D1 skips) and updated the shortlist5/14 at18:05Warsaw. There is no installed scheduler or update guarantee when the page is closed. All markets retains price→due-country refresh. Calendar/news collection remains separate. News is a saved next72h High-release warning, not permission to trade or exhaustive geopolitical coverage.

**Integration:** new minor instrument routes work without invented legacy Bias. Evidence/API/Positions pin the original optional price-location row; old captures remain unchanged. Context fingerprint excludes the rolling screen clock, includes decisions/source identity. Real14instrument calculation fell22.7s→0.82s using numerical timestamps/binary search, with unchanged rules.

**Verification:** full gate170Node/96Python plus PostgreSQL/owner/Positions/calendar/macro/news and19market/10news process checks passed. Final171Node tests, lint, TypeScript and exact separate production build passed. Independent Python verified70displayed points across14instruments against85,387as-of source rows: formation/confirmation, mitigation, untaken levels, ATR/distances. Browser checked ENG/RU,390px/1280px without overflow,18old cards,14pair disclosure, newEUR/JPY pinned route and actual auto refresh. Backup restore matched70public tables/constraints;62unrelated table digests and every pre-backup context row are unchanged. Real Positions/post/news/calendar were not edited.

**Limits / next:** not a tested entry strategy or alpha claim. Missing source history, bad-row quarantine, native-session differences and uncertain calendar completeness stay visible. Validate actual chart usefulness on fresh days; record accepted/rejected POIs before considering more pairs or optimized thresholds. No H1 promotion, new dependency/account/paid service, unattended scheduler, commit/push or deployment.

All source/test/document paths and retained proofs: [migration ledger](fx-tracker-migration.md#h4-and-higher-price-location-screener--delivered-2026-10-15).


## Unified Daily filter and untouched FVG — delivered 2026-10-15

**Owner rules / UI:** Screening is a state filter beside All markets, Elevated uncertainty and Catalyst + volatility. No separate Daily screening panel or alternate pair list remains. One stable list contains the existing18 markets plus six minors; filtering reuses the same card objects/order and expansion/search state. Candidates receive a small H4/D1/W1 FVG or D1 swing tag in the common list. The filter remains visible at zero. H4+ source coverage remains14 instruments; the other10 retain D1 cards and have no invented POI. Minors use the same card shell, actual H4 quote/time, news checks and context/Positions links; unavailable legacy Bias is omitted.

**FVG:** price-location-v2 removes a zone at its first observed touch, including exact boundary contact and a forming H4 touch. No partial-fill survivor or first-touch exception. D1 ranges also reject touches before the three-year H4 history starts. Formation still requires three closed candles; strict confirmed D1 swings are unchanged. Source gaps/quarantine and native-session limits remain visible; absence of a recorded touch is bounded by saved history. Proximity stays≤0.25ATR14H4. The fresh18:23Warsaw snapshot has zero candidates; no threshold was widened to manufacture a result.

**Red news:** daily-news-data-v3 uses a shared explicit title/currency/High-impact policy: consumer CPI/core CPI, PCE/core PCE, US nonfarm payrolls and policy-rate decisions. Speeches, minutes, press conferences, PPI, GDP, retail sales, ADP, ordinary employment/unemployment and regional CPI do not veto. They remain calendar/context facts and can still affect the unchanged legacy volatility classifier. Both FX currencies count; the existing up-to72h window, Friday21:00Warsaw boundary and incomplete/stale-data warnings remain. POI/news display uses the same admission policy. Rule matching is conservative; new provider titles need an explicit reviewed alias.

**Refresh / evidence:** the single Refresh Data button uses scope=all under the existing singleton:17 legacy source series →28 H4/D1 checks →due country checks. Same-day D1 skips and shared8credits/min throttle remain. Native-H4 automatic refresh still uses poi-only and works while local Daily is open/visible. Context-v10 retains original optional POI/news policy; older contexts and Positions are not recomputed. Detector version and immutable source-series selection policy are separate. Historical v1 pages retain their old rule explanation.

**Acceptance:**179 Node/99 Python, PostgreSQL/owner/Positions/calendar/macro/news,21 market-process/10 news-process cases and isolated production build passed. Final interface/history-label changes passed lint/types and a separate production build. Independent Python verified70 displayed points from85,401 saved source rows across14 instruments, including no post-confirmation touch in H4 or closed D1. Working ENG/RU,24 cards,zero-candidate filter,minor expansion and390px no-overflow checks passed. Actual UI refresh `ec74c09e-41f1-468a-a92f-80ae3920af2d` succeeded202/202 at18:22:54Warsaw:45 price/POI slots and157 due-country skips,0 failures. Backup restore matched71 public tables;64 unrelated table digests and all pre-backup contexts are unchanged. No Position/post/news/calendar edit, source rewrite, new dependency/credential/provider, installed scheduler, commit/push or deployment.

All33 source/test/document file purposes and retained proofs: [migration ledger](fx-tracker-migration.md#unified-daily-filter-and-untouched-fvg--delivered-2026-10-15).


## Daily copy cleanup — 2026-10-15

Removed the owner-listed explanatory text: snapshot-age/Refresh prices lines, news-window/Friday/setup boilerplate, global calendar-coverage prompt, persistent success notice, Markets heading, news-check timestamp and Methodology. POI summary count/rules prose is also removed from the shared detail component; shared news components omit generic coverage paragraphs. Cards retain concise risk badges, actual release names/times, technical values, POI tags and links. Active refresh progress and actual failures remain brief.

Verification: targeted ESLint/TypeScript passed. Working Daily expanded all24 cards with zero listed English/Russian strings, switched Screening/All, and showed no horizontal overflow at1280px/390px. Browser language/viewport restored. UI-only change; no new tests/full build/provider acquisition were needed. All nine changed file purposes and screenshots: [ledger](fx-tracker-migration.md#daily-copy-cleanup--2026-10-15).


## Fundamental analyzer — USD/EUR audit, 2026-10-15

Owner approved work after saving the existing terminal changes in `0ca699c`. Added `fundamental:audit`, a shared-store read-only inventory, 67-series CSV and [source/network audit](fundamental-source-audit-2026-10-15.md). One repeatable-read snapshot has 141,207 numeric observation versions, no exact publisher instants, incomplete calendar period evidence and no euro-area aggregate identity. Six public Eurostat/ECB probes passed; EA21 national/aggregate distinctions, estimated HICP flags, SAAR/q/q, DFF/target and MRO/DFR contracts are explicit. The October2025 CPI/unemployment gaps are publisher-confirmed and remain gaps.

The command performs no collection/publication, reads no Position content and rolls back. Cutoff tests cover future availability/publication/vintage, revisions and invalid values. Full Stage1 readiness is not passed: missing critical inputs, historical-vintage access and release lag remain. Next: additive shared economy identities, then existing-adapter coverage and release-aware checks. No scores, AI/provider spend, operational schema/data/UI changes, installed scheduling, push or deployment. Verification and complete file accounting: migration ledger.


## Research-assistant reliability — owner clarification, 2026-10-15

Updated the analyzer plan around dependable daily research, with checked provenance/release freshness and explicit uncertainty. Prepared separate [analyst](prompts/fundamental-analyst-v1.md) and [verifier](prompts/fundamental-verifier-v1.md) prompt contracts. They require exact evidence/candidate hashes, per-claim decisions, conditional mechanisms/contradictions, independent context and deterministic publication controls. No active agents, API calls or model/budget selection. The former mandatory trading-utility gate is superseded by research reliability and morning-usefulness acceptance; earlier study outcomes remain historical records.

Next remains shared economy identities and official USD/EUR data readiness. Runtime/schema/UI/Positions remain unchanged. Documentation checks/file accounting: migration ledger.


## Shared economies and official USD/EUR facts — delivered 2026-10-15

Added shared ISO currency/economy identities, country membership periods and source-series links in PostgreSQL050. Euro area is a separate currency union, not a synthetic country or an average of four desks. Existing 193 source-series UUIDs and all 295, 759 original observations retain identical contents. Seventeen additional country identities are inactive structural records for the full 21-member union; original 21 active desks stay unchanged. Existing country/globe/Positions routes and saved contexts are preserved. A stable union ID and `/macro/economies/euro-area` prepare future explicit globe selection; no country click was redirected and the globe component was not changed.

The existing macro coordinator now includes Fed target bounds, headline/core PCE, four EA21 Eurostat aggregates and canonical ECB DFR/MRO. Real working bootstrap: 10 new series, 7, 984 observations, 14 immutable normalized-response snapshots; 0 failures. One shared ECB MRO fetch updates its old national bindings and new union binding; four national series were unchanged. Repeated scoped commands added 0 observations. Shared current-model links do not copy data into a parallel analyzer store. Source response URLs exclude credentials; source/vintage/publication/first-known times stay distinct.

Added read-only Macro economy API/pages for US and euro area with exact observation IDs, native units, source definitions/status and shared FF calendar. US GDP SAAR and EUR q/q remain distinct; core/headline SA index values are not mislabelled as released YoY rates. Estimated HICP flags remain visible. API returns `releaseReadiness=not-verified` and no interpretation. These are fact profiles, not finished morning readiness or active AI analysis.

Acceptance: full 183 Node/105 Python, SQL/DB, 21 market/10 news process cases and isolated production build passed on a restored copy; final source/SQL and fresh-bootstrap tests plus lint/types/build passed. Working fast checks and 21 country/Coverage parity passed. Browser checked ENG/RU, 390 px/1280 px, source disclosure, memberships and working 3000 route without horizontal overflow. Both pre-change copies restored 71 tables; final backup restored 76 identical tables/valid constraints. 64 original tables and all prior observations/series/countries are unchanged. Complete source paths, commands, recovery and limits: migration ledger/operations. No AI/model/provider spend, rule change, installed scheduler, file deletion/move/rename, commit/push or deployment.


## Currency-support ranking pilot — 2026-10-15

pilot currency-support ranking 0–10 with fixed factor weights, exact evidence/review bindings, immutable history and `/macro/rankings`. The owner selected currency support, not economic health, as the primary ranking. Known releases now advance healthy macro collection without bypassing failed-source backoff. Current USD/EUR scores remain withheld: official-release, external-position and current risk/review gates are open. OpenAI authentication/model visibility passed; owner authorized connection only, with generation disabled and zero budgets. See [method and limits](fundamental-ranking-method.md). Verification and every changed file are in the latest migration-ledger entry. Next: authoritative release/version contracts and comparable external evidence, then an independently adjudicated review benchmark before paid activation.


Existing country/globe routes, Positions, saved contexts, source UUIDs and observation history remain unchanged. The ranking reader uses one shared cutoff and shows unavailable scores with specific reasons. Pilot weights (policy40/activity25/external15/risk20) and the horizon are explicit design choices; they are not validated coefficients. Missing factors do not become neutral or change weights. Separate prompts/API contexts, typed number/citation checks, retained failed reviews and gated publication are implemented. Automated agents are connected but disabled by the owner’s zero-budget setting; no live economic judgement or real score has been generated. Existing analyst/verifier specifications remain historical design context; new support-specific prompts match the implemented schema.


## One-run allowance and current ranking readiness — 2026-10-15

Owner authorized at most USD 1 for one current comparison after data checks. Recurring generation stays disabled; no new permission is needed for this allowance. Implemented explicit run-bound CLI allowance/preflight, whole-universe readiness before provider I/O, stable grant/role/economy reservations and duplicate-attempt protection. The existing daily/per-run lock and unknown-usage holds remain; a UTC-day change does not replenish the run. Default config/key/schema were not edited.

Two fresh working preflights abstained before any model request. The due shared FF check succeeded:111 events,0 schedule revisions,7 results,0 unmatched. Latest packet `a912b944-539c-4647-983e-a0885eba1c50`,23:13 Warsaw, has only official-release and external-position readiness codes for USD/euro area. Current scores are still unavailable. The official-current success path and external data contracts are unfinished implementation, not a problem solved by payment. Model quality and pilot weights are not declared validated.

Next: official source release/version proof → comparable BEA/ECB external position → histories/policy/risk evidence → first four-call comparison within the unused USD 1 allowance → reviewer/weight/morning-cycle validation and unchanged-evidence reuse. Then currency expansion and explicit euro-area globe selection. [Detailed order and acceptance](fundamental-ranking-method.md#one-run-attempt-and-remaining-work--2026-10-15).

Acceptance:204 Node tests plus fast Python/lint/types passed; targeted PostgreSQL cases passed on a restored copy, including concurrent duplicate attempts, grant/universe mismatch, retained unknown usage and a previous-day reservation. No new paid requests, scheduler, commit/push/deployment, deletion/move/rename or Position rewrite. Working snapshots: each preflight changed only its retained-run table; the free calendar check changed seven expected calendar tables (five append archives/links and two health records). All 73 other public tables retain their initial digests. Full build/process suite was not rerun for this CLI/budget increment. All14 source/document paths and private proofs: latest migration ledger.


## Standing AI budget — owner change, 2026-10-15

Owner set a permanent application budget of USD 0.25. Config now has enabled=true, dailyUsd=0.25 and runUsd=0.25. The daily counter uses UTC; reservations and known/unknown usage continue to count. This supersedes the zero recurring-budget statements in earlier checkpoints. The previously approved one-run USD 1 allowance remains a separate explicit exception, with no automatic use. No scheduler or paid analysis was started. Current source-readiness and separate-review publication gates still apply.

Verified the effective CLI configuration and working read-only ranking API; both use the enabled config. Eleven mocked agent/preflight tests passed. No source/model/rate/key/schema/data changes beyond this configuration and documentation. Complete eight-file accounting: latest migration ledger.


## Seven-currency ranking scope — 2026-10-15

Owner requested GBP, NZD, JPY, AUD and CAD. All seven currency rows/profile routes now work in `/macro/rankings` and `/macro/economies/{slug}`. Reuse existing country/economy/source identities; no schema/data migration or acquisition. Saved series:US19, euro area6, GB8, NZ7, JP13, AU13, CA7. These counts include annual/FX/legacy facts and do not imply ranking readiness.

Added `currency-support-v2` with the expanded universe; v1 JSON, prior packets and exact weights/anchors/horizon are preserved. New currencies have explicit unverified source-contract gates; annual data, FX, a call-rate average or a monthly target row cannot certify required current policy/statistics. US/euro-area critical selection now checks exact source/series/indicator/frequency and includes payroll readiness. Shared calendar evidence covers all seven currencies, with known-time/revision controls. Current comparison still requires all members; no partial weights/neutral missing scores. Budget remains USD 0.25 per UTC day/per run, plus the separate unused USD 1 exception; expansion does not authorize a higher budget. No AI call/scheduler.

Verified210 Node/109 Python, PostgreSQL/process checks and exact isolated production build `research-check-build-EcCSvG`; final sequential-reader PostgreSQL passed. All81 working public tables retain prior digests. All seven APIs/pages return200 with unchanged prior facts; three old research runs and0candidates/reviews/publications/spend events remain. English/Russian names, profile navigation/GBP calendar and translated NZD gaps passed at1280px without overflow; original locale restored. Source gaps and native-data work remain; no current real score is claimed. [Coverage/next work](fundamental-ranking-method.md#seven-currency-scope--2026-10-15); all19 file purposes and proof paths: latest migration ledger.

## Official statistics and release checks — 2026-10-16

Added 40 shared source series and 4,876 observations for GBP, CAD, NZD, JPY and AUD. The archive now holds 308,619 observations. Thirty-eight series have bound publisher-edition checks. New data feeds the existing Macro store, country desks and ranking packets. JPY additions cover CPI; broader Japanese activity and external accounts still need native contracts. No current score is published.

Release checks bind exact observations, source definitions and retained response snapshots. Full units, growth basis, rolling periods and liability signs stay explicit. Country cards preserve fractional percentages and published annual inflation. Lossless source/edition defaults keep all 168 current evidence items within the model request limit. Facts and original news are preserved by a reconstruction hash check.

Verified 221 Node/150 Python tests, PostgreSQL, 21 process checks and an isolated production build. All 303,743 preceding observations, 203 source-series rows, identities and three old packets match the pre-intake restore. Positions and unrelated tables retain their digests. Final backup restores all 82 public tables identically. Budget remains $0.25 per UTC day/run; no AI request or spend event. The separate first-run $1 allowance is unused.

Next: native policy targets/decisions/guidance; remaining US/euro-area release proofs and Japanese inputs; comparable external histories and typed calculations; fresh calendar/risk review; evaluated analyst/verifier pilot. RBNZ public requests returned HTTP403. Details, limits and proofs: [source intake report](fundamental-source-intake-2026-10-16.md). Every touched file and purpose: latest migration ledger.


## Dynamic currency-strength clarification — 2026-10-16

Owner clarified the requested metric through JPY funding/carry and BOJ tightening: a dynamic index of fundamental currency strength, with a current level, direction of change and reviewed explanations. Default evidence context is 36 months, selectable 12/24/36. A weak currency can already be improving. A price response is a separate observation; a hike alone does not establish falling USDJPY. The existing pilot horizon/weights remain historical records pending a new method version.

Implemented read-only source history in each seven-currency profile and `/api/macro/economies/{economy}/history?months=12|24|36`. Original values/IDs, known/publication/vintage times and native unit lineage are retained. Completed reporting periods overlapping the window are included; incomplete/future data and silent truncation are excluded. Coverage is explicit. The ranking now has a hard `history-context-gap`: exposing history does not yet bind it to the model input or produce dynamic scores.

Verified 223 Node/150 Python tests, PostgreSQL boundary/API/read-only checks, process cases and production build `research-check-build-Ep1UXT`; all seven live history APIs200. Prior observations, source ownership, snapshots, assessments and pinned contexts were preserved against the pre-increment restore. A concurrent existing refresh advanced operational caches/archives; it was not rolled back. No paid call, new assessment preparation, schema change or scheduler. Budget remains $0.25 per UTC day/run.

Next: fill required historical gaps; verified policy targets/paths and relative comparisons; frozen temporal inputs and typed calculations; calibrated dynamic method and published trajectory; independently reviewed price attribution. New v2 prompt files are inactive drafts. [Definition, example and limits](fundamental-dynamic-strength.md). All files/purposes and private proof paths: latest migration ledger.

## Monetary pilot and pair-bias test · 2026-10-16

Shared Macro now includes six BIS policy benchmark histories and an ECB effective-event backfill. Target midpoints, native targets, call-rate averages and the ECB deposit facility keep separate identities. New benchmark data do not clear full-ranking readiness gates.

The monetary pilot uses common seven-currency medians, a fixed0–10 formula and exact source IDs. Host arithmetic and separate model review govern publication. New facts, failed/stale checks or publication expiry suspend the affected board until explicit review. Page reads never call providers or models. `monetary:support --run` is explicit; no scheduler. Raw structured outputs are retained before validation. The first failed output predates that retention fix; its usage remains in the ledger.

Interpretation and validation limits:[dynamic contract](fundamental-dynamic-strength.md), [test](fundamental-pair-backtest-2026-10-16.md). No full fundamental score, causal FX attribution, validated pair signal or automated trading is delivered. Current pending gaps remain visible under one collapsed control.
