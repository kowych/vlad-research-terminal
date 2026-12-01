# FX Tracker → Daily: stage 1 baseline

Status: stages 1–3 implemented. Daily is the native React Tracker backed by the persistent cache and refresh worker. Full command acceptance and Positions storage are later stages.

## Product contract

- `/daily` becomes the native React FX/market Tracker. It has no daily-note archive.
- Keep the current 17-market universe plus synthetic DXY context. Preserve proxy/index labels.
- `/positions` stores instrument dashboards with `active`, `waiting`, `completed` statuses. Status filtering/storage and dashboard editing are separate later work; these are not broker outcomes.
- Follow the site's existing typography, theme and responsive design.

## Launch and refresh contract

| Entry point | Current implementation | Required migrated behaviour |
|---|---|---|
| Terminal development | `npm run dev` (`next dev --webpack`) from this repository | Open `/daily` at the URL printed by Next.js; show last-good cached data without opening old HTML |
| Terminal production | `npm run build -- --webpack`, then `npm run start` | Same data contract; configured local worker/data paths documented |
| `digest` shell alias | `python3 /Users/vladmuklanovich/Documents/Brain/morning-digest/morning_digest.py` | Retain alias/path and existing JS publication; add JSON sidecars consumed by terminal |
| `roy` shell alias | `bash /Users/vladmuklanovich/Documents/Brain/morning-digest/roy.sh` | Retain separately scoped Roy/calendar publication; it is not a full OHLC refresh |
| Tracker open | Newer file/browser cache, then calendar/news; no cache → Refresh prompt | Read persistent snapshot; expose missing/stale/partial data; no full digest merely from opening page |
| Refresh Data | Throttled Twelve Data D1 batches plus Yahoo, calendar and context news | Server job, progressive results, shared provider budget, duplicate-job prevention and last-good retention |
| Gaps | Source auto-refreshes if latest aggregate market date lags expected weekday | Preserve recovery intent; check per-instrument and asset sessions so one current pair cannot hide another gap |

Aliases were inspected in `.zshrc`, target scripts exist, and `bash -n roy.sh` passed. Full startup, live providers and command execution have not been verified. Never run `roy` as an offline smoke test: it invokes a Claude ingest and then updates vault data. Its prompt currently includes outdated Roy indexing into `index.md`, inconsistent with current author-only routing; correct in a separately reviewed change before workflow acceptance. Do not copy the shell script into an HTTP endpoint or accept arbitrary shell command input.

The legacy full digest invokes `market_context.py` after digest generation; its H1/H4/D1 provider-throttled stage is documented as roughly 8–9 minutes in source. Manual D1 refresh is a different workflow. Migration must not promise instant full regeneration.

## Dependency boundary

| Source file/input | Actual role | Port strategy |
|---|---|---|
| `morning-digest/levels_tracker.html` | UI and D1 calculations/classification | Native components; pure calculation port checked against frozen reference |
| `levels_data.js` | Cached OHLC, source metadata | Additive JSON snapshot, server adapter; retain old output |
| `market_context.js` | Regime, events and linked headlines | Typed context slice with separate freshness/source timestamps |
| `trading/projects/dashboard_data.js` | Calendar fallback used by Tracker | Preserve fallback semantics and narrower Roy publication |
| `market_context.py` | HTF/context and Levels publication | Keep Python engine; additive JSON at publication boundary |
| `runtime_io.py` | Atomic publishing | Retain for complete-file publication |
| `td_throttle.py`, `.td_credits.json` | Cross-process Twelve Data credit budget | Retain/coordinate with manual refresh worker; do not unlink active state |
| `.brain_config.json` | Provider configuration | Server/worker only; never expose or copy into fixtures/client assets |
| `morning_digest.py`, `roy.sh`, auxiliary content inputs | Existing commands | Remain at their original paths initially |
| `market_context_history.js`, scanner ledger | Surrounding system context/history | Preserve source; migrate only if consumed by Tracker/explicit later feature |
| Bulk backtests/bytecode/Finder metadata | Research or local clutter | Exclude from terminal transfer; do not delete |

The initial bridge assumes the terminal and vault share the local machine. A hosted deployment requires a separate worker/synchronisation arrangement. Existing official FX reference rates are not OHLC and cannot replace the Tracker providers.

## Frozen compatibility reference

`tests/fx-tracker/` contains:

- `manifest.json`: source hashes, capture metadata and allowlisted extraction inventory.
- `legacy-reference.js.txt`: exact allowlisted declarations from source Tracker, plus a calculation-only adapter. No UI startup, DOM, network, secrets, ingest or file writes.
- `fixtures/input.json`: raw OHLC and the minimal regime/calendar slice from the saved 2026-09-21 snapshot. This is historical test data, not current market data.
- `fixtures/scenarios.json`: six fixed dates/input variations.
- `fixtures/expected.json`: frozen outputs for future implementation parity.
- `replay.mjs`: isolated deterministic clock execution of the reference.
- `baseline.test.mjs`: golden replay plus behaviour assertions.

Run from the repository root, without provider keys, PostgreSQL or a running app:

```bash
TZ=Europe/Warsaw node --test tests/fx-tracker/baseline.test.mjs
```

Covered output: instrument order and active filter, currency strength, macro surprise read, volatility metrics/ATR, patterns, forming/closed markers, bias strip, synthetic DXY and plain verdicts. Scenarios cover current/forming D1, closed D1, weekend FX versus crypto, missing DXY constituent, stale cache, and quiet versus catalyst states. A future React calculation module must be tested against these frozen outputs, with tolerances for floating-point values only where justified. Do not regenerate expected output merely to make a changed implementation pass.

The reference establishes observed behaviour, not validity of trading heuristics. Fixed legacy pattern percentages and synthetic DXY approximations require preserved labels. Stale snapshot handling, job lifecycle, calendar grouping, theme and DOM rendering need further integration/browser checks in later stages.

## Stage 1 validation and remaining checks

Completed: 10 offline baseline tests; no source files or runtime snapshots republished; frozen inputs contain no credentials; startup/alias paths inventoried; relevant bundled Next.js guides read. No existing application files or uncommitted work were replaced.

Before stage 2: check local database migration state, server-side paths/configuration, background-worker mechanism and provider credentials without printing them. Implement additive JSON publication, persistent cache and read/status endpoints before the React screen. Then verify cold/warm startup, live Refresh and `digest`/`roy` publication with explicit source ages, provider failure, multi-tab refresh and Warsaw DST boundaries.


## Stage 2 — server bridge and persistent cache

Migration `029_fx_tracker_cache.sql` adds `fx_tracker_cache` (last-good market/feed records) and `fx_tracker_refresh_jobs` (persistent progress/terminal outcomes). It is included in the canonical schema and has been applied to local PostgreSQL. Existing macro tables are preserved. The PostgreSQL pool now also persists in production so polling does not create a new pool on every query.

### Configuration

The local `.env.local` has the vault path, explicit refresh enablement and a private random refresh token. `.env.local.example` lists the settings without a real token. `DATABASE_URL`, provider keys and paths stay server-only. The worker defaults to this project's `.venv/bin/python` (existing psycopg runtime); override `FX_TRACKER_PYTHON` with an absolute executable path if needed.

```text
FX_TRACKER_VAULT_PATH=/Users/vladmuklanovich/Documents/Brain
FX_TRACKER_REFRESH_ENABLED=1
FX_TRACKER_REFRESH_TOKEN=<private random token>
```

Do not expose the refresh token in browser code. Development permits explicitly enabled same-origin localhost POSTs; production POSTs require the bearer token unless explicit same-origin loopback local mode is enabled (see stage 3). Read-only market snapshots do not include provider configuration, Roy details, scanner ledgers or absolute vault paths.

### Endpoints

- `GET /api/fx-tracker`: imports the configured source snapshots into PostgreSQL and returns 17 markets, their actual generation times, provider/proxy labels, bar dates and gap/freshness states, plus separately dated calendar/news/context feeds. This request never fetches provider data or invokes digest.
- `GET /api/fx-tracker/refresh`: latest persistent job status/progress; marks jobs abandoned after ten minutes without a heartbeat.
- `POST /api/fx-tracker/refresh`: starts one fixed D1 worker and returns HTTP 202. The partial unique index deduplicates concurrent requests. A worker advisory lock also prevents overlap with a still-running old worker. No request-supplied commands/paths are executed.

The worker uses the source `market_context.py` fetchers and shared `td_throttle` credit lock. It progressively updates each successful instrument, never replacing failures with empty data. It also refreshes the full structured calendar. It does not run AI, ingest Roy, publish a daily note, refresh the full HTF/regime/news engine, or rewrite the legacy JS files. News/regime freshness therefore remains independent of fresh D1 prices.

### Additive publication and compatibility

`runtime_io.atomic_write_js` now publishes allowlisted version-1 JSON envelopes for LEVELS_DATA and MARKET_CONTEXT. `morning_digest.py` adds JSON publication for its existing Levels and Dashboard writers, including Roy mode. Unsupported artifacts such as full history keep their original publication behaviour. Private source fields are excluded. A JSON sidecar failure cannot turn a successful old JS write into a failed digest.

The three initial sidecars (`levels_data.json`, `market_context.json`, `dashboard_data.json`) were bootstrapped from existing JS without changing their historical generation times. Source reads prefer JSON at equal publication time; a strictly newer legacy JS snapshot remains a data-only fallback if JSON publication failed. Legacy assignments are parsed as JSON, never executed. Per-feed acquisition time is preserved separately from publication time when available.

The source calendar used by prompt generation consists of abbreviated strings, not the full Tracker schedule. JSON publication and the worker therefore normalise raw cached calendar events with their explicit timezone offsets. Legacy prompt strings cannot replace the full Dashboard schedule. Calendar `todayEvents` and `past` are recalculated at read time in Europe/Warsaw rather than frozen at acquisition.

Cache upserts retain newer manual values over older digest outputs and keep missing instruments from the last good record. The API reports marketStatus separately from overall status: fresh prices do not imply fresh calendar/news/context. Potential gaps use previous weekdays for non-crypto and seven-day dates for crypto; a future holiday-aware session calendar can refine those expectations.

### Checks

```bash
TZ=Europe/Warsaw node --test tests/fx-tracker/*.test.mjs
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -B tests/fx-tracker/worker.test.py -v
docker compose exec -T postgres psql -U research -d muklanovich_research \
  -f /dev/stdin < tests/fx-tracker/cache.integration.sql
npx tsc --noEmit --incremental false
npm run lint
npm run build -- --webpack
git diff --check
```

SQL integration checks use temporary table copies and rollback. Source publication checks are `morning-digest/test_tracker_sidecars.py` plus the existing runtime-contract suite; they write only disposable fixtures. Live local API verification checked read access, denied unauthorised POST, same-job deduplication and actual progressive provider updates. The Daily route remains the previous screen until stage 3; these endpoints are the tested backend for that screen.


## Stage 2 verification result — 2026-10-05 (Warsaw)

Passed: 22 Node baseline/adapter tests, four offline worker tests, seven source sidecar tests and five existing runtime contracts (38 tests total); SQL integration assertions on temporary copies; project lint, TypeScript and production webpack build. Local PostgreSQL is healthy and migration 029 is applied.

A local production server on 127.0.0.1:3111 returned all 17 cached instruments, rejected an unauthorised refresh with 403, and returned the same job UUID for two concurrent authorised requests. The first real refresh exposed the legacy calendar string format; structured raw-calendar conversion was corrected and covered by tests. The second real worker completed `succeeded` with 17/17 markets and the full calendar. Prices are stored as manual-refresh records; news and extended regime remain explicitly dated from the last full digest. Legacy HTML, JS outputs and roy.sh hashes remain identical to stage 1.

No full digest, Roy ingest, scanner, research backtest, deletion, move or rename was performed. Existing unrelated modifications in the repository remain untouched. A temporary verification server is stopped after checks; start the application normally to use these routes. Daily UI is the next stage.

## Stage 2 file accounting

| File(s), relative to terminal root | Purpose |
|---|---|
| `lib/fx-tracker/types.ts` | Shared universe, bar/cache/job types |
| `lib/fx-tracker/core.ts` | Data-only parsing, normalisation, freshness, gaps and current calendar view |
| `lib/fx-tracker/repository.server.ts` | Configured local source bridge, PostgreSQL persistence and fixed worker launch |
| `lib/fx-tracker/refresh-access.ts` | Explicit refresh enablement and access gate |
| `app/api/fx-tracker/route.ts` | Read-only Tracker snapshot API |
| `app/api/fx-tracker/refresh/route.ts` | Refresh queue and persistent progress API |
| `ingestion/fx_tracker_refresh.py` | D1 provider/calendar worker with shared throttle and last-good retention |
| `database/migrations/029_fx_tracker_cache.sql` | Additive cache/job migration |
| `database/schema.sql` | Same tables for clean database installations |
| `lib/database.ts` | Reuse pool in production and bound connection wait |
| `.env.local.example` | Document server-only bridge/refresh settings |
| `.env.local` (ignored) | Configure this local installation and private refresh token |
| `tests/fx-tracker/adapter.test.mjs` | Parsing/freshness/security/partial-data/calendar regression checks |
| `tests/fx-tracker/worker.test.py` | Offline worker lifecycle/failure checks |
| `tests/fx-tracker/cache.integration.sql` | PostgreSQL last-good and single-job assertions, rolled back |
| `docs/fx-tracker-migration.md` | Implementation/launch/verification documentation |

Vault files touched:

| Path relative to vault | Purpose |
|---|---|
| `morning-digest/runtime_io.py` | Additive allowlisted JSON, structured calendar and failure isolation |
| `morning-digest/market_context.py` | Expose the shared calendar formatter to the D1 worker |
| `morning-digest/morning_digest.py` | Add JSON publication to existing Dashboard/Levels writes |
| `morning-digest/test_tracker_sidecars.py` | Offline compatibility, privacy, timezone and failure checks |
| `morning-digest/levels_data.json` | Bootstrap terminal OHLC snapshot with original source timestamp |
| `morning-digest/market_context.json` | Bootstrap public context sidecar with original source timestamp |
| `trading/projects/dashboard_data.json` | Bootstrap public calendar fallback with original timestamp |
| `morning-digest/.ff_calendar_cache.json` | Actual calendar update through existing source helper |
| `morning-digest/.td_credits.json` | Shared provider credit accounting during real verification |
| `trading/projects/Trading Desk — Terminal Migration.md` | Record completed second stage |
| `log.md` | Append-only implementation record |

Runtime effects: cache/job rows in the new PostgreSQL tables, normal generated `.next` build artifacts, and source Python bytecode from the first verification workers. Subsequent worker launches disable bytecode writes. No browser/source trade ledger or historical research data were changed.

## Stage 3 — native React Daily (2026-10-05)

Daily now renders the native Tracker instead of a daily-note archive. It immediately server-renders last-good PostgreSQL data, then polls the snapshot/status APIs. The screen includes 17 markets plus pinned synthetic DXY, score ordering, All/Active filters and instrument search, currency strength, ATR/expansion/compression, forming/closed D1, two-candle bias, the ten-day strip, legacy pattern labels, plain-text verdicts, the economic calendar, Macro Watch and methodology notes. Source strings render as React text, without injecting source HTML.

`calculations.js` is a function-scoped native JavaScript port with an explicit clock and no global state, DOM, network or evaluated source data. `analysis.ts` provides the typed input/output boundary. Keeping original arithmetic in JS avoids coercion changes during compatibility work. All six full calculation outputs exactly match the frozen reference, including all numerical values, classifications, ordering and plain verdicts; fixture/reference hashes were not changed. Source bars are never mutated. The UI intentionally excludes stale calendar/regime feeds from current catalyst/bias scoring while keeping their dated saved contents visible. Fixed pattern percentages are explicitly labelled legacy heuristics.

Refresh starts the existing background worker, keeps cards visible, disables duplicate starts and polls at three-second intervals during jobs (one-minute intervals when idle). Failed reads retain last-good values and show errors. Gap recovery attempts one explicitly enabled local refresh per expected session-date key in browser sessionStorage; an unresolved gap does not create an automatic retry loop. Missing cache prompts manual Refresh. Full digest/Roy/AI are never invoked just by opening Daily. The job/database locks still deduplicate requests across tabs.

Calendar and Macro Watch collapsed state persists under the terminal origin. Old file:// preferences are separate. Tracker styles are scoped in a CSS module and use the existing theme variables. Browser checks exposed an existing ThemeToggle hydration mismatch: browser-saved light theme used a different first-render glyph than server dark. It now uses a hydration-safe external-store subscription, supports cross-tab changes and an in-memory fallback when storage is disabled.

### Production browser refresh

`FX_TRACKER_LOCAL_MODE=1` explicitly permits same-origin loopback browser refresh in production as well as development. It is configured in this local `.env.local` and described in the example. Keep it disabled for a hosted installation; hosted mutation still needs a private bearer token or a separately designed authenticated UI. No token is passed to React. The gate validates a loopback URL and direct Host, matching Origin and port, and same-origin Fetch Metadata; forwarded Host is not trusted. This handles Next's production localhost URL normalisation when the browser uses 127.0.0.1. Disabled/unconfigured refresh is shown as disabled in Daily.

### Verification

Passed 32 Node tests (14 adapter/access, 10 frozen-reference, 8 native-port/input tests), project lint, TypeScript, production webpack build and whitespace checks. Browser production verification covered 18 cards/DXY first, Active hiding quiet markets, exact instrument search, saved collapsible state across reload, light/dark themes, a 390px mobile viewport with no horizontal overflow, and zero React errors after the theme fix. A real Refresh button request showed queued/running progress, retained cards throughout and completed succeeded for all 17 markets; the button became available again. Two real provider refreshes during stage-3 diagnosis updated only market/calendar cache and normal provider credit/calendar state.

Legacy Tracker HTML, Levels/context/dashboard JS and roy.sh still match the frozen hashes. No file was deleted, moved or renamed; existing unrelated edits remain intact. Full `digest` and `roy` commands were not executed during this UI stage: their complete AI/content workflows remain phase-4 acceptance work. Positions persistence/status filtering remains phase 5. Holiday-aware session expectations and hosted-worker/auth arrangements remain separate deployment work.

Local preview: http://127.0.0.1:3111/daily (the verification production server remains running). Normal project commands remain `npm run dev`, or `npm run build -- --webpack` followed by `npm run start`; open `/daily`. Diagnostic dev servers on ports 3112/3113 are stopped after verification.

### Stage 3 file accounting

| File relative to terminal root | Why touched |
|---|---|
| `app/daily/page.tsx` | Replace note archive with server-loaded Tracker, dynamic route and refresh enablement |
| `components/FxTracker.tsx` | Cards, filters/search, strength, calendar/news, preferences and refresh lifecycle |
| `components/FxTracker.module.css` | Scoped responsive and theme-aware Tracker layout |
| `lib/fx-tracker/calculations.js` | Native pure legacy arithmetic with isolated state and explicit time |
| `lib/fx-tracker/analysis.ts` | Typed view/calculation boundary and stale-feed scoring policy |
| `lib/fx-tracker/patterns.ts` | Preserve original pattern labels and fixed heuristic percentages |
| `components/ThemeToggle.tsx` | Correct verified hydration mismatch and retain theme persistence |
| `app/globals.css` | Append theme-aware Daily heading rules; preserve earlier styles |
| `lib/fx-tracker/refresh-access.ts` | Explicit production local mode and direct-Host/Origin validation |
| `app/api/fx-tracker/refresh/route.ts` | Pass server-only local-mode configuration to the gate |
| `.env.local.example`, ignored `.env.local` | Document/configure local production browser refresh |
| `tests/fx-tracker/replay.mjs` | Export deterministic scenario preparation without changing the oracle |
| `tests/fx-tracker/parity.test.mjs` | Six exact native parity scenarios, stale-feed exclusion and input immutability |
| `tests/fx-tracker/adapter.test.mjs` | Regression tests for production local access and Next Host normalisation |
| `docs/fx-tracker-migration.md` | Current implementation, verification, launch and file accounting |

Vault files touched: `morning-digest/.ff_calendar_cache.json` and `.td_credits.json` through existing fetch/throttle helpers during live verification; `trading/projects/Trading Desk — Terminal Migration.md` to record phase-3 completion; `log.md` append-only record. Generated effects: PostgreSQL market/calendar/job rows and normal `.next` build artifacts. Disposable diagnostic source copies/build caches and the screenshot are under `/private/tmp/fx-stage3`; no source provider credentials were printed or copied into client assets.


## Development terminal recovery — 2026-10-05

The reported panic log confirmed Turbopack's internal HMR version-cell failure. The failing process was identified by port 3000, lock PID 2869 and its actual project cwd, then gracefully stopped and replaced on the same localhost:3000 address. This is a bundler workaround, not a claim that the upstream Turbopack defect is repaired. `npm run dev` now runs `next dev --webpack`; `npm run build` runs `next build --webpack`. Dependencies and the old cache/panic log were preserved; no cache cleanup command was used.

Ordinary snapshot/status request lines are excluded from development incoming-request logs. Browser-to-terminal console forwarding is disabled: huge attribute hydration diagnostics observed from a separate browser included extension-injected `bis_skin_checked`/`bis_register` attributes absent from application sources. Browser diagnostics remain in DevTools and the Next overlay; server compilation/runtime messages remain in the terminal. Browser extensions were not altered and the app does not suppress hydration validation.

Verified Daily HTTP 200, 18 cards, an actual Fast Refresh rebuilding/completion after a temporary source-comment edit, and no application errors in the verification browser. The temporary comment was removed and the exact original page content restored. Final dev output has normal page request messages without Turbopack panic, browser-console floods or Tracker polling lines. Lint, TypeScript (rerun after config restart completed), standard `npm run build` and whitespace checks passed. Dev remains running at http://localhost:3000/daily.

Files touched: `package.json` (only dev/build scripts changed; existing dependency edits preserved), `next.config.ts` (development log routing), `docs/fx-tracker-migration.md` (this diagnosis and launch note), vault `log.md` (append-only recovery record). `app/daily/page.tsx` was temporarily touched solely for HMR verification and restored with no lasting content change. Normal generated Next.js build/dev artifacts and logs changed during checks; no vault market/runtime data were changed by this recovery.


## Reference design update — 2026-10-05

Daily now follows the first supplied screenshot: enclosing thin borders, black Refresh Data button, Volatility & Catalyst heading, outlined currency and metric chips, adjoining market cards, rectangular volatility badges, coloured 10-day bias squares, and bulleted reasons. The Watchlist button retains the previous active-market filter. Instrument search uses a compact expandable control. Prices, provider/source notes, timestamps and heuristic annotations remain available under each card’s Data details; completed snapshot status sits below the panel. Live values and ordering continue to come from the existing calculations.

Verified All markets (18 cards), Watchlist (16), exact instrument search and clearing, search collapse, expandable data details, light/dark themes and a 390px viewport with no horizontal overflow. Verification browser reported no application errors. Lint, TypeScript, production webpack build and whitespace checks passed. Backend/calculation/refresh code was unchanged; this visual check did not trigger a provider refresh. Dev preview remains at http://localhost:3000/daily. Screenshot: /private/tmp/fx-design/tracker-reference-design.jpg.

Files touched for this update:

| File | Why touched |
|---|---|
| `components/FxTracker.tsx` | Reference layout and compact presentation, retaining existing data and controls |
| `components/FxTracker.module.css` | Reference spacing, borders, chips, bias squares, themes and responsive layout |
| `docs/fx-tracker-migration.md` | This implementation and verification record |
| Vault `log.md` | Append-only task record |

Generated Next build/dev artifacts changed normally. Disposable staging files and the screenshot are under /private/tmp/fx-design. No files were deleted, moved or renamed.


## Badge/calendar audit and border refinement — 2026-10-05

### Facts

The calculation port retains the legacy ordered badge rules: Ready to move when a high-impact event for the instrument today coincides with compression, rising ATR or expanded daily range; otherwise High volatility when range/ATR14 >= 1.5 or ATR5/ATR14 >= 1.12; otherwise Elevated uncertainty when a high/medium-impact event exists today; otherwise Compression when the latest five candles' high-low envelope/ATR14 < 1.4; otherwise Quiet. Daily range uses the latest candle, including a forming D1; ATR uses closed candles when available. Hotness ranking adds 3 for high or 1.5 for medium impact, the continuous range/ATR14 ratio, 0.5 for rising ATR and 0.5 for compression. These are deterministic heuristics, not calibrated probabilities.

Tracker already uses the legacy Forex Factory weekly calendar through morning-digest/market_context.py and runtime_io.py, imported into fx_tracker_cache by the refresh worker. It uses medium/high events, Warsaw dates and instrument-currency mapping. Stale calendars remain visible but are excluded from scoring. Today's released events still count towards badges and stricter directional-bias thresholds; there is no intraday pre/post-release window or actual-versus-forecast surprise calculation in the badge classifier. ALL-currency events do not match its present currency allowlist.

Macro uses economic_calendar_events with source metadata, country/currency, importance 1–5, exact/estimated/date-only timing, forecast/previous/actual fields and ingestion timestamps. Connectors exist for Trading Economics, BusinessQuant and official central-bank schedules. GlobalMacroCalendar reads /api/calendar, displays UTC and polls every five minutes; this updates the view, not ingestion. The API only returns future scheduled events, excludes earlier releases today, has a global 250-item cap, and publishes request-time generatedAt rather than source freshness. The live local API audit returned 250 BusinessQuant events, all USD and date_only. This is an observation of the capped response, not proof that no other sources exist in the database. Existing display importance conversion ceil(importance/2) requires source-specific review before using it for Tracker high/medium labels.

### Interpretation and proposed integration

Reuse Macro's database and connector infrastructure as a shared calendar service; do not blindly replace the working Tracker feed with the current UI endpoint. Preserve the existing Tracker feed until a common adapter has verified coverage. Build one server query for today's full Warsaw day and the coming week, supporting released events and exact/estimated/date-only timing without inventing release times. Return provenance, per-source acquisition freshness and coverage independently from API response time. Normalise source impact scales and country/currency mappings, deduplicate overlapping official/provider events, and remove the global-cap starvation through filtering/pagination. Both UI calendars can consume that service while Tracker receives its existing typed event shape. Separately specify whether badges apply all day or inside a pre/post-release window. Validate currency coverage, day boundaries/DST, stale-source exclusion, released/cancelled events and adapter parity before switching scoring. No calendar backend or classifier was changed during this audit.

### Completed design change and file accounting

Removed vertical borders from the enclosing Tracker, overview, currency-strength strip and card grid. Horizontal separators and metric/badge chip outlines remain. Browser verification showed card left/right borders are 0px and retained all 18 cards; saved /private/tmp/fx-design/tracker-no-vertical-borders.jpg. Lint and whitespace checks passed. Files touched: components/FxTracker.module.css (requested border refinement), docs/fx-tracker-migration.md (audit/integration plan and verification), vault log.md (append-only task record). No file deletion/move/rename or provider refresh.


## Shared Macro / Daily / Positions architecture — reviewed proposal 2026-10-05

This section supersedes the earlier draft architecture in this document. The user wants one connected research infrastructure, with future Macro-news influence in Daily. The plan is based on current schema, API routes, workers, calculation port and migration acceptance records; it does not claim that proposed services or tables already exist. No application or database changes were made in this architectural review.

### Scope and architectural decisions

Use the existing PostgreSQL database and a modular application: Python ingestion workers, typed TypeScript server repositories/assessment modules, thin Next API routes and React views. Keep one deployable local system initially. Multiple modules have separate responsibilities, but use shared identity, evidence, time, source-selection and calculation contracts. No second database, graph database, Redis, Kafka, vector search or microservice deployment is needed for this scope. Add infrastructure only after a measured requirement.

Macro explains country/currency conditions and event transmission; Daily shows instrument conditions/catalysts; Positions stores the user's dashboard/thesis and its evidence. They consume shared evidence and assessments. A horizon-specific country regime and intraday technical bias are different assessment kinds, not contradictory copies of one output. Equivalent target/horizon/input/rules must yield equivalent results across views.

| Decision | Rationale / constraint |
|---|---|
| PostgreSQL is the canonical operational store | Existing observations, calendar and news graph can be reused; the vault stays a source/archive, not a competing UI database |
| Shared server domain services own calculations | Routes and React must not independently derive macro conclusions or choose sources |
| Facts, hypotheses and user decisions remain distinct | A source release, an expected instrument impact and a saved thesis have different evidence and ownership |
| Preserve legacy-v1 before introducing shared-v2 semantics | The existing parity fixtures verify compatibility; changing source selection, sessions or news influence needs an explicit new version |
| Instrument identity differs from data-series identity | WTI exposure, CL=F proxy bars and other providers are related but not interchangeable |
| Ingestion precedes assessment; UI polling only reads | Current GET snapshot imports files/upserts cache. Move that import into an explicit ingestion task during transition, preserving startup via last-good cache |
| Versioned assessments reference immutable input revisions | Reproducibility needs the exact facts known then, not current rows and a generation timestamp alone |
| Source coverage is a domain result | Missing/stale data must not silently become no-news/no-risk or a fresh directional opinion |

### Present state: reuse and actual gaps

Already present: sources/countries/indicators/source_series/observations, economic_calendar_events, raw_documents/news_articles, canonical news threads/clusters, affected countries/entities/indicators/instruments, decomposed event relevance and reaction tables, ingestion_runs, Tracker cache/jobs and shared provider throttle. Observation ingestion inspected uses vintage keys and conflict-do-nothing; calendar/news impacts/scores are mutable current records. Existing vintage fields alone do not establish complete historical availability or revision coverage.

Daily currently computes cards in React from a snapshot and reads legacy calendar/news/regime. The country Macro API embeds provisional regime logic and repeats much of the global risk evidence query. Their DTOs omit some instrument-specific transmission and provenance. The instrument registry covers only a small subset of Tracker markets. Positions is static content. The manual worker imports vault Python fetchers and depends on local paths. These are concrete integration boundaries, not reasons to rewrite the working pipeline wholesale.

Existing news relevance is heuristic, not a forecast. Classifier freshness is saved as 5 rather than aged at read time; MARKET_CONFIRMED on a thread currently follows any joined reaction. Legacy Tracker includes simple actual/forecast surprise and hawkish/dovish calendar heuristics, while its badge classifier does not score the magnitude of surprise. These different meanings must remain explicit during unification. A reaction table does not prove operational intraday measurements exist.

### Domain model and canonical identity

**Instruments and series.** Extend market_instruments to cover all 17 markets plus synthetic DXY. Use durable IDs with provider aliases; represent base/quote currency, country/region exposure and explicit instrument relationships. Add market series definitions with source, provider symbol, timeframe, session convention, unit, proxy/derived status and selection policy. Bars belong to a series, not merely the display pair string. Store provider session date separately from interval timestamps; do not reinterpret a daily provider date as a Warsaw midnight bar. Preserve original values and enough closed/forming metadata to reproduce legacy calculations. DXY references selected constituent-series revisions and formula version.

**Macro observations.** Reuse source_series/observations with reference periods, units, publication/availability, acquisition and vintage metadata. Source selection must consider concept/unit/cadence, official provenance and freshness. GDP baseline cannot replace quarterly growth; official FX reference rates cannot replace trading OHLC. Selection is deterministic and recorded in the assessment; newness alone is not the winner rule.

**Calendar.** Keep provider event records and add a canonical occurrence linking country/policy area, indicator, reference period and known scheduled date. Maintain provider-to-occurrence links, impact normalization, timing precision, source selection and revisions. Rescheduling preserves identity; similarly titled next-month releases have different identities. Uncertain duplicate matches remain separate pending review. Conflicting times/consensus/actuals remain attributed. A generic official schedule is not a complete medium/high market calendar.

**News.** Reuse canonical threads and clusters, but distinguish one evolving narrative from a new material development. Articles remain source evidence. Add links between developments and calendar occurrences; one CPI release plus five articles is one catalyst. A research-relevance label is neither directional impact nor source confirmation. Verification attaches to the claim/instrument context where possible: one official citation does not make every aggregated statement official, and a syndicated copy is not independent corroboration.

**Transmission.** Reuse news_event_market_impacts for explicit instrument effects and document broader currency/country/risk-channel mappings. A link carries relevance, direct/spillover scope, expected direction or ambiguity, confidence, horizon, reason, evidence and rule/author version. Country mention or country of publisher alone is insufficient. EUR exposure distinguishes ECB/euro-area policy from individual member-state events. Global/oil/risk events need specific channels, not the legacy ALL-currency string silently matching everything.

**Positions.** Store an owner-scoped dashboard with stable instrument ID, title/thesis, content/attachments, status, timestamps and update history. waiting/active/completed is user-controlled workflow. Store a frozen assessment/input snapshot when saving or deliberately updating the idea; display live context separately. Do not replace the user's thesis with generated text or change dashboard status when a signal changes. Existing SVG viewing remains available; editable dashboard/canvas authoring requires a separately defined content contract and is not provided by the viewer alone.

### Minimal additive persistence

Reuse existing tables and extend them through migrations after confirming operational data:

- Instrument aliases/exposures and market-series definitions.
- Canonical OHLC bars/revisions linked to market series and ingestion batches.
- Canonical calendar occurrence/provider links and a revision history for mutable release values/times.
- Explicit news-development/calendar relations; retain existing cluster/thread impact tables.
- Versioned assessment runs/results and references to selected evidence revisions.
- Persistent dashboard records, status/content revisions and saved assessment references.

Foreign keys enforce identity; join tables store links; typed columns hold queryable identity/time/state. JSON is suitable for attributed raw payloads, evidence manifests and versioned assessment details, not a replacement for relationships. Reuse observation vintages where they satisfy the contract; do not mirror every observation into a second store. Choose exact new table names during implementation. Migrations are additive; no deletion or renaming is part of rollout.

### Time and reproducibility

Store exact instants in UTC; Daily queries use Warsaw local-day boundaries and instrument-specific market sessions. Keep distinct times: scheduled/occurred, source published, acquired/first-known, last successful checked and assessed. Unknown publication times remain unknown; first local acquisition is the conservative availability boundary. Future scheduled events can be known before occurrence and are eligible as upcoming catalysts. A later actual/revision is eligible only after its own availability, even if the occurrence time is earlier.

Assessment accepts explicit asOf, horizon and rule version plus selected input revision IDs. Save a compact input manifest, computed values and evidence references. Availability filtering and forecast vintages prevent hindsight in future replay; currently mutable data cannot reconstruct old knowledge accurately. Revisions are append-only where needed; the latest view points to current facts without destroying previous saved evidence. Store the legacy frozen fixtures unchanged.

Coverage and validity are separate: a freshly fetched old article stays old; a healthy but empty source is different from an unqueried source; one working US source does not imply JPY coverage. Policy calendars, monthly data and D1 prices have different age/session rules. Define source-specific expectations, market holidays, crypto weekends, date-only release behaviour and conflict handling in versioned configuration. Until session-aware checks exist, label the current weekday model as provisional.

### Shared services and contracts

Suggested responsibilities, not a requirement to create every module immediately:

- Catalog resolves instrument/series/currency/exposure identity.
- Market repository supplies selected bars, metadata, series quality and versions.
- Calendar repository supplies occurrences, source records, precision, lifecycle and coverage by requested currency/date range.
- Evidence repository supplies canonical news developments, publication sources, verification and explicit impacts.
- Country/currency context service supplies observations, provisional regimes and scenarios with named horizons.
- Assessment service invokes pure calculations and produces one instrument-context result.
- Dashboard repository stores user-owned Positions and frozen assessment references.
- Job orchestration coordinates ingestion and records per-source progress/failure.

Route handlers and server components call services directly; server code does not call its own HTTP API to get data. Existing public routes can retain compatible DTOs during migration while using common repository functions. React only formats, filters and navigates; financial/impact rules and source precedence belong in tested modules. Extract existing regime/calculation code first; do not invent an unrelated new model during refactoring.

An instrument-context response includes instrument/series IDs, asOf, horizon, snapshot ID, rule version, selected data revisions, component acquisition times, technical metrics/view, calendar catalysts, news risks, macro scenarios, conflicts, coverage/quality and reasons referencing evidence IDs. Macro country/global projections reuse the same underlying facts and named assessment components. Cross-section links carry canonical instrument/event/assessment identity rather than title-based search URLs alone.

### Assessments and product behaviour

Maintain independent dimensions: measured technical volatility, scheduled catalyst, unscheduled/news risk, macro context, directional view and data quality. Do not add existing 1–5 news relevance, ATR ratios and directional votes into a numerically meaningless universal score. Ranking can compose separately normalized/capped components only under a documented rule version and named purpose.

Current legacy badges remain legacy-v1 during refactoring. A later version can add qualified news to catalyst/risk ranking. High volatility describes measured range/ATR, not alarming prose; compression can coexist with elevated event risk. UI can expose these as compact labels without creating a crowded score panel. Every explanation must answer which evidence, why this instrument, when it applies, what is uncertain and whether price action confirms or conflicts. Missing components show partial coverage and an explicitly limited assessment. Technical values can remain visible from stale bars, but cannot be presented as fresh current conviction.

Define calendar windows separately from identity/query work. A high-impact event can be relevant all day for planning but only imminent near its exact release time; after release it becomes released/pending-actual, then a measurable surprise if sufficient data arrives. Date-only events cannot earn a precise countdown. The current all-day legacy rule stays explicit until a versioned policy changes it.

For news, initial integration is display-only context. Later eligibility requires a fresh, relevant development known by asOf, supported identity/impact links, credible evidence, appropriate horizon and usable coverage. New articles repeating an old theme do not reset risk age. Resolved/dismissed events lose eligibility; persistent unresolved risks use a documented validity rule, not infinite freshness. Contradictory impacts yield mixed/ambiguous context, not a fabricated consensus.

Later directional contributions require explicit bounded scenarios and validation. Actual-minus-forecast needs comparable units/periods and a known consensus vintage; the legacy 3% tolerance is not a universal normalized surprise model. Hypothesized impact and observed market response stay separate. Reactions must reference the instrument series and window actually measured; D1 bars cannot validate a 5m/1h reaction or prove causation. Keep AI, if introduced later, as attributed/versioned hypotheses referencing facts; generated prose does not become canonical evidence.

### Ingestion, refresh, reliability and access

Retain Python providers, shared throttle and current local launch. Start with explicit jobs backed by PostgreSQL: bounded provider calls/retries, idempotent source keys, per-source locks/leases, heartbeats, domain outcomes and inspectable errors without secrets. Shared provider budget spans digest and terminal workers. A successful market job does not claim updated macro/news. No ingestion/full AI digest occurs merely because a page is opened. Scheduling is a later explicit choice, not an automation created by this review.

Stage validated data and commit complete series/provider batches. Build assessments from pinned input versions or a consistent database read, then atomically publish the current assessment pointer. During progress the last published result remains usable; if exposing a partial result, its component timestamps and missing domains must be explicit. This replaces the current progressive cache without falsely claiming it is already an atomic multi-domain snapshot. Recompute affected instruments after source commits and at material time boundaries; cap duplicate jobs and retries. A worker crash does not erase canonical records; recovery reconciles expired leases and republishes valid assessments.

Local loopback mutation currently uses explicit local mode and same-origin/direct-Host validation. Preserve it locally; hosted access needs authenticated writes, ownership for Positions and a managed worker instead of assuming a writable local vault path. Reader APIs expose allowlisted research fields, not provider credentials, absolute paths or private vault/trade history. Dashboard saving and publishing are distinct operations if hosted/public use is introduced. Do not expand permissions during this plan.

One database also means one recovery plan: document database backup/restore and test it before canonical records become irreplaceable. Track migrations, source checks, ingestion lag, job failures and assessment versions. Retain archived evidence and saved dashboards; raw source retention/cleanup needs its own policy and user approval. Check indexes/pagination and bound evidence payloads; incremental reads/invalidation should precede distributed caches.

### Transition and next implementation steps

| Step | Concrete deliverable | Acceptance / dependency |
|---|---|---|
| 0. Close existing migration acceptance | digest/Roy publication checks, crash/restart/offline end-to-end checklist and reconciled status | Source commands still work; no mistaken claim that D1 Refresh runs full digest. Correct Roy author-routing prompt before its real ingest |
| 1. Shared identity/contracts | Full Tracker instrument/series/provider/exposure mapping; time/quality/evidence types; coverage inventory | Every displayed instrument resolves consistently, proxy/session identities remain explicit; no source/scoring change |
| 2. Common calendar | Shared server query + adapter into canonical occurrence/source records, normalized impact and provenance | Macro/Daily see same occurrence IDs; complete requested range despite caps; currency coverage and full-day released events verified; legacy fallback attributed |
| 3. Shared assessment | Server-side legacy-v1 arithmetic; extracted Macro queries/regime components; versioned instrument-context snapshot | Six frozen scenarios retain parity; equivalent consumers use same ID/version; stale/missing components explicit; GET reads no longer import source files |
| 4. Positions persistence | Saved dashboard/thesis/status, instrument/assessment IDs and live-versus-saved view | Create/update/status survive restart; historical content never overwritten by live refresh; authorization scoped. Can proceed after 1–3 |
| 5. Future Macro-news context | Existing canonical news with instrument transmission and evidence links in Daily | Display-only first; duplicate release/article counted once; instrument-specific verification/age; partial coverage visible |
| 6. Future news effect | New versioned catalyst/risk policy, then separately validated directional scenarios | Replay without hindsight, bounded contributions, conflict/source-failure tests and clear before/after review; suitable data required for measured reactions |

Step 0 is close-out for the existing transfer, not a prerequisite for writing the Step 1 contracts. Steps 1–3 create the new shared infrastructure and should precede implementing another private Daily calendar/news layer. Positions does not wait for future news scoring. Native OHLC ingestion can initially wrap existing fetchers; gradually remove the vault as a live dependency only after parity and command compatibility are verified. The old UI/source remains an available fallback; no removal is assumed.

### What remains from the FX Tracker transfer

**Implemented and previously verified:** frozen baseline/parity, persistent cache/API/jobs, native React Daily for all 17 markets plus DXY, refresh/calendars, core technical calculations, themes/mobile/filter/search/preferences, live D1 worker success, access gate/deduplication and last-good failure behaviour. Production build/lint/TypeScript and 32 Node checks passed during UI implementation; worker/sidecar/runtime and SQL checks passed during bridge implementation. Webpack launch workaround and design refinements are complete. Those checks do not certify every full operational path.

**Close-out still required:** execute the real full digest and separately the Roy publication workflow; correct the known outdated Roy index-routing prompt first. Verify completed sidecars actually reach Daily after each command, including honest regime/news/calendar acquisition times. Offline failure/SQL tests exist, but complete browser/process checks for internet loss/rate limits/worker death/Next restart/multi-tab contention and cold startup need a focused acceptance matrix. Source hash/command compatibility should be rechecked around those tests. Holiday/provider-session-aware gaps and independent bar/source age need refinement to avoid repeated false gap recovery. Document accepted remaining limitations rather than claiming all lifecycle cases are proved.

**Original requested product still missing:** persistent saved instrument dashboards and active/waiting/completed filters in Positions; saving from Daily/detail navigation and saved-versus-live semantics. The viewer/static catalogue is not durable dashboard creation. This is separate from Tracker calculation parity but part of the user's intended workflow.

**New scope, not missing legacy parity:** common calendar/identity/server-assessment infrastructure, future Macro-news influence, native canonical market storage and eventual local-vault independence. Hosted worker/auth deployment and intraday reaction models are optional future scope. No full journal, broker orders/P&L, AI rewrite or bulk backtest migration is implied.

### Review and validation boundaries

For architecture implementation: test same-ID/source selection, provider/proxy/session mappings, full Warsaw day/DST/holidays, released/rescheduled/cancelled events, impact scale normalization, duplicates/new developments, forecast/actual revisions and availability cutoffs. Exercise failures at ingestion/publish boundaries, replay input pinning, per-instrument coverage, dashboard persistence and rollback configuration. Preserve old expected fixtures; deliberate new semantics get new rule-version fixtures rather than changing the oracle. Compare old/new reads in parallel before switching active contracts. Backup/restore verification is required before relying on new canonical history.

This review used code and existing verification records; it did not rerun provider updates, full digest/Roy or claim production coverage for future services. No tests were needed for documentation-only changes. Planning files touched: this document (replaces the draft with reviewed decisions/backlog/close-out); vault trading/projects/Trading Desk — Terminal Migration.md (aligned product sequence/status); vault log.md (append-only record).


## Deferred card requirements — 2026-10-05

User instruction, recorded for later implementation: remove Data details from the instrument cards. When a relevant calendar/news event actually contributes to an explanation, show that specific event/news item in Reasons with its source link and relevance to the instrument. Use the future shared evidence IDs/contracts; generic headlines must not become reasons automatically. Both presentation changes are deferred while migration operational acceptance is completed. No card markup was changed by this instruction.


## Operational acceptance and commit review — 2026-10-05

The real full digest completed successfully, published all 17 markets and refreshed context/headlines. Daily API imported the outputs. Calendar retained its actual acquisition time. The previously capacity-blocked `morning_digest.py --roy` publication now completed successfully; it patched the existing note and published dashboard outputs. This does **not** certify a new Roy ingest: two full Claude-backed wrapper attempts stalled before ingestion and were terminated. A minimal CLI health prompt succeeded. Roy wrapper now stops on ingest failure, uses the brief's actual date and author-only indexing; two offline wrapper tests passed.

Validation: 32 Node baseline/adapter/parity tests, four Python worker tests, 14 source publication/runtime/Roy tests, temporary-table SQL integration and 12 isolated process lifecycle checks passed. Lifecycle checks covered cold cache, publication, concurrent requests, malformed source, partial/offline/rate-limited providers, worker termination/expiry/retry, Next restart without vault, database outage/recovery. Provider failures in the lifecycle suite are deterministic fixtures, not induced outages of real providers. Browser outage preserved all 18 cards and recovered automatically; actual full digest and live refresh exercised real providers separately. Lint, TypeScript, production webpack build and whitespace checks passed on the reviewed project.

Refresh Data now shares the Volatility & Catalyst header. Desktop alignment verified; 390px mobile viewport wraps without horizontal overflow. Data details removal and event/news Reasons remain explicitly deferred. Provider-session/holiday-aware gaps, shared identity/calendar/assessment and durable Positions remain future work.

Review includes the current target changes: Daily UI/API/cache/worker/tests, shared Macro coverage queries/pages, trade canvas/catalogue assets, theme handling and webpack launch configuration. No provider credentials, local configuration or generated caches are included in the project commit. The vault is a separate repository with unrelated ongoing research edits; source acceptance changes are preserved locally, not swept into the terminal commit.

Files touched during acceptance: target components/FxTracker.tsx and FxTracker.module.css (header alignment); tests/fx-tracker/lifecycle.integration.mjs (isolated failure/restart verification); this document (results/limitations). Vault morning-digest/roy.sh and test_roy_contract.py (fail-fast wrapper/routing and tests), trading/projects/Trading Desk — Terminal Migration.md (acceptance status), log.md (append-only record). Real digest/publication also updated levels_data.js/json, market_context.js/json, market_context_history.js, .td_credits.json, trading/projects/dashboard_data.js/json and daily/2026/10/2026-10-05.md. Temporary verification logs/screenshots and isolated test copies are outside both repositories; nothing was deleted, moved or renamed by cleanup.


## Step 2 — shared instrument/series identity and freshness contract (2026-10-05)

Implemented an additive identity layer in the existing PostgreSQL database. Public instrument IDs are the existing `market_instruments.slug` identities; internal UUIDs remain unchanged. All 17 Tracker instruments plus derived DXY now have IDs, aliases, currency/policy-area/country/channel exposures and selected D1 series. Existing ten instruments and their news/reaction links were preserved. WTI remains `wti-crude`, linked to `wti-crude.yahoo.d1.v1`, with CL=F explicitly a futures proxy; silver SI=F is also a futures proxy. Equity feeds remain cash indices. DXY is a distinct derived series with five dependency IDs and a versioned legacy formula, explicitly omitting SEK.

`data/market-catalog.json` is the versioned deployment manifest shared by TypeScript and Python, not a second operational data store. `ingestion/market_catalog.py` deploys definitions transactionally into the common instrument, alias, exposure, price-series and dependency tables. Definition changes require a new series ID/version; existing definitions cannot silently change on deploy. Provider symbols resolve to series within provider/timeframe scope, not directly to economic instruments. Migration 030 and the manifest were deployed locally; repeat deployment passed. A private consistent pg_dump is retained at `/private/tmp/market-contracts/before-030.sql`. No production restore was attempted. During initial draft validation, session metadata was corrected to actual fetcher code before finalizing this step; only newly created catalog definitions were updated with exact-definition guards.

The legacy cache remains a transitional boundary keyed by display label. Old untagged rows resolve through the explicit legacy adapter; new imports and worker market writes carry instrument/series IDs. Tagged rows with contradictory IDs cannot be fed into calculations. Daily API markets and calculated cards expose instrumentId/seriesId; derivedSeries describes DXY dependencies and their quality. Existing Positions gold entry now references `xau-usd`. Shared identity is available for Macro's existing instrument UUID links; this step does not expand news-classification heuristics or implement durable Positions creation.

Freshness contract v1 separates reference timestamp/age, source publication, actual acquisition, last successful check, local availability, latest expected closed D1, closed-history sufficiency and eligibility/reasons. Unknown times remain null. Provider acquisition is not fabricated from repeated reads or a newer calendar. Existing cache imported_at supplies conservative local availability of the current cached revision; assessment occurs after import to avoid marking newly imported data as future. It does not reconstruct immutable historical vintages. `tracker-d1-v1` and `tracker-feed-v1` preserve the existing 18-hour threshold; closed-history sufficiency requires 21 bars for the full Tracker feature set. Completeness checks the latest expected closed bar, not every missing interior date. Unknown/future timestamps and failed/stale fallback cannot claim usable fresh data. A fresh reference can still have insufficient history; eligibility distinguishes these facts. The common shape accepts explicit cadence-specific policies; existing Macro observation coverage rules are not replaced with a D1 timeout.

Sessions are explicit but provisional. Twelve Data is requested with Europe/Warsaw, including crypto; continuous crypto differs from weekday markets. Yahoo timestamps are projected to Warsaw dates by the current fetcher, not retained as exact UTC interval bounds. The manifest preserves these facts; timezone settings do not certify provider settlement boundaries. Existing Warsaw weekday expectations are labelled `legacy-warsaw-weekday-v1`, holidayAware=false. Exchange holidays, source-native session boundaries, contiguous-history validation and immutable canonical bar revisions remain subsequent work. Raw bars, source selection and legacy calculation rules remain unchanged.

Validation: 41 Node tests (including existing parity), five worker tests, twelve isolated process lifecycle checks, lint, TypeScript and production build passed. Actual local API returned 17 market identities, WTI futures-proxy metadata and DXY derived-series identity. Database deployment was repeated, with all original ten UUIDs preserved and five dependency foreign keys verified. Test coverage includes aliases/provider scope, series mismatch, old-cache adaptation, DXY missing dependency/nonaligned dates, unknown/old/future clocks, fresh acquisition with missing bar, short history, availability cutoff, cadence-specific policy and weekend/DST behaviour. Final session-metadata refinements were followed by Node/lint/build checks; provider updates were not triggered.

Files touched:
- `data/market-catalog.json`, `lib/market/catalog.ts`: shared versioned definitions and resolution.
- `database/migrations/030_market_identity_contract.sql`, `database/schema.sql`, `ingestion/market_catalog.py`: additive persistence/deployment preserving UUIDs and enforcing relationships.
- `lib/market/freshness.ts`: shared time/quality contract and explicit versioned policies.
- `lib/fx-tracker/types.ts`, `core.ts`, `repository.server.ts`, `analysis.ts`: shared universe, snapshot/card identities, conservative availability and contract-driven statuses.
- `ingestion/fx_tracker_refresh.py`: shared manifest selection and acquisition/identity metadata.
- `lib/content.ts`: Positions gold instrument ID.
- `tests/fx-tracker/module-loader.mjs`, `contracts.test.mjs`, `adapter.test.mjs`, `parity.test.mjs`, `worker.test.py`: domain loading and contract/regression checks.
- This document: implementation, deployment and remaining boundaries.
- Vault `trading/projects/Trading Desk — Terminal Migration.md`, `log.md`: progress and append-only task record.

Next: common calendar occurrence/provider identities, shared time/impact/coverage/provenance contracts and one server calendar query for Macro/Daily. News in Reasons and removal of Data details remain deferred. No new directional news policy was introduced.

## Shared economic calendar — reviewed implementation plan (2026-10-05)

### Decision and scope

Use the existing PostgreSQL database, Python ingestion and Next server modules. One calendar repository supplies Global Macro, country Macro, Daily and, later, Positions. Different views may select different events, but the same occurrence and revision must have the same identity, schedule and values everywhere. No paid API is required for the initial implementation. No new microservice, queue, Redis, AI matching or browser-side provider fetch is needed.

This is a planning audit, not an implementation. Existing Step 2 changes remain intact. The current working Tracker calendar remains available during comparison. Data details removal and relevant calendar/news items in card Reasons remain deferred by the user's instruction. Calendar infrastructure must support those later changes without introducing directional scoring now.

### Facts established by inspection

Inspected the System 2.0 shell and its actual dependencies: levels_tracker.html, market_context.py, morning_digest.py and runtime_io.py; target calendar/global/country APIs, both Macro components, Tracker adapters/calculations/worker, database schema, calendar connectors and pipeline runner. Read the existing PostgreSQL calendar/source records without running ingestion. Checked provider documentation and official schedules online.

| Area | Existing behaviour | Consequence |
|---|---|---|
| System 2.0 | Shell embeds Tracker; calendar comes from Forex Factory weekly JSON, six-hour Python cache, dashboard publication and best-effort browser fetch | Reuse last-good retention and explicit Warsaw presentation; move acquisition to one server owner |
| Legacy coverage | Weekly feed contains currency, impact, title, offset date, forecast and previous; inspected export has no actual values or stable event IDs | It cannot provide confirmed release status or reliable actual-versus-consensus scoring by itself |
| Legacy timing | Web calendar has Tentative/All Day events that the JSON represents with timestamps | A syntactically valid ISO timestamp is not sufficient evidence of an exact release time |
| Legacy actual enrichment | FRED latest observations are matched by event-name substrings without proving reference period/vintage | Do not port this as an authoritative release-actual adapter |
| Daily | Reads legacy calendar through fx_tracker_cache; badges use relevant medium/high events and bias thresholds | Shared service needs a compatibility adapter before switching calculations |
| Macro | Reads economic_calendar_events; global route selects future scheduled rows and caps at 250; country route repeats selection | Already-released events today disappear; a busy source can crowd out other currencies |
| Macro time/freshness | UTC presentation; rolling horizons; generatedAt is response time | Align local day/week boundaries; return source checks and coverage independently |
| Sources | Official Fed, BoE, ECB, BoJ, RBA schedules; RBNZ uses a hardcoded published schedule; BusinessQuant requires a key; Trading Economics requires licensed access | Keep useful official connectors; distinguish a static schedule snapshot from a newly checked website |
| Existing ingestion | Some official connectors remove absent rows; date-dependent external IDs change on rescheduling; calendar jobs follow news in the pipeline | Preserve history, introduce stable occurrence identity and run calendar updates independently |

Local database audit: 496 rows, including 373 BusinessQuant rows, 72 ECB rows and 51 other central-bank rows. Timing: 486 date_only, ten estimated, zero exact. The 72 ECB records represent 18 dates duplicated across France, Germany, Italy and Spain. There are no current CAD, CHF or PLN calendar records. Some elapsed BusinessQuant records remain scheduled. These are observations of this database, not guarantees of connector completeness. The earlier capped API observation was not a full source inventory.

### Free source strategy and boundaries

1. **Official schedules form the baseline.** Reuse existing central-bank connectors, then add Bank of Canada, SNB and NBP schedules. For economic releases, start with BLS/BEA US publications and expand through a bounded list of market-relevant release families. Maintain small explicit adapters rather than ingesting every statistical-series update as a trading catalyst.
2. **BusinessQuant remains optional.** Its documentation explicitly offers a free economic-calendar API with a required key. It supplies release dates and latest/prior observations, not a full intraday FX calendar or consensus feed. Treat it as supplementary US date coverage. A key being absent must not prevent official sources from working. Verify applicable usage terms before exposing a new public dataset; a free price is not itself a redistribution license.
3. **Forex Factory is a compatibility source, not the unconditional public default.** Its Notices explicitly restrict copying/republication/redistribution of calendar schedules and the assembled database. The existing export path does not establish permission to republish it. Preserve existing files during migration, but gate source visibility by deployment policy; do not silently expose its records through a new public API or saved public Position. Any retained ingestion/use must have an applicable permitted basis. No new scraping or permission assumption is part of this plan.
4. **Trading Economics is outside the free baseline.** Keep the existing optional connector; do not require it or remove it during this work.
5. **Actuals and consensus are separate capabilities.** First deliver trustworthy schedules and coverage. Later add a few official release-actual adapters with exact reference-period and unit matching. Consensus remains null when no permitted reliable source provides it. Full nine-currency real-time actual/consensus coverage is not promised by the free MVP.

Source references: [Forex Factory export](https://nfs.faireconomy.media/ff_calendar_thisweek.json), [calendar presentation](https://www.forexfactory.com/calendar), [usage notices](https://www.forexfactory.com/notices), [BusinessQuant free calendar documentation](https://businessquant.com/docs/api/economic-calendar). Official schedules checked: [Fed](https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm), [ECB](https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html), [BoE](https://www.bankofengland.co.uk/monetary-policy/upcoming-mpc-dates), [BoJ](https://www.boj.or.jp/en/mopo/mpmsche_minu/index.htm), [RBA](https://www.rba.gov.au/schedules-events/board-meeting-schedules.html), [Bank of Canada](https://www.bankofcanada.ca/core-functions/monetary-policy/key-interest-rate/), [SNB](https://www.snb.ch/en/the-snb/mandates-goals/monetary-policy/decisions), [BLS](https://www.bls.gov/schedule/news_release/), [BEA](https://www.bea.gov/news/schedule), [Statistics Canada](https://www.statcan.gc.ca/o1/en/calendar), [Statistics Poland](https://stat.gov.pl/en/release-calendar/). NBP and additional statistical adapters need their own endpoint/format verification during implementation. [FRED observation/vintage contract](https://fred.stlouisfed.org/docs/api/fred/series_observations.html) informs later actuals work.

### Small shared model

Keep economic_calendar_events as provider records. Add canonical occurrences and link existing provider UUIDs to them; preserve existing source/country IDs. Add an append-only revision history and per-source fetch/coverage state, reusing ingestion_runs where appropriate. These are additive migrations, not a replacement database.

**Occurrence contract:** stable occurrenceId; release-family/type; jurisdiction or policy area; affected currencies; reference period when known; component/release-group relationships; source links; selected revisionId. Schedule includes nullable scheduledAt UTC, local scheduledDate, source timezone and precision (exact, estimated, date_only, tentative, all_day). Do not invent noon/midnight timestamps for new date-only events. Compatibility conversion may retain the old timestamp internally while authoritative queries use the explicit date/precision.

**Values:** forecast/previous/actual each retain original text, nullable number, unit and evidence. Zero is a valid value. Actual additionally needs its reference period, publication/availability time and revision identity. A previous observation is not a forecast, latest series data is not automatically this event's actual, and missing actual does not mean zero.

**Lifecycle:** scheduled/released/revised/cancelled require source evidence; elapsed is a separate computed fact. An elapsed unknown-time event does not become a confirmed release. A record omitted from a weekly/future-only feed is not automatically cancelled or deleted. Schedule changes retain occurrenceId and add a revision.

**Identity/deduplication:** prefer stable provider IDs and explicit release-family mappings. Without IDs, use conservative provider-specific matching on jurisdiction, release type, reference period and variant. Reschedule matching must be unambiguous within a bounded window; ambiguous candidates remain flagged instead of being merged by fuzzy title similarity. ECB monetary-policy decisions are one euro-area occurrence visible in all relevant country views, with the four existing rows linked to it. Decision and press conference are distinct occurrences when identified. Headline/core and preliminary/final values remain distinct components; a publication bundle can group them without multiplying catalyst counts.

**Selection:** source priority is explicit per field/capability. Verified official schedules take precedence for their covered releases; a provider forecast may be retained separately. Conflicts remain inspectable with provenance, rather than silently selecting the last writer. Preserve the source impact value; publish a normalized impact with a versioned mapping. BusinessQuant series-name heuristics must not make every daily price-series update a high-impact event.

### Freshness and honest coverage

Extend the Step 2 contract with calendar-specific policies. Track sourceCheckedAt, fetchedAt, publishedAt when known, availableAt, last attempt/error and nextAllowedFetchAt. Request generatedAt never refreshes source age. Importing a hardcoded RBNZ schedule does not establish that its official page was checked today.

Coverage is recorded by source, currency/jurisdiction, release family, date interval and capability: schedule, intraday timing, consensus, actuals. Responses report fresh/stale/missing/partial, covered intervals, unsupported categories and any truncation. A healthy empty result differs from a failed source or unimplemented currency. A 2027 central-bank schedule has a different checking cadence from this week's statistical releases; do not reuse the Tracker's 18-hour price timeout globally.

Do not treat absence of events as proof of a quiet market when coverage is incomplete. A known scheduled relevant event can still support a catalyst warning under the existing rule contract; missing calendar coverage must not silently supply a clean-risk conclusion. Before enabling new scoring, specify the permitted evidence, maximum age and pre/post-release window in a new rule version.

### One ingestion path and one query path

Proposed runner: ingestion/refresh_calendar.py, with isolated provider adapters and transactional publication into the common database. Each source has a cross-process lock, bounded timeout, persisted cooldown and last-good records. On 429 respect Retry-After when supplied; other retries use bounded backoff. Parse/schema/range failures retain the last successful snapshot and record a failed attempt. One failed provider must not stop the others. Empty responses need range/schema validation before being accepted as successful coverage.

Suggested initial policy: official schedules checked daily; supplementary feeds use their verified quotas and explicit cadence. Any hourly export cadence is our proposed policy, not a documented provider SLA. Manual refresh reuses recent successful data and respects cooldown. Browser page opens and GET endpoints only query PostgreSQL. Starting the application can request a stale-source refresh, and a local scheduler can run while the host is awake; no 24/7 freshness claim for a sleeping laptop. Hosting later changes job ownership, not the data contract. Do not create an automation in this planning task.

Extract a server-only calendar repository used by /api/calendar, country Macro and the Tracker snapshot repository. Query parameters: from/to, timezone, currency, country/policy area, instrumentId, release families, impact and lifecycle; bounded cursor pagination. Apply filters before limits. Return events, coverage, source health, asOf and hasMore. Components do not duplicate SQL or call each other's public APIs.

Use Europe/Warsaw as the default presentation timezone. Today means the full local calendar day, including already elapsed events; week means Monday through Sunday, rather than seven rolling days. Convert boundaries to UTC with DST handling. Date-only events stay in a separate unknown-time position. A weekly provider's actual horizon must be checked against the requested Warsaw week; missing edge days remain partial, rather than inventing a next-week endpoint.

### Instrument relevance and later news integration

Use the shared instrument registry from Step 2. FX pairs inherit their two currency exposures. Euro-area events are not four separate national catalysts. For gold, oil, indices and crypto, add explicit transmission-channel rules; a country mention or USD label alone does not prove relevance or direction. OPEC/all-currency events need an oil/channel mapping, not a wildcard affecting every pair. Bank holidays are calendar context, not a complete exchange-session calendar.

Later, news developments may link to occurrenceId; articles remain separately identified evidence. An article about an already-linked release must not add a second catalyst point automatically. Reasons can cite the actual contributing occurrence/article and source. Positions can pin occurrence/revision IDs with a saved analysis and separately request current values. News scoring, card Reasons and Positions persistence are outside this implementation slice.

### Rollout and next actions

| Phase | Deliverable | Acceptance gate |
|---|---|---|
| 1 — common storage and contract | Add occurrence/source/revision/coverage model; read-only backfill existing rows; server repository; source capability manifest | Preserve existing UUIDs/links and all rows; ECB deduplicates; incomplete currencies remain explicit; no provider or scoring changes |
| 2 — reliable ingestion | Independent calendar runner; adapt current official sources; preserve revisions/history; source locks/cooldowns; correct static-snapshot checks | Repeated runs idempotent; reschedules keep IDs; missing rows retained; one source failure does not erase/stop other calendars |
| 3 — both views | Global/country Macro and Daily consume common query; Warsaw day/week; pagination; stale-last-good rendering; legacy comparison flag | Same occurrence/revision across views; released-today retained; no 250-row currency starvation; known-time and unknown-time honest |
| 4 — coverage expansion | US BLS/BEA release whitelist; CAD/CHF/PLN policy gaps; then prioritized EUR/GBP/CAD/CHF/PLN/AUD/NZD/JPY statistical families | Publish a per-currency/category coverage matrix; missing families visibly partial; endpoint/parser fixtures and source-policy checks per adapter |
| 5 — values and assessment, later | A small official actuals set, matching period/unit/vintage; separately versioned catalyst rules and news links | No future actuals/hindsight, no wrong-month FRED values, no duplicate calendar/news contribution; Reasons remain a separately authorized UI step |

The next concrete implementation should be **Phase 1**, using current database records only. It is independently reviewable and avoids changing working market-provider refresh or legacy badge arithmetic. Back up the database before migration, test restore in a separate database before relying on new historical guarantees, and keep the existing calendar read switch available during comparison. Legacy digest/Roy exports can later become compatibility projections of the shared data; do not switch their source commands prematurely or delete their files.

Planning estimate, not a delivery promise: roughly 2–4 working days for Phase 1; another 3–6 for reliable existing-source ingestion and both-view integration. Broad statistical coverage is the largest variable and should ship in small currency/family batches. Actuals and consensus are separate work, not hidden inside those estimates.

### Required verification during implementation

- Same IDs/selected revisions in Global Macro, country Macro and Daily; one ECB event appears once globally and in every appropriate country view.
- Full today includes past releases; date-only/tentative events do not acquire false precision/status; Warsaw/UTC boundaries include DST 23/25-hour days.
- Stable identity on reschedule; explicit cancellation; absence from future-only feeds preserves history; grouped components do not inflate event counts.
- Fresh response time cannot mask stale source checks; static schedules cannot claim live acquisition; CAD/CHF/PLN gaps and weekly-edge gaps remain visible.
- Concurrent manual/scheduled refresh fetches once; malformed HTML/JSON, empty responses, offline, 429, interrupted worker and restart preserve last-good values and health metadata.
- Filter-before-pagination covers all currencies; source visibility policy applies to every API/export and future saved Position.
- Actual null versus zero, reference-period/units, initial versus revised release and availability cutoffs are tested before values affect assessments.
- Legacy comparison uses pinned snapshots; deliberate new semantics receive a new rule version. Runtime API, lint, TypeScript/build and focused database/provider-fixture tests run when code is implemented.

### Audit boundary and files touched

No calendar/provider refresh, migration, code change, cleanup, deletion, move, rename, commit or automation was performed for this request. Existing database state was read only. Documentation-only validation uses diff/whitespace checks; previous application test results are not claimed as rerun here.

Files touched: docs/fx-tracker-migration.md (this reviewed plan); vault trading/projects/Trading Desk — Terminal Migration.md (decision/next-step link); vault log.md (append-only audit record).

### User refinement — FF-sized curated calendar (2026-10-05)

This supersedes the broad coverage-expansion product goal above. The user prefers Forex Factory's own event selection, naming, impact and simple presentation; less data is better. Existing official/statistical connectors must not automatically populate the visible trading calendar with every available release or series update. Shared occurrence/coverage infrastructure remains useful, but its visible universe must be curated.

Preferred option: the FF export as the primary event universe, subject to an applicable permitted usage basis and explicit capability limits. Published Notices restrict copying as well as republication/redistribution; a local/private deployment is not an explicitly documented blanket exemption. Do not equate public export availability with unrestricted integration permission. Confirm that basis before claiming an FF-powered deployment is authorized. Technical constraints include current-week scope, absent actuals/stable IDs, unknown export update SLA/request quota, synthetic timestamps for tentative/all-day events, and no availability guarantee. Preserve last-good data and source-age labels; do not claim live full-site parity from the weekly JSON.

Alternative: a small independently maintained release-family allowlist served by official connectors, with FF-like density and layout. It must be described as a curated approximation rather than guaranteed one-for-one FF replication: event selection, impact ratings, speeches, ad hoc announcements and consensus are not automatically available from those connectors. Replicating FF's compiled dataset/ratings through a different transport does not itself settle source-use restrictions. Add a release family only when it matches the user's desired trading-calendar universe; broad statistical ingestion may remain in Macro data storage without appearing in the trading calendar.

Next decision is source-use/capability feasibility for the preferred FF option, then the common calendar contract; broad connector coverage is no longer the default next step. No new connector or provider fetch was run for this refinement; only documentation was updated.

### Final source/product decision — Forex Factory (2026-10-05)

User selects Forex Factory as the primary visible economic-calendar source. This supersedes the official-source-baseline recommendation and conditional product alternatives above. Keep the source-use limitations already documented as factual constraints; do not claim that this product choice supplies a provider license. Do not broaden the visible event universe with statistical connector updates.

The calendar is a durable research dataset, not just a schedule widget. Prioritize USD, then EUR, GBP, JPY, CHF, CAD, AUD and NZD. Persist every ingested FF event with stable local occurrence identity, its source payload and acquisition time. Preserve versions of scheduled time, impact, forecast and previous; retain the pre-release forecast separately from later changes. Store actual and revised actual with evidence, units, reference period and publication/first-observed time. Unknown values stay null. A moved event keeps its occurrence ID. Display filters must not delete historical events.

One common database serves Macro, Daily and future Positions. Future AI analysis reads this evidence and references occurrence/revision IDs; its explanations are stored separately from source facts. The research goal is expected-versus-released comparisons and links to price behaviour/monetary regimes. Calendar announcements alone do not establish causal attribution or predictive accuracy. D1 prices support daily reaction studies; intraday response windows require separately acquired finer price data. Historical forecasts/results cannot be reconstructed reliably from current snapshots, so prospective archival starts with implementation and any backfill needs independently verified provenance.

Implementation order: (1) shared occurrence/revision storage plus an FF import adapter using existing cache, (2) one independent FF refresh path with last-good retention and honest freshness, (3) common Macro/Daily reads, (4) a dedicated release-result acquisition adapter, first for selected US events, (5) period/unit-aware surprise calculations and later AI/monetary-regime research. The weekly FF JSON does not contain Actual: do not declare step 4 complete by importing that export. Select and verify the actual-results acquisition method in that slice; official releases may enrich the same FF-selected occurrence without adding unrelated visible events. Preserve simplicity in the UI while retaining sufficient provenance/history in storage. No code or provider refresh performed for this decision.

### Technical stage 1 implemented — FF archive and common read boundary (2026-10-05)

Deployed additive migration 031 locally. Three new tables store source snapshots, provisional local occurrences and event revisions. Existing economic_calendar_events, source registry, Tracker cache and consumers are untouched. Imported the existing vault FF cache without fetching the provider or modifying source files: one snapshot, 79 occurrences, 79 revisions. Reimport wrote zero revisions. The 496 existing Macro calendar rows and 25 instrument rows were preserved.

The offline CLI ingestion/ff_calendar_import.py requires an explicit cache path and server DATABASE_URL. It validates source acquisition time, offsets, currencies, impacts, horizon and payload bounds before writing; a transaction/advisory lock publishes a batch together. Empty/malformed input is rejected. Source acquisition time comes from cache.fetched; archival does not claim a new provider check. Unchanged snapshots/events do not create history duplicates; A→B→A creates three distinct revisions. New Actual data is rejected until a dedicated result adapter exists, rather than silently discarded. Forecast/previous retain original text and zero; absent text remains null.

Identity ff-local-day-v1 is provisional because FF supplies no stable IDs. Unique currency/title/provider-local-day events retain their ID across same-day time/forecast changes. Cross-day moves and renaming are not auto-merged. The reader exposes nearby same-family IDs as possible related occurrences, not proven reschedules. Repeated same-family/day rows use the provider timestamp as an ambiguity discriminator; timing changes for those ambiguous rows may produce a new identity. The real export contains two ADP Weekly Employment Change rows with different timestamps/previous values. Both are retained with identity_quality=ambiguous-source. Indistinguishable duplicate rows still stop import atomically. Initial real-cache validation correctly stopped before writes; ambiguity preservation was then added and tested. Automatic cross-day reconciliation remains later work.

The server-only lib/calendar/repository.server.ts exposes one filtered, paginated read boundary. It selects versions by source observation and local availability cutoff; filters currency/impact/range before pagination, retains elapsed events and separates elapsed from confirmed release. Page traversal pins asOf. Every result carries occurrence/revision IDs, provenance and source age; actual is null and release status unknown. Provider timestamps have unverified precision because the export cannot reliably distinguish Tentative/All Day. Coverage is explicitly partial/missing, with no fabricated full-range completeness or lastSuccessfulCheckAt. Available_at records archival insertion time within the publishing transaction, not an exact historical commit-time reconstruction. This is prospective version preservation, not recovered historical forecast vintages or a proven full point-in-time replay system.

No public route or UI was switched. No provider fetching, refresh scheduler, actual acquisition, AI analysis, new badge policy or source redistribution was added. The next stage is the independent FF refresh owner with persisted health/cooldown and snapshot membership, then Macro/Daily comparison and common reads. Do not substitute local archival time for successful provider acquisition.

Verification: eight Python normalization/database tests passed, including isolated rollback-only schema acceptance; the Node PostgreSQL reader integration passed pagination, filter-before-limit, elapsed-today visibility, acquisition/availability as-of selection and forecast revision history. All 41 existing Tracker Node tests passed. Lint, TypeScript and whitespace checks passed; no production build was needed for this unconnected server/data slice. Schema migration repeat-application and actual-cache duplicate import passed. Database backup /private/tmp/calendar-foundation/before-031.dump was successfully restored into separate database calendar_restore_20261005_031 before deployment. Restore counts matched existing calendar/instrument counts; this is a restoration test, not historical semantic validation. The backup and restore database were retained, not cleaned up.

Files touched in this stage:

| File | Purpose |
|---|---|
| database/migrations/031_shared_ff_calendar.sql | Additive snapshots, provisional occurrences, revision tables and indexes |
| database/schema.sql | Same definitions for fresh database initialization; preserve prior Step 2 edits |
| ingestion/ff_calendar_import.py | Offline FF cache validation, transactional archival and idempotent revision preservation |
| lib/calendar/repository.server.ts | Common as-of filtered/paginated server read boundary, honest coverage and ambiguity metadata |
| tests/calendar/test_ff_import.py | Normalization, ambiguous rows, history and rollback-only database acceptance |
| tests/calendar/repository.integration.mjs | Real PostgreSQL query/filter/pagination/as-of/elapsed-event contract verification |
| docs/fx-tracker-migration.md | Implementation results, limits and next-stage accounting |
| Vault trading/projects/Trading Desk — Terminal Migration.md | Record implementation status |
| Vault log.md | Append-only task record |

Generated effects: local PostgreSQL new calendar tables/rows, retained isolated restore database, private backup, normal test/compiler caches. No source files deleted/moved/renamed, credentials printed, commit or push performed. Previous uncommitted Step 2 work was preserved.

### Common Macro/Daily calendar and visual integration — 2026-10-05

Connected /api/calendar, country Macro calendar API and Daily's catalyst projection to the shared PostgreSQL FF archive. Global Macro, country desks and Daily render the same EconomicCalendar component/CSS module; no visible calendar reads BusinessQuant/official schedule rows. Those existing rows and connectors remain intact for other research and future permitted enrichment. Country views select their currency (EUR for euro-area desks); unsupported countries explicitly have no matching saved events. No country inference from a generic USD label.

Presentation follows the user's two references: collapsible weekday/date groups, three impact dots (High=3, Medium=2, Low=1, Holiday=0), a separate bold currency column, Warsaw time, event title and Actual/Forecast/Previous. Medium/high is the default; All, Day/Week/Month and currency filters remain available. Today/week/month use civil Warsaw boundaries with DST; elapsed events are retained and labelled Elapsed, not falsely Released. Timing is marked EST. because weekly JSON precision is unverified. Actual remains null. Daily calendar side borders were removed; shared rows use horizontal separators and theme variables. Failed UI polling retains previously loaded events.

The common window reader follows pagination with a pinned asOf, bounded to ten 500-row pages with an explicit hasMore warning; it reads an archive window +/-35 days, not a promise of provider coverage for that interval. Empty month/currency filters explain weekly-export coverage. GET reads do not fetch FF. Existing manual Tracker refresh now archives the actual FF cache transactionally before reporting calendar success; an archive error yields partial job status and preserves prior shared data. The legacy calendar cache record remains a transitional output, but neither visible UI nor live Daily catalyst projection selects it. Daily projection uses the shared medium/high Warsaw week and source acquisition time; data older than the source cache's six-hour policy or truncated data is excluded from catalyst scoring. Other price/news/regime algorithms remain unchanged. Independent calendar-only refresh/cooldown/health and actual-results acquisition are still separate next stages; standalone Roy/digest publication does not yet automatically publish into the common archive.

Verified: live /api/calendar is FF; US country API occurrence IDs match shared USD events; Tracker feed source acquisition matches the common archive. Browser Macro and Daily displayed the same nine default-week events with identical occurrence AND revision IDs. Wide layout inspected at 1280px; mobile 390px had page width 390px and no overflow; viewport override reset. Passed 43 Node checks (41 Tracker + two Warsaw/DST/impact tests), five worker tests, eight calendar Python tests, PostgreSQL reader integration, twelve isolated process lifecycle checks, lint, TypeScript and whitespace. Production webpack build passed in a private isolated source copy, without replacing the running dev build. Lifecycle fixtures use isolated calendar tables and synthetic provider input, with no real provider traffic. No live manual provider refresh was triggered by this task.

Files touched in this integration:

| File | Purpose |
|---|---|
| app/api/calendar/route.ts | Serve common FF read contract and explicit failure status |
| app/api/macro/[country]/route.ts | Replace duplicate official-provider calendar selection with shared FF currency projection |
| lib/calendar/service.server.ts | Shared bounded paginated archive window |
| lib/calendar/view.ts | Warsaw civil boundaries, country/currency mapping and impact scale |
| lib/fx-tracker/repository.server.ts | Feed Daily catalysts from the common archive, preserve acquisition time |
| ingestion/fx_tracker_refresh.py | Archive FF cache inside the existing manual refresh transaction boundary |
| components/EconomicCalendar.tsx | One interactive grouped calendar for all views, last-loaded retention |
| components/EconomicCalendar.module.css | One theme-aware responsive design with dots/currency columns |
| components/GlobalMacroCalendar.tsx | Shared component wrapper |
| components/CountryMacroDesk.tsx | Reuse common calendar with currency selection |
| components/FxTracker.tsx | Reuse common calendar and refresh its read after job completion |
| components/FxTracker.module.css | Calendar disclosure horizontal borders |
| tests/calendar/view.test.mjs | Civil day/week/month and DST/impact checks |
| tests/fx-tracker/worker.test.py | Verify shared archival call in the refresh worker |
| tests/fx-tracker/lifecycle.integration.mjs | Isolated calendar tables/importer and nonempty synthetic FF payload for process tests |
| docs/fx-tracker-migration.md | Integration results, limits and file accounting |
| Vault trading/projects/Trading Desk — Terminal Migration.md | Updated completion status |
| Vault log.md | Append-only task record |

No files deleted/moved/renamed, no commit/push, no source cleanup. Prior Step 2 and archive work preserved. Temporary builds/process logs are retained under /private/tmp; production/source database history was not rewritten.

### Daily design cleanup and controls — 2026-10-05

Reviewed the full Daily page, Tracker/card markup and CSS, shared calendar and site theme conventions. Replaced Tracker-specific colored/boxed chrome with site foreground/background/line variables and neutral, legible secondary text. Removed emoji from rendered state labels/strength/Watchlist, Data details, misleading fixed percentage display, bordered metric chips, colored bias blocks, redundant page/card dividers, the permanent explanatory footer and repeated refresh timestamps. Pattern names remain; methodology retains their heuristic limitation. Ten-day bias is represented with monochrome direction arrows and forming-day indication. The duplicated D1-close-bias reason is omitted from display because the card already shows it; underlying calculation/verdict is unchanged. Forming versus closed D1 remains visible, with bar date in the title rather than repeated date text.

Added Market state selection for All markets, Watchlist, High volatility, Elevated uncertainty, Ready to move, Compression and Quiet. Search combines with the selected state. The existing ranking/Watchlist membership is preserved by a small pure presentation module. Individual cards use native keyboard-accessible details. One Collapse all / Expand all toggle controls every instrument, including temporarily filtered-out cards; an individual card can be opened after collapsing all. Collapse state survives normal data polling within the mounted view; it is not a new persisted cross-session preference.

Calendar, Macro Watch and Methodology use matching horizontal disclosure styling without rectangular frames. Daily uses the shared calendar's embedded mode to avoid repeating its heading; Macro retains the standalone heading and same row design. Removed routine calendar acquisition timestamps and repeated export-capability prose from visible UI; source/timezone, EST. timing marks and actionable stale/error/incomplete-data notices remain. One market-data status/update line remains. The extra Daily subtitle and heading border were removed. Neutral secondary text is theme-derived for legibility. Filter/search/card controls have visible keyboard focus styles.

Verification: all 50 Node checks passed (41 existing Tracker, two calendar-view checks, seven new fixture-based presentation checks). New checks verify unchanged ranked order/legacy Watchlist and state selection across all six replay scenarios; calculation parity fixtures were not edited. Lint, TypeScript and whitespace passed. Production webpack build succeeded in a separate private source copy without touching the running dev build. Browser tests verified 18→0→18 expanded-card counts, individual expansion after Collapse all, combined EUR/USD search/high-volatility filtering, actual hot/elev/quiet state membership and empty ready/coil results. No React/browser error logs. Light/dark layouts inspected at 1280px and 390px; both mobile theme checks had scrollWidth=viewportWidth=390. Original light theme restored and temporary viewport override reset. No real provider refresh or backend/scoring/schema change was requested or performed for this visual task.

Files touched:

| File | Purpose |
|---|---|
| components/FxTracker.tsx | Plain state labels, state/search filters, collective/individual collapse, remove Data details and repeated prose |
| components/FxTracker.module.css | Neutral responsive cards/controls, horizontal disclosures, focus and legible theme text |
| components/EconomicCalendar.tsx | Embedded heading mode and concise shared calendar metadata |
| components/EconomicCalendar.module.css | Embedded count heading styling |
| app/daily/page.tsx | Remove redundant Daily subtitle |
| app/globals.css | Remove extra Daily page-heading divider/padding |
| lib/fx-tracker/presentation.ts | Shared presentation labels and filter semantics |
| tests/fx-tracker/presentation.test.mjs | Fixture-based order/Watchlist/state/label regression checks |
| docs/fx-tracker-migration.md | Results, scope and file accounting |
| Vault trading/projects/Trading Desk — Terminal Migration.md | Record Daily refinement and deferred news Reasons |
| Vault log.md | Append-only task record |

No files deleted/moved/renamed, commit or push. Data details removal is now complete; news/calendar evidence in Reasons remains deferred. Earlier identity/calendar work and current data are preserved.

### 2026-10-05 — Collapsed defaults and populated state buttons

All instruments start collapsed on each Daily mount, including when the initial snapshot is empty. Expansion is tracked by instrument ID in component memory; newly arriving instruments remain collapsed. Individual and collective controls remain available. Market states are rectangular toggle buttons with counts, derived from the full loaded snapshot independently of search/current selection. Only populated states (and populated Watchlist) appear; All markets always remains available. If a selected state disappears, the view falls back to All markets.

Verification: 51 Node checks passed, including a new populated-state/count test; lint, TypeScript and diff whitespace passed. Browser verified 0 initial open cards, 18 after Expand all, 0 after Collapse all, one after individual expansion and 0 after reload; High volatility selected seven hot instruments. Light/dark desktop and 390px mobile layouts inspected, no horizontal mobile overflow or browser errors. Theme restored to light and viewport override reset.

Files touched: components/FxTracker.tsx (defaults/buttons), components/FxTracker.module.css (rectangular toggle styling), lib/fx-tracker/presentation.ts (populated filters/counts), tests/fx-tracker/presentation.test.mjs (counts/absence regression), docs/fx-tracker-migration.md (implementation record), vault trading/projects/Trading Desk — Terminal Migration.md (decision record), vault log.md (task accounting). No files deleted, moved or renamed.

### 2026-10-05 — Remove Watchlist option

Removed Watchlist from Daily's filter definitions and simplified matching to All markets or individual states. Updated existing presentation tests to assert the option is absent and preserve counts/order checks. Files touched: lib/fx-tracker/presentation.ts (filter removal), tests/fx-tracker/presentation.test.mjs (updated assertions), docs/fx-tracker-migration.md (record), vault log.md (file accounting).

### 2026-10-05 — Independent FF calendar refresh (Step 1 complete)

Macro and Daily share an independent calendar refresh control/API and a fixed-endpoint Python worker. Refresh Data now updates prices only: it does not fetch/archive calendar data or depend on the old vault calendar cache for job success. Calendar reads remain free of provider requests. No vault path, API key, price provider or AI workflow is required by the new calendar worker.

The persisted singleton source state reserves a job/cooldown with an atomic UPDATE. Every launch path uses the same state: browser POST, CLI once and CLI watch. A PostgreSQL session advisory lock prevents overlapping provider calls, including still-running expired workers. The normal interval is one hour (a conservative application policy, not a claimed FF service guarantee). Failures retain the published archive, keep the successful-check time unchanged, and apply exponential backoff up to 24h plus any longer provider Retry-After. Queued/running jobs older than two minutes appear failed; retry remains gated by persisted cooldown. A lost worker/Next restart does not erase events or reset the source budget. Network requests have a 25-second socket timeout and a 2 MB response bound; invalid/empty/unsupported schema is rejected before successful publication. Error codes are allowlisted; exception strings and credentials are not returned or stored.

Migration 032 adds source refresh state and snapshot membership/week metadata. Each accepted weekly export records its complete membership even when event values are unchanged. Current reads use the latest membership for each provider-local Sunday week, suppressing withdrawn rows while retaining occurrences/revisions and historical as-of access. Existing saved snapshots were backfilled without network calls or new acquisition times. Complete membership means the contents of that accepted export, not verified completeness of FF coverage. Cross-day identity reconciliation, Actual acquisition and precise provider timing remain unchanged/deferred.

Deployment: apply 031 then 032 (or use the updated fresh schema), then run `ingestion/ff_calendar_import.py --backfill-membership` with server DATABASE_URL loaded. No source cache file is modified. Before local deployment, the full database was backed up to /private/tmp/calendar-independent-20261005/before-032.dump and restored successfully into retained database calendar_restore_20261005_032; counts matched one snapshot/79 revisions. 032 was then applied, and the existing snapshot gained 79 memberships. Subsequent backfill reported zero pending snapshots.

Usage from the project root:

- Existing `npm run dev` starts the application as before; Refresh calendar is available in Macro/Daily and uses the existing explicit local write gate. Cross-origin writes are rejected.
- `npm run calendar:refresh` performs one due source check. A cooldown returns a skip without fetching FF.
- `npm run calendar:watch` keeps a separate local worker running, checking whether a refresh is due every minute and contacting FF at most once per permitted interval. It reads the same .env.local via Next's env loader; Ctrl+C stops it. This process must remain running for periodic updates. No OS autostart/daemon or app automation was installed; the watcher was not left running by this task. CLI once exits nonzero for a failed attempted refresh. Watch mode suppresses routine cooldown logs.

Verification: 51 Node Tracker/calendar-view checks, 16 Python calendar checks (including real isolated PostgreSQL worker acceptance), five price-worker checks and PostgreSQL reader integration passed. Worker acceptance exercises one-job reservation, persisted cooldown, unchanged-value acquisitions, 429/Retry-After, malformed payload rollback, offline retention/backoff, session-lock contention, abandoned jobs and membership history. Transport mocks cover oversize/invalid JSON and HTTP/timeout errors. Existing 12 isolated price lifecycle checks passed after the final separation; test schemas/artifacts were retained instead of deleting files/data. Lint, TypeScript, whitespace and an isolated production webpack build passed.

One live Refresh calendar from Daily succeeded at 09:44 UTC / 11:44 Warsaw; a second source snapshot was saved and source health recorded the successful acquisition. All 17 price-cache hashes AND acquisition times remained unchanged. Four simultaneous subsequent POSTs and CLI once reused the cooldown/job without another provider check. Cross-origin POST returned 403. Browser Macro/Daily displayed identical nine default-week occurrence/revision pairs. Desktop light/dark and mobile light/dark layouts inspected; 390px width had no horizontal overflow and no browser error logs. Original light theme and normal viewport restored. Local dev server was started because none was running.

Files touched in this step:

| File | Purpose |
|---|---|
| database/migrations/032_ff_calendar_refresh.sql | Add persistent source state and snapshot membership/week metadata |
| database/schema.sql | Include additive definitions for fresh databases |
| ingestion/ff_calendar_import.py | Archive membership and provide repeatable offline backfill |
| ingestion/ff_calendar_refresh.py | Fixed FF fetch, independent worker, locking, cooldown, backoff and CLI modes |
| lib/calendar/refresh.server.ts | Persist/retrieve refresh state and launch the fixed worker |
| app/api/calendar/refresh/route.ts | Independent authorised POST and read-only status |
| lib/calendar/repository.server.ts | Membership-aware current/history reads and honest successful-check metadata |
| components/EconomicCalendar.tsx | Shared refresh button, status polling and saved-data retention |
| components/EconomicCalendar.module.css | Theme-aware responsive refresh control |
| ingestion/fx_tracker_refresh.py | Make price refresh independent of calendar source/cache |
| scripts/calendar-worker.mjs | Load server environment and launch CLI worker without printing secrets |
| package.json | Add calendar:refresh and calendar:watch commands |
| .env.local.example | Explain the shared existing configuration and calendar commands |
| tests/calendar/test_ff_refresh.py | Transport and persisted worker failure/concurrency/history acceptance |
| tests/calendar/test_ff_import.py | Include additive schema in isolated archival tests |
| tests/calendar/repository.integration.mjs | Verify withdrawn membership/history and successful-check metadata |
| tests/fx-tracker/worker.test.py | Assert price refresh does not call calendar and saves only markets |
| tests/fx-tracker/lifecycle.integration.mjs | Isolate new tables and retain test schemas/artifacts |
| docs/fx-tracker-migration.md | Record implementation, operation, verification and file accounting |
| Vault trading/projects/Trading Desk — Terminal Migration.md | Record completed step and remaining product work |
| Vault log.md | Append-only task/file accounting |

No files deleted, moved or renamed; no commit/push. Existing vault digest/Roy processes are not rerouted by this step and may still fetch their own legacy FF cache outside the terminal. Shared terminal Actual values remain null; Positions dashboards and evidence in Reasons remain later work. Temporary backups, restoration/test schemas, source-copy build and normal compiler artifacts were retained.


### 2026-10-05 — Actual results (Step 2 complete; recovered after interruption)

The interrupted run had already saved the implementation, deployed migration 033 after a backup/restore check, and passed calendar/Tracker/worker integration checks. Laptop closure did not lose those changes or the archived data. Remaining work was the populated Actual UI branch, final verification and this implementation record. Recovery completed that work and corrected the result link's typography to inherit the surrounding numeric line's font size.

Result acquisition uses the fixed public Forex Factory current-week calendar page, in addition to the existing weekly JSON schedule. The page contains plain JSON event records with provider IDs, Actual, Forecast, Previous and revised Previous; the parser decodes only that JSON and never executes scripts. No paid API, key or additional calendar universe is introduced. The initial result allowlist covers 27 selected USD release titles, prioritising inflation, labour, activity and policy; other currencies/titles remain unsupported for Actual in this step. The weekly schedule still contains all existing FF currencies/events. Result coverage is explicitly partial.

Migration 033 stores result source snapshots, stable provider-event links and append-only result revisions. Results enrich an existing unique FF occurrence by exact currency/title/scheduled timestamp; they do not create events. Future, masked, leaked, ambiguous, conflicting-ID and unsupported-unit rows cannot become confirmed numeric results. Actuals retain raw reported values, unit/measure, source acquisition and local availability. Reference period and precise publication time remain unverified. Repeated values create no result revision; A-to-B-to-A changes preserve the sequence.

The first result pins a Forecast revision only when both source observation and local availability precede the scheduled release. Later results keep that baseline. A post-release import never becomes a fabricated pre-release expectation: its FF-reported Forecast is labelled as such. Original Previous and revised Previous remain separate. Shared as-of reads require both observation and availability, and exclude results linked to a different scheduled timestamp. Macro and Daily use the same reader/component and display Actual, Forecast, revised Previous and Reported consistently. Elapsed without Actual remains unconfirmed. Numeric surprise, directional interpretation, AI analysis and result-driven FX Reasons/scoring are not implemented here.

The existing worker fetches schedule and results under the same persisted source budget/session lock. A result-source failure preserves the published schedule and saved Actuals; separate result health reports the failure and extends the common cooldown using backoff/provider Retry-After. Existing commands are unchanged (`npm run calendar:refresh` / `npm run calendar:watch`). No watcher or autostart was installed or left running.

Deployment evidence: backup /private/tmp/calendar-results-20261005/before-033.dump restored into retained database calendar_restore_20261005_033, with two schedule snapshots/158 memberships matching before migration. Migration 033 is applied to the local working database. The recovered live CLI check succeeded: 79 events, zero new schedule revisions, successful result acquisition and zero Actual rows. Supported current-week US releases had not occurred at check time, so this is an expected empty result set, not a provider error. A retained last-week FF page also verified that the source carries populated Actual values; it was not backdated/imported into production.

Verification: 25 Python calendar tests passed, including exact matching, immutable baseline, history, no hindsight, source failure retention and shared Retry-After gating; PostgreSQL reader integration passed for Actual/revised Previous/forecast quality and historical availability. The interrupted run had also passed 51 Node Tracker/calendar checks, five price-worker checks and twelve isolated process lifecycle checks. Final lint, TypeScript, whitespace and isolated production webpack build passed. A separate retained test schema staged a synthetic NFP release (Actual 29K, pre-release Forecast 50K, post-release reported Forecast 99K, original Previous 40K/revised 35K). Browser verification displayed 29K / 50K / 35K (revised) in both Macro and Daily, in light/dark desktop/mobile layouts; 390px had no horizontal overflow and browser error logs were empty. No synthetic result was written to the working schema. Theme and viewport were restored; the owned isolated server was stopped. Existing user dev servers were preserved.

Files touched in Step 2 and its recovery:

| File | Purpose |
|---|---|
| database/migrations/033_ff_calendar_results.sql | Add result source snapshots, provider links, immutable revisions and result health |
| database/schema.sql | Include additive migration definitions for fresh databases |
| ingestion/ff_calendar_results.py | Decode FF result JSON, validate units and bind/archive existing occurrences |
| ingestion/ff_calendar_refresh.py | Acquire results within the common worker budget and preserve data on partial failure |
| lib/calendar/repository.server.ts | Shared Actual/baseline/revised Previous and as-of availability reads |
| lib/calendar/refresh.server.ts | Expose allowlisted result-source health |
| components/EconomicCalendar.tsx | Shared Actual source link, forecast quality, revision and confirmation presentation |
| components/EconomicCalendar.module.css | Keep Actual link typography consistent with the values line |
| tests/calendar/test_ff_results.py | Parser, archive/vintage/history/retention and result Retry-After acceptance |
| tests/calendar/test_ff_import.py | Include result schema in isolated calendar tests |
| tests/calendar/test_ff_refresh.py | Include result schema in isolated worker tests |
| tests/calendar/repository.integration.mjs | Check shared result/baseline/history DTO |
| tests/fx-tracker/lifecycle.integration.mjs | Isolate added result tables and worker dependency |
| docs/fx-tracker-migration.md | Record recovered completion, scope, operations and file accounting |
| Vault trading/projects/Trading Desk — Terminal Migration.md | Record completion and deferred interpretation/coverage |
| Vault log.md | Append-only task and file accounting |

No files deleted, moved or renamed; no commit/push. Backups, restored/test schemas, synthetic UI fixture and isolated build were retained. Normal generated compiler/cache files are build artifacts. Earlier uncommitted project work remains intact.


### 2026-10-05 — Roadmap Stage 1: release archive, history and conservative comparison

Implemented archive/detail routes and one shared server reader used by release pages reached from Macro/Daily. Historical views enforce source observation AND local availability. Invalid occurrence IDs produce 404; unavailable DB/invalid filters show recoverable messages. Schedule changes and mismatched baseline identities cannot produce current comparisons. Results/history remain archived independently of current weekly membership. Archive is bounded to 100 elapsed records with explicit truncation notice and earlier/as-of timestamp control; this is not full cursor pagination or a full source universe completeness claim.

Migration 034 and a local reviewed-period importer complete the evidence path. Periods are never inferred from titles/dates. Import requires an existing matching occurrence/revision/title/currency, reviewed=true, HTTPS source URL, bounded excerpt/label, period dates and a timezone-aware observedAt not in the future. Local availability uses clock_timestamp at insertion, avoiding transaction-start time preceding source observation. Identical evidence re-import is idempotent. The operator is responsible for checking the source excerpt; importer validates identity/format/timing, not external factual truth. No public write API or new paid provider.

Local evidence JSON shape (values must come from a checked source, not copied from this example):

```json
{
  "occurrenceId": "existing-occurrence-uuid",
  "revisionId": "existing-schedule-revision-uuid",
  "title": "exact saved title",
  "currency": "USD",
  "label": "verified reporting period",
  "periodStart": "2026-09-01",
  "periodEnd": "2026-09-30",
  "sourceUrl": "https://verified-primary-source/release",
  "sourceExcerpt": "checked supporting text",
  "observedAt": "2026-10-05T12:00:00Z",
  "reviewed": true
}
```

With server DATABASE_URL loaded privately, run `.venv/bin/python ingestion/ff_calendar_period.py /absolute/path/to/reviewed-evidence.json`. There is no automatic period acquisition in this release; working events lacking evidence display raw data and withhold numeric comparison. Existing result reference_period remains null; this additive table preserves separate provenance. Supported measure/unit mapping covers the existing 27 selected USD titles. Numeric differences are descriptive and do not change Tracker scoring/direction.

Before deployment, full dump `/private/tmp/release-stage1/before-034.dump` restored successfully to `release_restore_20261005_034` (79 schedule revisions). Migration 034 then applied locally. Verified 54 Node checks (3 new comparison tests), 26 Python calendar checks (review/idempotence/identity/date acceptance added), shared PostgreSQL reader tests including period availability, schedule mismatch, future schedule and historical result exclusion; lint/TypeScript/whitespace and isolated webpack build passed. Browser isolated fixture verified detail navigation from Macro/Daily, archive, Actual29K vs saved50K => -21K despite later reported99K, original40K/revised35K and comparison absent before period evidence availability. Light/dark desktop/mobile inspected, no overflow/errors. Synthetic values/evidence remain solely in retained test schema. No live provider request or fake production period was added.

Files touched:

| File | Purpose |
|---|---|
| database/migrations/034_calendar_release_periods.sql | Add identity-bound period evidence/history |
| database/schema.sql | Include fresh-schema definitions |
| ingestion/ff_calendar_period.py | Explicit reviewed local evidence import with idempotence and honest availability |
| lib/calendar/comparison.ts | Supported numeric units and comparison eligibility |
| lib/calendar/release.server.ts | Shared detail/history/archive and historical availability queries |
| app/calendar/page.tsx | Saved elapsed-release archive and filters |
| app/calendar/[occurrenceId]/page.tsx | Shared release detail, result/schedule history and as-of view |
| app/calendar/release.module.css | Neutral responsive light/dark presentation |
| components/EconomicCalendar.tsx | Internal event/detail links and archive entry from Macro/Daily |
| tests/calendar/comparison.test.mjs | Signed difference/unit/eligibility regressions |
| tests/calendar/repository.integration.mjs | Detail/archive/as-of/period/schedule acceptance |
| tests/calendar/test_ff_results.py | Period importer acceptance and isolated migration setup |
| docs/project-overview.md | Completed feature, limitations and next checkpoint |
| docs/fx-tracker-migration.md | Operation, verification and complete accounting |
| Vault trading/projects/Trading Desk — Terminal Migration.md | Milestone summary |
| Vault log.md | Append-only task accounting |

No files deleted/moved/renamed, commit/push, provider-source refresh or scheduler installation. Backups, restored database, isolated fixture/build and generated artifacts retained. Existing working dev server restarted on3000 during final interactive acceptance; isolated verification server stopped after checks.


## Roadmap Stage 2 — persistent Positions (2026-10-05)


Implemented Save to Positions from Daily, instrument selection/new dashboard, thesis/description/invalidation/risk/horizon/direction/notes editing, user-controlled waiting/active/completed filters, chronological follow-ups, revision history, PNG/JPEG/SVG previews and draw.io/XML original downloads (8 MB per file). Multiple instrument theses are supported. Legacy Gold URL/canvas is preserved; its old analysis is not assigned a fabricated historical context.

Migration 035 stores content, revisions, snapshots, commands and file bytes in PostgreSQL. Creation/commands are idempotent; stale writes return conflict and retain the editor draft. Saved snapshots copy all technical input cache records and feed metadata plus available shared-calendar evidence/revision identities at capture time. Live context is separate. Calendar scope is ±7 days, bounded at 100 with explicit truncation; technical assessment retains Daily's common current-week feed semantics. Missing inputs and unpinned news are explicit. This is transitional reproducibility, not full canonical historical price/assessment storage.

Writes are same-origin and restricted to the configured local app; POSITIONS_WRITES_ENABLED=0 disables editing. Production requires FX_TRACKER_LOCAL_MODE=1. Public hosting needs a separate authentication/access design. Attachments remain stored originals; SVG is rendered as an image with sandboxed response headers, never inline injected markup. No deletion endpoint.

Verified isolated PostgreSQL acceptance (concurrent/idempotent creation, stale versions, status filters, follow-up retries, immutable snapshots, duplicate attachments, invalid files, legacy Gold), 54 tracker/calendar Node checks, shared-calendar PostgreSQL reader acceptance, lint, TypeScript and isolated production build. Browser tested Daily save → waiting → active → follow-up → new capture → retained stale draft → SVG attachment → restart → completed/status filters; saved thesis/follow-up/attachments/snapshots survived app restart. Light/dark and 390px mobile had no horizontal overflow or recorded console errors. Database backup restored into an isolated database before applying 035 to the working database. Synthetic dashboards are restricted to retained isolated schemas.

Limits: in-app canvas editing, news input pinning and canonical historical assessments remain later stages; attachment format checks do not deeply validate arbitrary raster/source documents. Test artifacts/backups are retained. No commit/push or source deletion/move/rename.

### Files touched in this stage

| File | Purpose |
|---|---|
| `database/migrations/035_positions_dashboards.sql` | dashboard/revision/snapshot/follow-up/command/attachment tables and legacy Gold seed |
| `database/schema.sql` | append migration 035 schema |
| `lib/database.ts` | transaction helper |
| `lib/positions/contracts.ts` | validated dashboard/status/error contract |
| `lib/positions/repository.server.ts` | persistent workflow, idempotence, version conflicts, context copies and attachments |
| `lib/positions/access.server.ts` | local write guard and bounded request parsing |
| `lib/calendar/repository.server.ts` | optional transaction query runner |
| `lib/calendar/service.server.ts` | pass common query runner through calendar pagination |
| `app/api/positions/route.ts` | create API |
| `app/api/positions/[slug]/route.ts` | edit/capture/follow-up API |
| `app/api/positions/[slug]/attachments/route.ts` | bounded original upload API |
| `app/api/position-files/[id]/route.ts` | sandboxed image response/original download |
| `components/PositionEditor.tsx` | create/edit form with retained conflict drafts |
| `components/PositionActions.tsx` | capture, follow-ups and file upload controls |
| `components/Positions.module.css` | shared neutral theme/adaptive dashboard styles |
| `app/positions/page.tsx` | persistent list and status filters |
| `app/positions/new/page.tsx` | instrument selection/new dashboard |
| `app/positions/[slug]/page.tsx` | saved/live context, history and legacy viewer |
| `components/FxTracker.tsx` | Save to Positions link |
| `.env.local.example` | read-only/write configuration flag |
| `tests/positions/integration.mjs` | isolated workflow acceptance |
| `docs/project-overview.md` | living status/checkpoint and delivery limits |
| `docs/fx-tracker-migration.md` | this detailed evidence/file accounting |

Operations evidence: backup `/private/tmp/positions-stage2/before-035.dump`; restored database `positions_restore_20261005_035` retained with 79 calendar revisions. Working migration creates only legacy Gold, no synthetic dashboard. Latest acceptance schema `positions_accept_c7eac59759f3405fbe9e3e0f2f20aab6` retained; preview used it on port 3120 with refresh disabled and copied market cache. Own preview restarted successfully, then stopped; user server untouched. POST /api/positions creates; PATCH /api/positions/[slug] edits/captures/adds follow-up; POST attachments uploads; GET /api/position-files/[id] previews/downloads. Request JSON bounded at 64 KB, files at 8 MB. No new packages or provider refresh.


## Owner editing / public viewing — 2026-10-05


Confirmed: Vlad edits from the dashboard page; other visitors can only view. Implemented Owner login on the Positions list and each dashboard, returning to the selected dashboard after login. Anonymous users see no editor/create/upload/capture/follow-up controls. Direct create, edit/status, capture, follow-up and attachment API writes require the owner session regardless of UI. Public reads include the existing dashboard/history/context/attachment content; no private-dashboard feature is implied.

Migration 036 stores hashed 256-bit random session tokens, credential fingerprints, 12-hour expiry and revocation in PostgreSQL. Logout revokes the session; password rotation invalidates old sessions. Password uses salted scrypt (N=65536, r=8, p=2); HttpOnly/SameSite=Strict cookies are Secure on HTTPS. OWNER_ORIGIN must match the browser's exact origin; external HTTP origins are refused. Persistent global budget: 20 login attempts per 15 minutes; this intentionally also delays the owner when that shared budget is exhausted. Writes fail closed when credentials/session storage is missing. The previous loopback/local-mode bypass is removed for Positions. Other refresh endpoints keep their existing independent guards.

Personal activation (not completed by the agent): run `npm run owner:setup` in the repository terminal. Enter and confirm a password of at least 14 characters; enter the exact application origin (local default http://localhost:3000, HTTPS for published site). The command preserves other .env.local settings, stores only the escaped hash/origin and sets file permissions 0600. Restart the app, open Positions, choose Owner login. Never paste the password in chat. Production hosts must receive those values via their private environment settings. No credentials were created for Vlad or published; until setup the working project is view-only.

Verified isolated DB and HTTP acceptance: all anonymous mutation endpoints denied, wrong/forged/expired/revoked/rotated sessions denied, cross-origin denied, owner create/edit succeeds, global throttle persists. Browser guest view → login → same Gold dashboard with editor → logout → guest view; light/dark and 390px mobile without overflow/errors. Hidden-input setup was exercised only in a temporary directory with a fixture password; Next dotenv round-trip and 0600 permissions passed. 54 tracker/calendar checks, Positions acceptance, lint/types/diff and isolated production build passed. Working migration036 applied after backup restoration (one legacy dashboard restored). No commit/push, provider refresh, file deletion/move/rename or public deployment. Next step remains Stage 3 after personal credential activation.

### Files touched

| File | Purpose |
|---|---|
| `database/migrations/036_owner_sessions.sql` | session/revocation and durable login attempt storage |
| `database/schema.sql` | append owner auth schema |
| `lib/positions/owner.server.ts` | password verification, origin validation, sessions, rate budget and cookies |
| `lib/positions/access.server.ts` | replace loopback bypass with owner session requirement |
| `app/api/owner/login/route.ts` | bounded same-origin login |
| `app/api/owner/logout/route.ts` | server-side revocation and cookie expiry |
| `app/owner/page.tsx` | owner login page and validated return path |
| `components/OwnerAccess.tsx` | login/logout controls and return to dashboard |
| `app/api/positions/route.ts` | await owner authorization before create |
| `app/api/positions/[slug]/route.ts` | await owner authorization before edit/capture/follow-up |
| `app/api/positions/[slug]/attachments/route.ts` | await owner authorization before upload |
| `app/positions/page.tsx` | guest list and owner-only creation |
| `app/positions/new/page.tsx` | owner-only form access |
| `app/positions/[slug]/page.tsx` | owner-only edit/actions and page login entry |
| `scripts/owner-setup.mjs` | hidden terminal setup with dotenv escaping and 0600 mode |
| `package.json` | owner:setup command; no new dependency |
| `.env.local.example` | owner hash/origin configuration |
| `tests/positions/integration.mjs` | session/origin/rotation/logout/expiry/throttle tests alongside workflow |
| `tests/positions/owner-http.mjs` | isolated real HTTP authorization/read tests |
| `docs/project-overview.md` | current access contract and setup checkpoint |
| `docs/fx-tracker-migration.md` | milestone and complete file accounting |

Backup `/private/tmp/positions-stage2/before-036.dump`; restored database `owner_restore_20261005_036` retained. Browser/HTTP preview used `positions_accept_36c439a33805410e94c757f1705a7633` with fixture-only credential supplied in process environment. No password/hash written to the working .env.local. Own preview stopped after verification; user server preserved. API scope is Positions writes only, not a claim that all application mutation endpoints share owner auth.

Security reference used: [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).


### Owner password minimum — 2026-10-05

Vlad changed the minimum from 14 to 8 characters. Files touched: scripts/owner-setup.mjs (validation/prompt/error), docs/project-overview.md (current setup requirement and decision), docs/fx-tracker-migration.md (this record), vault log.md (file accounting). Syntax and boundary checks passed; no password/environment/database change or commit/push. This supersedes the earlier 14-character setup note.


### Roadmap Stage 3 — shared reproducible instrument context (2026-10-05)

Delivered one server D1 technical engine across Daily and Positions, public current/retained instrument view/API and currency instrument links from Macro. Legacy technical rules/parity remain frozen. Macro assessments retain their separate horizon; canvas editing and news assessment pinning are deferred by Vlad.

Migration 037 archives raw input revisions, canonical OHLC by exact series/input revision and immutable SHA256-identified assessment manifests/payloads. A cache publisher trigger archives inside its transaction; mismatched identities cannot produce eligible canonical bars. Bootstrap recorded current local availability: 20 inputs, 713 bars, zero invalid identities. Saved old bars are not a claim of old knowledge. As-of excludes generated/available timestamps after the cutoff; quality/day/catalyst changes affect semantic version identity, volatile age counters do not. Persisted exact input/rules support replay. Selected DXY dependency revisions, aliases/proxies and incomplete last-good publication are explicit. Remote session/commit-time reconstruction is not implemented.

GET reads are database-only. Existing sidecars can be imported explicitly with `npm run tracker:import`; provider refresh continues through the existing worker. Legacy vault/configuration paths still exist for that bridge and provider flow. This is not a full independence claim. No source files removed.

Daily save pins its context ID, including through owner login. Positions keeps immutable earlier evidence and a separate live view; legacy schema-1 copied snapshots remain supported. Instrument page uses PageHeader and shared calendar day/impact/currency styles, with selected bar/input inspection collapsed away from Daily. Calendar evidence is medium/high, instrument currency scope, ±7 days, capped at100 with truncation explicit; full selection is retained in the manifest. Version as-of binds release detail links; capture is a separately recorded event.

Verification passed: isolated PostgreSQL Positions/context/owner acceptance (latest schema positions_accept_b25cc48dbc7643598ac847f978b62adc), stable/concurrent semantic IDs, replay/parity, price revisions with immutable old version, old availability cutoff, invalid identity/missing DXY dependency, future cutoff rejection and selected initial capture. 54 Node checks, five Python worker checks and12 lifecycle checks passed; lifecycle artifacts /private/tmp/fx-lifecycle-65tKO6 retained. Shared HTTP acceptance passed on isolated3120 origin; browser saved selected version through guest/login path in positions_accept_aa9d109f36bb4a82a9c4397e08e57cc2. Light/dark desktop/mobile390px and expanded input disclosure had no horizontal overflow or recorded console errors. Retained context survived repeated isolated server restarts. Lint/types/whitespace and final isolated production build passed; final assessment-time label/link correction additionally passed TypeScript, lint and a fresh isolated production build.

Working backup /private/tmp/instrument-stage3/before-037.dump (0600) restored to context_restore_20261005_037 before applying037; restored20 caches and1 dashboard retained. No production fixtures/provider calls/personal credential handling, new dependency, deletion/move/rename, commit/push or public deployment.

### Files touched — Stage 3

| File | Purpose |
|---|---|
| `database/migrations/037_instrument_context.sql` | immutable input/OHLC/context archives, identity validation, publisher trigger and honest bootstrap |
| `database/schema.sql` | append migration 037 |
| `lib/market/context-contract.ts` | shared typed version/manifest contract and backward-compatible saved context |
| `lib/market/context.server.ts` | as-of input selection, one technical assessment, persistence/replay/history and instrument projection |
| `lib/fx-tracker/core.ts` | reject archived identity-invalid inputs |
| `lib/fx-tracker/repository.server.ts` | shared server reader; remove file import during GET; retain refresh helpers |
| `lib/fx-tracker/import.server.ts` | explicit validated legacy bridge ingestion |
| `components/FxTracker.tsx` | consume server assessment; retained context and pinned Save links |
| `lib/positions/repository.server.ts` | common live context, pinned initial save, legacy snapshot support |
| `components/PositionEditor.tsx` | carry selected context ID into creation |
| `app/positions/new/page.tsx` | selected instrument/context and login return preservation |
| `app/owner/page.tsx` | validated internal return URL preserving selection query |
| `app/positions/[slug]/page.tsx` | retained context links, saved/current comparison and assessment-time evidence links |
| `app/instruments/[instrument]/page.tsx` | instrument/version/evidence/history/input view using project header and calendar styles |
| `app/api/instruments/[instrument]/route.ts` | public current/retained shared context API with explicit failures |
| `app/macro/[country]/page.tsx` | currency instrument navigation with explicit D1 horizon |
| `scripts/server-module-loader.mjs` | existing TypeScript runtime/alias and pg CJS bridge for explicit importer |
| `scripts/tracker-import.mjs` | no-provider explicit sidecar ingestion CLI |
| `package.json` | tracker:import command; no dependency change |
| `tests/positions/integration.mjs` | isolated context replay, stable/concurrent IDs, revisions, availability, mismatches and pinned-save acceptance |
| `tests/fx-tracker/lifecycle.integration.mjs` | explicit ingestion and archival-trigger refresh lifecycle checks |
| `tests/market/context-http.mjs` | isolated Daily/instrument/Positions/Macro HTTP contract acceptance |
| `docs/project-overview.md` | current implemented state, operation command, limitations and next checkpoint |
| `docs/fx-tracker-migration.md` | this milestone and file accounting |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | vault milestone |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | append-only task/file accounting |


### Stage 4 calendar portion — linked/pinned Reasons (2026-10-06)

Delivered the authorized calendar portion; broader Macro-news mapping/pinning and built-in canvas editing stay deferred. Shared server selection uses catalog currency exposures (DXY USD primary driver), medium/high impact, ±24h, unique occurrence and top3 ordered high/closest/identity. Reasons show linked title/currency/impact/estimated Warsaw schedule and scheduled risk, missing result or Actual/Forecast. Post-release-reported Forecast and ambiguous reschedule are explicit. Missing/stale (>6h)/truncated coverage is never described as no risk.

Context rule version becomes tracker-legacy-v1/context-v2 with separately versioned ff-calendar-reasons-v1. Selected schedule/result/baseline identities and facts are stored in the immutable context payload/fingerprint; Positions captures that payload and all views link the release as-of. Old versions remain byte-stable and do not fabricate new Reasons. Legacy technical scoring is unchanged; no direction/surprise/news causation is inferred. No database migration or new dependency.

Passed58 Node checks, isolated PostgreSQL owner/context/Positions acceptance, HTTP shared Reason identity/pinned save/release links, lint/types/whitespace and private production build. Tests cover input relevance negatives, duplicates/caps/window boundaries, availability cutoffs, statuses, forecast quality and coverage; DB test adds Actual after saving and checks new live version plus unchanged old/historical Reasons. Preview schema positions_accept_21951fe4f52447d7977811a6c0e49938; fixtures retained. HTTP initially encountered the intentional20-attempt throttle from auth tests; aged only fixture attempts and reran. HTTP heading assertion corrected to existing D1-TECHNICAL uppercase. Browser checked light desktop Daily, dark/mobile390px, historical release navigation and saved evidence; no overflow/errors recorded. No provider calls/working fixtures, personal credential handling, source deletion/move/rename, commit/push or deployment.

### Files touched — Calendar Reasons

| File | Purpose |
|---|---|
| `lib/market/calendar-reasons.ts` | shared versioned selection/fact formatting, exposure/window/cap/coverage and forecast quality |
| `lib/market/context-contract.ts` | context-v2 and backward-compatible Reason contract |
| `lib/market/context.server.ts` | server selection, semantic fingerprint and persisted evidence payload |
| `lib/positions/repository.server.ts` | pin selected Reason payload with the initial saved version |
| `components/CalendarReasons.tsx` | common concise linked evidence rendering |
| `components/FxTracker.tsx` | calendar Reasons inside expanded Daily cards |
| `app/instruments/[instrument]/page.tsx` | render retained Reasons from the stored payload |
| `app/api/instruments/[instrument]/route.ts` | retained API includes the stored Reason contract |
| `app/positions/[slug]/page.tsx` | same Reasons for saved and live context with historical links |
| `tests/market/calendar-reasons.test.mjs` | selection/exposure/window/availability/status/baseline/coverage regressions |
| `tests/positions/integration.mjs` | isolated schedule/result publication and immutable saved/historical evidence |
| `tests/market/context-http.mjs` | HTTP Reason equality/pinned links and existing uppercase horizon assertion |
| `docs/project-overview.md` | working memory, policy, limits, verification and remaining roadmap |
| `docs/fx-tracker-migration.md` | delivery and file accounting |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | vault milestone/current overview |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | append-only accounting |


### Free instrument entry and simplified Positions form — 2026-10-06

Vlad requested unrestricted typed pair entry, removal of Horizon/Thesis/Invalidation and a coherent creation UI. Implemented one New position form without instrument dropdown/Continue. Required Instrument; optional Title defaults to label; Status/Direction/Risk/Description/Notes remain. Uses shared PageHeader/Geist fonts, mono labels, rectangular controls, responsive grids and Create position/Cancel. Existing hidden JSON fields and history are preserved. Instrument identity is fixed on subsequent edits; creation may freely change the prefill, discarding carried context when changed.

Additive038 stores instrument_label (1–80 characters) alongside nullable canonical instrument_slug. Known aliases/EURUSD link to the shared catalog/context; custom symbols save without inventing provider/series support. Unknown instruments show no automatic context and no capture action; direct capture rejects400. Status/content/follow-up/attachment workflow stays available. Server rejects blank/control/overlong labels and validates content; repeated requests remain idempotent.

Verified final isolated PostgreSQL acceptance: owner restrictions and existing replay/pinned evidence/workflow plus custom create/read/edit/idempotence, empty/control input rejection, unsupported capture and typed known alias linking; hidden legacy thesis retained. Latest schema positions_accept_e929225101a941f5b53db535815a71fc. Lint/types/diff and final private production build passed. Browser preview positions_accept_b01bba4105ba43a493dd7fdbe068d735 verified desktop light/390px dark form, EUR/SEK successful save with default title and description, no overflow/errors; final subtitle/list duplicate corrections additionally compiled/built.

Backup /private/tmp/position-form-20261006/before-038.dump (0600), restored to position_form_restore_20261006_038 with1 working dashboard and migration038 tested there before working application. No data/content erasure, file deletion/move/rename, new dependency, credential/provider change, commit/push or deployment. Own preview stopped; fixtures/backups retained.

### Files touched — Positions form simplification

| File | Purpose |
|---|---|
| `database/migrations/038_position_instrument_labels.sql` | add manual instrument label and allow an absent canonical link |
| `database/schema.sql` | append038 storage contract |
| `lib/positions/contracts.ts` | bounded free-label validation/normalization |
| `lib/positions/repository.server.ts` | known alias mapping/custom creation/default title/read labels/unsupported capture guard |
| `components/PositionEditor.tsx` | one free-input form; remove unwanted fields; keep hidden existing data |
| `components/Positions.module.css` | shared fonts, aligned responsive grids, labels/focus/action styling |
| `components/PositionActions.tsx` | hide unavailable automatic capture for custom instruments |
| `app/positions/new/page.tsx` | single New position page, shared header and prefilled Daily entry support |
| `app/positions/page.tsx` | New position action, manual labels and description summaries without duplicates |
| `app/positions/[slug]/page.tsx` | manual label, removed Horizon/Thesis/Invalidation UI and honest custom context state |
| `tests/positions/integration.mjs` | migration038/custom entry/known alias/invalid labels/edit/idempotence/history compatibility |
| `docs/project-overview.md` | current requirements/operating behaviour/verification checkpoint |
| `docs/fx-tracker-migration.md` | delivery/file accounting |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | vault milestone |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | append-only accounting |


### Positions entry price / running return and Instrument context design — 2026-10-06

Vlad requested Price adjacent to Instrument, signed active returns from shared Daily, green/red sign colors, a narrower Positions table and refined Instrument context. Optional entryPrice is normalized positive finite decimal text in existing JSON/revision storage; no migration. Instrument/Price split the former Instrument width; create/edit/detail support it. Known active instruments use exact Daily assessment latest close; Long/Short signed movement divided by entry produces percent, with price movement also visible. No size/leverage/broker P/L or separate provider request. Missing entry/direction/quote suppresses return. Source identity checks, D1/provider attribution and stale/cached/check-error states remain explicit. Waiting/completed returns are not shown. Shared-cache polling immediate/60sec updates open list without reload.

Bounded64rem Positions shell, aligned responsive columns with mobile labels and sign colors; bounded62rem Instrument context header/actions, summary price/state/bias/ATR, quality/as-of line, Reasons and collapsed calendar/version/input evidence. All retained navigation/save contracts preserved.

Passed62 Node tests, isolated PostgreSQL owner/context/Positions acceptance (entry normalization/edit persistence), shared-context HTTP acceptance and active signed-return SSR checks, lint/types/whitespace and final private production build. HTTP assertions updated for previously removed thesis UI and new D1 header wording. Browser verified light/dark green/red computed colors,390px no overflow, compact context, split Instrument/Price and Short creation/edit with normalized comma decimal. Simulated Daily quote1.1483→1.16 in isolated schema; already-open list automatically changed+5.26/−4.76% to+6.34/−3.79% without reload. Preview positions_accept_af50f59c668b491c8dfb6653e69ba47d retained; no working synthetic positions/prices/provider calls. No browser errors. No migration/credentials/files removed/moved/renamed, commit/push or deployment.

### Files touched — entry price / active return / context UI

| File | Purpose |
|---|---|
| `lib/positions/contracts.ts` | optional entry-price validation and normalized decimal storage |
| `lib/positions/performance.ts` | exact Daily quote projection and direction-aware signed price return/formatting |
| `components/PositionEditor.tsx` | adjacent Instrument/Price fields with editable stored entry |
| `components/PositionsTable.tsx` | responsive active returns, green/red rendering, shared-cache polling and freshness/missing states |
| `components/Positions.module.css` | bounded list/context widths, price split, sign colors and context/disclosure layout |
| `app/positions/page.tsx` | one shared quote read and compact client table projection |
| `app/positions/[slug]/page.tsx` | entry-price detail display |
| `app/instruments/[instrument]/page.tsx` | summary metrics/actions/Reasons and collapsed retained evidence |
| `tests/positions/performance.test.mjs` | Long/Short/zero/missing/invalid entry and exact quote regressions |
| `tests/positions/integration.mjs` | entry normalization/persistence across custom entry edits |
| `tests/market/context-http.mjs` | update superseded thesis/header UI assertions while retaining evidence contracts |
| `docs/project-overview.md` | current checkpoint, calculation/source/limits and verified UI behaviour |
| `docs/fx-tracker-migration.md` | this record and full file purposes |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | vault milestone |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | append-only task accounting |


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

Files touched in this delivery (previous uncommitted work preserved):

| File | Purpose |
|---|---|
| `data/calendar-result-contracts.json` | single132-entry reviewed currency/title/unit/region contract with source/review/version/limitations |
| `ingestion/ff_calendar_results.py` | consume shared contracts; exact currency-aware matching, preserving archive/budget guards |
| `lib/calendar/result-contracts.ts` | pure shared lookup and currency coverage projection |
| `lib/calendar/comparison.ts` | contract-based all-major comparison with baseline/period/unit gates retained |
| `lib/calendar/repository.server.ts` | truthful partial major coverage and result contract version |
| `lib/calendar/release.server.ts` | expose exact result support/region on release detail |
| `app/calendar/[occurrenceId]/page.tsx` | reviewed-result region/unit or schedule-only explanation |
| `components/EconomicCalendar.tsx` | shared filtered/collapsed result matrix and supported/missing/unsupported row statuses |
| `components/EconomicCalendar.module.css` | theme-aware responsive coverage disclosure |
| `tests/calendar/comparison.test.mjs` | all132 contract comparisons, period/baseline gates and national/unsupported checks |
| `tests/calendar/test_ff_results.py` | all-contract parser/DB acceptance, currency binding collision and non-US revision history |
| `tests/calendar/repository.integration.mjs` | shared module loader and all 7 non-US detail/history/archive/as-of comparisons |
| `docs/project-overview.md` | current implementation, support matrix, verification, live refresh and next proposal |
| `docs/fx-tracker-migration.md` | this delivery and full file accounting |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | vault milestone |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | append-only task accounting |


### Macro country FX shares Daily quotes / design pass — 2026-10-06

Per Vlad, country FX prices now reuse the exact existing Daily market archive. `lib/market/macro-fx.ts` resolves country currency to a canonical USD pair: EUR (including national euro-area desks), GBP, AUD, NZD, CAD, CHF, JPY and PLN. No new provider or separate fetch. Macro API projects the same Daily assessment latest price/date and raw D1 bar history, retaining source/identity/freshness. Open country desks poll the shared reader every60 seconds with no overlapping requests, abort on unmount and retain the last shown desk on refresh errors. It becomes current when Daily refresh publishes; this is a D1 cached market quote, not a streaming tick.

USD-base pairs display local currency per USD; EUR/GBP/AUD/NZD display USD per local currency. The client does not invert the projected series twice. Older compatible official observations are converted into the same quote direction and retained only before the first Daily date; overlap is removed. The chart starts a separate path at the source boundary and labels historical source/Daily start date. Invalid/nonpositive/nonfinite history and inversion overflow are excluded. The same SVG size/style and20Y/5Y/1Y controls remain; short windows use readable date ticks (including years when crossing a year) and controls expose pressed state. Current D1 date and Daily provider/quality replace inappropriate Official vintage metadata for market quotes.

A newer official latest date is never displaced by an older Daily cache. Missing/invalid identity, unavailable shared archive or unsupported currency keeps the prior official series. US official broad USD index remains intact: it is not the synthetic Daily DXY basket. Non-Daily countries keep their existing source coverage; this task does not create their missing market feeds. Official connector coverage notices are explicitly labelled separately from Daily FX market quotes; the official-source coverage dashboard/rating is retained.

Country regime/cards/chart separators, axes and pending connectors now share `--line`, `--foreground`, `--muted` and project Geist/Geist Mono tokens in both themes. Preserved card/grid geometry; calendar text uses project Geist instead of Arial so the shared calendar follows the same type system. No extra Data details or update timestamps added.

Verified66 Node domain checks including three new country mapping/direction/history/invalid/stale tests. Local built HTTP acceptance confirms nine country desks (DE/FR/GB/AU/NZ/CA/CH/JP/PL) match exact Daily latest price/date with compatible official history preserved and US broad index unchanged. Lint/types/whitespace and private webpack production builds passed; final tiny invalid-history/accessibility guards reran targeted tests/types/lint and final build. Browser checked real USD/CAD and EUR/USD charts,1Y controls, shared line colors/Geist typography, desktop and 390px light/dark with no overflow or recorded browser errors. No provider refresh, database migration, working price/credential edits, deletion/move/rename, commit/push or deployment. Preview stopped, build retained at /private/tmp/macro-fx-20261006/build. Existing context reader may append its normal immutable context version on read; source prices/observations remain unchanged.

Files touched in this task (unrelated earlier edits preserved):

| File | Purpose |
|---|---|
| `lib/market/macro-fx.ts` | canonical country/pair projection, native quote direction, compatible historical join and source/quality guards |
| `lib/macro.ts` | optional FX provenance and chart source segment contract |
| `app/api/macro/[country]/route.ts` | reuse Daily archive for FX while retaining official series/failure fallback |
| `components/CountryMacroDesk.tsx` | direction-safe quote display, source metadata, split chart path/date ticks, accessible controls and60sec resilient polling |
| `app/macro/[country]/page.tsx` | clarify official connector coverage versus shared Daily market quote |
| `app/globals.css` | consistent country/card/chart line, type and theme tokens |
| `components/EconomicCalendar.module.css` | shared calendar project Geist font |
| `tests/market/macro-fx.test.mjs` | mapping, conversion/history, unsupported/invalid/stale and future-official safeguards |
| `tests/market/macro-fx-http.mjs` | local preview acceptance: exact shared Daily values/dates and historical sources |
| `docs/project-overview.md` | current checkpoint/source/coverage/UI/tests and limitations |
| `docs/fx-tracker-migration.md` | delivery record/full file purposes |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | vault milestone |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | append-only accounting |

### Architecture hardening 1–2 — 2026-10-06

Shared quote reads separated from context calculation/persistence; reliability gate/CI/doctor/private backup-and-restore feature delivered.74 Node/33 Python, SQL/DB/12 lifecycle/types/lint/private build, price/country HTTP and light/dark390px browser passed;52-table restore contents/constraints verified. No provider call/migration/scheduling/commit/push/deletion. See project-overview and operations for current limits.

Files touched and purpose:
- lib/market/archive.server.ts — shared as-of archived-input reader extracted without writes.
- lib/market/context.server.ts — explicit compute/persist separation; compatibility re-export.
- lib/fx-tracker/calculations.js — shared unchanged synthetic DXY bar formula.
- lib/market/prices.ts, prices.server.ts — full/internal and compact/public quote contracts, freshness/lineage, concurrent-read deduplication.
- app/api/market/prices/route.ts — no-store read-only quote endpoint/503.
- app/api/macro/[country]/route.ts, lib/market/macro-fx.ts — FX reads shared prices without Daily assessment work.
- app/positions/page.tsx, components/PositionsTable.tsx, lib/positions/performance.ts — SSR/polling/projected quotes use lightweight contract.
- tests/market/prices.test.mjs, prices-http.mjs — legacy parity, invalid identities/numbers/stale state, DXY lineage, compact/concurrent/no-write acceptance.
- tests/market/macro-fx.test.mjs, tests/positions/performance.test.mjs — equivalent tests updated for shared quote contract.
- tests/positions/integration.mjs — no-write historical quote/pure context checks; wait for microsecond DB availability before millisecond as-of assertion.
- tests/calendar/test_ff_results.py — fixture observation timestamp avoids host/DB clock race; production date gates unchanged.
- tests/fx-tracker/lifecycle.integration.mjs — portable temporary directory for Linux CI.
- scripts/check.mjs, check-db-init.mjs — full/fast gate, isolated production build and guarded empty test bootstrap.
- scripts/doctor.mjs — read-only source/job/schema diagnosis without private values.
- scripts/database-backup.mjs — private consistent snapshot/digests and new-database-only verified restore.
- .github/workflows/check.yml — SHA-pinned Node/Python/PostgreSQL fixture CI, no local secrets/providers.
- package.json, .gitignore — new commands and exclusion of private backups.
- docs/operations.md — restart/verification/recovery runbook and scope.
- docs/project-overview.md, this file — current checkpoint/authorization/verification/file purposes.
- Vault Trading Desk — Terminal Migration.md and log.md — persistent cross-project record.
Private generated files: backups/2026-10-06T17-08-13.305Z-d68d1809.dump and matching .json — consistent working backup/manifest, Git-ignored. Retained isolated databases/test schemas/build/restore TOC artifacts are verification outputs, not source edits.


### Architecture hardening3–5 / interrupted-work recovery — 2026-10-06–07

Delivered the bounded CPI period, US descriptive macro, common news/pinning and retained export features. See the current overview/operations for exact rules, verified scope and remaining FF/article association, forecasting/AI/scheduler limitations.83 Node/45 Python + SQL/DB/12 lifecycle/types/lint/private build and built HTTP/browser light/dark390px acceptance passed.56-table restore passed; all historical/working/fixture artifacts retained, no cleanup/commit/push/deployment.

Every source/document file touched in these stages and its purpose (all paths relative to the terminal unless absolute):

- `database/migrations/039_cpi_period_evidence.sql` — immutable BLS raw period evidence, schedule binding and independent refresh health.
- `database/migrations/040_macro_context_versions.sql` — immutable descriptive macro versions/history.
- `database/migrations/041_news_context_versions.sql` — immutable common news evidence/publication history.
- `database/schema.sql` — canonical bootstrap includes all three additive migrations.
- `ingestion/ff_calendar_cpi_period.py` — bounded strict BLS parsing/fetch/archive/linking/locks/cooldown/backoff.
- `ingestion/ff_calendar_refresh.py` — optional period step after shared FF refresh; separate failure state.
- `lib/calendar/release.server.ts` — automatic evidence source/rule identities selected with as-of cutoffs.
- `app/calendar/[occurrenceId]/page.tsx` — automatic-period attribution/source in release comparison.
- `lib/market/macro-regime.ts` — pure US units/period/vintage/freshness/descriptive rules and evidence contracts.
- `lib/market/macro-regime.server.ts` — read-only compute; explicit deduplicated publication/version/history reads.
- `lib/market/macro-series.ts` — exact annual chart bases; missing months never shift the comparison.
- `lib/news/context.ts` — shared news types/coverage, conservative instrument relevance, safe URLs and two-item selection.
- `lib/news/context.server.ts` — common canonical news projection/source health, repeatable-view publication, immutable as-of reads.
- `lib/market/context-contract.ts` — optional macro/news contracts, versioned rule identity and older-capture compatibility.
- `lib/market/context.server.ts` — select shared evidence at one cutoff; fingerprint/version/pin reasons and assessment IDs.
- `lib/market/evidence.ts` — immutable data-only export contract with provenance/coverage and explicit inference limits.
- `lib/fx-tracker/presentation.ts` — distinguish old risk heuristics and suppress empty regime prose; calculation parity preserved.
- `lib/macro.ts` — shared API macro/news publication/coverage contracts.
- `app/api/macro/[country]/route.ts` — common macro/news versions, one known vintage per date, exact YoY; legacy independent labels/news SQL removed.
- `app/api/risk-signals/route.ts` — common archived news projection instead of duplicated live classification SQL.
- `app/api/instruments/[instrument]/evidence/route.ts` — no-store retained JSON attachment, explicit context ID/404, no private trade export.
- `app/macro/[country]/assessments/[id]/page.tsx` — retained macro rules/observations/history evidence.
- `app/macro/news/[id]/page.tsx` — retained classified thread/article/source/measured-reaction evidence.
- `components/MacroAssessment.tsx`, `components/MacroAssessment.module.css` — neutral shared macro summary/links and responsive project tokens.
- `components/NewsReasons.tsx` — concise linked news reasons and saved headline excerpt/evidence navigation.
- `components/CountryMacroDesk.tsx` — shared macro summary and news-coverage notice.
- `components/GlobalRiskTape.tsx` — common news publication coverage notice.
- `components/FxTracker.tsx` — shared Macro Watch/news Reasons; client directive retained first; no repeated independent headline feed.
- `app/instruments/[instrument]/page.tsx` — distinct Macro/Calendar sections, common news Reasons, retained evidence export and clarified old heuristics.
- `app/positions/[slug]/page.tsx` — pinned/current common macro/news evidence with honest older-capture scope.
- `scripts/macro-assess.mjs`, `scripts/news-publish.mjs`, `package.json` — explicit publication commands, no provider/AI calls.
- `ingestion/publish_context.py` — bounded fixed-script publication after explicit ingestion, failure preserves prior evidence.
- `ingestion/fred_us.py` — publish only after successful US ingest.
- `ingestion/run_news_pipeline.py` — publish only after successful news classification/threading.
- `scripts/doctor.mjs` — required schema and CPI/macro/news publication diagnosis, no source refresh/secrets.
- `scripts/check.mjs` — includes CPI/post-ingestion/macro/news acceptance in full verification.
- `tests/calendar/test_cpi_period.py` — strict parser, input bounds, exact identity, raw archive, immutability and failure/cooldown/lock acceptance.
- `tests/calendar/repository.integration.mjs` — migration039 columns in the isolated release reader fixture.
- `tests/calendar/cpi-release.integration.mjs` — full automatic period→comparison→historical-withholding acceptance, network-free.
- `tests/market/macro-regime.test.mjs`, `tests/market/macro-regime.integration.mjs` — deterministic mixed dimensions, exact bases/units, missing/future/stale/revisions and retained publication/replay.
- `tests/market/macro-series.test.mjs` — exact chart dates and unavailable/invalid annual bases.
- `tests/market/news-context.test.mjs`, `tests/market/news-context.integration.mjs` — scope/channel/age/coverage/verification gates, canonical identities, exact retention and upstream revision isolation.
- `tests/market/publication.test.py` — successful publication ordering, source/classification failure, fixed commands and no secret arguments; no live calls.
- `tests/market/context-http.mjs` — common macro/news IDs and exported/pinned evidence on isolated saved Positions.
- `tests/market/evidence-http.mjs` — built common country/Daily/news/instrument IDs, exact chart parity and no-store immutable export.
- `tests/positions/integration.mjs` — fixture-owned version tables, shared macro/news pins, historical isolation and unchanged saved captures.
- `tests/fx-tracker/lifecycle.integration.mjs` — isolated macro/news tables for existing failure/restart checks.
- `docs/project-overview.md`, `docs/operations.md`, this file — current implementation, tests, operational commands, limitations, next choices and full file accounting.
- `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` — vault current milestone/next-feature boundaries.
- `/Users/vladmuklanovich/Documents/Brain/log.md` — append-only ingest/query/work record.

Private generated artifacts: `backups/2026-10-06T21-54-22.248Z-ad1bc0c9.dump` and `.dump.json` — consistent56-table operational snapshot/manifest, Git-ignored and0600; retained restore database `research_restore_1791323694024_99f3b856`. Temporary build/test/restore artifacts are preserved. Later news publication versions postdate this backup. Previously uncommitted changes outside this stage were not reverted or claimed as newly authored here.

Final resumed acceptance (2026-10-07): build `research-check-build-zKUOuf`, context-v5/news-v2 built HTTP, freshly isolated saved Position and retained news evidence/mobile themes passed. Browser settings restored and own temporary tab closed.

## Country-news Stage1 delivery — 2026-10-07

Reliable curated acquisition is implemented; the old event/country semantic model remains for country-news Stage2. See project-overview for scope/observed counts and operations for commands. Verification passed86 Node/56 Python, isolated SQL/DB/news/owner/Positions/calendar/macro acceptance,12 existing market lifecycle checks, fresh schema/seed bootstrap,21-country/shared-news HTTP and desktop/mobile/light/dark UI. Migration042 applied after56-table restore verification. Latest58-table dump/manifest restored unchanged into `research_restore_1791358138363_822b298c`. Immediate cooldown rerun caused no upstream calls/new classifications/publication; actual due source checks recovered Council/RBA/EIA and supported304. No prior raw/context/Positions deletion or unrelated-work rollback.

Every source/document file touched in this delivery and its purpose:

| File | Purpose |
|---|---|
| `database/migrations/042_news_feed_reliability.sql` | Additive immutable item revisions, classification checkpoints and per-feed health/policy; narrow Fed input. |
| `database/schema.sql` | Include042 in fresh database structure. |
| `database/seed.sql` | Fresh installs get the same13 scoped thematic feeds; no broad active Fed feed. |
| `ingestion/rss_news.py` | Bounded conditional RSS/RDF/Atom, unknown dates/language, stable identity/corrections, relative URLs, locks/backoff/partial normalization. |
| `ingestion/classify_news.py` | Incremental changed-revision processing, retained earlier classifications and ordinary US/strike forms. |
| `ingestion/thread_news_events.py` | Advance assessment timestamp only on substantive changes. |
| `ingestion/run_news_pipeline.py` | RSS-only cycle, visible worker progress, explicit legacy-calendar opt-in. |
| `ingestion/alpha_vantage_news.py` | Missing dates stay unknown in the optional adapter. |
| `ingestion/federal_register_risk.py` | Missing/invalid publication date is no longer invented. |
| `ingestion/gdelt_discovery.py` | Index time remains distinct from unknown publisher date. |
| `lib/news/feed-health.server.ts` | Individual feed states and configured-country checked counts. |
| `lib/news/context.ts` | Sharednews-v3 contract; source-age/unknown-time gates for bounded Daily Reasons. |
| `lib/news/context.server.ts` | Freeze feed checkpoints/item revision evidence in the common retained publication. |
| `lib/newsCoverage.server.ts` | Aggregate all sibling feed states into the existing coverage matrix. |
| `lib/macro.ts` | Additive feed coverage/date-quality API types. |
| `app/api/macro/[country]/route.ts` | Read common news and current per-feed/country coverage without acquisition. |
| `app/macro/news/[id]/page.tsx` | Retained revision identity and explicit unknown publisher time. |
| `components/CountryMacroDesk.tsx` | Compact monitored-source coverage and unknown-date display; remove generic repeated indicator label. |
| `components/GlobalRiskTape.tsx` | Unknown-date display in the shared global view. |
| `scripts/news-worker.mjs` | Locked one-cycle/foreground lifecycle with due feed checks and child-group termination. |
| `scripts/doctor.mjs` | Required new schema and stored feed-state diagnosis. |
| `scripts/check.mjs` | Include parser/revision/recovery acceptance in the normal quality gate. |
| `package.json` | `news:refresh` and `news:watch` commands; existing startup unchanged. |
| `tests/market/rss-news.test.py` | Parser/date/identity/correction/immutability/304/cooldown/failure isolation and optional-adapter date contracts. |
| `tests/market/news-feed-health.test.mjs` | Country gap/failed sibling, source freshness and unknown-date Reasons exclusion. |
| `tests/market/news-context.integration.mjs` | Isolated new revision table and precise millisecond publication observer boundary. |
| `tests/market/publication.test.py` | New explicit news/calendar pipeline ordering contract. |
| `docs/project-overview.md` | Current memory/checkpoint, delivered scope, limits and nextStage2. |
| `docs/news-system-rebuild-plan.md` | MarkStage1 delivered; retain dated research baseline and later-stage proposals. |
| `docs/operations.md` | Foreground source cadence/stop/diagnosis/recovery runbook. |
| `docs/fx-tracker-migration.md` | This delivery/verification and complete file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing vault milestone and current-state handoff. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task/file accounting. |

Generated/private artifacts retained: pre042 backup `2026-10-07T06-47-13.732Z-9689d387.dump`+manifest (verified56 tables); post042 backup `2026-10-07T07-27-51.832Z-440ee740.dump`+manifest (verified58 tables). Isolated databases `research_restore_1791355735196_933c0d90`, `research_restore_1791358138363_822b298c`, `research_test_news1791358243132`; uniquely named test schemas; temporary acceptance/preview builds and `/private/tmp/news-stage1-20261007` scripts/baseline snapshots/screenshots. These artifacts are excluded from source-file accounting; no environment credentials were changed. No installed scheduler, new account/subscription, paid call, commit/push or deployment. Synthetic fixtures stayed isolated; authorized live writes are RSS metadata/revisions/checks/classification/publication and additive042.

Final worker lifecycle acceptance: the actual news command refused an overlapping pipeline lock, the foreground watcher completed a cooldown-only cycle and exited cleanly on SIGINT, and its lock was released. This ran in retained `research_test_news1791358243132` with future cooldowns: zero provider calls/feed runs. No watcher was left installed or running.


## Shared Essential/Context quality delivery — completed 2026-10-07

Authorized continuation after the weekly audit and laptop interruption. Migration 043, primary RSS/review inputs, versioned admission, conservative occurrence joining, retained editorial/source evidence, shared FF association and a compact Essential-first UI are implemented. This completes a bounded quality feature; general attributed claims, case timelines and directed country/globe relations remain future work.

Working acceptance: publication `1e50ba71-1045-41db-8658-04421ba4ec72`, shared-news-v4 / essential-news-v1.6; 922 lifetime articles, 38 retained visible events / 15 Essential across 45 days, weekly 10 Essential / 7 Context. BLS/BBC NFP, BoJ PDF/landing Tankan and G7 statement/BBC each join two inputs. All ten major-market audit topics are represented; the selected set is not global recall. Medical/crime/civil nuclear training/retrospective noise is removed from admission, without deleting raw records. Original facts and revised classification knowledge are separate.

All 21 country APIs/global/Daily read the same publication. GETs made zero upstream news runs/revisions/publications. Six pre-delivery publication content hashes are unchanged; old saved Positions remain readable. Repeat reviewed import produced zero new clusters and the identical publication UUID. 16 actual feed checks succeeded with 200/304. Eurostat/ISM/OPEC/financing remain operator-reviewed facts; EIA's bounded enrichment was tested offline because its actual feed returned 304. No claim of automatic universal release coverage or measured causal price impact.

Final full gate: 91 Node / 66 Python tests, SQL/cache/DB/calendar/macro/news/owner/Positions, 12 existing market failure/restart scenarios, lint/types and isolated production webpack build `research-check-build-MOCnsB`. Explicit date tests cover a late republished G7 decision, Tankan across UTC/Warsaw midnight and date-only events before noon. Browser checks covered global/US/Daily, an empty CH desk, desktop/390 px, both themes, shared EIA evidence and no overflow/recorded console errors. Theme/disclosure/viewport preferences restored. Source collection remains a separate foreground worker; no watcher installed/left running.

Every source/document file touched in this delivery and its purpose:

| File | Purpose |
|---|---|
| `.env.local.example` | Document optional retained-publication reader pin. |
| `database/migrations/043_news_quality.sql` | Add immutable editorial reviews/assessments, review checkpoint and bounded primary source/feed registry. |
| `database/schema.sql` | Include 043 for a fresh installation. |
| `ingestion/news_selection.py` | Version Essential/Context/background admission, financial channels and conservative occurrence/phase identity. |
| `ingestion/news_primary.py` | Bound EIA same-host fact extraction; retain explicit failure and avoid unrestricted crawling. |
| `ingestion/news_review.py` | Validate/import idempotent attributed operator reviews, preserve original identities and append actual knowledge time. |
| `ingestion/classify_news.py` | Use current reviewed facts/identities, separate priority from provenance, remove automatic directional conflict bets and correct G7/US financing/PMI routing. |
| `ingestion/thread_news_events.py` | Merge only supported occurrence identities, preserve ambiguous/distinct actions and earliest occurrence time. |
| `ingestion/rss_news.py` | Integrate bounded enrichment and maintain normalized revision-hash compatibility without rewriting old raw metadata. |
| `lib/news/editorial.ts` | Shared FF association, current case selection, conservative date/period semantics and editorial contract. |
| `lib/news/context.ts` | Shared-news-v4 selection, fresh-primary Reasons, known-time/health checks and two-item bound. |
| `lib/news/context.server.ts` | Freeze editorial/source/review provenance and unique FF associations in the shared retained publication; add read-only pin. |
| `lib/macro.ts` | Add editorial fields to existing common news API types. |
| `components/GlobalRiskTape.tsx` | Default Essential/current-case selection, concise briefs and common reviewed dates/period filter. |
| `components/CountryMacroDesk.tsx` | Use the same editorial view, factual briefs and occurrence dates on country pages. |
| `components/NewsReasons.tsx` | Shared Essential headlines and suppression of a calendar-linked duplicate. |
| `components/CalendarReasons.tsx` | Attach the associated factual news brief/evidence to one calendar reason. |
| `components/FxTracker.tsx` | Wire one shared news/calendar Reasons path. |
| `app/instruments/[instrument]/page.tsx` | Reuse linked calendar/news Reasons in current and retained instrument context. |
| `app/positions/[slug]/page.tsx` | Reuse the same linked Reasons while preserving historical saved contexts. |
| `app/macro/news/[id]/page.tsx` | Expose retained editorial/source/review/schedule evidence. |
| `app/globals.css` | Factual-brief typography and theme-specific neutral news badges matching project tokens. |
| `scripts/news-review.mjs` | Locked explicit review → classification → threading → publication command; no provider access. |
| `scripts/news-publish.mjs` | Include current 041–043 schema guidance on publication failure. |
| `scripts/doctor.mjs` | Diagnose the two new required editorial tables. |
| `scripts/check.mjs` | Include offline/editorial retained-evidence acceptance in the normal gate. |
| `package.json` | Add news:review; preserve existing launch and news collection commands. |
| `data/news-review-2026-10-07.json` | Twelve attributed, dated review inputs with own concise synthesis and verified occurrence identity. |
| `tests/market/news-quality.test.py` | 46 labelled examples plus bounds/identity/append-only/idempotency/reclassification acceptance. |
| `tests/market/fixtures/news-quality.json` | Retained priority and adverse selection examples, including real Context noise found in QA. |
| `tests/market/news-editorial.test.mjs` | Shared schedule identity, case updates, primary-input/EA scope and date/period boundary tests. |
| `tests/market/news-context.integration.mjs` | Isolated new tables and retained editorial/publication/source-time semantics. |
| `tests/market/rss-news.test.py` | Protect normalized revision compatibility and retained raw correction semantics. |
| `docs/project-overview.md` | Replace current checkpoint and record delivered feature, verified results, limits and next complete stage. |
| `docs/news-system-rebuild-plan.md` | Preserve dated audit and record bounded quality delivery separately from future claims/cases. |
| `docs/operations.md` | Document reviewed-fact command, source boundaries, reader pin, tests and verified recovery. |
| `docs/fx-tracker-migration.md` | Record this stage, complete source-file accounting and retained artifacts. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Update the existing vault project with facts, interpretations and next actions. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append task and file accounting; preserve earlier records. |

Private retained artifacts: before migration043 backup `2026-10-07T08-26-07.095Z-d7754084.dump`+manifest, verified58 tables into `research_restore_1791361634209_f4ed5b9f`; intermediate post043 backup `2026-10-07T10-56-03.616Z-5abf910a.dump`+manifest; final backup `2026-10-07T10-59-42.122Z-86e2d874.dump`+manifest, verified60 identical public-table contents/constraints into `research_restore_1791370963204_ff2a8a94`. Dump/manifest use private permissions and are Git-ignored. New instrument captures can postdate a backup snapshot; no synthetic working Position/news fixture was inserted.

Retained temporary artifacts under `/private/tmp/news-quality-20261007/`: staged source/deployment/check helpers, public shadow/working acceptance snapshots, old-publication hashes, private test/shadow connection files (0600), and `news-light.jpg` / `news-dark.jpg` browser screenshots. New final helper `stage/verify-working.mjs` proves real shared identity, required topics, conservative duplicates and no news GET writes. Fresh test database `research_test_quality1791362896505`, shadow copy `research_test_shadow1791363026564`, uniquely named acceptance schemas and separate build directories remain retained. No file/history deletion, move, rename, unrelated edit rollback, private credential change, paid provider, AI, installed scheduler, commit/push or deployment.


## Remaining country-news Stage 2 — implementation plan prepared 2026-10-07

Documentation-only continuation of the existing project. Read AGENTS, current overview/checkpoint, rebuild plan, operations and latest migration history; inspected source/schema/tests and the linked vault project/log. Confirmed visible commit `352cf29` and retained the modified/untracked worktree. The 043 quality layer is implemented; attributed claim revisions, true case timelines and reviewed semantic commands are still future work.

The existing rebuild plan now specifies a complete country → case → event → evidence delivery: approximately 200 labelled examples with a distinct holdout; additive stable objects/revisions/exact evidence links; explicit country/entity roles and separate financial exposure; owner correction/merge/split with CAS/idempotency and lineage; one versioned retained publication; new timeline readers/UI independent of macro metric availability; full isolated/schema/HTTP/UI/recovery acceptance before controlled adoption. Existing current-headline case suppression and publication-UUID evidence routes are explicitly preserved rather than repurposed as history.

**Validation in this task:** source/document reconciliation, anchors/local links, no trailing whitespace in additions, append-only log/history prefixes, expected file accounting, exact original document hashes before edits and hashes/status of unrelated dirty files after edits. No database query/migration/write, source refresh, app test/build/browser rerun, credentials, scheduler, deployment, commit or push. Prior check counts/backups are historical evidence and have not been reported as newly verified. No file deleted, moved or renamed.

Every durable file touched:

| File | Purpose |
|---|---|
| `docs/news-system-rebuild-plan.md` | Add section 12 with user outcome, code findings, additive data contract, six dependency steps, exact compatibility/quality gates and file responsibilities; mark section 9 as a historical Stage 1 checkpoint. |
| `docs/project-overview.md` | Link the detailed remaining-Stage-2 plan from the current checkpoint and record what was inspected, what remains proposed, and the next concrete action. |
| `docs/fx-tracker-migration.md` | Append this detailed planning/validation/file-accounting record while retaining earlier milestones. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Add the current plan with facts/interpretation/actions and clarify stale introductory pending-work statements. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append this task and all file purposes without altering prior entries. |

Retained temporary artifacts in `/private/tmp/news-case-plan-20261007/`: `update-docs.py` applies only these documentation edits with before-hash guards; `verification.json` records document before/after hashes and unrelated dirty-worktree status/content hashes (no credentials or private Positions content). No copy of environment files or private database payloads is made. Exact acceptance conditions are proposed gates, not completed tests.


## Priority country/case timeline delivery — 2026-10-07

Vlad authorized implementation of the priorities and asked for common sense/usability. Delivered country → case → occurrence → attributed claims/source evidence rather than the full broader section-12 proposal. Additive 044/common v5 retain stable identities and historical snapshots. Cases contain four real retained Context developments; source gaps, old IR reports and unknown action dates are explicit. Two BBC bridge reports consolidate without independent-corroboration claims; contrary tanker accounts do not establish an attacker. All ten existing major-market audit topics remain represented. Country news survives missing macro observations.

Working publication: `bf5af82e-fce0-412c-8fd3-f47312e9dd20`; shared-news-v5/essential-news-v1.6;922 articles,38 global events/15 Essential;two cases/four reviewed occurrences. Repeat working import returns the same ID and adds zero source/semantic/publication rows. All15 earlier news hashes and pre-existing instrument/Positions row hashes match; no private content printed. News GETs create no runs/reviews/revisions/publications. Daily/pinned instrument/global use the same version and existing two-item cap.

Full quality gate:97 Node/71 Python, including19 adversarial review subcases and existing46 editorial labels; SQL/PostgreSQL/calendar/macro/news/owner/Positions,12 lifecycle scenarios, lint/types and isolated webpack build `research-check-build-KF06Nn`. Meaningful new DB controls cover adopted stable IDs with replacement evidence, distinct actions, duplicate reports from one origin, contested claims, corrections/reasons, old cutoffs, immutable tables, retry and rollback/last-good. An initial existing macro fixture exposed host/DB sub-ms skew; only its fixture cutoff was stabilized. Publisher microsecond cutoffs were preserved after the new test exposed JS millisecond truncation. The final missing-macro message was additionally type/lint/browser checked. Desktop/390px/light/dark/emptyCH and real shadow-only empty-observation IR state passed, with no overflow or recorded warnings/errors.

Pre-migration working backup `backups/2026-10-07T13-05-53.289Z-868d3f21.dump`+manifest restored60 identical tables into `research_restore_1791378417620_01f66227`;044 applied there before working adoption. Populated migrated shadow backup `/private/tmp/news-timelines-20261007/work/backups/2026-10-07T13-20-13.983Z-83509552.dump`+manifest restored66 identical tables/validated constraints into `research_restore_1791379267220_f49a69aa`. Final working backup `backups/2026-10-07T13-22-09.059Z-42b23f2a.dump`+manifest restored66 tables/identical contents/validated constraints into `research_restore_1791379395027_a60bdd08`. Backups include private database attachments; they are not public artifacts. Later context captures can postdate them.

Scope limits: selected45-day/500-occurrence projection and explicit undated reports, not a complete case archive. No original-page/provider refresh or comprehensive holdout accuracy/recall measurement. Current metadata reviews, roles and claims are bounded by permitted retained evidence. No general claim graph, automatic case assignment, origin/syndication model, owner web merge/split UI, affiliation inference, directed globe arcs, always-on scheduler, AI or price causality. Next useful work is substantive missing primary-source coverage and evidence evaluation.

### Every source/document file touched in this delivery — 34 files

| File | Purpose |
|---|---|
| `app/api/news/events/[id]/route.ts` | Read-only pinned occurrence API and identifier/error handling. |
| `app/api/news/countries/[country]/route.ts` | News-only country projection independent of macro observations; registry validation. |
| `app/api/news/cases/[slug]/route.ts` | Pinned continuing-case snapshot and chronological occurrences. |
| `app/macro/[country]/page.tsx` | Render country developments before macro coverage gate; useful missing-macro explanation. |
| `app/macro/events/[id]/page.tsx` | Attributed claims/contrary links, supported roles, source dates, correction/version history. |
| `app/macro/cases/[slug]/page.tsx` | Continuing case scope, country links and retained timeline. |
| `components/NewsTimeline.tsx` | Compact chronological channel/period filters, empty-state action and bounded show-more. |
| `components/CountryDevelopments.tsx` | Case cards, shared initial news projection, visible-page saved-data polling and source-health label. |
| `components/CountryMacroDesk.tsx` | Remove duplicate legacy news panel while preserving metric/calendar behavior. |
| `components/NewsTimeline.module.css` | Project theme tokens, readable compact timeline/details and responsive/focus styles. |
| `data/news-case-review-2026-10-07.json` | Dated bounded real retained-metadata review of two cases/four occurrences. |
| `database/schema.sql` | Include additive 044 in fresh bootstrap. |
| `database/migrations/044_news_case_timelines.sql` | Six append-only case/occurrence/review/revision/mapping tables, indexes/FKs/immutability. |
| `ingestion/news_cases.py` | Validate/import bounded attributed reviews, explicit roles, exact retained snapshots and stable correction keys. |
| `lib/news/developments.ts` | Timeline/case/evidence contracts, Warsaw/date semantics, country projection and old-publication fallback. |
| `lib/news/context.server.ts` | Atomic common v5 projection/publication, precise DB cutoffs and preserved old reader contracts. |
| `lib/news/context.ts` | Optional stable occurrence/developments payload fields and v5 admission/fresh-evidence compatibility. |
| `lib/news/read.server.ts` | One shared current/pinned read helper with validated errors. |
| `lib/news/developments.server.ts` | Persist/read immutable semantic snapshots, retain old exact threading and deduplicate explicit reviewed occurrences. |
| `scripts/check.mjs` | Include case review contracts and isolated timeline DB acceptance in full gate. |
| `scripts/doctor.mjs` | Require six new operational tables without acquisition. |
| `scripts/news-case-review.mjs` | Operator review plus common publisher; bounded safe errors and no provider fetching. |
| `package.json` | Expose news:case-review without adding dependencies. |
| `tests/market/news-timelines.test.mjs` | Six meaningful date/period/chronology/country/claimant/legacy-route contracts. |
| `tests/market/news-context.integration.mjs` | Include 044 in isolated existing-news fixture bootstrap. |
| `tests/market/macro-regime.integration.mjs` | Stabilize pre-existing test-only host/DB sub-millisecond clock skew using a DB-derived cutoff; no production macro change. |
| `tests/market/news-timelines.integration.mjs` | Full isolated bootstrap, exact evidence, explicit deduplication, adoption/correction replacement IDs, frozen cutoffs, retry/failure/read-only invariants. |
| `tests/market/news-cases.test.py` | Five bounded review tests including 19 adversarial subcases and real-batch semantic controls. |
| `docs/project-overview.md` | Current implementation/checkpoint, actual acceptance/recovery, scope limits and useful next priority. |
| `docs/news-system-rebuild-plan.md` | Preserve broader proposal; record narrowed delivered priority scope and truthful acceptance. |
| `docs/operations.md` | Executable review/correction command, source/date/rollback limits and recovery. |
| `docs/fx-tracker-migration.md` | Detailed delivery record and exhaustive file-purpose ledger. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Update current vault state and append facts/interpretation/next action with terminal links. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task, verification and complete accounting pointer. |

Private operational artifacts: two working dump+manifest pairs listed above, plus the shadow dump+manifest, restore databases, isolated semantic/test schemas, retained builds and `/private/tmp/news-timelines-20261007/` staging/audit/hash/check/UI helpers/logs. Only hashes of private saved contexts/Positions were inspected. The screenshots contain public news UI. No files were deleted/moved/renamed; original dirty files were guarded by SHA256 and unrelated changes preserved. No credentials/dependencies, synthetic working facts, provider subscriptions, commit/push/deployment. Own temporary preview processes stopped; working dev server restarted on3000 for final interactive acceptance.

Final UI-only notice passed an additional webpack production build in the retained staging directory. The long-running working dev process was gracefully restarted on its existing port3000 during interactive acceptance. Final native-browser clicks verified Essential→empty and All→two occurrences with the initialized clock/theme. Working page screenshot: `/private/tmp/news-timelines-20261007/working-case.png`; user-facing localhost tab retained. No data/history changes resulted from the restart.

## Primary case coverage delivery — 2026-10-07

**Outcome:** existing cases now retain four selected developments each, with four original primary-source reviews: UK LNG listings/licensing, US industrial determinations, A7 designation/proposed FinCEN restriction, and IAEA backup-fuel/single-line status. Two Essential / two Context additions; original bridge/EU/munitions/tanker claims, roles and stable IDs remain unchanged. Exact fact reviews are frozen; classifier rule upgrades rebind identical evidence rather than producing unreviewed duplicate country events. No fuzzy merger or automatic affiliation/attacker is invented.

**Acquisition:** additive045, one GOV.UK topical Atom feed (actual200/four recent entries), manual Treasury identity and allowed HTTPS/HTTP IAEA adoption. OFAC RSS retirement checked from official notice; no retired endpoint installed. One due cycle checked16 existing feeds with200/304, UK correctly skipped its active cooldown:17CURRENT/zero errors at14:25UTC. EIA press304 did not exercise page enrichment. Primary facts remain operator reviews, not claims of continuous extraction.

**Verified:** full97Node/74Python,46 existing editorial labels, PostgreSQL/calendar/macro/news/owner/Positions,12 worker lifecycle scenarios and isolated webpack build `research-check-build-WCacUB`. Final timestamp wording additionally passed lint/types and working rendering. Fourteen implementation files were staged and guarded against concurrent edits. Real shadow/working semantic checks cover eight reviewed occurrences, exact review snapshots, original stable claims/roles, no invented nuclear attacker and one global event per reviewed occurrence. All21 country APIs, cases/event routes, global/Daily/pinned instrument readers share publication `50f84267-a80a-4669-b40d-5687afea3c98`,44events/17Essential,937articles/933item revisions. News GETs have zero writes; review retry returns the same publication.16 pre-delivery news hashes and pre-existing instrument/Positions hashes are unchanged privately. Working initialized controls/source navigation and 390px wrapping passed; theme unchanged, viewport reset. No approximately200-example holdout or complete case recall is claimed.

**Recovery:** pre-change private backup `backups/2026-10-07T14-02-42.651Z-ef45d6a2.dump` + `.json` restored66 identical-content tables into `research_restore_1791381811879_a374db40`; a second fresh restore `research_restore_1791382282704_46b07432` was used for final shadow adoption. Intermediate backup pairs `backups/2026-10-07T14-23-26.755Z-93c489a2.dump` and the final `backups/2026-10-07T14-26-38.724Z-1b66753f.dump` retain the working changes; final restore `research_restore_1791383307788_1c7462a5` proves66 identical row/content tables and valid constraints after the actual source refresh. Backups contain private database attachments, are ignored by Git and must not be shared. They exclude source/vault/env/test schemas; later captures can postdate them.

### Every changed source/document file and purpose (20)

| File | Purpose |
|---|---|
| `database/migrations/045_news_primary_case_sources.sql` | Add permitted UK discovery and manual Treasury identities without replacing history. |
| `database/schema.sql` | Include045 source registry in fresh bootstrap. |
| `ingestion/rss_news.py` | Bound UK discovery by exact endpoint, host/path and recent Atom updates, without invented publication dates. |
| `ingestion/news_review.py` | Allow bounded factual reviews from new official hosts, validate explicit admission and adopt IAEA's existing HTTP identity. |
| `ingestion/news_selection.py` | Admission v1.7 preserves reviewed decisions/proposals/safety channels, avoiding historical/negated outage false positives. |
| `ingestion/classify_news.py` | Route new national official sources to supported US/GB policy context. |
| `ingestion/news_cases.py` | Freeze exact immutable editorial fact-review IDs/briefs alongside item revisions. |
| `lib/news/developments.server.ts` | Preserve reviewed occurrence identity across classifier-thread changes using identical, unambiguous evidence and append new mapping revisions. |
| `app/macro/events/[id]/page.tsx` | Display frozen reviewed facts/local review time and distinguish unknown publication instants. |
| `scripts/check.mjs` | Generate Next route types before TypeScript, so fresh checks need no preliminary build/dev run. |
| `tests/market/news-quality.test.py` | Verify new reviewed channels, no invented energy impacts, bounded discovery/date semantics and IAEA identity adoption. |
| `tests/market/news-timelines.integration.mjs` | Prove exact reviewed fact freezing, immutable older review/cutoff and stable occurrence lineage across classifier changes. |
| `data/news-primary-case-review-2026-10-07.json` | Four original primary factual syntheses/citations and explicit admission reasons; actual operator review, not live acquisition. |
| `data/news-case-primary-review-2026-10-07.json` | Working-evidence IDs, supported attributed claims/roles and explicit civil dates for four new case occurrences. |
| `docs/project-overview.md` | Current checkpoint, verified source/recovery state, product limitations and next useful work. |
| `docs/news-system-rebuild-plan.md` | Actual source decisions, citations, reviewed facts, semantic acceptance and remaining coverage gaps. |
| `docs/operations.md` | Reproducible discovery/review/check/recovery commands and knowledge/identity limits. |
| `docs/fx-tracker-migration.md` | Delivery history, verified recovery and this exhaustive file-purpose ledger. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Reconcile current vault status and append facts/interpretation/next action. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task/verification/accounting record. |

**Retained operational artifacts:** the three working dump+manifest pairs above, isolated restore/acceptance schemas, build/lifecycle outputs and `/private/tmp/news-coverage-20261007/` source stage, guard hashes, public-news audits, review-ID resolver, HTTP/semantic helpers, logs and working screenshot. Fourteen implementation files plus six docs/vault files constitute this delivery; private operational outputs are listed separately. Temporary previews3018/3019 and their tabs were stopped/closed; existing dev server3000 remains running. No unrelated dirty-file edits, deletion/move/rename, dependencies/credentials, subscription, installed scheduler, synthetic working facts, commit/push/deployment. Broader sources, independently corroborated claims, holdout, full archive, owner merge/split/globe/AI remain open.


## Country economic-data freshness design — 2026-10-07

User asked to leave news as-is and think through practical country metric maintenance. Read-only working audit:21 active countries/193 observed series/295482 observations; last observation ingestion2026-09-16. Non-annual metric availability:core7/labour8/policy8/yield8/FX20; GDP/current USD annual in21. Shared market D1 FX remains a separate existing input and was not audited for freshness here. A later completed provider run does not prove new data or all-series freshness. Confirmed existing source adapters, differing API/coverage thresholds, vintage/check-time ambiguity, expensive full-history reimports and hard-coded2026 WDI end year.

Recorded a proposal for one due-only coordinator reusing current adapters/market/calendar ownership, per-series checkpoints, separate acquisition health and release freshness, bounded retries/revision capture, last-good preservation, visible period/check/expected-release details and real GDP growth distinct from structural nominal GDP. Implementation order:existing acquisition/freshness → growth presentation → named official country/metric gap closure → unattended runtime after restart/failure acceptance. Laptop sleep cannot provide24/7 collection. Official Eurostat/FRED/World Bank documentation verified; source capability is not a live publication guarantee. Proposed acceptance is not completed testing.

### Every document changed and why (5)

| File | Purpose |
|---|---|
| `docs/project-overview.md` | Replace current next-news priority with the user's hold/focus; append audited facts, practical acquisition/freshness proposal, data semantics, delivery order, source references and unexecuted acceptance gates. |
| `docs/operations.md` | Clarify current commands and absence of a macro refresh/watch/scheduler; link the proposal without inventing executable commands. |
| `docs/fx-tracker-migration.md` | Append task scope, verification limits and complete file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Preserve the current user decision and facts/interpretation/proposed actions in the existing project page. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task record and accounting link. |

Retained temporary files in `/private/tmp/macro-freshness-20261007/`: `audit.mjs` (repeatable-read read-only public-macro queries, connection details withheld), `audit.json` (public periods/source run times/counts), `update-docs.py` (guarded edits of the five documents), `verification.json` (before/after document hashes and unrelated repo-file preservation result). No app/schema/working DB/source acquisition/news/source deletion/move/rename or credential change. No tests/build/backups rerun, installed scheduler, commit/push/deployment. Existing dirty worktree and running application preserved.


## Trading-decision news scope audit — 2026-10-07

Confirmed exclusive user preference: news that can affect open/hold/close/avoid decisions. Read-only working public-news audit retained50f84267-a80a-4669-b40d-5687afea3c98,44 events/17 Essential. Reviewed active System3.0/Daily Decision Card and shared Reasons; original BLS/ISM/Eurostat/G7/EIA evidence verified. Distinguished relevant labour/inflation/energy evidence from automatically promoted country sanctions/unchanged baselines and unknown transmission. Recorded hypotheses, missing verified surprise/repricing/intraday evidence and72h/unknown-publisher-time Daily exclusions. No current private positions read and no entry/close call. Corrected early ISM title-only inference: body/table confirms Sept2026; EIA press fetch failed but official October STEO supports the retained figures.

### Every document changed and why (5)

| File | Purpose |
|---|---|
| `docs/project-overview.md` | Current exclusive trading-utility requirement; verified examples, active-rule constraints, proposed selection/decision contract and actual app gaps. |
| `docs/news-system-rebuild-plan.md` | Section15 narrows default news admission to instrument-specific decision usefulness; retain earlier case/history and note no implementation. |
| `docs/fx-tracker-migration.md` | This audit record, scope/verification limits and exhaustive accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | User requirement, facts/interpretation/actions and link to the existing living terminal memory. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task/verification/file record. |

Retained temporary files in `/private/tmp/trading-news-relevance-20261007/`: `audit.mjs` (repeatable-read public-news-only SQL), `audit.json` (saved event/source/time/exposure metadata), `update-docs.py` (guarded five-document editor), `verification.json` (document hashes/unrelated repo content guard). No source acquisition into the app, app/schema/working-data/owner/private position/rulebook edit, file deletion/move/rename, tests/build, backup, scheduler, commit/push/deployment. Existing working application preserved.


## Asset-labelled Trading and retained World context — delivered2026-10-07

**User requirement:** default news must help assess decisions for followed assets. Each admitted trading item needs an asset label and supported transmission channel. General world reporting remains accessible for future geopolitical/news briefings; France school protests belong there unless a financial channel is separately established.

**Delivered facts:** `decision-news-v1` derives conservative display exposure from the existing reviewed publication; it does not reclassify or republish historical evidence. Global and country defaults are Trading/Week, with USD, Gold, EUR, JPY and WTI tags on the actual retained examples, an asset selector on the global feed, and conditional explanations on pinned occurrence evidence. Geography alone cannot assign a currency. Case All/Retained and original publication archives preserve all prior evidence. Daily and new current instrument selection apply the same exposure contract, preserving the known-time/72-hour/primary-source/two-item gates and immutable saved Positions.

The working publication `50f84267-a80a-4669-b40d-5687afea3c98` still contains44 events/17 original Essential classifications. The stricter display admits7 reviewed developments: US ISM Services, US ISM Manufacturing, US employment/revisions (USD/Gold), euro-area flash inflation (EUR), Japan Tankan (JPY), G7 reserve release and EIA revised outlook (WTI). Named sanctions, unchanged OPEC baseline and unquantified geopolitical statements are not automatically trading alerts. EIA's Brent outlook is explicitly cross-market WTI context, not a fabricated Brent instrument. Prior-period change is not consensus surprise; announced barrels are not demonstrated supply delivery; a forecast is not an observed outcome.

**World reader:** `/macro/world` and `/api/news/world` expose existing retained report metadata, publisher links and honest publication/knowledge times, with country, literal search and day/week/month/45-day filters. Limit300 matching reports; truncation is explicit. Country tags mean mentions, not exposure. Three existing BBC France school-protest reports are one navigable topic with all three original reports retained separately. Grouping is an explicit topic rule, not general semantic deduplication or proof of one event. No source acquisition, full-text archive, model call or AI briefing was added.

**Usability and acceptance:**105 Node/74 Python tests, existing46 editorial labels, isolated PostgreSQL/calendar/news/macro/owner/Positions checks, new World provenance/revision/read-only acceptance,12 worker lifecycle scenarios, lint/types and isolated production build `research-check-build-r3Zs2B` passed. Actual working APIs return7 tagged developments and the3-report France topic; invalid filters return400. All937 article/266 acquisition-run counts and all19 news publication payload hashes are unchanged. Hash-guarded adoption changed25 implementation/test files and preserved287 other tracked/untracked files. Browser checks verified asset selection (WTI2, Gold3), country→pinned occurrence explanations, World filtering/source expansion, and wrapping at the existing431px working viewport and1280px preview, without horizontal overflow.

A real browser WebGL failure previously replaced the entire Macro page with its error screen. A local globe boundary now provides country links and keeps the news controls usable. The browser can still log the caught renderer error; this is graceful fallback, not restored WebGL support. Public screenshots: `/private/tmp/news-assets-20261007/working-trading.png`, `working-world.png`. Existing theme/viewport and working port3000 server are preserved; owned preview3021 is stopped after acceptance.

**Limits and next useful action:** this is a small deterministic, review-dependent exposure filter, not validated market-impact prediction or a complete useful-news recall benchmark. Newly collected stories require substantive review before strict admission. World context covers saved curated sources within a bounded window, not all events worldwide; country aliases and the single explicit protest topic rule are limited. Historical tags are labelled current display interpretation, never stored as original historical classifications. Daily may suppress useful unknown-time/older context and has no guaranteed nonempty news Reasons. Actual-versus-consensus, market repricing, holding-horizon personalization and broader editorial evaluation remain future work. AI briefings and automatic asset extraction remain deferred. Country economic-data maintenance remains the earlier proposal. No migration, production data write, new dependency/credentials, installed scheduler, commit/push or deployment.

### Every source/document file touched and why (31)

| File | Purpose |
|---|---|
| `lib/news/decision.ts` | Conservative reviewed asset-exposure interpretation and instrument matching; no direction forecast. |
| `components/NewsAssetTags.tsx` | Reusable asset tags, conditional channel explanation and explicit unconfirmed context label. |
| `lib/news/world.ts` | Read model and explicit France school-protest topic grouping; source reports remain distinct. |
| `lib/news/world.server.ts` | Bounded read-only retained-report query with revision/time/source provenance and validated filters. |
| `app/api/news/world/route.ts` | World-context JSON reader with invalid-input and unavailable-service responses. |
| `app/macro/world/page.tsx` | Accessible world-report country/period/search view and grouped original sources. |
| `components/GlobalRiskTape.tsx` | Trading default, asset filter, tags and separate World context navigation; initial server data. |
| `components/NewsTimeline.tsx` | Trading default and shared tags in country timelines; All/Retained case history retained. |
| `components/CountryDevelopments.tsx` | Separate contextual continuing cases and link to country world reporting. |
| `lib/news/developments.ts` | Decorate existing stable occurrences from the exact retained publication without rewriting payloads. |
| `app/macro/cases/[slug]/page.tsx` | Shared exposure interpretation in retained case occurrences. |
| `app/macro/events/[id]/page.tsx` | Expose asset channels and conditional review alongside pinned claims and sources. |
| `app/macro/news/[id]/page.tsx` | Asset labels in original publication archive with current-interpretation wording. |
| `components/NewsReasons.tsx` | Shared tags in news Reasons and stricter current shared headline display. |
| `lib/news/context.ts` | Strict current instrument eligibility while preserving original saved payloads and legacy selector behavior. |
| `lib/macro.ts` | Optional decision display contract on risk events. |
| `components/NewsTimeline.module.css` | Wrapping asset tags, context labels and shared presentation. |
| `tests/market/news-decision.test.mjs` | Adversarial asset admission/exclusion, geography, unchanged oil and mixed labour regressions. |
| `tests/market/world-news.test.mjs` | Topic grouping, separate source reports and no invented asset association. |
| `tests/market/world-news.integration.mjs` | Isolated DB acceptance for provenance, revisions, unknown/future dates, country/search and read-only behavior. |
| `scripts/check.mjs` | Include isolated World reader acceptance in the full gate. |
| `app/api/risk-signals/route.ts` | Decorate the existing public risk response with shared asset interpretation. |
| `app/macro/page.tsx` | Initial saved risk data delivered with server rendering for usable initial news display. |
| `tests/market/news-editorial.test.mjs` | Use substantive reviewed facts in existing selector compatibility scenarios. |
| `components/MacroGlobe.tsx` | Contain WebGL rendering failure; country navigation and the trading feed remain available. |
| `docs/project-overview.md` | Current product checkpoint, actual delivery, acceptance and limits. |
| `docs/news-system-rebuild-plan.md` | Separate delivered asset/context scope from earlier wider proposals. |
| `docs/operations.md` | Actual read routes, bounded coverage and unchanged acquisition/recovery commands. |
| `docs/fx-tracker-migration.md` | Delivery evidence and exhaustive file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing vault project facts, interpretation and remaining actions. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only implementation/verification record. |

Temporary work is retained under `/private/tmp/news-assets-20261007/`: `stage/` isolated source copy (node_modules/.venv links, unchanged database fixtures); `guard.json`, `adopt.py`, `adoption.json` for guarded adoption; `audit.mjs`, `before.json`, `semantic.mjs`, `semantic.json`, `accept.mjs`, `working-acceptance.json` for public-news/hash/read acceptance; `document.py` and `document-verification.json` for documentation accounting; `check.log`, `check-final.log`, `check-accepted.log`, `check-complete.log`, `check-final-pass.log`, `check-globe.log` for iterative isolated checks; `working-trading.png` and `working-world.png` for UI proof. The existing `/private/tmp/news-coverage-20261007/run.mjs` helper loaded server environment privately without exposing it; it was reused, not edited. Full checks also retain their isolated build/schema/lifecycle artifacts identified by the final log; generated development caches are routine effects. No source file was deleted, moved or renamed, and no private payload was printed.


### Macro UI simplification — owner refinement delivered2026-10-07

**Facts:** main Macro news now has exactly five controls: Trading/World context and Day/Week/Month. Removed Assets, All Research and verification filter groups; individual asset tags and provenance badges remain. World context loads the retained World reader inline for the selected period, including the France school-protest topic with three separate original reports. Pending period changes withhold older-period rows, aborted requests cannot replace newer results, and failed updates retain last-good data. The standalone country/search archive remains available.

Removed Macro Country Registry and its introduction, the geopolitical/news headings and explanatory intro, repeated generic review text in main cards (still available in pinned evidence), main CoverageSummary and the shared calendar Result coverage footer. The dedicated coverage tool and calendar currency/impact controls remain. World single-report headlines appear once. No selection/acquisition/database contract changed.

News and calendar align on the same outer grid. Geist Sans is used for prose/headlines, Geist Mono for controls/metadata; calendar generic monospace was replaced. News/calendar buttons share size, padding and line height (33.14px measured). Narrow controls/metadata wrap; unavailable-globe navigation aligns with the page and sizes to its content. Calendar spacing is scoped to Macro, while shared typography/footer changes apply wherever EconomicCalendar is reused.

**Verification:** final fast gate passed lint, route types, TypeScript,105 Node and52 executed Python tests (22 DB-dependent Python cases skipped by fast mode); separate isolated webpack production build passed. DB/lifecycle checks were not rerun for this presentation change. Working and production checks verified five controls, removed requested text/blocks, Trading Day1/Week7, World Day41/Week115/Month233 at initial acceptance, and expansion of all three France sources. These are dated saved-data counts, not world completeness or live refresh. Desktop 1280px and narrow390/431px had no horizontal overflow. At431px, news/calendar shared26.40px left edge/378.20px width; at1280px,26.40px/1227.20px. Buttons both33.14px and Geist Mono. Stale notices remain visible. Existing WebGL fallback catches renderer failure; no unrelated browser errors were recorded.

Hash-guarded adoption changed10 source files and preserved303 other tracked/untracked files. Resume verified all10 source hashes unchanged; final UI proof is `/private/tmp/macro-cleanup-20261007/preview-macro.png`, with earlier working proof `working-macro.png`. Existing theme/viewport were preserved and the temporary390px override reset. Owned3023 preview/tab are stopped/closed after acceptance. No DB mutation/migration, new provider/model/dependency/credential/scheduler/test files, raw edit, file deletion/move/rename, commit/push or deployment. The owner refinement supersedes the earlier global asset-selector UI. Conditional asset interpretation, bounded World coverage, future AI and proposed country-data maintenance remain.

### Every source/document file touched and why (16)

| File | Purpose |
|---|---|
| `components/GlobalRiskTape.tsx` | Only five news controls; inline World period reads, concise trading cards and last-good update behavior. |
| `components/WorldNewsTopics.tsx` | Shared report cards, separate grouped sources and one single-report headline. |
| `app/macro/world/page.tsx` | Reuse shared report rendering without changing archive query/filters. |
| `app/macro/page.tsx` | Remove named headings/descriptions and CoverageSummary; scoped Macro layout. |
| `components/PageHeader.tsx` | Optional eyebrow avoids an empty label row and preserves other callers. |
| `components/MacroGlobe.tsx` | Class-based fallback aligned to the grid instead of inline padding. |
| `components/EconomicCalendar.tsx` | Remove Result coverage footer and unused imports; data/control behavior preserved. |
| `components/EconomicCalendar.module.css` | Use Geist Mono and match news control size/padding/line height. |
| `components/NewsTimeline.module.css` | Consistent control fonts and shared compact World cards. |
| `app/globals.css` | Scoped spacing, aligned news columns, narrow wrapping and content-sized globe fallback. |
| `docs/project-overview.md` | Current owner preference, delivered facts and actual acceptance. |
| `docs/news-system-rebuild-plan.md` | Superseding presentation scope and inline World behavior. |
| `docs/operations.md` | Correct current controls and unchanged read/collection routes. |
| `docs/fx-tracker-migration.md` | Detailed acceptance and exhaustive16-file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing vault project facts/interpretation/actions. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only implementation and verification record. |

Temporary artifacts retained in `/private/tmp/macro-cleanup-20261007/`: `stage/` isolated source/build/dependency links; `edit.py`, `guard.json`, `adopt.py`, `adoption.json`, `document.py`, `document-verification.json`, `check-fast.log`, `check-final.log`, `build.log`, `build-final.log`, `build-accepted.log`, `working-macro.png`, `preview-macro.png` and `final-verification.json`. The existing environment runner was reused without editing; no environment or personal Positions payload was printed. The documentation step was interrupted before execution by an approval-review usage-limit failure; resumed after the limit reset, with no approval bypass or source drift.


### Country-page section order — owner refinement2026-10-07

**Implemented:** the shared country page now renders profile/linked instruments and macro metrics, then the country economic calendar, then the entire news block (retained-evidence notices, World context link, continuing cases and development timeline). EconomicCalendar moved from CountryMacroDesk to the page so it renders independently of macro loading/errors or the missing-data branch. The old missing-data notice now says news is below. Existing currency filtering/unsupported-calendar empty states, news selection/IDs, sources and chart behavior are preserved.

**Verified:** targeted ESLint for both changed source files and TypeScript passed; shared-template check confirms one page-owned calendar preceding CountryDevelopments, with no duplicate calendar in CountryMacroDesk. Actual working US and limited-coverage/unsupported-calendar IR each showed one calendar and all news below it, without1280px horizontal overflow. US had six archived weekly USD calendar events followed by its news section at acceptance. This presentation-only change added no tests or full build/DB/lifecycle rerun. Existing source/history limits remain. Working US tab retained; public proof `/private/tmp/country-order-20261007/us-calendar-news.png`. No data contract, acquisition, database mutation/migration, credentials/dependency/scheduler, raw edit, file deletion/move/rename, commit/push/deployment or unrelated source edit.

### Every file touched — country section order (6)

| File | Purpose |
|---|---|
| `app/macro/[country]/page.tsx` | Render country calendar before the entire news block in every availability state; correct below/above notice. |
| `components/CountryMacroDesk.tsx` | Leave macro assessment/metric charts in the desk; calendar is now owned by the country page. |
| `docs/project-overview.md` | Current owner layout preference and implemented/verified facts. |
| `docs/fx-tracker-migration.md` | Delivery record and exhaustive file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing project facts, interpretation and next-action context. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only change/verification record. |

Temporary artifacts retained under `/private/tmp/country-order-20261007/`: two original source copies in `before/`, `edit.py`, `adoption.json`, `types.log`, `document.py`, `final-verification.json` and `us-calendar-news.png`. No private data copied.


## Country-data maintenance — 2026-10-10

Steps 1–6 delivered: one manual statistical coordinator, additive migration 046, preserved revisions/checkpoints, shared country/Coverage source and freshness rules, concise source/period/status cards.157 configured series/53 datasets/21 countries; working 51 updated/104 unchanged/2 failed/248 appended; repeat 157 skipped/0 appended. Two old JP FRED series need replacement; unsupported cells remain gaps. GDP growth, new coverage and automation remain steps 7–9. FX market/FF owners remain separate. Exact releases and deeper reconciliation are not implemented. Full plan and evidence are in project-overview.md.

Validation:111 Node/79 Python full gate,12 existing market lifecycle cases, database/calendar/macro/news/owner/Positions acceptance, lint/types and isolated build `research-check-build-QAubWo`. Final H.10 branch:7 freshness tests, lint/types,21 working country/Coverage parity with zero writes. Eight original-source comparisons matched. Working US/IR and preview FR/AU, desktop/narrow, source details and both themes checked. Public proof: `/private/tmp/macro-maintenance-20261010/working-us.png`.

Recovery: private 0600 pre-change `backups/2026-10-10T18-45-08.923Z-0b70cb27.dump` plus `.json` restored 66 identical tables into `research_restore_1791657959422_0a8b7119`; final `backups/2026-10-10T19-08-38.481Z-f5617e85.dump` plus `.json` restored 69 identical tables into `research_restore_1791659443355_0f0b8022`. All constraints validated. These four ignored artifacts preserve database recovery; they contain private data and must not be published. Original 295,482 observations and all 32 protected news/context/Positions tables retained prior hashes. New observations/checkpoints and one current US assessment are additive.

Guarded adoption changed 28 implementation/test files, preserved 287 other baseline files, and then updated these three existing repository documents. Generated staging `next-env.d.ts` was not adopted. No credentials/new dependencies, installed scheduler, raw edit, file deletion/move/rename, commit/push or hosted deployment. Temporary preview 3025/tab stopped/closed; existing working 3000 server and user tab preserved.

Every 33 source/document file touched (repository-relative unless absolute):

| File | Purpose |
|---|---|
| `app/globals.css` | Compact source details; shared Geist Mono. |
| `app/api/macro/[country]/route.ts` | Shared source selection/freshness; expose actual period/health. |
| `app/macro/[country]/page.tsx` | Short coverage notices; distinguish annual reference from gaps. |
| `components/CountryMacroDesk.tsx` | Period/source/status cards, expandable definitions/checks, honest missing values. |
| `lib/macro.ts` | Typed frequency, reference basis and collection health. |
| `lib/coverage.server.ts` | Reuse country selection and Daily FX override. |
| `data/metrics.ts` | Remove conflicting unused age thresholds. |
| `database/schema.sql` | Revision ordinal and refresh tables for fresh setup. |
| `ingestion/ecb_euro_area.py` | Legacy writer compatibility with revision uniqueness. |
| `ingestion/fred_us.py` | Legacy writer compatibility with revision uniqueness. |
| `ingestion/boj_japan.py` | Legacy writer compatibility with revision uniqueness. |
| `ingestion/rba_macro.py` | Bound existing public-file adapter; compatible inserts. |
| `ingestion/eurostat_country_metrics.py` | Legacy writer compatibility with revision uniqueness. |
| `ingestion/world_bank_core.py` | Legacy writer compatibility with revision uniqueness. |
| `ingestion/fx_rates.py` | Legacy writer compatibility with revision uniqueness. |
| `ingestion/bank_of_england_uk.py` | Legacy writer compatibility with revision uniqueness. |
| `scripts/check.mjs` | Include macro parser/freshness/database/reader acceptance. |
| `scripts/doctor.mjs` | Require refresh tables; report per-series state. |
| `package.json` | Expose manual macro refresh command. |
| `database/migrations/046_macro_refresh.sql` | Additive migration retaining original observations. |
| `ingestion/macro_adapters.py` | Bound and validate existing provider formats and definitions. |
| `ingestion/macro_refresh.py` | Due coordinator, locks, backoff, checkpoints and retained revisions. |
| `scripts/macro-worker.mjs` | Configured-runtime entry point; existing credential fallback. |
| `lib/market/macro-freshness.ts` | Shared frequency/source-aware freshness evaluator. |
| `lib/market/macro-rows.server.ts` | Shared saved-data selection for country and Coverage. |
| `tests/market/macro-freshness.test.mjs` | Reference/check/error windows and source exceptions. |
| `tests/market/macro-refresh.test.py` | Parser, duplicate, revision, cooldown, lock and failure acceptance. |
| `tests/market/macro-reader.integration.mjs` | All 21 reader parity and read-only acceptance. |
| `docs/project-overview.md` | Detailed nine-step plan and current delivery/checkpoint. |
| `docs/operations.md` | Actual commands, scope, failures and recovery references. |
| `docs/fx-tracker-migration.md` | Outcome, limits and exhaustive source/document accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Vault facts, interpretation and next actions. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task record. |

Temporary artifacts retained under `/private/tmp/macro-maintenance-20261010/`: staged source copies/original-file copies and hash ledgers (guarded development/adoption); plan/document scripts (this delivery); sanitized public metadata/source comparisons (verification); runner/migration/protection helpers (isolated and working acceptance); logs and UI proof (evidence). Existing dependencies/runtime are symlinked; environment files were excluded. Isolated build directories and acceptance/restore databases remain retained for reproducibility, not deleted. Test fixtures stayed isolated; private payloads and credentials were not printed.


## Daily refresh with country data — 2026-10-10

Manual Daily refresh now includes due statistical series after prices. One existing durable job controls progress; the shared coordinator retains locks, cadence, cooldown, backoff and revisions. Final country result remains visible. Source failures preserve successful prices/last-good country values. Automatic price-gap recovery stays price-only; FF/news collection stays separate. No new schema/dependency/provider/scheduler was required.

Full gate 112 Node/82 Python,17 initial process checks, DB/read/owner/Positions/lint/types and isolated build `research-check-build-nP1Iud` passed. A final missing-runtime/interruption refinement passed targeted lint and 19 final process checks. Process fixtures use the real macro coordinator/storage, including duplicate prevention, source failure, price-only scope, invalid scope, immediate interruption, heartbeat recovery, retry, app restart, DB outage and missing Python. The standalone final error handler was not followed by another production build.

Working UI click: job `016910ed-d5d1-4ce3-99e8-8be110947ee9`, status partial; phase “Prices updated · Country series: 0 checked, 2 failed, 155 skipped”. Country result: 0 updated, 0 unchanged, 2 failed, 155 skipped; 0 observations and 1 macro run(s) added. All 33 protected pre-click observation/news/context/Positions table hashes remain unchanged.

Hash-guarded source adoption changed 10 implementation/test files and preserved 306 other baseline files before updating the three repository documents. Original source copies and manifests remain in `/private/tmp/daily-macro-20261010/`; staged source excludes environment files. Private environment/key values and Positions bodies were not printed. Existing working3000 server/user World tab retained; agent Daily tab closed after proof. No migration, new credentials/dependencies, installed scheduler, raw edit, file deletion/move/rename, commit/push or hosted deployment.

Every 15 source/document file touched (repository-relative unless absolute):

| File | Purpose |
|---|---|
| `scripts/macro-worker-env.mjs` | Share existing environment/key setup between explicit workers. |
| `scripts/daily-worker.mjs` | Launch combined job; preserve configured runtime; reconcile startup/interruption failure. |
| `scripts/macro-worker.mjs` | Reuse shared environment setup for standalone refresh. |
| `lib/fx-tracker/repository.server.ts` | Queue combined worker; support price-only recovery. |
| `app/api/fx-tracker/refresh/route.ts` | Manual default includes countries; validate price-only scope. |
| `components/FxTracker.tsx` | Show completed country result; keep automatic gap recovery price-only. |
| `ingestion/macro_refresh.py` | Expose progress callback without changing locks, cadence or revision rules. |
| `ingestion/fx_tracker_refresh.py` | Prices first, then existing country coordinator; progress and independent failures. |
| `tests/fx-tracker/worker.test.py` | Country failure, price failure, unavailable coordinator and price-only contracts. |
| `tests/fx-tracker/lifecycle.integration.mjs` | Real queue/worker/coordinator storage with fixture sources; cooldown, failure, scope and runtime. |
| `docs/project-overview.md` | Current architecture judgment, combined-refresh behavior and verification. |
| `docs/operations.md` | Clarify Daily versus standalone scope and result meaning. |
| `docs/fx-tracker-migration.md` | Delivery record and complete file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Vault facts, interpretation and next actions. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task record. |

Temporary artifacts: staged source/before copies and baseline/adoption/documentation manifests (guarded editing); runner/check logs (isolated acceptance); working-state helper and hash/count summaries (protected-history acceptance); UI screenshot (public proof). Isolated test schemas, fixture-app copies and build directories remain retained. No private backup was needed for this schema-free operator-refresh refinement; earlier restore-verified backups remain available.


## Country-page cleanup — 2026-10-10

Removed owner-named linked-instrument, aggregate coverage and descriptive assessment blocks from all country pages; removed header status/description repetition and unused whole-dashboard query. Cards retain source/period/status/details. Profile → metrics → calendar → news; Coverage/Daily/assessment readers and saved data remain available.

Targeted lint/types passed. Working US/IR: six cards, removed text absent, calendar before news. Iran still shows four missing metrics. 1280px desktop and 390px US have no horizontal overflow; viewport reset. Public proof `/private/tmp/country-cleanup-20261010/working-us.png`. No tests/full build/DB/lifecycle rerun for this UI-only change; no provider/schema/data/credential/dependency/scheduler change, raw edit, file deletion/move/rename, commit/push/deployment. Agent tab closed; working3000 server/user tab retained.

Every six file touched (repository-relative unless absolute):

| File | Purpose |
|---|---|
| `app/macro/[country]/page.tsx` | Remove linked instruments, coverage notice, aggregate header status and unused Coverage query; shorten back link. |
| `components/CountryMacroDesk.tsx` | Remove descriptive assessment from country desks; retain card provenance/status and honest missing-data error. |
| `docs/project-overview.md` | Record current country-page layout and acceptance. |
| `docs/fx-tracker-migration.md` | Record delivery and all six changed files. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Update existing vault project. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append task/file record. |

Temporary baseline/original copies, adoption/documentation manifests, documentation helper and screenshot retained under `/private/tmp/country-cleanup-20261010/`. Existing isolated staging copy was used for lint/types; no environment file was copied. Earlier test/build results remain dated history.


## First content draft — 2026-10-13

Confirmed topic: personal research-to-trade process. Added one unpublished English draft from active System 3.0/Decision Card; no private account data, invented trades or performance claims. Vlad will enter current Positions himself. Research array/pages, Positions database and runtime remain unchanged. Supplied verified Docker/Postgres/dev commands. Inspected content/editor contracts; no tests/build required for draft/document-only work. No server/provider/write credential change, file deletion/move/rename, commit/push or publication.

Every five file touched (repository-relative unless absolute):

| File | Purpose |
|---|---|
| `content/research/from-research-to-a-trade-plan.md` | Unpublished first process-post draft. |
| `docs/project-overview.md` | Content priority, current scope and next steps. |
| `docs/fx-tracker-migration.md` | Task/file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing project content milestone. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task record. |

Temporary draft/helper/baseline manifests retained under `/private/tmp/research-content-20261013/`. Source rules and raw material were read only. No trading entry/return was fabricated or saved.


## Manual news refresh and ENG/RU — 2026-10-13

Macro/country Refresh news reuses the due RSS pipeline, shared lock/cooldown and retained publication. Durable migration047 job state prevents overlapping UI jobs and reports partial/runtime/expiry failures. ENG/RU beside theme persists without reloading forms; Russian interface uses the same source data and trading rules. Original reports/calendar names/user content stay original. Country calendar-before-news order remains.

Full gate115 Node/82 Python, DB/domain/owner/Positions acceptance,19 market/10 news process cases, lint/types and isolated build `research-check-build-UTg5Zv` passed. Final worker/request/label refinements passed targeted lint/types,3 locale and10 news cases; full build not repeated after refinements. Working click17 checked/0 failed/0 skipped. All28 protected position/market/calendar/old-observation/context hashes unchanged. Browser persistence/input/theme checks and390px/1280px layouts passed. Working source hashes match guarded stage;262 unrelated baseline files preserved.

Recovery: pre-change `2026-10-13T15-33-08.596Z-27a2cc41.dump`+manifest restored69 identical public tables into `research_restore_1791905698978_d78cdbd3`. Final `2026-10-13T16-38-55.490Z-bec2c5ad.dump`+manifest restored70 identical tables with valid constraints into `research_restore_1791909588891_e2567517`. Four private0600 backup artifacts retained in repository `backups/`; databases/test schemas retained. No working DB replacement.

Every71 source/test/document file touched (repository-relative unless absolute):

| File | Purpose |
|---|---|
| `app/about/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/api/news/refresh/route.ts` | Read-only status and guarded explicit news refresh endpoint. |
| `app/calendar/[occurrenceId]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/calendar/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/daily/[slug]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/daily/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/error.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/globals.css` | News button sizing, header language controls and Cyrillic mono fallback. |
| `app/instruments/[instrument]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/layout.tsx` | Validated cookie language, initial html.lang and shared provider. |
| `app/macro/[country]/assessments/[id]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/macro/[country]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/macro/cases/[slug]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/macro/coverage/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/macro/events/[id]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/macro/news/[id]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/macro/world/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/not-found.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/owner/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/positions/[slug]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/positions/new/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/positions/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/research/[slug]/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `app/research/page.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/CalendarReasons.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/CountryDevelopments.tsx` | Country news refresh after calendar; translate controls/status. |
| `components/CountryMacroDesk.tsx` | Translate country cards/profile; format displayed numbers by locale. |
| `components/CoverageDashboard.tsx` | Translate coverage labels with separate statistical cadence terms. |
| `components/CoverageSummary.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/EconomicCalendar.tsx` | Translate controls/status/dates; pluralise grouped event counts. |
| `components/EmptyArchive.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/Footer.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/FxTracker.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/GlobalRiskTape.tsx` | Main Macro refresh button and saved-reader reload; translate controls. |
| `components/I18nText.tsx` | Translate interface scalar text without adding DOM wrappers. |
| `components/LanguageProvider.tsx` | Client language state, cookie persistence and cross-tab sync without reload. |
| `components/LanguageToggle.tsx` | Accessible ENG/RU header selection. |
| `components/LiveClock.tsx` | Locale date formatting; keep Warsaw timezone. |
| `components/MacroAssessment.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/MacroGlobe.tsx` | Translate country/coverage/error labels; preserve ISO identities. |
| `components/Navbar.tsx` | Place ENG/RU beside theme; translate navigation. |
| `components/NewsAssetTags.tsx` | Translate asset-label interface/accessibility text; retain evidence. |
| `components/NewsCoverageMatrix.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/NewsReasons.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/NewsRefresh.tsx` | Durable job polling, explicit failure/partial states and guarded button. |
| `components/NewsTimeline.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/OwnerAccess.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/PageHeader.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/PositionActions.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/PositionEditor.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/PositionsTable.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/ThemeToggle.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/TradeCanvas.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/TradeCanvasDisclosure.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `components/WorldNewsTopics.tsx` | Translate interface labels; preserve source/user text and existing behaviour. |
| `database/migrations/047_news_refresh.sql` | Add durable singleton news refresh state; preserve existing data. |
| `database/schema.sql` | Include additive migration047 in fresh schema. |
| `lib/i18n-ru.ts` | Russian interface/profile/status/technical display dictionary. |
| `lib/i18n.ts` | Language validation, fallback, dates, plural counts and cadence display. |
| `lib/news/refresh.server.ts` | Atomic due-only job queue, worker launch, cooldown and saved status. |
| `scripts/check.mjs` | Include news refresh process acceptance in full gate. |
| `scripts/doctor.mjs` | Require news refresh state table. |
| `scripts/news-worker.mjs` | Reuse RSS pipeline; job lock/status/heartbeat/timeout/failure handling. |
| `tests/market/i18n.test.mjs` | Language fallback, semantics, original content and canonical form checks. |
| `tests/market/news-refresh.integration.mjs` | Ten isolated real-worker refresh, security, concurrency and failure cases. |
| `docs/project-overview.md` | Current delivery, operation, limits and acceptance. |
| `docs/fx-tracker-migration.md` | Exhaustive task/file ledger. |
| `docs/operations.md` | News button/migration/language operation and recovery. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing project facts, interpretation and next actions. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task/file record. |

Temporary stage/original copies, baseline/adoption/protection manifests, localization/adoption/documentation helpers, fixture/process logs and public `working-macro-ru.png` retained under `/private/tmp/macro-language-20261013/`. Build/lifecycle artifacts remain in macOS temporary directories recorded in logs. Environment files were not copied. Own preview/tabs stopped/closed and viewport reset; user server3000/theme/language preserved. No new source/provider/dependency/AI/credential/scheduler, content publication, Position edit, raw edit, deletion/move/rename, commit/push or deployment. Fresh source checking is not evidence of new reports, complete recall or an entry/exit signal.


## Matching news/calendar controls — 2026-10-13

Shared toolbar aligns both sections: title/Refresh → period/secondary filters → metadata. Added World news/Мировые новости. Stable calendar class fixes language-dependent section spacing. Default days through tomorrow fold in Warsaw, exactly including Thursday on Wednesday; later days stay open. Manual choices persist across filtering/polling. Counts include folded events; source/history/refresh contracts remain.

Targeted ESLint/TypeScript and 8 calendar/locale checks passed. Working1280px/390px, ENG/RU, light/dark and US calendar-before-news verified. Period x26.40px and button height36.52px match; desktop Refresh right edges1253.60px, narrow edge matches its section. Wednesday manually opened and remained open after Month→Week. Proof `/private/tmp/macro-toolbar-20261013/working-panels-ru.png`. No full build/DB/lifecycle rerun, provider acquisition, schema/history rewrite, dependency/credential/scheduler change, raw edit, deletion/move/rename, commit/push or deployment. User server3000/preferences retained; owned tab closed and viewport reset.

Every13 file touched (repository-relative unless absolute):

| File | Purpose |
|---|---|
| `components/SectionToolbar.tsx` | Shared heading, Refresh, filters and metadata structure. |
| `components/SectionToolbar.module.css` | Equal button sizing, spacing, alignment, themes and responsive wrapping. |
| `components/GlobalRiskTape.tsx` | World news heading and shared toolbar; periods first. |
| `components/EconomicCalendar.tsx` | Shared toolbar; through-tomorrow defaults and retained manual day choices. |
| `components/EconomicCalendar.module.css` | Inline currency filter aligned with other controls. |
| `app/globals.css` | Language-independent main calendar section spacing. |
| `lib/i18n-ru.ts` | World news title and accessible calendar group labels. |
| `lib/calendar/view.ts` | Warsaw civil-day collapse rule with explicit override. |
| `tests/calendar/view.test.mjs` | Wednesday cutoff, midnight/DST/month boundary and override regressions. |
| `docs/project-overview.md` | Current layout/default behavior and verified delivery. |
| `docs/fx-tracker-migration.md` | Complete task/file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing project facts, interpretation and next actions. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task record. |

Original copies, baseline/adoption manifests, adoption/documentation helpers and public proof retained under `/private/tmp/macro-toolbar-20261013/`. Existing isolated stage `/private/tmp/macro-language-20261013/stage/` reused for checks; no environment file copied or working build replaced.


## News labels and today-only calendar — 2026-10-13

All news precedes Market moving; translated in RU. Saved readers/default market-moving selection remain. Calendar defaults now fold all dates except today in Warsaw, superseding through-tomorrow; explicit overrides win. Targeted lint/types and8 calendar/locale tests passed. Working ENG/RU button order/modes and four folded future date groups verified. No acquisition, schema/history rewrite, full build/DB rerun, scheduler/dependency/credential change, deletion/move/rename or commit/deployment. Owned tab closed; user preferences/server preserved.

Every8 file touched (repository-relative unless absolute):

| File | Purpose |
|---|---|
| `components/GlobalRiskTape.tsx` | Rename/reorder news modes; preserve reader selection. |
| `lib/i18n-ru.ts` | Add Russian All news label. |
| `lib/calendar/view.ts` | Default only today open in Warsaw; manual choices win. |
| `tests/calendar/view.test.mjs` | Update date-boundary and manual-override regressions. |
| `docs/project-overview.md` | Current rule, superseded default and verified refinement. |
| `docs/fx-tracker-migration.md` | Complete file accounting. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing project refinement. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only task record. |

Baseline/original copies, adoption manifest, documentation helper and `working-controls-ru.png` retained under `/private/tmp/macro-control-refinement-20261013/`. Existing isolated source stage reused; working build unchanged.


## Energy/geopolitical news coverage plan — 2026-10-13

Read-only audit found saved BBC diesel/ceasefire items absent from Market moving and no dedicated energy-news acquisition. Researched OFAC GL135, October12/13 oil updates, attributed ceasefire terms and targeted sources. Probed advertised Investing RSS/official indexes/GDELT; four RSS feeds returned200, date samples lack timezone, GDELT sample delayed, S&P direct request and Ukrainian direct index failed. UKMTO extraction remains unverified. Prepared six-step plan with manual pilot, source/access checks, material risk/access admission, cases, shared readers and measured shadow. Preserve All news and old evidence; no operational source/classifier/publication change.

Verification: code/public-source review, read-only PostgreSQL transaction and bounded public endpoint probes. No app tests/build/backup or live collection into the operational store, subscription/account/model/scheduler, raw edit, deletion/move/rename, commit/push or deployment. Previous app acceptance is historical. Existing server/user UI unchanged.

Every five document touched (repository-relative unless absolute):

| File | Purpose |
|---|---|
| `docs/news-system-rebuild-plan.md` | Detailed six-step plan, dated cases, source/access matrix, selection contract and acceptance. |
| `docs/project-overview.md` | Current requested news priority, audit findings and planned scope. |
| `docs/fx-tracker-migration.md` | Exhaustive task/file ledger. |
| `/Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md` | Existing project facts, interpretation and next actions. |
| `/Users/vladmuklanovich/Documents/Brain/log.md` | Append-only research/task record. |

Temporary artifacts in `/private/tmp/news-coverage-plan-20261013/`: `audit.mjs`/`audit.json` (read-only source/public-news baseline), `probe.py`/`probes.json` (advertised RSS/official/discovery availability), `probe-specialist.py`/`specialist-probes.json` (specialist access failure), `plan-addon.md` (reviewable plan text), original document copies, guard/adoption manifests and `document.py` (guarded documentation update). No environment file or private Position body copied.


## Reviewed energy news pilot — 2026-10-13

Four sourced updates now appear in Macro Market moving and relevant country/case views: October9 OFAC diesel authorization, October12 conditional Ukrainian energy-truce terms, October12 Saudi/Houthi oil-risk reporting and October13 opposing diesel-supply expectations. Each has WTI exposure and a short mechanism label. Crude supply risk, product access and a proposed truce remain distinct; none establishes lost barrels, delivered diesel or lasting peace. Two focused cases retain four stable occurrences. Reuters mirrors share one reviewed source identity; its reports are labelled Reported, not independent corroboration. Iran is affected/spillover, not inferred as the attacker.

Admission uses a shared typed energy contract, explicit reviewed exposure and new rule versions: shared-news-evidence-v6, decision-news-v2 and essential-news-v1.8. Unreviewed conflict headlines remain excluded. Casualty counts cannot satisfy quantified oil-supply evidence. All news now includes retained official, international and market reports as well as general news; existing reports and historical publications remain intact. Newer action dates sort before older official stories.

The combined review command imports facts and case claims under one pipeline lock, then publishes one coherent version. Repeating the same batch creates no new event clusters and retains the occurrence identities. A failed stage retains the previous published view; acquisition/review stages are not one database transaction. Corrections append history and use current knowledge time.

Acceptance: 122 Node/86 Python checks, SQL/DB,19 market/10 news lifecycle scenarios, lint/types and isolated production build passed. Final RU labels then passed targeted lint/types. Shadow and working projections passed source/date/WTI/case/All-news checks; repeated combined shadow import created0 clusters. Working ENG/RU,390px/desktop Macro and case views passed, with no horizontal overflow. Hashes of40 original table histories were unchanged. Before and final backups restored70 identical public tables with valid constraints. File accounting and artifacts follow.

Limits and next work: these four entries are curated facts, not a new live wire connector. Refresh still checks the existing17 RSS endpoints. Exact publisher instants remain unknown; these entries are withheld from primary-only Daily news. No intraday causal validation or price-direction signal is supplied. Add stable, permitted targeted source collection and bounded OFAC checks next, then measure misses and lag over72 hours. The proposed12-positive-event benchmark and90%/85% targets are not yet established. Positions and the unpublished process draft were untouched.


All31 source/test/document files touched, including the two vault records (last rows):

| File | Purpose |
|---|---|
| `components/GlobalRiskTape.tsx` | Add Reported status and chronological action-date ordering. |
| `components/NewsAssetTags.tsx` | Show the compact energy mechanism beside supported WTI exposure. |
| `lib/macro.ts` | Add the reviewed Reported verification type. |
| `lib/i18n-ru.ts` | Translate energy labels, unknown-time marker and review guidance. |
| `lib/news/context.server.ts` | Project explicit reviewed wire evidence as Reported; preserve v5/v6 time precision. |
| `lib/news/editorial.ts` | Carry optional validated energy exposure through editorial data. |
| `lib/news/context.ts` | Version shared news rules while retaining primary-only Daily limits. |
| `lib/news/energy.ts` | Validate exact typed energy exposure against the shared contract. |
| `lib/news/world.server.ts` | Include official/international/market reports in All news. |
| `lib/news/decision.ts` | Admit reviewed risk/access/truce exposure; reject arbitrary digits and malformed contracts. |
| `data/news-energy-contract.json` | Define shared mechanisms, compatible phases, scope, labels and review guidance. |
| `data/news-energy-review-2026-10-13.json` | Retain four cited factual reviews, dates, uncertainty and WTI exposure. |
| `data/news-energy-cases-2026-10-13.json` | Define two cases and four URL-bound stable occurrences with attributed roles. |
| `ingestion/news_cases.py` | Resolve bounded retained article URLs; cooperate with the combined pipeline lock. |
| `ingestion/classify_news.py` | Carry explicitly reviewed WTI exposure without invented direction or extra assets. |
| `ingestion/news_selection.py` | Version and validate explicit reviewed energy admission. |
| `ingestion/news_review.py` | Validate the shared contract and allowlisted citation/source identities. |
| `scripts/news-review.mjs` | Import reviews and optional case claims before one coherent publication. |
| `scripts/check.mjs` | Run the new Python energy-contract acceptance checks. |
| `tests/market/news-editorial.test.mjs` | Preserve primary-only Daily eligibility under v5/v6. |
| `tests/market/world-news.integration.mjs` | Verify official/international reports plus existing World boundaries. |
| `tests/market/news-energy.test.py` | Verify pilot attribution, invalid contracts, noise and bounded URL resolution. |
| `tests/market/news-decision.test.mjs` | Verify supported WTI exposure, malformed variants and casualty-count rejection. |
| `database/schema.sql` | Include reviewed-source migration in fresh bootstrap. |
| `database/migrations/048_reviewed_energy_sources.sql` | Add two reviewed source identities without automatic feeds or existing-row rewrites. |
| `docs/project-overview.md` | Record current delivery, acceptance, limits and next useful work. |
| `docs/news-system-rebuild-plan.md` | Distinguish delivered pilot/admission/cases from remaining collection and benchmark. |
| `docs/operations.md` | Document the combined update/retry command and actual source/Daily limits. |
| `docs/fx-tracker-migration.md` | List every changed file, recovery artifact and acceptance result. |
| `trading/projects/Trading Desk — Terminal Migration.md` | Retain vault facts, interpretation and next actions. |
| `log.md` | Append this implementation and verification record. |

Recovery artifacts retained, private0600, in repository `backups/`: before `2026-10-13T17-42-00.863Z-35b7280f.dump` and manifest; intermediate `2026-10-13T18-03-32.262Z-af788569.dump` and manifest; final `2026-10-13T18-15-30.395Z-5d2cbe8b.dump` and manifest. Before/final restores verified70 identical public tables and valid constraints; the intermediate was retained, not separately restore-verified. Final restore database: `research_restore_1791915376558_6acdab9a`. Working database was not replaced.

Temporary artifacts: `/private/tmp/news-energy-delivery-20261013/` holds the isolated stage, protected-history/source hashes, originals, prepared docs, adoption manifest, guarded scripts, shadow/working import results, idempotency logs, build/check/recovery logs and desktop/mobile UI proofs. The isolated build is `research-check-build-MYpivq`. Node/Python checks use synthetic fixtures separately from the four real reviewed updates; they are not a measured12-event reference or72-hour source benchmark. Generated caches/build/test schemas remain retained. Existing user server3000 and browser preferences are preserved; the owned3029 preview and temporary tabs are closed after acceptance.

No original news/Position/calendar/source-history rewrite, All-news deletion, raw edit, file deletion/move/rename, paid account, new dependency/credential, scheduler, AI generation, trade, content-post publication, commit or deployment. All original40 protected histories match their pre-change digests. Publication `aeffb4d0-01b3-4d59-ba45-b30fe5a9fdee` holds the final reviewed briefs/cases; later reads do not collect providers.


## Daily Bias validation plan — 2026-10-15

Prepared an executable design to test Daily Bias/2-candle utility without duplicating production formulas. Read-only audit found70 contexts across7 Warsaw dates,59 current-v5 contexts and short operational price/calendar history. Existing H1 caches cover January2022–July2026 for gold/seven Daily FX pairs; eight overlap checks have no conflicts, but12 old EUR/USD bars violate OHLC bounds. Missing long-run PLN/calendar/risk inputs and unverified session compatibility limit reconstructed full Bias. The plan separates saved/live evidence from retrospective price research, forms partial D1 bars at a fixed clock, compares matched baselines and a two-candle ablation, states costs and uses chronological validation with shared-time uncertainty.

Verification actually run: readonly repeatable-read DB queries; local file geometry/date/overlap checks; current pure engine replay over59 saved v5 inputs matched1,062 verdict/close-bias cards,0 mismatches/missing. This is reproducibility, not forecast accuracy. No app source/UI/rule/schema/data change, full app tests/build, collection, scheduler, trade, commit or deployment.

Every four document touched:

| File | Purpose |
|---|---|
| `docs/project-overview.md` | Primary checkpoint, audited facts, proposed experiment, implementation sequence and acceptance limits. |
| `docs/fx-tracker-migration.md` | This exact task/verification/file accounting. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Facts, interpretation and next actions with the detailed plan link. |
| Vault `log.md` | Append-only audit/planning record. |

Retained temporary artifacts: `/private/tmp/daily-bias-audit-20261015.mjs`, its `.json` and `.log`; `daily-bias-local-data-20261015.json`, `daily-bias-h1-coverage-20261015.json`, `daily-bias-h1-overlap-20261015.json`, `daily-bias-parity-20261015.mjs` and its `.json`; `/private/tmp/daily-bias-plan-docs-20261015.py`; `/private/tmp/daily-bias-plan-20261015/` contains original/prepared docs and hash guard/manifest. Audits do not expose credentials or inspect private Positions. Readonly transactions were rolled back; no source file was deleted, moved, renamed or edited under raw. Existing tracked Python bytecode change remains unrelated and preserved.


## Daily Bias tester — 2026-10-15

**Implemented:** offline `npm run bias:backtest`, frozen `data/bias-study-v1.json`, read-only source adapters, the actual Daily calculation and an opt-in research-only two-candle ablation. Default Daily outputs/weights stay identical. The command never collects providers, migrates schemas or writes working DB data. Each new run has an exclusive output directory, source/implementation SHA256, declared costs/clock/splits, skipped-data counts, CSV observations, signals, JSON summaries, an optional full-input explanation, Markdown and HTML reports. Runs stay local under ignored `reports/bias/`; no new dependencies or installed worker.

**Two separate studies:** H1 reconstructs Warsaw-day candles at14:02 with an assumed2-minute close-publication delay, enters at15:00 and exits at the same hour1/3/5 weekday sessions later. Gold's price Bias uses available synthetic-DXY dependencies; seven FX pairs test two-candle/simple baselines only because long-run USD/PLN is absent. Original native D1 caches separately test closed two-candle on gold/GBPUSD/AUDUSD, entering the next retained weekday bar's open and exiting its1st/3rd/5th close. Full native-D1 general Bias is withheld. These modes have separate output arrays/CSVs; outcomes are not pooled.

**Source finding:** official Twelve Data documentation says D1 timezone overrides are ignored; the H1 downloaders requested Warsaw. The cached D1 and Warsaw H1 aggregation fail equality checks: gold110/589 matched days, GBP1/630, AUD4/595, at the declared strict OHLC tolerance. Therefore the H1 study is labelled a distinct research series and not a historical reconstruction of actual Daily screens. Reference: [timezone parameter](https://twelvedata.com/docs), [provider latency](https://support.twelvedata.com/en/articles/5203307-data-delays), [bar interval-start semantics](https://raw.githubusercontent.com/twelvedata/twelvedata-java/main/docs/GetTimeSeriesSma200ResponseValuesInner.md). The2-minute delay is typical-provider evidence plus an explicit assumption, not verified historical availability.

**Measured, bounded result:** gold H1 primary1-session set has802 eligible dates. Two-candle takes516 signals, direction hit rate50.2%; price Bias takes455,50.5%. Two-candle's incremental contribution versus the same Bias without it is−0.003616 ATR per eligible date under a0.025 ATR total-cost scenario,95% moving-block interval[−0.025357,+0.016277]. The contribution is positive in2025 and negative in2026; stable added value is not established. Agreement-only is a conditional subgroup, not independent confirmation. Native closed-D1 gold has571 eligible dates/413 two-candle signals,46.2% positive direction; mean gross+0.025437 ATR and approximately zero at the0.025 ATR cost scenario. See the exact report/JSON rather than rounded figures. These are overlapping directional observations, not account returns or validated discretionary setups; true spread/slippage/swap, old calendar/risk and pristine holdout evidence are missing. No Bias weight/label was removed or promoted on this evidence.

**Acceptance:**134 Node/86 Python checks,19 market/10 news process scenarios, lint/types/SQL/DB and isolated production build `research-check-build-C3Mucu` passed. Twelve new research tests cover future-OHLC/validity invariance, partial-bar cutoff, warm-up gaps, missing DXY dependencies, research ablation isolation, native next-open timing, exit-bar exclusion, availability, boundary purge, costs with cash periods, block intervals and report escaping. Saved-current-v5 audit reproduced59 contexts/1,062 cards with0 mismatches in a read-only transaction. Independent Python spot checks verified real-data ATR/two-candle and native next-open arithmetic. Hashes confirm all19 source files and8 implementation inputs match the final run. Browser file-URL policy blocked HTML viewing; no workaround was attempted. HTML has static unit checks, not visual/browser acceptance. The inert Markdown report was opened through Codex's file panel (queued).

Final run: `reports/bias/2026-10-15T09-51-54.294Z-df472157/`. Start with [report.md](../reports/bias/2026-10-15T09-51-54.294Z-df472157/report.md). The earlier H1-only run remains retained. Initial hypotheses, weights, thresholds, horizons and cost scenarios were not tuned after viewing outcomes; later work added the already-planned native closed-D1 mode/text report and removed floating-point cancellation in identical-method deltas.

**Remaining useful work:** verify source-native D1 session boundaries before any exact intraday-Daily performance claim; acquire only missing history needed for complete inputs; collect genuinely new saved observations at a consistent decision clock. Saved Daily currently gets parity/availability checks, not realised intraday outcomes because matching H1 dates are absent. There is no new link/page in Daily yet; the first deliverable is the command plus readable/exportable report. Exact files follow.


Every16 implementation/test/document file touched (two vault records are listed explicitly):

| File | Purpose |
|---|---|
| `.gitignore` | Keep local research outputs out of Git. |
| `package.json` | Expose the explicit offline bias:backtest command. |
| `lib/fx-tracker/calculations.js` | Add an opt-in research ablation; default production outputs remain identical. |
| `data/bias-study-v1.json` | Freeze the two study modes, features, clock, cost scenarios, splits and uncertainty policy. |
| `lib/research/bias-data.mjs` | Read/validate/merge unchanged sources; enforce causal snapshots, sessions and provenance. |
| `lib/research/bias-replay.mjs` | Reuse Daily calculations, align dependencies and construct matched forward observations. |
| `lib/research/bias-native.mjs` | Evaluate separate closed-native-D1 signals with next-open timing. |
| `lib/research/bias-summary.mjs` | Summarise matched baselines, costs, sides and moving-calendar-block intervals. |
| `lib/research/bias-report.mjs` | Generate inert Markdown and standalone HTML/CSV with explicit scope. |
| `scripts/bias-backtest.mjs` | Coordinate reproducible new runs and optional read-only saved-context parity. |
| `tests/market/bias-backtest.test.mjs` | Add12 causal/data/timing/statistical/report contract checks. |
| `docs/project-overview.md` | Record implemented scope, measured limits, actual acceptance and next work. |
| `docs/operations.md` | Document invocation, output files, retry/non-overwrite and research boundaries. |
| `docs/fx-tracker-migration.md` | Retain complete task, test, artifact and file accounting. |
| `Vault trading/projects/Trading Desk — Terminal Migration.md` | Record facts, interpretation and remaining actions. |
| `Vault log.md` | Append this implementation/verification record. |

Retained artifacts outside source accounting: final and initial local `reports/bias/` directories (ignored, files0600); final9 files are manifest.json, observations.csv, observations-native-d1.csv, signals.json, summary.json, saved-daily.json, explanation.json, report.md and report.html. `/private/tmp/daily-bias-build-20261015/` retains stage source, originals/hash guards/adoption, initial file-only run, before/prepared docs, acceptance.py/acceptance.json and complete targeted/full/run logs. Earlier planning audit artifacts remain unchanged. Two isolated production builds and test schemas were retained, not deleted. No DB backup was needed for this read-only-data/code-only delivery; working DB was not migrated or replaced. Do not imply restore verification was rerun.

Preserved: original19 H1/D1 source files, all raw material, working context/evidence history, Positions, unpublished post, feeds, credentials/dependencies, live/default Daily rules and the pre-existing tracked Python bytecode edit. No scheduler/server/preview process, file deletion/move/rename, provider refresh, public report publication, commit/push or deployment. The HTML browser open was rejected for a disallowed file protocol; this was a tool policy restriction, not an approval-review rejection, and no browser workaround followed. Text report delivery uses inert file content.


## Signal-quality research priorities — 2026-10-15

Read-only diagnostic/recommendation task. Re-examined saved side/year/excursion summaries; identified NZD/USD April29 20:00 high1.71632 around0.58 open/close and229.85 ATR adverse excursion, internally inconsistent with same-hour AUD/USD/AUDNZD. Recorded as suspicious/unconfirmed, not deleted/corrected. The first tester's geometric validity gate is insufficient for that input; affected excursion/subsequent ATR studies require review. Verified existing M5 gold/EUR coverage and mechanical archive fields/counts; noted missing order-decision time. Proposed source gate, setup-alignment filter, regime/location/strength/timing/DXY research and disciplined calibration/selection controls. Reviewed primary overfitting/calibration/momentum sources; no claim that literature proves our short-horizon edge.

All four changed documents:

| File | Purpose |
|---|---|
| `docs/project-overview.md` | Source-quality limitation, prioritised hypotheses, required causal setup timestamp and adoption criteria. |
| `docs/fx-tracker-migration.md` | Record actual read-only scope, evidence and every touched document. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Facts, interpretation and next actions. |
| Vault `log.md` | Append research/query record. |

Artifacts retained: `/private/tmp/bias-next-research-20261015.json` stores original suspect/cross-rate rows and hashes; `/private/tmp/bias-quant-priorities-20261015.py` plus `/private/tmp/bias-quant-priorities-20261015/` store guarded original/prepared docs and adoption hashes. No app/data/old-report/Position/rule edit, new experiment/backtest/filter/model, provider request, app tests/build, raw edit/deletion/move/rename, scheduler, commit/push/deployment. Old reports remain frozen; this is an added limitation, not retrospective alteration of outcomes.


## Daily screening and news-risk audit — 2026-10-15

Read-only research requested to reduce pair review, investigate regime conditioning and diagnose the missed important-news restriction. Audited active System3.0/Decision Card, source bridge, D1/auction/setup code and stored calendar/news. Read-only repeatable-read transaction reconstructed13:30/17:00 October14 and currentOctober15, inspected four retainedOctober14 contexts. CPI risk was already known for14:30; stale calendar suppression, hidden collapsed-card evidence and absent admission veto explain the gap. Fresh-calendar Ready promotion is a separate permission-design conflict, not the observed yesterday cause. Verified official BLS schedule.

Exploratory fixed-screen batch used only gold,802 eligible dates/two methods, seven frozen screens, existing0.20/0.45ER10 bands, MA20 side, current-location proxy and label agreement. Retained same dates/forward price outcomes and0.025ATR costs, zero exposure on rejections,20-observation paired-block intervals. No tested screen establishes added edge. This is not a new untouched holdout, macro-regime test, executable setup/limit test or rule amendment. Snapshot-count funnel10.83→7.82→0.89pairs/day is historical attention volume only; state/grade caps overlap and inherited source limits remain.

All five changed source/document files:

| File | Purpose |
|---|---|
| `docs/daily-screening-study.md` | Detailed findings, measured screens, proposed shortlist/news contract and causal/live-feed acceptance. |
| `docs/project-overview.md` | Current checkpoint, decisive evidence and next implementation. |
| `docs/fx-tracker-migration.md` | Scope, checks, artifacts and complete file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Facts, interpretation and remaining action. |
| Vault `log.md` | Append research/query record. |

Retained local ignored artifacts, each mode0600, under `reports/bias/screening-2026-10-15/`: `design.json`, `manifest.json`, `results.json`, `observations.json`, `run.mjs`, `verify.py`, `acceptance.txt`. Original temporary directory `/private/tmp/daily-screen-study-20261015/` also holds report/prepared docs, original doc copies, hash guards and adoption result. `/private/tmp/daily-filter-audit-20261015.mjs` and `.json` retain the read-only DB audit. These files are explicit local research provenance, not a supported public CLI or installed automation.

Independent Python acceptance: all1,604 method observations match the original frozen study; direction, regime/location range, counts, cost/paired arithmetic and all16 H1 source hashes passed. No operational implementation or app tests/build. No existing report/source/schema/history/Position/rule/post edit, refresh/provider call, dependency/credential/scheduler/server change, deletion/move/rename, commit/push/deployment. Existing dirty files preserved.


## Holding horizon confirmed — 2026-10-15

Owner selected1–3days. Updated the proposed news veto: default three-day screening; a specific idea checks only through its explicit planned exit. Existing weekend-flat rule still applies. No production setting, filter, trading rule or data changed; documentation checks only.

All five files touched: `docs/daily-screening-study.md` (confirmed horizon and proposed window); `docs/project-overview.md` (current preference); `docs/fx-tracker-migration.md` (this ledger); Vault `trading/projects/Trading Desk — Terminal Migration.md` (resolved horizon question); Vault `log.md` (append-only confirmation). Original/prepared copies and hashes: `/private/tmp/daily-horizon-20261015/`.


## Daily scheduled-news/data gate — 2026-10-15

Delivered the first two approved steps: independent scheduled-news veto and decision-data eligibility, visible on collapsed cards. Default72hour window respects Friday21:00 Warsaw flat rule; pure selector supports an explicit earlier exit and rejects a weekend hold. It uses full shared as-of FF revisions before display caps, export-week membership/freshness and exposed currencies. Missing/stale/truncated/unsupported/uncovered evidence cannot clear; retained future red risk survives. Source timing remains approximate; no geopolitical headline-to-direction rule.

TD refresh now asks60D1 rows with existing batches; actual prices-only job0560a9a1-3798-4eb3-b811-a9d893b8288b updated17/17, zero failures. FX/gold42closed bars, crypto59, Yahoo65–66. Calendar job0856c5b5-2ce4-4d01-bf84-2ce56214fc7d succeeded12:53:53 Warsaw, with no source/result error. No country refresh or scheduler was started. The shared provider budget file changed normally.

Final source: `daily-news-data-v2`, context-v7. Stage preview had already persisted v6 before Friday policy was added; those rows remain retained, with final rules separated by version. Saved contexts/Positions carry their original optional risk payload, never a recomputation under today's policy. No new schema migration. Existing calculations/weights and generic OHLC normalization remain unchanged; negative futures prices were not globally rejected.

Acceptance: initial full gate plus final147 Node/87 Python,19 market/10 news process cases, all calendar/owner/Positions/macro/news DB checks, lint/types and final isolated build `research-check-build-NhMukF`. Final Friday/clock/pinning changes passed targeted DB tests; final source passed all Node contracts/build. Working3000 API returns v7. Actual October14 read-only regression flags stored CPI14:30 at13:30 despite43hour-old source. CUA verified ENG/RU, light/dark,390px/1280px, expanded/collapsed warnings, dates/age/links and no horizontal overflow. Only HMR development warnings were observed.

All21 changed source/document files:

| File | Purpose |
|---|---|
| `lib/market/daily-risk.ts` | Pure news/data/Friday policy, clock expiry and concise labels. |
| `lib/calendar/repository.server.ts` | As-of provider-week export-membership metadata. |
| `lib/market/context-contract.ts` | Add optional retained gate payload; final context-v7. |
| `lib/market/context.server.ts` | Compute/version risk decisions without timestamp-only churn. |
| `lib/positions/repository.server.ts` | Pin the original optional gate when saving a displayed context. |
| `lib/fx-tracker/presentation.ts` | Rename Ready display to Catalyst + volatility. |
| `components/FxTracker.tsx` | Visible collapsed risk/age, detailed sources and clock/poll fallback. |
| `components/FxTracker.module.css` | Aligned compact warning rows and responsive layout. |
| `lib/i18n-ru.ts` | Russian policy/action labels and methodology. |
| `ingestion/fx_tracker_refresh.py` | Request60D1 rows to satisfy unchanged history requirements. |
| `tests/market/daily-risk.test.mjs` | Twelve causal/clock/window/dependency/history/Friday cases. |
| `tests/fx-tracker/worker.test.py` | Verify60-row request with unchanged batching. |
| `tests/fx-tracker/presentation.test.mjs` | Volatility label cannot imply entry permission. |
| `tests/calendar/repository.integration.mjs` | Export membership and historical availability. |
| `tests/positions/integration.mjs` | Retained gate/version/pinning and unchanged-fact reuse. |
| `docs/project-overview.md` | Current delivery checkpoint, evidence and remaining H1 work. |
| `docs/operations.md` | Refresh depth, screen thresholds and coverage limits. |
| `docs/daily-screening-study.md` | Distinguish initial proposal from delivered first steps. |
| `docs/fx-tracker-migration.md` | This scope/check/artifact/file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Facts and next action. |
| Vault `log.md` | Append-only task record. |

Runtime file: Vault `morning-digest/.td_credits.json` — normal shared-provider credit reservations. New private backup files: `backups/2026-10-15T10-51-17.760Z-b66bb146.dump` and `.dump.json`; restore into retained `research_restore_1792062202977_0c2fef65` verified all70tables/valid constraints. Read-only preservation comparison found54tables identical, including Positions/macro/news, and every pre-backup context row unchanged. The16changed tables are the expected price/cache/archive/context and calendar acquisition/result/health tables.

Retained `/private/tmp/daily-risk-delivery-20261015/`: stage/originals/guards/adoption, initial/full-tail/final integration and final Node/build logs, working/live API results, actual-refresh status, yesterday/preservation read-only scripts/results, document originals/prepared files, and desktop/mobile screenshots. No file deletion/move/rename, raw/history rewrite, rulebook/post/Position edit, new account/credential/dependency, H1 acquisition, unattended worker, commit/push/deployment. Existing3000 server is retained; only the task's3114 preview is stopped.


## Price-location direction and H1 panel removal — 2026-10-15

Owner simplified the goal: meaningful D1 swing highs/lows replace order blocks; retain proposed W1/D1/H4 FVG, simple proximity states, selected minors and separate news context. Reference: OANDA EUR/USD, D1 close17:00 America/New_York with DST. Supplied comparison candle O1.12/H1.12113/L1.1113/C1.11565 is a source/session check, not a confirmed swing. Exact swing definition, minor list and source-session parity remain open. No detector/provider connector is claimed implemented.

Removed the standalone gold/EUR/USD H1 panel/button and unused client code/styles. Remaining Daily cards/calendar/refresh are unchanged. Research backend and retained evidence remain; no source acquisition, dependency, migration, deletion/move/rename or commit.

Checks: targeted component ESLint and TypeScript passed. Working browser shows0H1panels,18market cards and no horizontal overflow. Screenshot `/private/tmp/remove-h1-panel-20261015/daily.png`. Originals/prepared files and source guards are alongside it. No full build or new tests were needed for this UI removal.

All six files touched:

| File | Purpose |
|---|---|
| `components/FxTracker.tsx` | Remove standalone H1 panel/import/button and unused refresh scope. |
| `components/FxTracker.module.css` | Remove panel-only styles. |
| `docs/project-overview.md` | Record current direction, reference session and verified removal. |
| `docs/fx-tracker-migration.md` | Record scope, checks and this file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append confirmed direction and open definitions. |
| Vault `log.md` | Append task record. |


## H4-and-higher screening technical plan — 2026-10-15

Planning only. Owner accepts approximate source agreement and defines a significant D1 swing as a strict3bar pivot, known only after the following day's close. Minimum intervalH4. Detailed technical plan appended to project overview: proposed14instrument universe, existing Twelve Data/shared budget,3yearsH4/5yearsD1, derivedW1, closed-bar FVG, lifecycle/proximity/news and staged validation. No implementation, provider call, scheduler, tests/build or source changes.

All four files touched:

| File | Purpose |
|---|---|
| `docs/project-overview.md` | Record exact owner rules, proposed pairs/source/history and implementation steps. |
| `docs/fx-tracker-migration.md` | Scope and this file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Preserve confirmed rules and link the technical plan. |
| Vault `log.md` | Append planning record. |

Official API/history documentation checked for4h intervals and5000row maximum. Account-specific pair/history access remains to be tested. Prepared/original documents and guards: `/private/tmp/poi-plan-20261015/`.


## H4-and-higher price-location screener — delivered 2026-10-15

**Delivered:** Daily opens Screening: near/inside candidates, one All pairs disclosure and one rules/coverage disclosure. All markets retains the18 previous cards. Scope: XAU/USD; EUR/USD, GBP/USD, USD/JPY, USD/CHF, USD/CAD, AUD/USD, NZD/USD; EUR/JPY, EUR/CHF, EUR/CAD, EUR/NZD, AUD/NZD, AUD/JPY. No input belowH4 is used by this screen.

D1 highs/lows use the owner's strict3bar pivot: known after the following D1 closes. Closed3bar wick gaps form H4/D1/W1 FVG; W1 requires all five weekdays. Later H4 ranges retire taken swings/fully filled gaps and retain partial mitigation. Formation never uses a forming candle; an observed formingH4 may update mitigation. No intrabar event order is claimed. Near means≤0.25ATR14H4, frozen before inspection; this is an initial review-distance setting, not an optimized edge. Price is a saved nativeH4 close with check time, not a streaming quote. Rows older than4h15m are withheld from the shortlist.

**Data:** existing Twelve Data key and shared8credits/minute throttle; additive migration049 and context-v9. Real bootstrap28/28series succeeded: nativeH4 from2023-10-15, nativeD1 from2021-10-18, roughly4,757–4,784H4 and1,292–1,304D1 observations per instrument after the common weekend policy. W1 is derived. Native UTC provider sessions are retained; historical H4 phase can start13:00 and is not forced to00/04/08. Exact OANDA17:00NY parity is not promised. Invalid OHLC rows are quarantined and visibly reduce coverage; sources/prices are never repaired. Original source revisions, session identity, observed times and typed H4/D1 bars remain auditable.

**Refresh:** Screening Refresh Data queues the existing singleton worker with scope=poi. H4 fetches a7day overlap after bootstrap; D1 skips a same-UTC-day repeat. While local Daily is visible/open, a guarded refresh runs after the nativeH4 close+2minutes. Working auto refresh succeeded28/28 series checks (including same-day D1 skips) and updated the shortlist5/14 at18:05Warsaw. There is no installed scheduler or update guarantee when the page is closed. All markets retains price→due-country refresh. Calendar/news collection remains separate. News is a saved next72h High-release warning, not permission to trade or exhaustive geopolitical coverage.

**Integration:** new minor instrument routes work without invented legacy Bias. Evidence/API/Positions pin the original optional price-location row; old captures remain unchanged. Context fingerprint excludes the rolling screen clock, includes decisions/source identity. Real14instrument calculation fell22.7s→0.82s using numerical timestamps/binary search, with unchanged rules.

**Verification:** full gate170Node/96Python plus PostgreSQL/owner/Positions/calendar/macro/news and19market/10news process checks passed. Final171Node tests, lint, TypeScript and exact separate production build passed. Independent Python verified70displayed points across14instruments against85,387as-of source rows: formation/confirmation, mitigation, untaken levels, ATR/distances. Browser checked ENG/RU,390px/1280px without overflow,18old cards,14pair disclosure, newEUR/JPY pinned route and actual auto refresh. Backup restore matched70public tables/constraints;62unrelated table digests and every pre-backup context row are unchanged. Real Positions/post/news/calendar were not edited.

**Limits / next:** not a tested entry strategy or alpha claim. Missing source history, bad-row quarantine, native-session differences and uncertain calendar completeness stay visible. Validate actual chart usefulness on fresh days; record accepted/rejected POIs before considering more pairs or optimized thresholds. No H1 promotion, new dependency/account/paid service, unattended scheduler, commit/push or deployment.


Final isolated production build: `/private/tmp/research-poi-final-Mm6gkD`. Full gate retained build: `research-check-build-LwO4gg`. The full gate predates final weekend-policy test/client cadence/locale polish; final171Node/lint/types/build cover the accepted source. First strict pilot rejected a native13:00H4 phase and an invalid EURJPY2022-04-26D1 row; final policy preserves native whole-hour phases and quarantines bad rows. Attempts remain archived. No clip/repair or silent replacement.

All38 source/test/document files touched:

| File | Purpose |
|---|---|
| `app/api/instruments/[instrument]/route.ts` | Expose pinned optional POI evidence. |
| `app/api/instruments/[instrument]/evidence/route.ts` | Export original pinned POI row. |
| `app/api/fx-tracker/refresh/route.ts` | Validate shared poi refresh scope. |
| `app/instruments/[instrument]/page.tsx` | Show new minors and saved POIs without fake legacy metrics. |
| `components/FxTracker.module.css` | Style Screening/All switch. |
| `components/FxTracker.tsx` | Default shortlist, manual/native-close refresh and retained All markets. |
| `components/PriceLocation.module.css` | Responsive compact POI table/cards. |
| `components/PriceLocation.tsx` | Price/zone/distance/mitigation/news/coverage presentation. |
| `lib/i18n-ru.ts` | Translate new screening UI. |
| `lib/fx-tracker/repository.server.ts` | Persist/reuse shared POI refresh jobs. |
| `lib/positions/repository.server.ts` | Pin optional original POI row. |
| `lib/market/evidence.ts` | Retain optional POI in evidence contract. |
| `lib/market/price-location.server.ts` | As-of typed history and shared-calendar reader. |
| `lib/market/context.server.ts` | Publish v9 screening from common inputs. |
| `lib/market/context-contract.ts` | Optional POI contract and stable fingerprint. |
| `lib/market/archive.server.ts` | Project source metadata without duplicating large bar payloads. |
| `lib/market/price-location.ts` | Causal swing/FVG/lifecycle/ATR/proximity engine. |
| `data/market-catalog.json` | Six canonical minors and28native POIseries. |
| `data/price-location.json` | Freeze14instrument source/session/history/threshold contract. |
| `ingestion/fx_tracker_refresh.py` | Reuse existing singleton for POI collection. |
| `ingestion/price_location.py` | Bounded nativeH4/D1 collection, normalization and quarantine. |
| `scripts/poi-refresh.mjs` | Manual/pilot command using shared job worker. |
| `scripts/daily-worker.mjs` | Pass validated POI/pilot mode. |
| `scripts/check.mjs` | Include Python normalization and typed-archive integration checks. |
| `tests/fx-tracker/contracts.test.mjs` | Separate24canonical instruments from18legacy cards. |
| `tests/fx-tracker/lifecycle.integration.mjs` | Install049 and retain worker lifecycle coverage. |
| `tests/positions/integration.mjs` | Verify exact optionalPOI pinning/v9 compatibility. |
| `tests/market/price-location.test.mjs` | Eleven causal detector/lifecycle/quality cases. |
| `tests/market/price-location.integration.mjs` | Typed revisions, identity, deduplication, immutability/as-of checks. |
| `tests/market/price-location.test.py` | Six normalization/pagination/failure contracts. |
| `database/schema.sql` | Include additive049 schema. |
| `database/migrations/049_price_location.sql` | Immutable typed interval archive and validated source trigger. |
| `package.json` | Register poi:refresh command. |
| `docs/project-overview.md` | Current facts/checkpoint/limits and next action. |
| `docs/operations.md` | Migration, refresh/session/history and recovery instructions. |
| `docs/fx-tracker-migration.md` | Verification and this complete file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append delivered facts and next action. |
| Vault `log.md` | Append task/file accounting. |

Runtime artifacts: migration049/catalogue additions, raw input revisions and typed bar revisions, POIcache/jobs and context-v9 publications; normal shared provider reservations in Vault `morning-digest/.td_credits.json`. No oldD1table change. Private backup/manifest above; restored database retained. Browser language/viewport restored; existing3000 server stays running.

Proofs/scripts retained under `/private/tmp/poi-delivery-20261015/`: stage/originals/guards/adoption, frozen policy, pilot/full/automatic coverage logs, full/final check logs, independent source export/calculation/report, backup restore/preservation scripts/results and390px/1280px/working RU screenshots. Final preservation:70pre-existing tables checked,62identical; only catalogue/cache/jobs/input/context additions changed, and all pre-backup context rows match. Actual automatic job28/28 series checks succeeded (including same-day D1 skips) after18:02Warsaw. Standalone oldH1research remains archived and does not enter the new screen. No file deletion/move/rename, raw-source/rulebook/post/Position edit, provider account/spend/credential/dependency, installed scheduler, commit/push or deployment.


## Unified Daily filter and untouched FVG — delivered 2026-10-15

**Owner rules / UI:** Screening is a state filter beside All markets, Elevated uncertainty and Catalyst + volatility. No separate Daily screening panel or alternate pair list remains. One stable list contains the existing18 markets plus six minors; filtering reuses the same card objects/order and expansion/search state. Candidates receive a small H4/D1/W1 FVG or D1 swing tag in the common list. The filter remains visible at zero. H4+ source coverage remains14 instruments; the other10 retain D1 cards and have no invented POI. Minors use the same card shell, actual H4 quote/time, news checks and context/Positions links; unavailable legacy Bias is omitted.

**FVG:** price-location-v2 removes a zone at its first observed touch, including exact boundary contact and a forming H4 touch. No partial-fill survivor or first-touch exception. D1 ranges also reject touches before the three-year H4 history starts. Formation still requires three closed candles; strict confirmed D1 swings are unchanged. Source gaps/quarantine and native-session limits remain visible; absence of a recorded touch is bounded by saved history. Proximity stays≤0.25ATR14H4. The fresh18:23Warsaw snapshot has zero candidates; no threshold was widened to manufacture a result.

**Red news:** daily-news-data-v3 uses a shared explicit title/currency/High-impact policy: consumer CPI/core CPI, PCE/core PCE, US nonfarm payrolls and policy-rate decisions. Speeches, minutes, press conferences, PPI, GDP, retail sales, ADP, ordinary employment/unemployment and regional CPI do not veto. They remain calendar/context facts and can still affect the unchanged legacy volatility classifier. Both FX currencies count; the existing up-to72h window, Friday21:00Warsaw boundary and incomplete/stale-data warnings remain. POI/news display uses the same admission policy. Rule matching is conservative; new provider titles need an explicit reviewed alias.

**Refresh / evidence:** the single Refresh Data button uses scope=all under the existing singleton:17 legacy source series →28 H4/D1 checks →due country checks. Same-day D1 skips and shared8credits/min throttle remain. Native-H4 automatic refresh still uses poi-only and works while local Daily is open/visible. Context-v10 retains original optional POI/news policy; older contexts and Positions are not recomputed. Detector version and immutable source-series selection policy are separate. Historical v1 pages retain their old rule explanation.

**Acceptance:**179 Node/99 Python, PostgreSQL/owner/Positions/calendar/macro/news,21 market-process/10 news-process cases and isolated production build passed. Final interface/history-label changes passed lint/types and a separate production build. Independent Python verified70 displayed points from85,401 saved source rows across14 instruments, including no post-confirmation touch in H4 or closed D1. Working ENG/RU,24 cards,zero-candidate filter,minor expansion and390px no-overflow checks passed. Actual UI refresh `ec74c09e-41f1-468a-a92f-80ae3920af2d` succeeded202/202 at18:22:54Warsaw:45 price/POI slots and157 due-country skips,0 failures. Backup restore matched71 public tables;64 unrelated table digests and all pre-backup contexts are unchanged. No Position/post/news/calendar edit, source rewrite, new dependency/credential/provider, installed scheduler, commit/push or deployment.


Full-gate retained build: `research-check-build-ESa7sp`; final production build: /private/tmp/research-poi-final-XLXh6W. Full gate preceded final compact price/label/history-explanation polish; final lint/types/build cover accepted source. Independent verification uses a read-only as-of export and a separate Python implementation. Initial version-coupled ingestion test failed and was corrected by separating detector/source selection; the failed log is retained.

All33 files touched:

| File | Purpose |
|---|---|
| `app/api/fx-tracker/refresh/route.ts` | Validate the combined all scope. |
| `app/instruments/[instrument]/page.tsx` | Use the retained POI rule version on historical pages. |
| `components/FxTracker.module.css` | Remove separate-view styling; add compact POI labels. |
| `components/FxTracker.tsx` | One card list/state filter, badges, minor cards and combined refresh. |
| `components/PriceLocation.tsx` | Untouched label and versioned historical rule explanation. |
| `lib/i18n-ru.ts` | Translate new compact labels and versioned methodology. |
| `lib/fx-tracker/daily-markets.ts` | Stable union of legacy cards/minors; same rows for every filter. |
| `lib/fx-tracker/presentation.ts` | Screening filter/count, including zero candidates. |
| `lib/fx-tracker/repository.server.ts` | Pass combined scope through existing singleton worker. |
| `lib/market/red-news.ts` | Shared explicit consumer inflation/PCE, NFP and rate allowlist. |
| `lib/market/daily-risk.ts` | Narrow red-news veto; use real minor H4 data quality. |
| `lib/market/price-location.server.ts` | Apply the shared news policy to POI context. |
| `lib/market/context.server.ts` | Assess all canonical instruments and retain minor news/data risk. |
| `lib/market/context-contract.ts` | Version new publications as context-v10. |
| `lib/market/price-location.ts` | First-touch retirement, older D1 touches and fresh candidate selection. |
| `data/price-location.json` | Version untouched-only detection separately from source identity. |
| `ingestion/fx_tracker_refresh.py` | Combined price/POI/country workflow and correct progress offsets. |
| `ingestion/price_location.py` | Keep source-series identity independent of detector changes. |
| `scripts/daily-worker.mjs` | Validate and pass combined worker mode. |
| `tests/fx-tracker/presentation.test.mjs` | Keep accurate zero/nonzero screening counts. |
| `tests/fx-tracker/worker.test.py` | Combined progress/failure tests with retained country checks. |
| `tests/fx-tracker/lifecycle.integration.mjs` | Offline process acceptance for combined success/partial failure. |
| `tests/fx-tracker/daily-markets.test.mjs` | Same24rows/card identity/order and no badges for touched/expired inputs. |
| `tests/positions/integration.mjs` | New versions with exact old evidence pinning. |
| `tests/market/red-news.test.mjs` | Accept narrow release families; reject common false vetoes. |
| `tests/market/price-location.test.mjs` | Boundary/forming touches and pre-H4 weekly touch history. |
| `tests/market/daily-risk.test.mjs` | Narrow veto, revised titles and minor currency/data checks. |
| `tests/market/price-location.test.py` | Detector changes cannot orphan existing source series. |
| `docs/project-overview.md` | Current delivery/checkpoint and coverage limits. |
| `docs/operations.md` | Combined refresh, explicit red news, immutable source identity and recovery. |
| `docs/fx-tracker-migration.md` | Complete file/verification ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append facts, limits and next observation step. |
| Vault `log.md` | Append task/file accounting. |

Runtime artifacts: normal shared-provider reservations in Vault `morning-digest/.td_credits.json`; appended price/H4/input/cache/job/context data and one country-refresh run with157skips. Real source/Position/news/calendar records are not rewritten. Backup dump/manifest and verified isolated restore are retained. The71-table preservation audit found64identical tables; only expected cache/jobs/input/price/interval/context/macro-run append activity changed. Every original context digest matches.

Retained `/private/tmp/poi-refinement-20261015/`: stage/originals/guards/adoption, failed/final full logs, final build acceptance, source/calendar/read-only audit and independent Python proof, backup/restore/preservation logs, screenshots and document guards. Existing3000 server retained. No file deletion/move/rename, raw/rulebook/post/Position edit, new dependency/account/credential/provider or paid feed, scheduler, commit/push or deployment. Browser language/viewport restored after checks.


## Daily copy cleanup — 2026-10-15

Removed the requested Daily explanations, snapshot ages, holding-window/setup text, repeated refresh prompts, calendar-coverage banner, success status, market heading, news-check timestamp and Methodology. Shared POI details omit summary/rules prose; shared news components omit generic coverage text. Actual red-release details, compact risk/POI labels, numeric analysis, controls and failure/progress feedback remain.

Checks: targeted ESLint and TypeScript passed. Working browser expanded24 cards and found zero requested strings in ENG/RU; All/Screening and390px/1280px layouts passed without horizontal overflow. Screenshot `/private/tmp/daily-copy-cleanup-20261015/working-daily.png`; mobile proof, originals/guards/adoption and check logs are alongside it. No full build/new tests for this presentation-only change. No data/rule/schema/provider/dependency/credential/scheduler change, file deletion/move/rename, commit/push or deployment. Existing3000 server retained; language/viewport restored.

All nine files touched:

| File | Purpose |
|---|---|
| `components/FxTracker.tsx` | Remove explanatory blocks, age/status clutter and extra heading; retain actual release/price/control data. |
| `components/FxTracker.module.css` | Align the remaining Refresh button; remove unused explanation styles. |
| `components/NewsReasons.tsx` | Remove generic news-coverage paragraphs from cards/headlines. |
| `components/PriceLocation.tsx` | Remove summary count and rules prose from POI details. |
| `lib/i18n-ru.ts` | Translate the concise partial-refresh failure label. |
| `docs/project-overview.md` | Record the current UI preference/checkpoint and verified delivery. |
| `docs/fx-tracker-migration.md` | Record checks and this full file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append delivered facts and UI preference. |
| Vault `log.md` | Append task/file accounting. |


## Future pair zones and reminders — recorded 2026-10-15

Owner intends to maintain pair follow-ups, define personal price zones and receive a reminder on entry. Recorded as deferred intent, not an implementation commitment or active monitor. Alert timing/source/channel and repeat behaviour remain open. Documentation only; no code, data, tests/build, acquisition or scheduling.

Four files touched: `docs/project-overview.md` (future scope/checkpoint), `docs/fx-tracker-migration.md` (this record), Vault `trading/projects/Trading Desk — Terminal Migration.md` (future intent), Vault `log.md` (append-only task accounting).


## Fundamental currency analyzer plan — 2026-10-15

Owner requests a detailed plan before approval. Prepared economy profiles, an evidence-based currency-support scale and relative pair bias, followed by separate H4+ technical review. Proposed USD/EUR pilot and staged eight-currency expansion. Data identity/comparability, actual policy targets, release-aware refresh, unchanged-data reuse, source/AI failure, geopolitical attribution, fixed scoring rules, compact UI and economic-versus-trading acceptance are explicit. Exact weights/thresholds and paid AI/market-source choices remain design decisions, not validated contracts.

Read-only code inspection confirmed existing shared observations/news/calendar/context infrastructure, US-only descriptive macro assessment and24h nonannual/seven-day annual collection cadence. Primary ECB/BIS/BLS/BEA/Eurostat/FRED documentation was checked. Eurostat API update/vintage limits and date-level ALFRED limitations are recorded. One ECB API-help page returned503; documented capability is not claimed tested availability. No new live DB coverage audit, source collection job, code/schema/data edit, AI call, test/build, account/spend, scheduler or deployment. Planning only; implementation requires the owner's explicit approval.

Five files touched:

| File | Purpose |
|---|---|
| `docs/fundamental-currency-analyzer-plan.md` | Detailed staged plan, source candidates, method, freshness, acceptance and approval boundary. |
| `docs/project-overview.md` | Link the proposal and record approval-pending status in the current checkpoint. |
| `docs/fx-tracker-migration.md` | Record planning verification and all file purposes. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append proposed scope and approval requirement. |
| Vault `log.md` | Append planning/file accounting. |

Prepared plan and original app documents: `/private/tmp/fundamental-plan-20261015/`. No deletion/move/rename, commit or push.


## Fundamental analyzer shared network — clarification2026-10-15

Owner requires existing Macro data and geopolitical news to form one network with the analyzer, Daily and Positions. Updated the approval-pending plan with shared canonical IDs/revisions, common acquisition, traceable bias→assessment→fact/source links, same-cutoff consistency and immutable saved contexts. Stage1 must map dependencies; integration acceptance must prove shared updates/corrections across views. No parallel analyzer data/news store or assumed graph-database requirement.

Five files touched: `docs/fundamental-currency-analyzer-plan.md` (mandatory architecture/acceptance), `docs/project-overview.md` (confirmed shared-network requirement), `docs/fx-tracker-migration.md` (this record), Vault `trading/projects/Trading Desk — Terminal Migration.md` (owner clarification), Vault `log.md` (append-only accounting). Documentation only; no code/data/source job/AI call/test/build/scheduler/commit/push/deployment. Implementation remains approval-gated. Prepared a single copyable handoff message for the next chat.


## Fundamental analyzer — USD/EUR audit, 2026-10-15

**Authorization/checkpoint:** owner requested a commit, then analyzer work. Committed 70 existing code/document files as `0ca699c` (`Preserve Daily screening, research tools and analyzer plan`), without push. Existing generated `ingestion/__pycache__/fred_us.cpython-313.pyc` remains modified and uncommitted. Pre-commit fast checks passed; no full DB/build rerun for the checkpoint. Credential-pattern scan found only a local fixture URI.

**Delivered:** read-only, repeatable shared-DB inventory; 67-series CSV; exact-identity/units/revision/calendar/news audit; bounded Eurostat/ECB API access checks; concrete shared-network extension and remaining gates. Snapshot2026-10-15 16:55:28.610768UTC. 141,207 numeric versions,2,191nulls,zero nonfinite numeric values; no publisher instants;65changed-value periods. Missing aggregate euro-area economy/critical policy inputs and release/vintage readiness prevent scoring. USD SA indexes versus published NSA YoY and annualized GDP versus EUR q/q remain explicit. Verified source gaps are not interpolated.

**Verification:** four unit cases and PostgreSQL temporary-table cutoff/revision/invalid-value test passed. Actual working audit succeeded in enforced READ ONLY/REPEATABLE READ and rolled back. Six bounded public API probes returned200 with checked keys/dimensions/status flags; metadata for US source candidates was checked on primary publisher pages. Final `check:fast` passed: lint, Next type generation, TypeScript,183Node tests and fast Python contracts; DB-dependent Python cases were explicitly skipped. Registered CLI and the PostgreSQL temporary-table test passed again after adoption. No full production build/process suite is claimed for an audit command with no app-runtime/UI change.

**All 14 changed files in this delivery (checkpoint files are listed by `git show --stat 0ca699c`):**

| File | Purpose |
|---|---|
| `lib/research/fundamental-audit.mjs` | Read-only shared-DB snapshot and period/revision/quality inventory. |
| `scripts/fundamental-audit.mjs` | Safe CLI; no acquisition or secret error output. |
| `tests/market/fundamental-audit.test.mjs` | Gaps, one cutoff, enforced read-only mode and failure rollback. |
| `tests/market/fundamental-audit.integration.mjs` | Real PostgreSQL selection under future knowledge/publisher/vintage dates and bad values, using temp fixtures. |
| `package.json` | Register fundamental:audit. |
| `scripts/check.mjs` | Include the temporary-table audit integration in the full gate. |
| `docs/fundamental-source-audit-2026-10-15.md` | Dated findings, exact source/semantic contracts, shared-network map and gates. |
| `docs/fundamental-source-audit-2026-10-15.csv` | All67existing series/selected observation UUIDs and coverage at one cutoff. |
| `docs/fundamental-currency-analyzer-plan.md` | Record owner approval and first audit; preserve the original approval boundary as history. |
| `docs/project-overview.md` | Update approval/current checkpoint and next shared-data work. |
| `docs/operations.md` | Read-only command, test, limitations and no-migration operation. |
| `docs/fx-tracker-migration.md` | This acceptance/file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append approved start, audit facts and next gates. |
| Vault `log.md` | Append task and complete file accounting reference. |

Artifacts retained under `/private/tmp/fundamental-audit-20261015/`: 12 staged terminal files plus two vault append records, `prepare_delivery.py`, file guards/originals, `audit.json`, `audit-final.json`, `probe_sources.py`, `source-probes.json`, `ea-hicp.response`, `ea-core.response`, `ea-unemployment.response`, `ea-gdp.response`, `ecb-dfr.response`, `ecb-mro.response`, final check logs. Pre-commit fast log: `/private/tmp/research-pre-analyzer-check.log`. No working public-table/schema/source/Position/context/raw changes, dependency/credential/provider account/spend, AI call, installed scheduler, deletion/move/rename, commit after checkpoint, push or deployment. Existing3000server retained.


## Research-assistant reliability — owner clarification, 2026-10-15

Owner wants dependable morning research and everyday assistance, not a trading strategy. Revised the current analyzer plan: verified shared facts and deterministic calculations → analyst proposal → separate verifier with its own prompt/context and original evidence → deterministic publication gate. Prepared versioned prompt specifications with per-claim dispositions, exact evidence/candidate hashes, unsupported/conditional/conflicting handling, retained review failures and bounded corrections. Agreement between models does not certify truth or independent source corroboration. No missing value, consensus, freshness or economic causal link may be fabricated.

Research-readiness acceptance now covers source/number/date/citation integrity, release freshness, review quality, failure behaviour and useful morning output. The former mandatory trading-profit/filter study is superseded; optional trading research and all earlier historical results remain separate. Model/provider/budget choice stays open; inexpensive API options need a labelled benchmark, cost/latency and independent judgement checks. Prepared prompts are not running agents and do not implement publication controls by themselves.

Seven files touched:

| File | Purpose |
|---|---|
| `docs/fundamental-currency-analyzer-plan.md` | Define research reliability, separate review/publication contracts and replace the mandatory trading-utility gate. |
| `docs/prompts/fundamental-analyst-v1.md` | Bounded evidence-only analyst role and host validation requirements. |
| `docs/prompts/fundamental-verifier-v1.md` | Independent per-claim review role, explicit rejection/conditional states and publication gate. |
| `docs/project-overview.md` | Record owner requirement, current checkpoint, prepared-versus-active state and next step. |
| `docs/fx-tracker-migration.md` | This decision, verification and complete file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append research-assistant purpose and reliability requirement. |
| Vault `log.md` | Append task/file accounting. |

Validation: checked changed Markdown links, required prompt/publication fields, removal of the old mandatory trading-acceptance section and Git whitespace. Documentation/prompt specifications only; no app tests/build required or rerun, source/data/schema/Position/context/runtime change, active agent/API call, model/provider spend, scheduling, deletion/move/rename, commit/push/deployment. Prepared originals/guards and edits retained under `/private/tmp/fundamental-reliability-20261015/`.


## Shared economies and official USD/EUR facts — delivered 2026-10-15

**Owner constraints: ** implement the research assistant, preserve everything that already works, and make euro area a separate entity that can later be selected on the Macro globe. Delivered additive shared identities/links and official facts. Existing globe component/country click handlers, Daily rules, Positions and historical contexts were not rewritten. Future union globe interaction remains pending; stable ID and `/macro/economies/euro-area` are ready.

**Model/data: **050 adds `currencies`, `economies`, `economy_country_memberships`, `economy_source_series`, `macro_dataset_snapshots`. Countries remain country identities; no fabricated EA country. Source-series country scope is nullable only for genuine union data, with deferred scope checks and immutable link ownership. All existing source-series IDs remain. Membership dates and full 21 country scope follow [ECB membership reference](https://www.ecb.europa.eu/euro/intro/html/index.en.html), including Bulgaria from 2026-01-01. 17 identity-only countries are inactive; 21 previous desks stay active. The shared registry has 39 economies, 203 source series and 21 union memberships. EA21 is fixed-composition statistical geography, distinct from historical membership and ECB U2 policy scope.

**Acquisition: ** extended the current registry/adapters/coordinator, not a second collector. 4 US additions: DFEDTARL/DFEDTARU/PCEPI/PCEPILFE. 6 union additions: headline/core HICP, unemployment, real GDP q/q, DFR, MRO. Exact metadata/dimensions/keys/units are validated. US target percent metadata distinguishes FRED long `Percent` and short `%`; published/effective policy roles remain separate. Existing ECB MRO dataset has one fetch/fan-out. Immutable response snapshots use normalized-response-v1 hashes, safe URLs without credentials and current knowledge time; new observations pin definition/snapshot references. Source dataset updates or local acquisition dates are not invented official publication instants.

Actual working US refresh: 4 updated/115 due-skipped/7, 544 new observations. EUR refresh: 6 updated/4 unchanged/440 new observations. Total 10 series/7, 984 observations/14 response snapshots, 0 failures. Repeat: 119 US/10 EUR checks skipped, 0 new observations. Existing country-refresh cadence still 24 h/seven days; release-aware clocks remain next. Old Japanese adapter gaps and aged news/calendar checks are retained honestly, not silently marked fixed by this statistical delivery.

**UI/links: ** new economy pages/API use the common observation archive and existing FF calendar/publication identities; GETs are read-only. Six EUR native facts and 19 US source-specific facts show exact periods/units with disclosure of source/IDs/flags/missing publication time. US GDP SAAR, EUR q/q and index-versus-rate semantics stay explicit. No score, current-release certification or agent interpretation is produced. Shared-data/claim-review implementation continues under existing approval; no model/API budget is selected.

**Verification: ** full 183 Node/105 Python, SQL/PostgreSQL/owner/Positions/calendar/macro/news, 21 market/10 news process scenarios and isolated production build passed in restored DB `research_restore_1792084159237_c379ef7c`. Final migration/metadata/UI details then passed 6 new offline source cases, isolated migration/profile acceptance, fast gate and separate exact production build in `/private/tmp/economy-delivery-20261015/preview`. Fresh bootstrap `research_test_economy1792094254599` passed 21 active desks/21 members; retained schemas are in logs. Working fast gate and 21 country/Coverage source/period/freshness parity passed; source GETs caused no data/context/Position writes. Browser checked ENG/RU, 390 px/1280 px, source disclosure/membership links, existing country routes and working 3000 page without horizontal overflow. Browser language/viewport restored.

Preservation compares pre-adoption row/content digests: all 295, 759 original observations, 193 original source-series rows and 21 original country rows are byte-identical as JSON. 64 original tables, including Positions/attachments/news/calendar/all saved contexts, retain full digests. Only expected country/indicator/source additions, observation appends and macro checkpoint/run state changed. Total 76 public tables. Working-source guards matched before adoption; unrelated modified/untracked audit/prompt work and generated bytecode were preserved.

**Recovery: ** initial private `2026-10-15T17-06-59.718Z-d8b085fa.dump` restored 71 identical tables into `research_restore_1792084159237_c379ef7c`. Fresh pre-adoption `2026-10-15T20-02-50.279Z-fd97949b.dump` restored 71 into `research_restore_1792094610567_1949c706`. Final `2026-10-15T20-07-17.033Z-77ee52a7.dump` restored 76 identical tables/valid constraints; restore database `research_restore_1792094877048_15c61ab0`. All copies/manifests/restores remain private/retained. No overwritten working restore.

Initial isolated source checks correctly rejected absent preview FRED configuration, then a Percent/% metadata mismatch. The original-key in-memory fallback and exact compact-unit contract were corrected; failed logs are retained. No working source mismatch/failure occurred. Tests were not weakened to accept another unit. Final full gate preceded small native-unit display/source-metadata/bootstrap refinements; final fast/build and targeted PostgreSQL/fresh-bootstrap checks cover those changes.

All 24 files touched in this delivery:

| File | Purpose |
|---|---|
| `database/migrations/050_shared_economies.sql` | Add shared economy/currency/membership/source links, safe aggregate scope and immutable response archive. |
| `database/schema.sql` | Include 050 for fresh bootstrap. |
| `ingestion/economy_definitions.py` | Exact USD/EUR pilot series/geographies/native-unit contracts. |
| `ingestion/macro_adapters.py` | Extend existing registry; validate new source metadata/keys; capture credential-free evidence. |
| `ingestion/macro_refresh.py` | Shared economy scope, bootstrap and snapshot references under existing locks/checkpoints. |
| `scripts/macro-worker.mjs` | Validate/forward explicit --economy scope. |
| `lib/market/economies.server.ts` | Read-only common-cutoff fact/member profile over existing observations. |
| `app/api/macro/economies/[economy]/route.ts` | Read-only profile API with honest 404/503. |
| `app/macro/economies/[economy]/page.tsx` | US/euro-area Macro desks and common FF calendar. |
| `components/EconomyProfile.tsx` | Compact native facts, source disclosure and existing member-desk links. |
| `app/macro/page.tsx` | Two economy links; existing globe/country navigation remains. |
| `lib/i18n-ru.ts` | New labels and member-country translations. |
| `scripts/doctor.mjs` | Require new shared tables without source acquisition. |
| `scripts/check.mjs` | Include economy source/PostgreSQL acceptance. |
| `tests/fx-tracker/lifecycle.integration.mjs` | Copy added registry module into existing offline process fixture. |
| `tests/market/macro-refresh.test.py` | Account for shared canonical MRO binding alongside national bindings. |
| `tests/market/economy-sources.test.py` | Six source/scope/metadata/secret-stripping/effective-date contracts. |
| `tests/market/economies.integration.mjs` | Idempotent migration, membership dates, preserved national identities, scope rejection, as-of/read-only profiles. |
| `docs/project-overview.md` | Current implementation/checkpoint/limits and next release-aware work. |
| `docs/fundamental-currency-analyzer-plan.md` | Mark shared facts delivered; retain unresolved readiness/review gates and future globe requirement. |
| `docs/operations.md` |050, scoped acquisition, provenance, readiness and recovery. |
| `docs/fx-tracker-migration.md` | This acceptance/preservation/file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append delivered facts, preservation and next step. |
| Vault `log.md` | Append task and complete file accounting. |

Artifacts under `/private/tmp/economy-delivery-20261015/`: original/guarded source copies, staged/final preview sources, backup/restore logs, failed/final acquisition logs, full/fast/build/bootstrap/SQL checks, profile JSON, exports and `before-working.json`/`working-preservation.json`. Existing 3000 server stays running; temporary 3028 preview stops after acceptance. No file deletion/move/rename, raw/rulebook/Position/historical-context edit, dependency/credential/provider account/spend, active AI, scheduler, commit/push or deployment.


## Currency-support ranking and connection-only agents — delivered 2026-10-15

**Owner decisions: ** continue analyzer work; add a 0–10 ranking; primary meaning is fundamental currency support. OpenAI key supplied for connection, then owner explicitly selected “connection only, no paid calls”. No model generation or budget activation is authorized. Existing country desks, euro-area identity, globe links, Positions and saved contexts remain.

**Delivered: ** `/macro/rankings` and read-only `/api/macro/rankings`; a versioned pilot support rubric (policy 40%, activity 25%, external 15%, risk 20%); deterministic fixed-weight category-to-score calculation, one decimal and shared tie ranks. Weights/horizon are design choices, not validated coefficients. Missing factors withhold the result without becoming neutral or changing weights. Economic health and current nominal rates do not directly determine currency support.

One repeatable-read packet pins original observation/source IDs and definitions, publisher news revisions, calendar revisions/period evidence and news version. Exact source slugs are checked. Truncated or missing original news inputs withhold publication. Analyst and verifier have separate prompts/contexts, per-factor dispositions and host-bound evidence/candidate/rubric hashes. Typed numeric quotes must match original values/units/periods; prose/conditional labels cannot introduce unchecked numeric characters. This does not certify semantic economic correctness. Independent editorial/model benchmarking remains open.

Migration 051 adds five append-only tables for runs, candidates, reviews, publications and cost events. Failed reviews remain stored; current publication requires matching current evidence and the one-hour pilot policy. Both economies share a run/cutoff. GETs do not acquire, call models, queue jobs or publish. Operator imports assert provenance; only the API runner supplies provider response IDs. A model agreement is not proof or independent source corroboration.

**Release work: ** the existing macro coordinator now probes healthy cooled-down datasets after exact known USD/EUR shared-calendar release hints. Latest revisions, rescheduling, knowledge cutoffs, request-start timing and failed-source backoff are tested. Forex Factory hints can advance acquisition; they do not establish official publication time/latest vintage or complete coverage. Authoritative source release/version contracts, external-position evidence and current risk assessment remain gaps. Real USD/EUR scores are withheld, not fabricated. No official collection cycle or existing coverage-label rewrite was required.

**OpenAI: ** dedicated ignored mode 0600 `.env.openai.local`; no key in tracked files, packet, browser/API payloads or logs. One authenticated GET of pinned candidate-model metadata returned 200; no generation request or research evidence was sent. Candidate model `gpt-5.4-mini-2026-03-17` follows fetched official OpenAI documentation, not a completed quality benchmark. Adapter uses strict schemas, separate stateless calls, foreground store=false, no tools or automatic retries, bounded payload/output and dated price checks. Advisory-locked daily UTC/per-run reservations precede network calls; unknown usage keeps the hold. These are application controls, not an account-wide billing cap. Source config remains enabled=false/dailyUsd=0/runUsd=0. Working --plan confirms configured=true/disabled; --run stops before provider I/O. Paid calls and spend events: 0.

**Verification: ** full gate passed 200 Node/109 Python, PostgreSQL/calendar/owner/Positions/macro/news, 21 market/10 news process cases and isolated production build `research-check-build-1z92Ws`. Final source-identity/news-truncation refinements then passed fast gate, targeted ranking PostgreSQL and a separate exact production build in `/private/tmp/currency-ranking-20261015/preview`. Fresh database `research_test_ranking1792096978028` initialized 81 tables/21 active desks/21 members. Working fast gate and API passed. Browser verified ENG/RU, 390 px/1280 px, reasons/weights and working 3000 route without horizontal overflow; locale/viewport restored. A second hidden tab did not honor the viewport capability; responsive acceptance used the original controlled tab, with actual width checked.

**Working preservation: ** all 76 pre-existing public tables retain identical row counts/content digests after migration, first retained research packet and UI/API reads. This includes every old observation, source identity, price, news/calendar record, Position/attachment and saved context. 81 tables total. Working new state: 1 evidence run, 0 candidates, 0 reviews, 0 publications, 0 spend events; 21 active desks. No genuine economic rating or active autonomous agent is claimed. Existing modified/untracked audit/prompt/generated-bytecode work was preserved.

**Recovery: ** pre-change private `2026-10-15T20-37-26.088Z-b9b41903.dump` restored 76 identical tables/valid constraints into `research_restore_1792096954229_a9f4d0dc`. Final `2026-10-15T20-44-39.054Z-be40276e.dump` restored 81 identical tables/valid constraints into `research_restore_1792097101734_88c9bd09`. Working database was never restored over. Copies/manifests/test schemas remain private/retained. Environment secrets are outside database backups.

All 42 source/document/private files touched in this delivery:

| File | Purpose |
|---|---|
| `app/api/macro/rankings/route.ts` | Read-only current ranking API; no acquisition or model request. |
| `app/macro/page.tsx` | Add the ranking link; preserve globe/country navigation. |
| `app/macro/rankings/page.tsx` | Pilot ranking page over the shared reader. |
| `components/CurrencyRankings.tsx` | Score/pending states, fixed weights and missing-check disclosure. |
| `components/EconomyProfile.tsx` | Link existing economy fact profiles to rankings. |
| `data/currency-support-rubric-v1.json` | Freeze support scale, horizon, factors, weights and comparison universe. |
| `data/fundamental-agent-schemas.json` | Strict structured analyst/verifier response schemas. |
| `data/fundamental-ai-config.json` | Pin candidate model/prices; disable generation with zero budgets. |
| `data/fundamental-release-contracts.json` | Exact shared-calendar dataset/currency/title acquisition hints. |
| `database/migrations/051_fundamental_ranking.sql` | Five additive immutable assessment/review/publication/spend tables. |
| `database/schema.sql` | Include 051 for a fresh install. |
| `docs/fundamental-currency-analyzer-plan.md` | Record currency-support priority and connection-only authorization. |
| `docs/fundamental-ranking-method.md` | Explain pilot formula, evidence/review/cost contracts, CLI and open gates. |
| `docs/operations.md` | Migration, zero-budget operation and preservation/recovery boundary. |
| `docs/project-overview.md` | Current checkpoint, confirmed delivery and next source/benchmark work. |
| `docs/prompts/currency-support-analyst-v1.md` | Evidence-only categorical currency-support analyst prompt. |
| `docs/prompts/currency-support-verifier-v1.md` | Independent original-evidence review and abstention prompt. |
| `ingestion/macro_refresh.py` | Advance healthy cooldown after known releases; retain failure backoff. |
| `ingestion/macro_release_watch.py` | Read latest known shared-calendar revisions using request-start timing. |
| `lib/i18n-ru.ts` | Brief ranking, weights, paused-AI and missing-evidence labels. |
| `lib/market/economies.server.ts` | Reusable shared-transaction profile reader and exact source slug. |
| `lib/research/currency-ranking.server.ts` | One-cutoff evidence, retained workflow, current fingerprint and publication gate. |
| `lib/research/currency-ranking.ts` | Exact numeric/citation/hash/review validation and deterministic 0–10 ranking. |
| `lib/research/fundamental-agents.ts` | Separate stateless analyst/verifier requests with host-bound identities. |
| `lib/research/fundamental-ai.ts` | Bounded pinned-model Responses adapter, no tools/retries and zero-budget gate. |
| `lib/research/fundamental-budget.server.ts` | Serialize daily/run reservations; retain unknown-usage holds. |
| `lib/research/release-readiness.ts` | Due/delayed/failed/unknown states without false official freshness. |
| `package.json` | Register explicit fundamental: ranking and fundamental: agents commands. |
| `scripts/check.mjs` | Include release-watch and ranking PostgreSQL acceptance. |
| `scripts/doctor.mjs` | Require the five new tables. |
| `scripts/fundamental-agents.mjs` | Safe plan/metadata connection check and explicitly gated agent runner. |
| `scripts/fundamental-ranking.mjs` | Explicit prepare/candidate/review/publication CLI; no GET writes. |
| `tests/fx-tracker/lifecycle.integration.mjs` | Package release-watch module/data in existing offline worker fixtures. |
| `tests/market/currency-ranking.integration.mjs` | Immutable/idempotent workflow, zero-write reads, withheld publication, truncation and concurrent budget limits. |
| `tests/market/currency-ranking.test.mjs` | Ten score/quote/review/conditional/cutoff/tie/missing-data cases. |
| `tests/market/fundamental-ai.test.mjs` | Seven no-spend, bounded request, failure and separate-context cases using mocked transport. |
| `tests/market/macro-refresh.test.py` | Isolate calendar tables from public data in coordinator fixtures. |
| `tests/market/macro-release.test.py` | Healthy/failure cadence and real PostgreSQL latest-revision/scope/midcheck cases. |
| `docs/fx-tracker-migration.md` | This decision/verification/recovery and complete file ledger. |
| Private `.env.openai.local` | Store the supplied key locally with 0600 permissions and zero-budget settings; ignored by Git. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append delivery facts, open gates and preservation. |
| Vault `log.md` | Append task and complete file-accounting reference. |

Artifacts: `/private/tmp/currency-ranking-20261015/` retains guarded originals, preview/verified sources, failed/final check logs, migration/preservation reports, exclusive mode 0600 working evidence packet, backup/restore logs, mobile/final screenshots and source manifest. Initial secure-input setup received EOF without a key and made no file; the key was then written through input with echo disabled. App/test logs contain no key value. No file deletion/move/rename, raw/rulebook/Position/history rewrite, dependency installation, paid API/source call, scheduler, new commit, push or deployment. Working dev process was restarted without source/cache deletion. Canonical http://localhost:3000 passed hydration, language, clock and method controls; dev-origin protection remains unchanged. Temporary3029preview stops after acceptance. Next: authoritative release/version checks and comparable external inputs, then independently adjudicated review/weight/cost testing before paid activation.


## One-run allowance and current ranking preflight — 2026-10-15

**Owner scope:** at most USD 1 for this one current ranking run after data checks. This supersedes connection-only spending permission for that run; recurring budgets remain zero. No API key/config edit. Current ratings are not delivered: the authoritative-current success branch and contracted external-position series are unfinished. We did not remove those gates to manufacture scores.

**Implemented:** `--preflight UUID [--max-usd USD]` and `--run UUID --max-usd 1`; bounded decimal allowance, immutable run identity, whole-comparison readiness/fingerprint/age checks before the first provider call. Allowance is in-memory only. Reservations retain grant/economy/role under the existing advisory lock. The ledger rejects changed grants, mismatched universes, duplicate role/economy attempts, allowance-free reuse and overspend. Failed attempts cannot be retried silently; unknown usage retains its reserve. Per-run totals include prior UTC days. At most four requests for the pilot; existing no-retry/publication gates remain.

**Actual outcome:** first packet 8fec7e32-f164-48c7-a3b8-99a03219f869 at 21:11 UTC withheld with official-release/calendar/external gaps. The existing free FF worker then succeeded with 111 events,0 schedule revisions,7 results/0 unmatched, removing the calendar gap. Latest packet a912b944-539c-4647-983e-a0885eba1c50 at21:13:18.503UTC/23:13 Warsaw still has `official-release-unverified` and `external-position-gap` for both economies. No analyst/verifier request, model result, rating publication or spend event. One-run allowance remains unused; recurring config enabled=false/dailyUsd=0/runUsd=0.

**Verification:**204 Node tests, fast Python checks, lint/route types/TypeScript passed. PostgreSQL acceptance passed in retained schema `ranking_accept_584a515ea1b5476284ef0c3d64c64f40` of restored database `research_restore_1792097101734_88c9bd09`; synthetic tests never call providers. Includes concurrent duplicate reservation, grant/universe/purpose mismatch, cap exhaustion, unknown hold, no allowance-free reuse and prior-day run spend. Working ranking API200, two unavailable scores, AI disabled. Full build/process suite not repeated for this server CLI/budget increment.

**Preservation:**81 working public tables. Each prepare/preflight changed only `fundamental_assessment_runs` (+1), leaving80 identical. The free calendar refresh changed only `calendar_source_snapshots`8→9, `calendar_snapshot_members`704→815, `calendar_result_source_snapshots`7→8, `calendar_event_results`51→58, `calendar_result_event_links`51→58, plus the two existing health records `calendar_refresh_state`/`calendar_period_refresh_state`. It added0 schedule revisions. All 73 other tables retain their initial digests, including all observations/source identities, news, prices, Positions/attachments and saved contexts. Runs now 3; candidates/reviews/publications/spend events remain 0. Existing bytecode/unrelated edits are preserved.

All14 project/source/document files touched:

| File | Purpose |
|---|---|
| `lib/research/fundamental-run.ts` | Parse bounded one-run commands; derive ephemeral config; check whole-comparison readiness and evidence age/binding. |
| `lib/research/fundamental-ai.ts` | Pass host economy/role to reservation metadata. |
| `lib/research/fundamental-agents.ts` | Identify each analyst/verifier reservation without changing prompts or provider payloads. |
| `lib/research/fundamental-budget.server.ts` | Bind stable allowance/universe/role to a run; reject duplicate or excess requests under the existing lock. |
| `scripts/fundamental-agents.mjs` | Add read-only preflight and explicit one-run execution; report exact readiness before loading a key or starting a comparison. |
| `tests/market/fundamental-run.test.mjs` | Bounded parsing, unchanged defaults, whole-universe gaps and stale/changed evidence. |
| `tests/market/currency-ranking.integration.mjs` | Concurrent one-run reservation, grant/slot/cost guards and UTC-day persistence using isolated synthetic records. |
| `docs/fundamental-ranking-method.md` | Actual attempt, incomplete source contracts, one-run controls, commands and ordered acceptance. |
| `docs/fundamental-currency-analyzer-plan.md` | Record one-run approval and concrete next delivery order. |
| `docs/operations.md` | Explain one-run commands without enabling a recurring budget. |
| `docs/project-overview.md` | Update current checkpoint, observed blockers, preservation and next steps. |
| `docs/fx-tracker-migration.md` | This decision/outcome/verification/file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append unused allowance, actual readiness and implementation order. |
| Vault `log.md` | Append task and complete file accounting. |

Private artifacts in `/private/tmp/ranking-readiness-20261015/`: guarded originals, scoped implementation/test scripts,11 targeted mocked unit results/204-test fast log, retained PostgreSQL logs, both private evidence packets/preflight logs and before/after table digests, free-calendar result and read-only API snapshot. No source-data/config/key/schema/history overwrite, file deletion/move/rename, paid call, dependency installation, persistent worker/scheduler, new commit/push/deployment. No live economic inference was generated. Official-source browser research is linked in the method; it did not import or certify those releases. Next implementation remains official release/version checks and common external evidence, not another paid activation request.


## Standing AI budget of USD 0.25 — 2026-10-15

Owner requested a permanent USD 0.25 budget. Applied enabled=true/dailyUsd=0.25/runUsd=0.25. The existing ledger counts spending/reservations per UTC day and per run; no budget logic, model, price contract or key changed. The prior USD 1 one-run approval remains a separate explicit exception and is not automatic. No model call, data collection, scheduler, schema change or publication occurred. Source-readiness gates still withhold current USD/EUR scores.

Verification: effective CLI plan shows enabled=true and both limits0.25; working ranking API reports AI enabled and keeps both scores withheld. Eleven existing mocked agent/preflight tests passed. No full build/new tests needed for this configuration-only change. Earlier zero-budget records remain historical.

All eight files touched:

| File | Purpose |
|---|---|
| `data/fundamental-ai-config.json` | Enable the owner's standing USD 0.25 daily/per-run limits. |
| `docs/project-overview.md` | Update the current budget/checkpoint. |
| `docs/fundamental-ranking-method.md` | State normal limits and the separate explicit one-run exception. |
| `docs/operations.md` | Update effective operator configuration and UTC counter. |
| `docs/fundamental-currency-analyzer-plan.md` | Record the latest standing-budget authorization. |
| `docs/fx-tracker-migration.md` | Record scope, verification and file purposes. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append the owner's budget change. |
| Vault `log.md` | Append task/file accounting. |

Private originals and check results: `/private/tmp/fundamental-budget-025-20261015/`. Existing unrelated edits, source/history/Positions and local key are preserved. No deletion/move/rename, commit/push/deployment.


## Seven-currency ranking scope — 2026-10-15

**Owner request:** add GBP, NZD, JPY, AUD and CAD. Delivered seven ranking rows, named/currency-linked profiles and common navigation using the existing shared economy/country/source identities. No database migration, acquisition, AI call or score publication. Country desks, separate euro-area identity and future globe-union route remain.

**Method/history:** new `currency-support-v2` changes only rubric version and universe. V1 JSON and all three retained v1 packets are byte/content-identical. Factors/anchors/horizon/weights are unchanged; the hand-worked score still7.1. A new rubric hash requires new review. Critical USD/euro-area selection now checks exact source/series/indicator/frequency and includes payrolls. New currencies use explicit `source-contract-gap` rather than accidentally inheriting EUR requirements or treating annual/FX/averaged rates as ready. The current full-universe publication rule remains; missing factors are not neutral/reweighted.

**Calendar/packet:** all seven currencies participate in the shared latest-known revision query. Known GBP/NZD/JPY/AUD/CAD events each change the fingerprint; future-known revisions do not. Seven profiles are read sequentially within one repeatable-read transaction, avoiding concurrent queries on one PostgreSQL client. Original news revisions stay retained context, not automatic currency-exposure proof. Current source/news/external gates remain open. GBP has Bank Rate but missing native critical statistics; NZD/CAD mostly annual/FX; JPY has failed legacy CPI and a call-rate average; AUD has native RBA series with unverified decision/definitions/release contracts. Details/matrix are in the method.

**Cost:** standing config remains byte-identical, enabled=true/dailyUsd=0.25/runUsd=0.25. Explicit unused USD 1 exception remains. Up to14 analyst/verifier slots for seven economies are still subject to the same budgets/readiness; no assumption that the daily cap funds all requests. No provider call, reservation or scheduler.

**Verification:** full210 Node/109 Python, PostgreSQL/calendar/owner/Positions/macro/news, market/news process cases and isolated production build passed. Retained build:`/var/folders/cj/1p286cr1345806dsxcgdgcx40000gn/T/research-check-build-EcCSvG`; all nine changed source files match the exact built copies. Full gate's ranking case ran before a sequential-read cleanup; final case then passed on the cleanup in schema `ranking_accept_4ad73646680b40168b39dad1cdc5d906` of restored database `research_restore_1792097101734_88c9bd09`, without the earlier single-client concurrency warning. Current source/logic is compiled by the retained production build. No live provider used by checks.

**Working acceptance/preservation:** all81 public table counts/digests exactly match preceding delivery, including all source/observation IDs/values, prices, calendar/news, Positions/attachments, contexts and retained ranking packets. Working research counts:3runs,0candidates,0reviews,0publications,0spend events. All seven APIs/pages return200 and keep prior fact values/periods/units:US19, euro area6, GB8, NZ7, JP13, AU13, CA7 saved series. English/Russian names/links and actual GBP profile/calendar tested; translated NZD missing-check disclosure verified.1280px has no overflow; no viewport override was set. Original English preference restored and deliverable ranking tab retained. Screenshot saved and visually inspected.

All19 project/source/document files touched:

| File | Purpose |
|---|---|
| `data/currency-economies.json` | Shared seven-currency display identity/route registry. |
| `data/currency-support-rubric-v2.json` | New comparison universe/version with unchanged economic scale/weights. |
| `lib/research/currency-ranking.ts` | Select v2; require its exact review binding. |
| `lib/research/currency-source-readiness.ts` | Exact critical source checks; explicit pending contracts for added countries. |
| `lib/research/currency-ranking.server.ts` | Collect seven profiles/calendar currencies at one cutoff; preserve read-only/source gates. |
| `components/CurrencyRankings.tsx` | Use shared names/currencies and brief new readiness messages. |
| `components/EconomyProfile.tsx` | Add navigation across all seven profiles. |
| `app/macro/economies/[economy]/page.tsx` | Allow the five added profile routes. |
| `lib/i18n-ru.ts` | Translate source/definition/identity gaps. |
| `tests/market/currency-source-readiness.test.mjs` | Verify exact seven-currency scope, unchanged rubric economics and conservative source matching. |
| `tests/market/currency-ranking.test.mjs` | Reject old rubric bindings without rewriting them. |
| `tests/market/currency-ranking.integration.mjs` | Seven-identity fixtures, calendar fingerprint/known-time and existing immutable/cost gates. |
| `docs/fundamental-ranking-method.md` | Current universe, stored coverage, actual missing contracts and budget/history limits. |
| `docs/fundamental-currency-analyzer-plan.md` | Record requested seven-currency scope and native source priorities. |
| `docs/project-overview.md` | Current checkpoint, verified outcomes and remaining work. |
| `docs/operations.md` | Routes, version/budget requirements and unchanged collection scope. |
| `docs/fx-tracker-migration.md` | This scope/verification/history/file ledger. |
| Vault `trading/projects/Trading Desk — Terminal Migration.md` | Append scope and preserved shared history. |
| Vault `log.md` | Append task and full file-accounting reference. |

Private originals, source manifests, initial shared-profile inventory, full/final PostgreSQL logs, working table digests/API report and screenshot are retained in `/private/tmp/currency-universe-20261015/`. No new dependency, key/config/schema/source-data/Position/history edit, deletion/move/rename, installed scheduling, commit/push/deployment. Next: native critical data/release contracts for all seven economies, external accounts and current separately reviewed risk evidence. The addition is scope/profile/readiness support; no current real score is claimed.

## Native source intake and release proof — 2026-10-16

Added 40 series/4,876 observations through shared Macro intake. Final totals:243 series/308,619 observations,52 retained checks across 38 series,69 snapshots. Ranking scores remain withheld; no model request/spend. See [source report](fundamental-source-intake-2026-10-16.md) for definitions, limits and next work.

Verified221 Node/150 Python tests, PostgreSQL,21 process checks and isolated production build `research-check-build-2L0uty`. Final formatting removes one extra EOF blank line. All preceding303,743 observations/203 series and ownership links/14 snapshots/three original packets preserved against untouched pre-intake restore. All unrelated tables retain digests. Two new assessment preparations appended, no candidates/reviews/publications/budget events. Final backup `2026-10-16T08-30-13.840Z-ddc05d8a.dump` restored82 tables identically in `research_restore_1792139445450_a2741271`. Live seven-profile/board and four country APIs200; GBP/AUD/JPY browser proof passed. Standing budget remains0.25 USD/day UTC/run; first-run1 USD allowance unused.

All 65 application source/docs/fixture files and two vault files touched in this increment:

| File | Purpose |
|---|---|
| [app/api/macro/[country]/route.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/api/macro/[country]/route.ts) | Preserve published annual CPI and withhold unknown growth bases. |
| [components/CountryMacroDesk.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/CountryMacroDesk.tsx) | Use shared native-value/period formatting. |
| [components/CurrencyRankings.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/CurrencyRankings.tsx) | Show concrete missing-check details. |
| [components/EconomyProfile.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/EconomyProfile.tsx) | Show full units/windows, native status, source dates and check evidence. |
| [data/fundamental-release-contracts.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/data/fundamental-release-contracts.json) | Bind native datasets to supported observed release titles. |
| [database/migrations/052_official_statistics.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/migrations/052_official_statistics.sql) | Add official publishers, indicators and immutable bound release checks. |
| [database/migrations/053_stats_nz.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/migrations/053_stats_nz.sql) | Add NZ source/ratios and replay-safe source/method binding. |
| [database/migrations/054_japan_cpi.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/migrations/054_japan_cpi.sql) | Add Japan source/baskets and checked method binding. |
| [database/migrations/055_abs_statistics.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/migrations/055_abs_statistics.sql) | Add ABS source, explicit liability indicator and checked method binding. |
| [database/schema.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/schema.sql) | Include ordered additive migrations052–055. |
| [docs/fundamental-currency-analyzer-plan.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-currency-analyzer-plan.md) | Record delivered foundation and ordered remaining work. |
| [docs/fundamental-ranking-method.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-ranking-method.md) | Document native statistical bases and unvalidated comparison limits. |
| [docs/fundamental-source-intake-2026-10-16.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-source-intake-2026-10-16.md) | Record source limits, counts, checks and backup proof. |
| [docs/fx-tracker-migration.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fx-tracker-migration.md) | Append this full file/check ledger. |
| [docs/operations.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/operations.md) | Document migrations, scoped acquisition and blocked-run handling. |
| [docs/project-overview.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/project-overview.md) | Update delivered scope, preservation and next work. |
| [ingestion/abs_statistics.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/abs_statistics.py) | Validate current ABS release workbooks, native scales/signs and publisher clocks. |
| [ingestion/japan_cpi.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/japan_cpi.py) | Cross-check national CPI release, e-Stat edition/workbook and official schedule. |
| [ingestion/macro_adapters.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/macro_adapters.py) | Register native providers; bounded POST/binary/encoding responses and retained snapshots. |
| [ingestion/macro_refresh.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/macro_refresh.py) | Source selector, native publication metadata, bound checks and due-release expiry. |
| [ingestion/official_statistics.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/official_statistics.py) | ONS, StatCan and BoC native acquisition/definition checks. |
| [ingestion/stats_nz.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/stats_nz.py) | Resolve Stats NZ releases; parse bounded workbooks and published series. |
| [lib/i18n-ru.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/i18n-ru.ts) | Translate new source/provenance/gap labels. |
| [lib/macro.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/macro.ts) | Carry optional full period end to country cards. |
| [lib/market/economies.server.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/market/economies.server.ts) | Read native provenance and bound checks at the profile cutoff. |
| [lib/market/macro-series.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/market/macro-series.ts) | Recognize explicit native percent/index bases; preserve fractional rates/windows. |
| [lib/research/currency-ranking.server.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/currency-ranking.server.ts) | Describe outstanding comparable external-position checks accurately. |
| [lib/research/currency-source-readiness.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/currency-source-readiness.ts) | Require exact native series and preserve unfinished policy/comparison gaps. |
| [lib/research/fundamental-agents.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/fundamental-agents.ts) | Supply the same lossless evidence to separate analyst/verifier contexts. |
| [lib/research/fundamental-ai.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/fundamental-ai.ts) | Share pure request construction with exact preflight size checks. |
| [lib/research/fundamental-model-input.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/fundamental-model-input.ts) | Lossless aliases/source/edition defaults and exact-hash reconstruction. |
| [lib/research/release-readiness.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/release-readiness.ts) | Verify exact binding, cutoff, expiry and same-period release timing. |
| [scripts/check.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/check.mjs) | Run native-source and country compatibility checks. |
| [scripts/doctor.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/doctor.mjs) | Check required official-release schema. |
| [scripts/fundamental-agents.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/fundamental-agents.mjs) | Report both role input sizes/headroom; block oversize before transport. |
| [scripts/macro-worker.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/macro-worker.mjs) | Expose safe country/economy/source selection. |
| [tests/fx-tracker/lifecycle.integration.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/lifecycle.integration.mjs) | Include native adapter modules in isolated process fixtures. |
| [tests/market/abs-statistics.test.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/abs-statistics.test.py) | Regress native source/release identity, lossless transport or country-unit compatibility. |
| [tests/market/currency-source-readiness.test.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/currency-source-readiness.test.mjs) | Regress native source/release identity, lossless transport or country-unit compatibility. |
| [tests/market/fixtures/abs/5206001_Key_Aggregates.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/abs/5206001_Key_Aggregates.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/abs/530201.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/abs/530201.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/abs/530202.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/abs/530202.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/abs/62020001.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/abs/62020001.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/abs/640101.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/abs/640101.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/abs/640106.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/abs/640106.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/abs/README.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/abs/README.md) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/abs/pages.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/abs/pages.json) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/japan-cpi/README.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/japan-cpi/README.md) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/japan-cpi/am01-1.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/japan-cpi/am01-1.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/japan-cpi/pages.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/japan-cpi/pages.json) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/official-statistics.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/official-statistics.json) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/stats-nz/balance-of-payments-and-international-investment-position-june-2026-quarter.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/stats-nz/balance-of-payments-and-international-investment-position-june-2026-quarter.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/stats-nz/consumers-price-index-june-2026-quarter-infoshare-data.csv](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/stats-nz/consumers-price-index-june-2026-quarter-infoshare-data.csv) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/stats-nz/gross-domestic-product-june-2026-quarter-current-price-income-and-expenditure.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/stats-nz/gross-domestic-product-june-2026-quarter-current-price-income-and-expenditure.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/stats-nz/gross-domestic-product-june-2026-quarter.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/stats-nz/gross-domestic-product-june-2026-quarter.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/stats-nz/household-labour-force-survey-june-2026-quarter.xlsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/stats-nz/household-labour-force-survey-june-2026-quarter.xlsx) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fixtures/stats-nz/pages.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fixtures/stats-nz/pages.json) | Retain public source workbook/CSV or metadata excerpt and fixture provenance. |
| [tests/market/fundamental-ai.test.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fundamental-ai.test.mjs) | Regress native source/release identity, lossless transport or country-unit compatibility. |
| [tests/market/fundamental-model-input.test.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fundamental-model-input.test.mjs) | Regress native source/release identity, lossless transport or country-unit compatibility. |
| [tests/market/japan-cpi.test.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/japan-cpi.test.py) | Regress native source/release identity, lossless transport or country-unit compatibility. |
| [tests/market/macro-native.integration.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/macro-native.integration.mjs) | Exercise actual country Route Handler with native units/windows and zero writes. |
| [tests/market/macro-refresh.test.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/macro-refresh.test.py) | Check source selection and unchanged shared refresh/backoff behavior. |
| [tests/market/macro-series.test.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/macro-series.test.mjs) | Regress native source/release identity, lossless transport or country-unit compatibility. |
| [tests/market/official-statistics.test.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/official-statistics.test.py) | Regress native source/release identity, lossless transport or country-unit compatibility. |
| [tests/market/stats-nz.test.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/stats-nz.test.py) | Regress native source/release identity, lossless transport or country-unit compatibility. |
| [trading/projects/Trading Desk — Terminal Migration.md](</Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md>) | Update project checkpoint and remaining source/review work. |
| [log.md](</Users/vladmuklanovich/Documents/Brain/log.md>) | Append task outcome and link complete file accounting. |

Private artifacts/backups and isolated test schemas/builds are retained under the proof directory named in the source report. These include staged/public source responses, scoped intake results, preserved-row digests, frozen packets, model-size/preflight logs and screenshots. Existing unrelated bytecode changes were preserved. No file deletion/move/rename, raw edit, key/budget/model/rubric rewrite, new dependency, scheduler, commit, push or deployment.


## Dynamic currency-strength clarification — 2026-10-16

Owner clarified the JPY funding/carry example: current fundamental strength, its change over 1–3 years and independently reviewed explanations. Delivered source-history API/viewer and a hard history readiness gate. Dynamic score computation, genuine assessment trajectories and FX attribution remain pending; v2 drafts are inactive. Rubrics, identities, budget and CLI prompt bindings remain unchanged.

Verification:223 Node/150 Python tests, PostgreSQL,21 process checks and production build `research-check-build-Ep1UXT`. Seven live history APIs200. Browser checked 1Y/3Y selection, original source coverage and limitations; ENG/light preference retained. Final API proof:`api-final.json`; full gate:`full-checked.log`; historical schema:`history_accept_` recorded in that log. Source profile/board GETs do not queue collection or models.

An early live audit matched all82 working table digests. Later an existing Daily/macro refresh advanced caches, health and append archives. No acquisition command was issued by this increment and no rollback was attempted. The final repeatable-read preservation check confirms all308,619 prior observations,243 series/ownership links,69 snapshots,52 checks,five assessment runs,126 pinned context versions and preceding market input/bar revisions unchanged. Positions table digests remain unchanged. Budget events/publications remain0. Per-session parallelism was disabled only for the preservation query to avoid the local container shared-memory limit; no data/config cleanup.

Private proofs:`/private/tmp/fundamental-dynamics-20261016/` (`full-checked.log`, `api-final.json`, `preservation.json`, earlier `live-verification.json`, `history-jp.png`, before-images). No schema migration, model call, new prepared run, dependency, scheduler, deletion/move/rename, commit, push or deployment.

All21 application files and two vault files touched:

| File | Purpose |
|---|---|
| [app/api/macro/economies/[economy]/history/route.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/api/macro/economies/[economy]/history/route.ts) | Expose bounded read-only history with strict query validation and honest errors. |
| [app/macro/economies/[economy]/page.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/macro/economies/[economy]/page.tsx) | Add the history viewer to shared economy profiles. |
| [components/CurrencyRankings.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/CurrencyRankings.tsx) | Explain the new historical-context readiness gap. |
| [components/EconomyHistory.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/EconomyHistory.tsx) | Show 1Y/2Y/3Y source coverage and original point values/IDs/times. |
| [data/fundamental-dynamics-contract.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/data/fundamental-dynamics-contract.json) | Record the current-regime index, historical window and attribution requirements; foundation status. |
| [docs/fundamental-currency-analyzer-plan.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-currency-analyzer-plan.md) | Prioritise temporal evidence, relative policy and calibrated scoring. |
| [docs/fundamental-dynamic-strength.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-dynamic-strength.md) | Define dynamic strength, JPY example, historical integrity and pending model work. |
| [docs/fundamental-ranking-method.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-ranking-method.md) | Separate current strength, historical change and FX attribution. |
| [docs/fx-tracker-migration.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fx-tracker-migration.md) | Append complete files, checks, preservation and runtime limits. |
| [docs/operations.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/operations.md) | Document history endpoints, boundaries and inactive prompt drafts. |
| [docs/project-overview.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/project-overview.md) | Record clarified product intent, delivered foundation and remaining work. |
| [docs/prompts/currency-regime-analyst-v2-draft.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/prompts/currency-regime-analyst-v2-draft.md) | Draft inactive historical-regime and conditional-attribution analysis instructions. |
| [docs/prompts/currency-regime-verifier-v2-draft.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/prompts/currency-regime-verifier-v2-draft.md) | Draft inactive independent temporal/causality verification instructions. |
| [lib/i18n-ru.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/i18n-ru.ts) | Translate history, vintage, coverage and readiness labels. |
| [lib/research/currency-ranking.server.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/currency-ranking.server.ts) | Block latest-only assessment packets until historical evidence is bound. |
| [lib/research/economy-history.server.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/economy-history.server.ts) | Read complete, same-cutoff historical vintages and overlapping reporting windows without writes. |
| [lib/research/economy-history.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/economy-history.ts) | Define strict history windows and original observation/time/unit contracts. |
| [scripts/check.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/check.mjs) | Include historical-reader PostgreSQL acceptance in the quality gate. |
| [tests/market/currency-ranking.integration.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/currency-ranking.integration.mjs) | Require historical-context blocking in real frozen packets. |
| [tests/market/economy-history.integration.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/economy-history.integration.mjs) | Check revisions, future timestamps, incomplete/overlapping periods, units and read-only API. |
| [tests/market/economy-history.test.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/economy-history.test.mjs) | Check calendar windows and invalid bounds. |
| [trading/projects/Trading Desk — Terminal Migration.md](</Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md>) | Record owner definition, historical foundation and next work. |
| [log.md](</Users/vladmuklanovich/Documents/Brain/log.md>) | Append task outcome and complete file-accounting link. |

## Monetary scores and cross-pair validation — 2026-10-16

Owner requested a backtest, arbitrary cross-pair comparison, current scores and minimal text. Delivered a **monetary-only pilot**; full fundamental scores remain incomplete. Published AUD7.8, USD6.6, GBP6.3, NZD5.0, EUR4.6, CAD4.0, JPY2.8 at `/macro/rankings`. Source dates and exact IDs remain attached. The profile history viewer is removed; its file and diagnostic API are preserved. Euro area remains a separate economy; country desks are preserved. Future globe selection remains pending.

Fixed formula:common seven-currency medians, rate-level coefficient1.5, six-month-change coefficient0.5, centre5, clip0–10. These are conventions, not fitted predictive weights. The score excludes inflation, expectations, activity, external accounts and risk. Full-ranking gates and published/pinned history retain their earlier meaning. A new monetary publication cannot appear as a complete fundamental rating.

**Experiment:**2023–2025,21unordered pairs,36monthly decisions; three-reference-session primary horizon.540active/756pair-dates; hit50.9%, descriptive95% interval44.5–57.6%; mean signed log spot return−0.102%, interval spans zero. AUD/NZD:30active,56.7%, interval42.3–69.0%. No stable predictive edge established. Policy-only/current-vintage, not as-released or daily-entry trading validation. All pair/horizon/rule/year/lag results retained. The initial two-month run is rejected by its audit; explicit ECB event continuity plus a predecessor and full36-month coverage fixed the data contract. Weights/thresholds were unchanged. [Result](fundamental-pair-backtest-2026-10-16.md).

**Shared data:**six BIS benchmark series,16,535observations. ECB MRO/DFR backfill adds22observations; original events are unchanged. Two euro-area HICP observations were also appended by an existing refresh. Total249source series/325,188observations. Daily missing BIS values remain missing; bounded multi-year requests preserve compilation metadata and snapshots. ECB effective-change events hold until their next published change. Native targets, target midpoint, effective averages and monetary benchmarks remain distinct. No full-release readiness proof was fabricated.

**Agent delivery:**six generation calls cost$0.062965 in total, under the standing$0.25/day UTC/run cap. The separate$1exception was not used. Two analyst attempts failed exact-ID validation. The first raw output predates the retention fix; usage is recorded. A later verifier rejected a misread median; publication remained blocked. Explicit common medians, host arithmetic terms, exact-ID schema enums and low reasoning resolved the review. One monetary publication binds seven accepted candidate/review records. Earlier rejected records remain. Five raw responses are retained; fourteen candidates/reviews include rejected and accepted batches. Repeated `--run` with unchanged current facts reuses the publication with0model calls. No automatic retry, scheduler or provider/model calls from GET.

**Verification:**234Node/154Python tests, isolated PostgreSQL/process checks, lint/types and production build passed. Build:`research-check-build-YOJE8b`. New SQL acceptance covers seven original histories, exact arithmetic, publication, future revisions, failed checks, expiry and immutable rejected outputs. Fixed an isolated fixture transaction so the union source and its economy link commit together. Offline replay verified input/engine hashes and all main summary metrics exactly. Later CLI reuse/report-heading changes passed targeted lint and a real zero-call repeat. Live API200:7monetary rows,0full ratings,7pending full analyses. UI:all7scores, AUD/NZD+2.8 and reciprocal−2.8, preserved JPY profile with no history viewer, original English/theme retained. No overflow observed at the existing1280px viewport.

**Preservation:**the pre-increment backup restores all82public tables identically. Compared original308,629observations,243series/links,114snapshots,52release checks,5prepared runs,135pinned contexts and preceding market archives by IDs/content; unchanged. All owner/Positions table digests unchanged. Final backup restores all83public tables identically; verified restore:`research_restore_1792158510416_dd075462`. No deletion/move/rename, raw-source edit, dependency addition, commit, push or deployment.

Private proofs:`/private/tmp/fundamental-backtest-20261016/` (`full-checked.log`, `runtime-audit.json`, `preservation.json`, `offline-replay.json`, `live-api.json`, model-attempt logs, screenshots). Pre-increment dump:`2026-10-16T09-08-47.076Z-92634244.dump`; verified restore:`research_restore_1792158182624_6beba32a`. Final dump:`2026-10-16T13-47-42.032Z-9b17340e.dump` plus manifest. Restored databases and isolated test schemas are retained.

Next:finish expectation/vintage and remaining full-fundamental source contracts; freeze the complete scoring method; validate against monetary/price controls and unseen forward observations. This delivery does not establish full fundamental readiness or a reliable trading bias.

All35application source/config/document files and two vault files touched:

| File | Purpose |
|---|---|
| [.gitignore](/Users/vladmuklanovich/Desktop/vlad-research-terminal/.gitignore) | Keep large retained research bundles local. |
| [app/macro/economies/[economy]/page.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/macro/economies/[economy]/page.tsx) | Remove the history viewer; preserve source component/API. |
| [components/CurrencyRankings.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/CurrencyRankings.tsx) | Show the monetary pilot; collapse incomplete full-rating checks. |
| [components/MonetaryRankings.tsx](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/MonetaryRankings.tsx) | Compact seven-score table and arbitrary pair comparison. |
| [data/fundamental-dynamics-contract.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/data/fundamental-dynamics-contract.json) | Record backtest-first scope and partial monetary delivery. |
| [data/fundamental-pair-study-v1.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/data/fundamental-pair-study-v1.json) | Freeze universe, score formula, thresholds, horizons, lags and bootstrap. |
| [data/monetary-support-v1.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/data/monetary-support-v1.json) | Version the fixed monetary-only scoring rule and exclusions. |
| [database/migrations/056_bis_policy_history.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/migrations/056_bis_policy_history.sql) | Register separate shared BIS benchmark source/indicator. |
| [database/migrations/057_fundamental_agent_responses.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/migrations/057_fundamental_agent_responses.sql) | Retain raw structured responses before validation; prohibit rewrites. |
| [database/schema.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/schema.sql) | Mirror additive migrations for fresh databases. |
| [ingestion/bis_policy.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/bis_policy.py) | Validate bounded BIS histories, native units/definitions and explicit missing values. |
| [ingestion/macro_adapters.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/macro_adapters.py) | Connect BIS to the existing Macro registry, transport and immutable snapshots. |
| [lib/i18n-ru.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/i18n-ru.ts) | Translate compact score, method and pair controls. |
| [lib/research/currency-ranking.server.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/currency-ranking.server.ts) | Include the monetary board; keep full-rating publications separate. |
| [lib/research/fundamental-ai.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/fundamental-ai.ts) | Allow the reviewed low-reasoning mode within existing token/cost bounds. |
| [lib/research/fundamental-pair-study.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/fundamental-pair-study.mjs) | Pure timing, score, pair-return, matched-control and time-block calculations. |
| [lib/research/monetary-review.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/monetary-review.ts) | Bound schema/citation/coverage checks; require a separate accepted verifier. |
| [lib/research/monetary-support.server.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/monetary-support.server.ts) | Read exact current/6m/12m facts; compute/audit scores and gate publications. |
| [package.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/package.json) | Expose explicit backtest and monetary-review commands. |
| [scripts/check.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/check.mjs) | Include BIS and monetary SQL acceptance. |
| [scripts/fundamental-pair-backtest.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/fundamental-pair-backtest.mjs) | Freeze/export shared inputs; run and retain the experiment. |
| [scripts/monetary-support.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/monetary-support.mjs) | Run bounded separate agents, retain attempts and publish accepted monetary scores; reuse unchanged publication. |
| [tests/market/bis-policy.test.py](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/bis-policy.test.py) | Reject source/unit/date/value errors; retain missing/status provenance. |
| [tests/market/fundamental-pair-study.test.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/fundamental-pair-study.test.mjs) | Check quote orientation, timing, neutral signals, windows and dependence. |
| [tests/market/monetary-review.test.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/monetary-review.test.mjs) | Reject invented IDs, incomplete reviews and shared schema mutations. |
| [tests/market/monetary-support.integration.mjs](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/monetary-support.integration.mjs) | Check source histories, publication, future data, failed freshness and immutable responses. |
| [docs/prompts/monetary-analyst-v1.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/prompts/monetary-analyst-v1.md) | Limit analysis to supplied monetary facts and short conditional claims. |
| [docs/prompts/monetary-verifier-v1.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/prompts/monetary-verifier-v1.md) | Independently review original facts, common-median arithmetic and scope. |
| [docs/fundamental-pair-backtest-2026-10-16.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-pair-backtest-2026-10-16.md) | Report actual results, coverage and validation limits. |
| [docs/fundamental-dynamic-strength.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-dynamic-strength.md) | Replace history viewing with offline validation; state pilot boundaries. |
| [docs/fundamental-currency-analyzer-plan.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-currency-analyzer-plan.md) | Record partial delivery and remaining full-rating requirements. |
| [docs/fundamental-ranking-method.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-ranking-method.md) | Separate monetary scores from full fundamentals. |
| [docs/operations.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/operations.md) | Document collection, preflight, review and experiment commands. |
| [docs/project-overview.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/project-overview.md) | Update current checkpoint, scores, actual costs and remaining work. |
| [docs/fx-tracker-migration.md](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fx-tracker-migration.md) | Record all files, acceptance, failed attempts and preservation. |
| [trading/projects/Trading Desk — Terminal Migration.md](</Users/vladmuklanovich/Documents/Brain/trading/projects/Trading Desk — Terminal Migration.md>) | Record current delivery and limits. |
| [log.md](</Users/vladmuklanovich/Documents/Brain/log.md>) | Append the task record and complete accounting link. |

Generated retained files:

- Each of `reports/fundamental-pairs/2026-10-16-v1/` and `.../2026-10-16-v2/`: `protocol.json`, `inputs.json`, `summary.json`, `skips.json`, `observations.csv`, `sensitivity-observations.csv`, `report.md`, `manifest.json`. V1 also has `audit.json`, marking its incomplete coverage invalid. Large bundles are ignored by Git.
- The two named `backups/*.dump` files and their `.dump.json` manifests. Test/build/restore artifacts remain at the private proof paths above.

## HTF purpose and score legitimacy audit — 2026-10-16

Read-only code/data/source review. Recomputed all7scores independently; no arithmetic discrepancy. Verified current nominal inputs against all7central banks. Coefficients and0–10scale remain uncalibrated pilot conventions. Current calculation uses now/6m/12mobservations, not full1–3year trajectory analysis. AUD/NZD gap currently reflects nominal rates alone. Existing quarterly result54.9%has only12starting dates and wide uncertainty; the three-session primary test does not address the clarified HTF use. No new model call, data acquisition/write, publication, scoring/UI change, schema change or commit. No tests rerun for documentation-only changes. [Findings and primary sources](fundamental-ranking-method.md#htf-purpose-and-method-audit--2026-10-16).

All6files touched:

| File | Purpose |
|---|---|
| `docs/project-overview.md` | Record confirmed HTF purpose and verified scope limits. |
| `docs/fundamental-ranking-method.md` | Explain exact arithmetic, verify nominal inputs and distinguish proposed broader factors. |
| `docs/fundamental-dynamic-strength.md` | Align the intended product with broad macro context. |
| `docs/fx-tracker-migration.md` | Record this audit and file accounting. |
| Vault:`trading/projects/Trading Desk — Terminal Migration.md` | Preserve the owner's clarified purpose. |
| Vault:`log.md` | Append the audit record. |

## Australia labour freshness audit — 2026-10-16

Read-only DB/source check:15October ABS release is stored, ingested about32hours later. The subsequent AUD7.8publication uses only rates and excludes the labour release. No code, score, data, paid call or trade change. No tests rerun for documentation-only edits. Evidence and timestamps:latest section of `docs/fundamental-ranking-method.md`; private proof:`/private/tmp/fundamental-htf-audit-20261016/au-freshness.json`.

Files touched:`docs/project-overview.md` (current gap), `docs/fundamental-ranking-method.md` (source/timestamp audit and future acceptance case), `docs/fx-tracker-migration.md` (accounting), vault `trading/projects/Trading Desk — Terminal Migration.md` (project limitation), vault `log.md` (task record). No file deletion/move/rename or raw edit.


## Macro rankings and pair context cleanup — 2026-10-16

Implemented requested Macro/Daily/instrument cleanup. Rankings follow the calendar and use its section style; the old page redirects. Removed the calculator, scale/method copy, incomplete full-ranking panel, Daily news/Macro Watch/Check data/new-cross spot prices, and instrument retention disclosures. Actual event links, technical inputs, save/export actions and historical URLs remain. New contexts bind reviewed currency scores and expose technical/policy conflicts. Full score readiness stays enforced; native histories are now bound rather than merely available through a separate API.

POI-v3 addresses unverified lifecycle gaps and conflicting source timestamps. Strict closed-bar creation, first-touch FVG retirement and 0.25 ATR H4 remain. Missing weekday coverage cannot assert an untouched level. Conservative exclusions can reduce Screening; UTC/provider-session and source-price quality limits remain. No Position, historical context, source identity, rubric/score value, model, budget, dependency or schema rewrite; no deletion/move/rename, commit/push/deployment.

Verification:full 246 Node / 156 Python, PostgreSQL/process 21 cases and isolated production build passed. The initial new Positions fixture used an invalid category; corrected it to the existing`policy`enum, then the full gate passed. Final UI-only calendar/label/precision changes passed lint/types,8 calendar/locale tests and a repeated isolated production build. Live six-pair checks prove equal Daily/instrument/export policy bindings and a 307 ranking redirect. Desktop 1280px and 390px ENG/RU views have no horizontal overflow; locale/viewport restored. Sources and Positions remain pinned; no model calls, total recorded usage still 6 calls / $0.062965.

Preservation proof retains all 325,188 observations, the original ranking publication, every pre-check context, all saved Positions and owner rows exactly; appended operational versions are allowed. No working source history was rewritten. Score-readiness limits and future HTF work are in the method document. Ordinary calendar refresh outcome is recorded below.

Proofs:`/private/tmp/macro-cleanup-bias-20261016/` — `full-check-final.log`, `build-final.log`, `runtime-before.json`, `live-check.json`, `preserved-before.json`, `preserved-after.json`, `calendar-refresh.log`, `macro-rankings.png`; pre-edit copies/helpers retained there. Final build:`/var/folders/cj/1p286cr1345806dsxcgdgcx40000gn/T/research-check-build-8VNO0l`. No paid requests or automated trade recommendation.

Every changed application/vault file and purpose:

| File | Purpose |
|---|---|
| `Vault:log.md` | Append the task record. |
| `Vault:trading/projects/Trading Desk — Terminal Migration.md` | Update the existing project checkpoint. |
| `app/api/instruments/[instrument]/evidence/route.ts` | Pass the original policy binding to export. |
| `app/api/instruments/[instrument]/route.ts` | Return the original policy binding for retained contexts. |
| `app/instruments/[instrument]/page.tsx` | Simplify instrument view; retain actions/evidence and consistent FX precision. |
| `app/macro/page.tsx` | Render rankings after the calendar. |
| `app/macro/rankings/page.tsx` | Redirect the previous URL without deleting the route. |
| `components/CalendarReasons.tsx` | Allow concise Daily/instrument evidence without repeated status paragraphs. |
| `components/CurrencyPairBias.tsx` | Display retained policy direction, scores and conflict. |
| `components/CurrencyRankings.module.css` | Match section typography, rows and responsive alignment. |
| `components/CurrencyRankings.tsx` | Shared Macro section; remove incomplete full panel. |
| `components/EconomicCalendar.tsx` | Accept initial shared evidence before client polling. |
| `components/EconomyProfile.tsx` | Link profiles to the Macro ranking anchor. |
| `components/FxTracker.tsx` | Remove requested Daily clutter/news; render retained policy context. |
| `components/GlobalMacroCalendar.tsx` | Load saved calendar evidence on the server; avoid anchor shift. |
| `components/InstrumentContext.module.css` | Unify instrument fonts, metrics and responsive grid. |
| `components/MonetaryRankings.tsx` | Keep reviewed scores/source details; remove calculator and copy. |
| `components/PriceLocation.tsx` | Label economic releases as calendar; remove empty-status boilerplate. |
| `components/SectionToolbar.tsx` | Allow a simple section header without empty control rows. |
| `data/price-location.json` | Version detector changes as v3; retain provider-series identity and threshold. |
| `docs/fundamental-ranking-method.md` | Record history binding, scope, remaining gaps and POI limits. |
| `docs/fx-tracker-migration.md` | Record verification and every changed file. |
| `docs/project-overview.md` | Update current placement, context/detector versions and checkpoint. |
| `ingestion/price_location.py` | Quarantine conflicting duplicates; normalize aware clocks and reject subseconds. |
| `lib/i18n-ru.ts` | Translate new scope/bias labels. |
| `lib/market/context-contract.ts` | Add optional retained score/bias fields; version new contexts as v11. |
| `lib/market/context.server.ts` | Bind scores at the common cutoff and include them in fingerprints. |
| `lib/market/currency-bias.ts` | Compute base/quote comparison and technical alignment without a return forecast. |
| `lib/market/evidence.ts` | Export retained score rows and the pair comparison. |
| `lib/market/price-location.ts` | Validate interval geometry and withhold points with unknown lifecycle coverage. |
| `lib/positions/repository.server.ts` | Pin the displayed policy comparison when saving a retained context. |
| `lib/research/currency-ranking.server.ts` | Bind actual historical observations and specific remaining history gaps. |
| `lib/research/currency-ranking.ts` | Allow additive retained history metadata in packets. |
| `lib/research/currency-source-readiness.ts` | Share exact critical-series identities with history selection. |
| `lib/research/economy-history.server.ts` | Select only requested existing series without truncating their windows. |
| `lib/research/monetary-support.server.ts` | Reuse caller transactions, expose a read-only board and reject future freshness checks. |
| `lib/research/ranking-history.ts` | Check minimum native reference history, continuity and unit changes. |
| `tests/market/currency-bias.test.mjs` | Check pair orientation, conflicts, abstention, ties and unsupported assets. |
| `tests/market/economy-history.integration.mjs` | Verify selected/empty series filters and retained observation cutoffs. |
| `tests/market/monetary-support.integration.mjs` | Reject future source-check timestamps in historical reads. |
| `tests/market/price-location.test.mjs` | Check bearish symmetry, missing lifecycle coverage, weekly/clock boundaries. |
| `tests/market/price-location.test.py` | Check conflicting alternatives, UTC conversion and subsecond quarantine. |
| `tests/market/ranking-history.test.mjs` | Check continuity, minimum depth, units and uncontracted policy history. |
| `tests/positions/integration.mjs` | Verify real score publication binding, later publication isolation and pinned saves. |

Calendar outcome:ordinary refresh checked 111 events, appended no event revisions and saved four release results. The current full-rating packet no longer has a calendar-freshness gap; official-release, source/history, external-position and risk-review gates remain. Final live binding/preservation checks passed after this refresh.


## Comparable tools research and proposed roadmap — 2026-10-16

Read-only first-party web research: Financial Source, FindBias, Forex Fundamentals, Macrotome, BearPaws, Macro Terminal, Koyfin, MacroMicro and Macrosynergy; FRED/ALFRED for vintage boundaries. Product features are publisher claims; no subscription, authenticated product test, copied score or independent vendor-performance reproduction. Ordinary ForexFundys/MacroBrainFX fetches failed, so they are only unverified leads. The report links each material finding.

Proposed six stages: reliable source inputs; broader HTF model; separate analysis/verification; HTF usefulness validation; one minimal research workflow; controlled operation/expansion. Corrected the active analyzer plan's obsolete holding-period sentence. Existing historical records remain. No app code/data, ratings, model/budget, dependency, schema, scheduler, provider collection, commit/push or deployment change. No tests run for documentation-only work; checked local links/file accounting and diff whitespace.

Every file touched:

| File | Purpose |
|---|---|
| `docs/research-terminal-comparison-2026-10-16.md` | Source-linked comparison, limits, proposed stages and acceptance criteria. |
| `docs/fundamental-currency-analyzer-plan.md` | Correct current status/HTF scope and link the proposed next stages. |
| `docs/project-overview.md` | Record research outcome and proposal status in primary memory. |
| `docs/fx-tracker-migration.md` | Record scope, verification and file purposes. |
| Vault:`trading/projects/Trading Desk — Terminal Migration.md` | Link the research and proposed priorities from the existing project. |
| Vault:`log.md` | Append the research task record. |

## Reliable source inputs — 2026-10-16

Owner approved starting roadmap stage1 within the current architecture. Extended shared economy facts, source coordinator and ranking readers; added read-only `/api/macro/sources` and `fundamental:sources`. Source/dataset/series/observation/check/snapshot identities, history gaps, publication/known/check clocks, latest-reference lineage and actual score inputs share the existing database. A registered failing series remains identifiable even without a numeric observation. Observation-native units take precedence over mutable current definitions.

Stats NZ CPI reads33 published quarterly annual changes from workbook table1 and cross-checks its latest value/reference against the same release CSV. Header/basket/change-basis/display-format, duplicates, continuity, minimum13-quarter history, file identity/hash, release-clock and latest-edition checks fail closed. Publication/knowledge retain current-edition/local-acquisition clocks, not invented historical availability. Thirty-two periods were added. The first intake copied the current CSV's FINAL flag to earlier periods;32 append-only corrections now leave those historical flags unknown. Only the CSV's latest reference is FINAL. Original records remain. The upgraded history contract triggers one healthy bootstrap through existing cadence/locks; failure backoff remains. Repeat cycle:10 skipped,0 observations.

Live:seven profiles200; source API200/no-store and rejects query parameters; NZ's36-month packet has11 completed quarters and no history gap. AUD labour remains included in the full assessment packet and excluded from the existing policy score; measured first delay114,835.99seconds (~31h54m). Date-only/unknown/invalid clocks return no invented delay. Version counts are not counts of economic revisions; backfill delay is not a measured live SLA. No current checkpoint is claimed to reconstruct historical source health.

Current policy publication `f65e0cb0-028b-49f7-a786-d0c298264cbd` remains reviewed and unchanged. Full ranking still refuses remaining native/release/policy/history/external/risk gaps; calendar and risk review are currently stale. UK public OIS files are a candidate, not an ingested/validated seven-currency expectations feed. No score/formula/UI, Positions, old context, schema/dependency, budget, model, scheduler, commit/push or deployment change. Existing research-document edits were preserved.

Verification:final249 Node/157 Python, PostgreSQL integration,21process cases, lint/types and isolated production build `research-check-build-8UB11Z`. Native cutoff/revision tests exclude future-known/publication/vintage rows; API/CLI reads create no analysis or provider requests. All325,188 previous observations,154 old contexts, original publication and complete owner/Positions contents remain exact. Archive now325,252 observations. Model ledger remains6calls/$0.062965. Before backup:`2026-10-16T15-37-58.479Z-80cbdb13.dump`. Final:`2026-10-16T15-42-43.311Z-10bb3ed8.dump`,83tables restored with identical digests/validated constraints into separate `research_restore_1792165398935_7f1620d2`. No working restore or history deletion. Private proofs:`/private/tmp/reliable-inputs-20261016/` (`live.json`, `live.log`, `preserved-after.json`, `full-check-final.log`, `cpi-final-tests.log`, `nz-noop.log`, `restore.log`).

Stage1 remains open: native Japanese activity/external accounts; remaining publisher editions/policy continuity/guidance; typed comparable external calculations; tested market-expectations access; fresh calendar/risk review; provider OHLC/session identity and the retained NZD H1 anomaly. No gate was cleared by a data count alone.

Every file touched in this increment:

| File | Purpose |
|---|---|
| `ingestion/stats_nz.py` | Same-release CPI history, semantic/continuity checks, latest-only FINAL and versioned history contract. |
| `ingestion/macro_refresh.py` | Recognize an unmet history contract using the existing healthy-bootstrap path. |
| `lib/market/economies.server.ts` | Native observation units and cutoff-safe latest-reference revision/acquisition lineage. |
| `lib/research/source-provenance.ts` | Typed lineage and precision-aware acquisition delays. |
| `lib/research/source-audit.server.ts` | Join required sources, packet coverage, exact policy input IDs and missing-observation failures. |
| `app/api/macro/sources/route.ts` | Read-only uncached backend access; bounded failure response and strict query contract. |
| `scripts/fundamental-sources.mjs` | Read-only operator command; suppress connection details on failure. |
| `package.json` | Register `fundamental:sources`. |
| `tests/market/source-provenance.test.mjs` | Clock precision/refusal, availability versus score use and failing empty series. |
| `tests/market/economies.integration.mjs` | Observation-native units, first acquisition, revision counts and known-time cutoff. |
| `tests/market/currency-ranking.integration.mjs` | Seven-economy diagnostic/API and no analysis writes on GET. |
| `tests/market/stats-nz.test.py` | History semantics, same-edition cross-check, unknown historical flags, continuity and one-off contract upgrade. |
| `tests/market/fixtures/stats-nz/consumers-price-index-june-2026-quarter.xlsx` | Exact official workbook for offline contract tests. |
| `docs/operations.md` | Command/API use, clock/lineage semantics and coordinator behaviour. |
| `docs/fundamental-source-intake-2026-10-16.md` | Delivered data, access research, limits, corrections and verification. |
| `docs/fundamental-currency-analyzer-plan.md` | Record approved stage1 progress and remove the obsolete one-point NZ CPI gap. |
| `docs/project-overview.md` | Current implementation/checkpoint and remaining work. |
| `docs/fx-tracker-migration.md` | This scope/check/preservation/file ledger. |
| Vault:`trading/projects/Trading Desk — Terminal Migration.md` | Update the existing project with the backend increment and next gaps. |
| Vault:`log.md` | Append the implementation record. |

## Typed external input calculations — 2026-10-16

Continued approved source-reliability work within the existing coordinator/store/readers. Added `external-position-v1` to full packets and the existing source-status API. Four economies calculate trailing-four-quarter current account / nominal GDP and quarter-end NIIP / trailing-year GDP. Every input retains observation/series/source IDs, native numeric strings/units, reference/publication/known/vintage clocks and explicit multiplier. Exact integer fractions precede output rounding; CAD SAAR GDP is divided by4 and AUD liabilities are negated only in the derived result. Raw source values are unchanged.

The existing Australian NSA current account cannot be mixed with SA GDP. Added separate official SA series `A3535187L`, original `530204.xlsx`, through the existing ABS external dataset. Intake:38 observations added, two old series unchanged, seven other ABS series skipped, no failures. Total325,290 observations. Old NSA series and native liability sign remain. Native flow adjustments match inside each supported economy; NZ is NSA and the other three SA. No new schema, data owner, dependency, job or UI.

Live GBP/NZD/AUD/CAD results cover July2025–June2026 flows and30June2026 positions. NZ's reconstructed ratios reconcile with its published one-decimal ratios. USD/EUR/JPY return a specific unverified-native-contract refusal. Missing/duplicate quarters, unit/identity/frequency mismatch, mismatched latest references, unknown observation-unit lineage, future knowledge/publication/vintage, publication after local knowledge, nonpositive GDP and unreconciled/unexpected-precision published ratios block output. No interpolation, old-quarter fallback, proxy GDP or neutral score.

Calculations are arithmetic on native current-vintage evidence, not reviewed economic interpretations, policy-score contributions or seven-economy harmonization. The external comparability gate remains for all seven; other release/policy/history/risk/expectations gates remain. No paid/model call, budget/weight/formula, commit/push/deploy or scheduler change. Existing uncommitted work preserved.

Verification:256 Node/157 Python, PostgreSQL,21process checks, lint/types and isolated production build `research-check-build-81gCru`. Integration verifies original calculation IDs/values/units, packet inclusion and fingerprint immunity to a future-known GDP revision. Lossless model transport retains calculations and rejects tampering; input/cost preflights remain unchanged. Four live API results match independent Python Decimal calculations; original policy publication `f65e0cb0-028b-49f7-a786-d0c298264cbd` remains reviewed. All325,252 prior observations,154 old contexts and complete Positions/owner contents are exact. Existing application activity appended one context; it was retained. Model ledger remains6calls/$0.062965.

Before backup:`2026-10-16T16-01-19.124Z-6c8906dc.dump`. Final:`2026-10-16T16-05-55.158Z-e3878ed0.dump`,83public tables restored with identical row/content digests and validated constraints into separate `research_restore_1792166793998_d3a48888`. Working database untouched by restore. An initial verify command used a placeholder filename and stopped at a missing manifest without creating a restore; the actual archive then passed. No file/history deletion. Private proofs:`/private/tmp/external-inputs-20261016/` (`full-check-final.log`, `au-refresh.log`, `live.json`, `independent.json`, `preserved-after.json`, `restore.log`).

Next: native USD/EUR/JPY external inputs, remaining official editions/policy continuity/guidance and expectations access, seven-economy comparison review, current risk evidence and provider-price/session checks. Source acquisition alone does not authorize a score or economic inference.

Every file touched in this increment:

| File | Purpose |
|---|---|
| `ingestion/abs_statistics.py` | Add the separate native SA current-account series to existing intake. |
| `lib/research/external-position.ts` | Versioned contracts, exact arithmetic, temporal/unit/window checks and original-input lineage. |
| `lib/research/currency-ranking.server.ts` | Bind calculations into the common packet/fingerprint; retain specific comparison refusals. |
| `lib/research/currency-ranking.ts` | Add an optional calculation field without changing old retained packets. |
| `lib/research/currency-source-readiness.ts` | Include the new exact native series in required source/history selection. |
| `lib/research/source-audit.server.ts` | Expose the packet's own calculations through the existing read-only API/CLI. |
| `tests/market/external-position.test.mjs` | Check flows/stocks, SAAR/sign transforms, numeric fidelity, refusals and published reconciliation. |
| `tests/market/abs-statistics.test.py` | Verify the new native value/unit and shared-storage/cadence counts. |
| `tests/market/currency-ranking.integration.mjs` | Verify known-then input binding, future revision isolation and diagnostic result states. |
| `tests/market/fundamental-model-input.test.mjs` | Verify lossless calculation transport and tamper detection. |
| `tests/market/fixtures/abs/530204.xlsx` | Exact official workbook for offline definition/storage tests. |
| `tests/market/fixtures/abs/README.md` | Publisher/file attribution, native-series distinction and SHA256. |
| `docs/operations.md` | Existing API field, calculation semantics and scoped collection command. |
| `docs/fundamental-source-intake-2026-10-16.md` | Source-linked definitions, actual ratios, scope, checks and remaining gaps. |
| `docs/project-overview.md` | Current checkpoint and confirmed next gaps. |
| `docs/fx-tracker-migration.md` | This scope/check/preservation/file ledger. |
| Vault:`trading/projects/Trading Desk — Terminal Migration.md` | Record delivered backend arithmetic and limits in the existing project. |
| Vault:`log.md` | Append the implementation record. |

## Native USD, EA21 and JPY inputs — 2026-10-17

Continued approved stage1 within shared Macro acquisition/storage/readers. Added9 native series/427 observations: USD117, EA21116, JPY194. Total325,717 observations/259 series and ownership links/83 public tables. Migration058 registers only the official ESRI source. Dataset-scoped plans/collection reuse existing locks, freshness, backoff and storage. No parallel data store, new UI, dependency or scheduler.

USD uses BEA/FRED native GDP billion-unit SAAR conversion1000/4, quarterly CA and quarter-end NIIP. FRED metadata/date labels are checked; update time is not a certified BEA publication instant. Japan uses linked original nominal GDP, native monthly NSA CA and quarterly net assets. Explicit multipliers1000/100/1000 preserve raw numbers. Twelve monthly flows end at the GDP/NIIP quarter; later July/August observations stay saved and named in source coverage. Japanese publication instants remain null and history is locally acquired current-vintage data.

Euro area stays the separate fixed-EA21 identity `3a42fefa-17b0-43d4-aabe-2d9f28695007`; country desks remain. Union CA uses `bop_eu6_q`, NIIP `bop_iip6_q`, S1/S1 and EXT_EA21. GDP/CA reach2026Q2, actual NIIP endsQ1. Empty Q2 categories do not become observations. The calculation refuses different latest quarters, without EA20 substitution, zero fill or Q1 fallback. [Source identities/results/limits](fundamental-source-intake-2026-10-16.md#native-usd-ea21-and-jpy-inputs--2026-10-17).

Six economies now calculate. All exact observation IDs, values, units, periods and cutoff bindings pass live API checks. Independent Python Decimal reconstruction matches all six, including USD -2.966060% CA/GDP and -70.552780% NIIP/GDP; JPY5.264671%/82.698478%. The original GBP/NZD/AUD/CAD results are unchanged. These are native arithmetic inputs, not reviewed claims, scores or evidence of predictive edge. Full external/release/policy/expectations/risk gates remain.

The policy board was already pending at baseline because source checks aged. Original monetary publication `f65e0cb0-028b-49f7-a786-d0c298264cbd` is exact and retained; no reapproval/publication or model request occurred. Previous6 model calls still total$0.062965. All325,290 old observations,165 original contexts and complete Positions/owner rows are exact. Normal application activity appended8 contexts. No commit/push/deploy or file/history deletion. Earlier unrelated changes remain.

Verification:259 Node/167 Python, PostgreSQL contracts,21 process checks, lint/types and isolated production build `research-check-build-D5euDM`. Migration058 replayed twice on the isolated restore. New Japan storage test ingests194 native observations and then skips unchanged data without refetching. Seven live profiles, shared source API, six independent calculations and retained-row hashes pass. Final formatting only removes a trailing blank line. A private helper initially shadowed Python's math module and reapplied a source patch; corrected before working intake, then math contracts and independent live arithmetic passed.

Before backup:`2026-10-17T09-17-22.053Z-2c97a23d.dump`. Final:`2026-10-17T09-19-09.550Z-5ac29cc4.dump`;83 public tables restore with identical row/content digests and validated constraints into `research_restore_1792228788323_7af118a1`. Recovery did not target the working database. Private proofs:`/private/tmp/external-core-20261017/`: `intake.log`, `full-check.log`, `live.json`, `independent.json`, `preserved-after.json`, `state.json`, backup/restore logs.

Next: remaining publisher-edition/policy/guidance checks, native Japanese activity/labour, comparable external definitions and expectations access; then current risk evidence and a separately reviewed full assessment. EUR waits for matching NIIP data. No data count clears these gates.

Every file touched in this increment:

| File | Purpose |
|---|---|
| `ingestion/economy_definitions.py` | Pin USD GDP/CA/NIIP metadata and fixed-EA21 union dimensions. |
| `ingestion/macro_adapters.py` | Register/dispatch Japan external data and verify FRED metadata/reference labels. |
| `ingestion/japan_external.py` | Resolve original ESRI GDP and native BoJ monthly CA/quarterly NIIP, preserving scale and clocks. |
| `ingestion/macro_refresh.py` | Select one registered dataset through existing coordination; reject incompatible scopes before writes. |
| `database/migrations/058_japan_external.sql` | Idempotently register the official ESRI source; reuse all existing tables. |
| `database/schema.sql` | Include migration058 in fresh initialization. |
| `scripts/macro-worker.mjs` | Accept bounded --dataset scope in the existing command. |
| `lib/research/currency-source-readiness.ts` | Bind nine exact native series into common assessment/history selection. |
| `lib/research/external-position.ts` | Add USD/EA21/JPY contracts, explicit scales, monthly annual window and source coverage. |
| `tests/market/external-position.test.mjs` | Check USD scaling, JPY monthly alignment/gaps and EA21 quarter/composition refusals. |
| `tests/market/currency-source-readiness.test.mjs` | Update expected USD native source coverage. |
| `tests/market/economy-sources.test.py` | Update source/union registry counts. |
| `tests/market/macro-refresh.test.py` | Verify read-only dataset planning and pre-write scope rejection. |
| `tests/market/japan-external.test.py` | Offline native definition/file refusals and isolated shared intake/idempotence/clock checks. |
| `tests/market/external-core.test.py` | Offline FRED metadata/scale/date and EA21 sector/counterparty/composition checks. |
| `scripts/check.mjs` | Run the two native-input suites in the existing quality gate. |
| `tests/market/fixtures/japan-external/gaku-mg2622.csv` | Original official GDP table for offline parsing. |
| `tests/market/fixtures/japan-external/qiip_q_en.zip` | Original official quarterly NIIP archive. |
| `tests/market/fixtures/japan-external/bp_m_en.zip` | Derived monthly header/NSA target/SA neighbour fixture; not the full original archive. |
| `tests/market/fixtures/japan-external/pages.json` | Bounded original index/file links, including the rejected nearby table. |
| `tests/market/fixtures/japan-external/README.md` | Attribute sources and distinguish original files from excerpts. |
| `tests/market/fixtures/external-core/ea21-gdp.json` | Official EA21 nominal original quarterly GDP response. |
| `tests/market/fixtures/external-core/ea21-account.json` | Official union-only current-account response. |
| `tests/market/fixtures/external-core/ea21-position.json` | Official NIIP response with the latest numeric-quarter lag. |
| `tests/market/fixtures/external-core/fred-GDP.json` | Official GDP metadata contract. |
| `tests/market/fixtures/external-core/fred-IEABC.json` | Official current-account metadata contract. |
| `tests/market/fixtures/external-core/fred-IIPUSNETIQ.json` | Official NIIP metadata contract. |
| `tests/market/fixtures/external-core/fred-obs-GDP.json` | Official GDP dates/native values. |
| `tests/market/fixtures/external-core/fred-obs-IEABC.json` | Official current-account dates/native values. |
| `tests/market/fixtures/external-core/fred-obs-IIPUSNETIQ.json` | Official NIIP dates/native values. |
| `tests/market/fixtures/external-core/README.md` | Attribute native responses and state credential/definition limits. |
| `docs/operations.md` | Document dataset scoping, native transforms, coverage and clock limits. |
| `docs/fundamental-source-intake-2026-10-16.md` | Record actual intake/results, original sources and remaining gates. |
| `docs/fundamental-currency-analyzer-plan.md` | Update current withheld status and remaining source work. |
| `docs/project-overview.md` | Update primary memory and current checkpoint. |
| `docs/fx-tracker-migration.md` | Record scope, verification, preservation, recovery and this file list. |
| `Vault: trading/projects/Trading Desk — Terminal Migration.md` | Update the existing project with delivered native inputs and remaining gaps. |
| `Vault: log.md` | Append this implementation record. |

## Rating visibility audit — 2026-10-17

Read-only working-state diagnosis at09:34UTC. All monetary source gates pass. Retained publication `f65e0cb0-028b-49f7-a786-d0c298264cbd` is19.93hours old, below its24h limit; method matches. Six currencies select17April/17October historical observations instead of16April/16October when rolling references advance one day. Values, rate changes and all seven scores remain unchanged; EUR evidence itself is unchanged. Semantic deep comparison excludes JSON key-order artefacts. The exact packet fingerprint differs, withholding every board row. The UI collapses every pending cause to `Review required`; no automatic review worker is installed. This diagnosis supersedes the earlier assumption that source-check age explained the current empty board. Future publication expiry remains a separate gate.

No fix, source collection, model request or publication was performed during this diagnostic question. Broader external inputs remain arithmetic evidence, outside the rates-only method. Required follow-up: explicit pending reasons and a reviewed renewal/equivalence policy that preserves exact old evidence and never silently labels an old assessment current. No gate relaxation is approved by this finding. Proof:`/private/tmp/monetary-status-20261017/check.json`.

Files touched: `docs/project-overview.md` corrects current status and records the finding; `docs/fx-tracker-migration.md` records evidence and unresolved follow-up; vault `log.md` appends the diagnostic query. No runtime file changed.

## Macro section order — 2026-10-17

Owner requested globe → economic calendar → currency strength → news. Moved the existing news component after rankings in `app/macro/page.tsx`. No label/style/data/review-policy change. ESLint, TypeScript and live200 HTML section-order checks passed. No new test file for this reversible composition change.

Files: `app/macro/page.tsx` reorders sections; `docs/project-overview.md` records current layout; `docs/fx-tracker-migration.md` records scope/checks; vault `log.md` appends the task.

## Rating calculation and review lifecycle — 2026-10-17

Fixed the user-reported empty Rates only table. The old reader required an exact24h reviewed publication to return any rows. Rolling six/twelve-month dates selected new observation IDs despite identical values, so the full fingerprint changed and seven valid arithmetic rows disappeared. The UI hid the reason behind Review required. The earlier source-age explanation was incorrect for the diagnosed cutoff; source gates passed and the publication was under24h old.

Current checked-source arithmetic and interpretation now have separate lifecycles. The board returns `reviewed`, `calculated` or `pending`; the first two always use the current selected observations, not old published rows. Only genuine source/history failures block numerical output. Missing/changed/expired model review is recorded independently with original publication/time. Exact fingerprint, method, source health and24h approval lifetime remain mandatory for interpretation. No semantic-equivalence shortcut, old-ID relabelling or expiry extension. No formula, coefficient, rounding, freshness threshold, provider or schema change.

Currency-pair-policy-v2 carries current base/quote numbers, raw-score gap and actual evidence IDs even without review. That state has no policy Long/Short/Neutral or publication ID; UI shows Rate scores. Exact reviewed input restores the existing conditional policy comparison. Technical rules are unchanged. Context-v12 retains the distinction in Daily/instrument/Position captures; older contexts and Positions remain immutable. Full-fundamental ratings and external-data comparability gates remain separate and unrelaxed.

Before any paid work, live Macro rendered7 calculated rows, all source observation bindings matched the packet, and an independent Decimal calculation reproduced all scores/change columns using the host's half-toward-positive-infinity rounding. The current explicit two-context review then passed: publication `2a36a362-b0b6-4cbb-90dc-22bfec3830fc`, run `cdeb4a83-cb6f-4980-887a-a8b76c6072e2`,17October09:41:22UTC. Two calls cost$0.021078 under the standing$0.25 UTC-day/run caps. Total retained usage8calls/$0.084043. Original publication `f65e0cb0-028b-49f7-a786-d0c298264cbd` stays exact. No automatic paid call, retry, scheduler or price/config/prompt change was added. GET remains read-only.

Current scores remain AUD7.8, USD6.6, GBP6.3, NZD5.0, EUR4.6, CAD4.0, JPY2.8. They use rates and their relative change only. New activity/external evidence is not silently included. Current-vintage history is not a point-in-time forecast validation. Source references/collection checks do not certify every central-bank latest-release contract. Existing source refresh still supplies due checks; provider unavailability remains a real block.

Verification:260 Node/167 Python, isolated PostgreSQL,21 tracker process cases, lint/types and isolated production build `research-check-build-Cb6DIC`. Regressions cover absent review, expiry, rolling IDs with equal values, actual changed rates/peer scores, future-known evidence, stale/failed sources, zero-write reads, current numeric pair binding and immutable publication/raw agent output. Live ENG/RU Macro renders7 rows; source/ranking APIs, current shared context and AUD/NZD instrument agree. Before approval, numeric-only pairs had no inferred direction; afterward reviewed pair context was restored. No repeated full gate was needed after documentation-only edits.

All325,717 preceding observations,173 original contexts, original publication and complete Positions/owner rows retain their hashes. Normal page use may append current contexts; no prior capture changed. Pre-change backup:`2026-10-17T09-38-06.036Z-e4a0e44e.dump`. Final:`2026-10-17T09-42-00.893Z-9587f97a.dump`;83 public tables restore identically with validated constraints into `research_restore_1792230160480_a5812781`. Restore did not touch the working database. No deletion/move/rename, commit/push/deployment or dependency change. Existing unrelated changes remain.

Private proofs:`/private/tmp/monetary-renewal-20261017/`: `full-check.log`, calculated `live.json`, `independent.json`, `review-plan.log`, `review-run.log`, `reviewed-live.json`, `preserved-after.json`, backup/restore logs. The first private Decimal check used a different negative-half rounding convention; corrected to match the unchanged host convention before recording a pass.

Every file touched:

| File | Purpose |
|---|---|
| `lib/research/monetary-support.server.ts` | Separate checked live arithmetic from exact-input interpretation review; retain prior review metadata. |
| `components/MonetaryRankings.tsx` | Render calculated or reviewed numbers; group genuine source failures by reason/currency. |
| `lib/market/currency-bias.ts` | Version2 numeric pair comparisons without unreviewed direction/publication binding. |
| `components/CurrencyPairBias.tsx` | Show numeric Rate scores separately from reviewed Policy bias; no invented Neutral. |
| `lib/research/source-audit.server.ts` | Expose separate review status alongside actual current score inputs. |
| `lib/market/context-contract.ts` | Version12 retained context semantics; old captures remain unchanged. |
| `lib/i18n-ru.ts` | Translate numeric comparison and specific source failure labels. |
| `tests/market/currency-bias.test.mjs` | Verify live numeric gap/evidence with absent policy approval. |
| `tests/market/source-provenance.test.mjs` | Verify source-audit score/review separation and exact current inputs. |
| `tests/market/monetary-support.integration.mjs` | Regress missing/expired review, next-day IDs, real changes, read-only behavior, stale sources and immutable history. |
| `tests/positions/integration.mjs` | Check the new context version while preserving retained replay/Positions coverage. |
| `docs/project-overview.md` | Update primary current state and verified checkpoint. |
| `docs/operations.md` | Document states, explicit review command, source gates and cost controls. |
| `docs/fundamental-ranking-method.md` | Separate deterministic score availability from inference approval. |
| `docs/fundamental-currency-analyzer-plan.md` | Record repaired availability and remaining full-factor work. |
| `docs/fx-tracker-migration.md` | Record this implementation, evidence, recovery and file list. |
| `Vault: trading/projects/Trading Desk — Terminal Migration.md` | Update the existing project with the completed lifecycle fix and limits. |
| `Vault: log.md` | Append the task record. |

## Collapsed Macro sections — 2026-10-17

Calendar, currency rankings and world news now start closed in native details/summary wrappers. Existing heading typography, order and IDs remain. Clicking a heading or using the keyboard toggles only that section. No stored expansion preference or anchor auto-open. Embedded toolbars omit duplicate headings; filters, refresh controls, retained data and existing polling remain. Daily's calendar is unchanged. No backend/model/source change.

Verified lint, TypeScript, whitespace, live reload at `/macro#currency-rankings` (all3 closed), independent expansion/collapse, all7 rating rows, calendar controls/news content and Enter-to-collapse. No new test suite for this reversible UI change. Screenshot:`/private/tmp/macro-collapse-20261017/macro-collapsed.png`.

Files/purposes:

| File | Purpose |
|---|---|
| `app/macro/page.tsx` | Wrap the three existing sections; preserve globe/order/anchors. |
| `components/MacroSection.tsx` | Shared native, initially closed section heading/control. |
| `components/MacroSection.module.css` | Match existing toolbar typography, focus and compact disclosure indicators. |
| `components/GlobalMacroCalendar.tsx` | Reuse existing embedded calendar header mode. |
| `components/CurrencyRankings.tsx` | Embedded toolbar and single outer anchor ID. |
| `components/GlobalRiskTape.tsx` | Embedded toolbar without duplicate news heading. |
| `docs/project-overview.md` | Current UI checkpoint. |
| `docs/fx-tracker-migration.md` | This scope/check/file ledger. |
| Vault:`log.md` | Task record. |

## Navigation and page layout cleanup — 2026-10-17

Header/footer order is now Daily → Macro → Positions → Research → About. Removed the requested five main-page numbers/kickers and the decorative numbered globe kicker. PageHeader's number is optional; meaningful article/status/country metadata remains available. Main titles, useful descriptions, routes and page contents remain.

Positions listing width now matches the common80rem shell; its header divider spans that width. Editor/detail widths and owner access remain. Daily's existing Refresh Data control shares the5D strength toolbar instead of occupying a separate row. Existing callback, job state and disabled rules remain. Its calendar reuses Macro disclosure heading/body classes,3rem separation, typography and indicator; Daily's stored expansion preference is preserved. Macro's three default-closed sections remain.

Verified changed-file ESLint, TypeScript, whitespace and8 existing calendar/locale tests. Live browser checked all five main pages, header/footer order, removed labels, Positions listing/divider width, strength/refresh alignment, calendar title/spacing and retained collapsed Macro sections. No refresh button was pressed. No source/model integration, scoring rule, schema or persistence-code change; no new test suite. No deletion/move/rename, commit/push or deployment. Prior unrelated changes preserved. Proofs:`/private/tmp/layout-cleanup-20261017/`: lint/type/test logs, `daily.png`, `positions.png`.

Files/purposes:

| File | Purpose |
|---|---|
| `components/Navbar.tsx` | Apply the requested main navigation order. |
| `components/Footer.tsx` | Match the same link order in the footer. |
| `components/PageHeader.tsx` | Allow an omitted number and remove its unused heading gap; preserve supplied factual metadata. |
| `app/daily/page.tsx` | Remove the02 / DAILY kicker. |
| `app/macro/page.tsx` | Remove the04 page number; preserve collapsed sections/order. |
| `app/positions/page.tsx` | Remove03/INSTRUMENT DASHBOARDS and place the divider across the page header. |
| `app/research/page.tsx` | Remove01/RESEARCH ARCHIVE. |
| `app/about/page.tsx` | Remove05/CV · DATA · MARKETS. |
| `components/MacroGlobe.tsx` | Remove the remaining decorative01/map caption. |
| `app/globals.css` | Align the cleaned Daily title without an empty kicker gap. |
| `components/Positions.module.css` | Use the shared80rem listing width and full header divider. |
| `components/FxTracker.tsx` | Move the existing refresh control beside strength; reuse Macro calendar heading/body classes. |
| `components/FxTracker.module.css` | Align the strength/control row and retain wrapping. |
| `docs/project-overview.md` | Record current layout and verification. |
| `docs/fx-tracker-migration.md` | Record this scope/check/file ledger. |
| `Vault: log.md` | Append the task record. |

## Macro filter-row controls — 2026-10-17

Calendar and news refresh actions now occupy the existing filter rows. SectionToolbar supports control-row actions and omits headers with no title/action, removing empty rows/dividers and their extra top gap. It retains focus, disabled/cooldown state, wrapping and current handlers.

Removed the standalone `ALL` currency option; `ALL CURRENCIES` remains the catch-all, including saved all-currency events. Removed the calendar's Forex Factory/Warsaw/archive caption and the ranking's Rates only caption. These are presentation changes; stored source/time/score definitions remain. Shared calendar views inherit the same controls. Existing event/source warnings and necessary section/row dividers remain.

Verified ESLint, TypeScript, whitespace and8 existing calendar/locale tests. Live Macro checked initial collapsed panels, calendar dropdown without standalone ALL, inline refresh buttons, absent caption/archive link, all7 ranking rows without Rates only and no empty toolbar dividers. No refresh button was pressed. No source/model integration, scoring, schema or persistence-code change. No new tests, deletion/move/rename, commit/push or deployment. Proofs:`/private/tmp/macro-controls-20261017/`: lint/type/test logs, `calendar.png`, `news.png`.

Files/purposes:

| File | Purpose |
|---|---|
| `components/SectionToolbar.tsx` | Inline control-row actions; omit empty headers. |
| `components/SectionToolbar.module.css` | Align actions, preserve disabled/focus/wrap behavior and remove empty-header spacing. |
| `components/EconomicCalendar.tsx` | Move refresh beside filters; remove standalone ALL and source/archive caption. |
| `components/GlobalRiskTape.tsx` | Move news refresh beside period/view filters. |
| `components/CurrencyRankings.tsx` | Remove Rates only caption and its empty toolbar line. |
| `docs/project-overview.md` | Current UI checkpoint. |
| `docs/fx-tracker-migration.md` | This scope/check/file ledger. |
| Vault:`log.md` | Task record. |

## Macro labels and loading speed — 2026-10-17

Removed calendar per-event status badges (Schedule only/Upcoming/Reported/Not reported) and their empty grid column. Schedule, source values and archive links remain. Shared calendar views inherit the presentation change; result contracts/storage remain intact.

Removed globe Full coverage/Gaps/metrics overlay and country coverage numbers/statuses. Label/tooltip accessors supply names only. Registered desks now share a neutral fill plus hover state; country IDs/routes and registry remain. No arbitrary LIVE label replaces missing coverage. The coverage dashboard and country readers retain their existing data/rules.

The main bottleneck was `getCoverageDashboard`:1098ms in a direct read, including all-country macro/price work used only for globe coverage. Macro no longer needs it. Its synchronous shell renders the heading/globe and closed section headers immediately; three Suspense boundaries stream calendar, rankings and news independently through the same uncached readers. A failed ranking read has an explicit unavailable state; failed news initialization falls back to its existing client reader. No gate extension, cached stale assessment or provider/model generation. Disabled the globe's1.2s intro and obsolete post-intro camera timer; initial camera callback remains.

Local development measurements with the same running server (not end-to-end globe/asset-load timings):

| Measurement | Before | After |
|---|---:|---:|
| Warm TTFB |952–979ms; median965.5ms|36–46ms; median41ms|
| Warm full HTML response |956–984ms; median970ms|47–59ms; median56ms|
| First measured request |1409ms full response|231ms full response|

Before uses the last2 of3 requests; after uses the last3 of4, excluding the first warm-up in each. Responses all200. Payload remains about394KB; this change removes server blocking, not the existing WebGL asset cost. No claim of a40ms complete browser/globe load.

Verification:changed-file ESLint, TypeScript, whitespace,8 calendar/locale tests and isolated production build `macro-speed-build-iCt38D`. A separate production server used a local fake PostgreSQL listener that deliberately never answered:with a5s connection timeout, Macro returned its shell/globe/all section headings in273ms and completed in5231ms with explicit unavailable ratings. Real DB configuration was overridden only for that child; its server/listener were stopped. Working DB was not used by the outage fixture. Live browser verified initial closed panels, globe without coverage overlay and an event row without the former status badge. Routing callbacks/IDs were preserved. No refresh button, paid call, source/score/schema/persistence change, deletion/move/rename, commit/push or deployment.

Proofs:`/private/tmp/macro-speed-20261017/`: `before.json`, `after.json`, `outage.json`, lint/type/test/build logs and `calendar.png`. Performance numbers are local samples, not a production SLA.

Files/purposes:

| File | Purpose |
|---|---|
| `app/macro/page.tsx` | Remove coverage dependency; stream independent panels and isolate unavailable initial reads. |
| `components/MacroGlobe.tsx` | Names-only labels/tooltips, neutral desk styling, no coverage overlay or intro delay. |
| `components/EconomicCalendar.tsx` | Remove per-event status badges; preserve schedule/results. |
| `components/EconomicCalendar.module.css` | Remove the unused status column/styles and widen the event area. |
| `docs/project-overview.md` | Update current globe semantics, implementation and measured checkpoint. |
| `docs/fx-tracker-migration.md` | This scope/check/performance/file ledger. |
| Vault:`log.md` | Task record. |


## Globe animation restored — 2026-10-17

Restored `animateIn` and the initial camera view after the1.2s intro. Macro keeps independent panel streaming and no blocking all-country coverage read. ESLint, TypeScript and diff checks passed. Visual timing was not rechecked.

Files:
- `components/MacroGlobe.tsx`:restore intro and camera reset.
- `docs/project-overview.md`:record current behaviour.
- `docs/fx-tracker-migration.md`:record change and checks.
- `/Users/vladmuklanovich/Documents/Brain/log.md`:task record.


## Ranking historical-data audit — 2026-10-17

Inventoried saved inputs in a repeatable-read read-only transaction. Six BIS histories begin October2016; ECB deposit-rate events begin April2011. Six same-date non-USD FX legs provide21 pairs over2006–16September2026; the retained study ends June2026.129 economy-linked macro series exist with unequal coverage. Missing historical publication/vintage/expectations proof prevents a strict as-released full-rating test. Two real rating publications date16–17October2026.

Offline replay exactly reproduced both43680-row CSVs and full summaries. Independent Python checked87360 forward/signed returns and score-rule arithmetic/reference cutoffs. Engine/config/input hashes and current method match; exporter hash changed, so it was not rerun. Month/quarter score direction for2023–2025:51.9%/54.9%; descriptive intervals include50%. Larger gaps look better but remain exploratory, with only12 primary quarter dates. No stable predictive edge or causal explanation is established.

[Coverage, pair results and next test](fundamental-pair-backtest-2026-10-16.md#historical-data-audit-and-htf-results--2026-10-17). Retained machine proof includes inventory, replay hashes, pair/bucket metrics and independent checks. Private scripts:`/private/tmp/currency-ranking-audit-20261017/`. No runtime/schema/score/provider/model/publication change.

Files:
- `docs/fundamental-pair-backtest-2026-10-16.md`:append current inventory, HTF results, limits and next validation.
- `reports/fundamental-pairs/history-audit-2026-10-17.json`:retain machine-readable evidence.
- `docs/project-overview.md`:current audit checkpoint.
- `docs/fx-tracker-migration.md`:change/check/file record.
- `/Users/vladmuklanovich/Documents/Brain/log.md`:task record.


## HTF monetary-ranking study — 2026-10-17

Added an offline extension on the retained shared Macro input packet; no second operational store, source refresh, model, publication, database or live-score change. Existing score/helper remains. Explicit freeze/run commands pin current method, input and code before results. One-/three-/six-month windows do not overlap within each horizon. Pair gap change equals the difference of individual score changes; individual currencies are evaluated against the other six. Matched non-neutral rate/momentum controls, neutral coverage, all pairs/currencies/years and1-day lag sensitivity are retained. No parameter fit.

Primary2023–2025 pair-level direction51.9/54.9/54.3%; pair-gap change54.6/55.5/63.5%. Earlier2018–2022 six-month gap change50%. The primary six-month sample has only6 dates, so its interval is withheld. Main1/3-month hit intervals include50%; improvements over controls are uncertain and lag-sensitive. All1703 main/1707 sensitivity active level directions equal the higher-rate control. No stable edge, causal explanation, full fundamental-score validation or forward results claimed. [Complete report](fundamental-pair-backtest-2026-10-16.md#level-change-and-pair-gap-test--2026-10-17).

Verification:204 market Node tests, including9 new HTF tests; targeted lint/types/diff checks; drift/overwrite guards; independent Python16128-row/192-packet check of original IDs, arithmetic, time selection, outcomes, controls, point summaries and old monthly/quarterly parity. Bootstrap uncertainty has regression checks, not independent Python replication. No UI/build/DB gate was needed for this offline-only change.

The first run counted an unchanged CAD/EUR reference as+2.176e−14% due to leg-log subtraction. Retainedv1/audit.json rejects it. Acceptedv2 uses direct cross ratios and1e−10 percentage-point numerical-zero tolerance, with a regression test. Economic thresholds/weights remain. Private guard proof:`/private/tmp/fundamental-htf-20261017/guards.json`. Original study/source data and unrelated dirty changes remain.

Source/document files:
- `data/fundamental-htf-study-v1.json`:fixed feature, window, threshold, control and uncertainty rules.
- `lib/research/fundamental-htf-study.mjs`:isolated study/summary engine reusing the existing score function.
- `scripts/fundamental-htf-backtest.mjs`:freeze/run, hashes, coverage gates and append-only artifacts.
- `scripts/fundamental-htf-verify.py`:independent offline arithmetic/provenance verifier.
- `tests/market/fundamental-htf-study.test.mjs`:forward exclusion, missing data, true6-month exits, baskets, clusters, controls and zero-return regressions. Discovered by the existing check runner.
- `package.json`:add `fundamental:htf`.
- `docs/fundamental-pair-backtest-2026-10-16.md`:current results, limits and reproduction.
- `docs/project-overview.md`:current checkpoint.
- `docs/fx-tracker-migration.md`:task/evidence/file record.
- `/Users/vladmuklanovich/Documents/Brain/log.md`:task record.

Retained local artifacts, under `reports/fundamental-pairs/` (Git-ignored):
- `2026-10-17-htf-v1/protocol.json`:first frozen specification and hashes.
- `2026-10-17-htf-v1/observations.json`:first main/sensitivity rows, rejected.
- `2026-10-17-htf-v1/decisions.json`:first original input bindings.
- `2026-10-17-htf-v1/prices.json`:first retained FX legs.
- `2026-10-17-htf-v1/skips.json`:first coverage record.
- `2026-10-17-htf-v1/summary.json`:first metrics, rejected.
- `2026-10-17-htf-v1/report.md`:first report, rejected by audit.
- `2026-10-17-htf-v1/completed.json`:first execution/artifact hashes; execution completion does not override rejection.
- `2026-10-17-htf-v1/audit.json`:explicit rejection and numerical cause.
- `2026-10-17-htf-v2/protocol.json`:accepted frozen specification/input/code hashes.
- `2026-10-17-htf-v2/observations.json`:accepted main/sensitivity rows.
- `2026-10-17-htf-v2/decisions.json`:accepted original evidence and time bindings.
- `2026-10-17-htf-v2/prices.json`:original same-date FX legs used for outcomes/controls.
- `2026-10-17-htf-v2/skips.json`:coverage record.
- `2026-10-17-htf-v2/summary.json`:all accepted scope/year/unit/lag metrics and intervals.
- `2026-10-17-htf-v2/report.md`:generated tables/method limits.
- `2026-10-17-htf-v2/completed.json`:accepted execution/artifact hashes.
- `2026-10-17-htf-v2/verification.json`:independent check results/verifier hash.

No delete/move/rename, new dependency, installed scheduler, commit/push or deployment.


## Policy dates and monthly score delta — 2026-10-19

Completed the task begun17October. Source/date audit and UI/SQL/live checks are17October; final production build/documentation19October. No claim of a19October data refresh.

**Audit:**500 differing signal rows/53 shared dates trace to56 transitions and176 current/history boundary effects. Official dated decisions/OCR timeline checked;49 announcements precede the reference day,7 share it. Typed annotations preserve source observation IDs/values, date precision and USD/JPY target normalization.14-day lag excluded already-known/effective changes. Conservative previous-day replay exactly reproduces1-day sensitivity:primary pair-gap change52.6/52.0/61.0% over1/3/6months; three-month mean signed return−0.097%, no stable advantage over matched controls. Only disputed dates verified; original history remains current-vintage, not a complete point-in-time/intraday archive. [Report and source links](fundamental-pair-backtest-2026-10-16.md#policy-date-check-and-monthly-delta--completed-2026-10-19).

**UI/shared reader:**Δ1m uses current raw score minus prior-month score under the same method/universe; prior needs1m/7m rates. Reuses the original SQL reader and snapshot, known/publication/vintage gates, original IDs and snapshots. `MonetaryBoard.monthlyTrend` is separate from the reviewed packet; core fingerprint/three observations/scores/Δ6m/pair policy remain unchanged. Missing monthly inputs produce an em dash and preserve the core table. No extra page descriptions.

**Verification:**208 market Node tests;4 timing guard tests included. Isolated monetary SQL fixture covers nonzero monthly arithmetic, missing peer evidence, future revisions, zero-write reads and retained core approval. Seven17October monthly values independently verified with Decimal; live fingerprint matched the original publication. Lint/types/diff passed. Production build passed in `/private/tmp/ranking-delta-build-Ld4RZk`; logs and private numeric/UI proofs in `/private/tmp/policy-timing-20261017/`. Desktop ENG/light, RU/dark and390px accepted; table cells remain within320px. The320px page has an unrelated363px width outside table bounds; no global layout change claimed. Viewport/language/theme restored.

Files and purpose:
- `data/policy-timing-review-2026-10-17.json`:56 reviewed research annotations/source URLs, bound to original observations; no operational history overwrite.
- `lib/research/policy-timing-audit.mjs`:attribute lag-sensitive signals and verify annotation/effective-date bindings.
- `scripts/policy-timing-audit.mjs`:offline immutable-study/hash checks and exact completed-day replay.
- `tests/market/policy-timing-audit.test.mjs`:missing/duplicate/mismatched/future/unofficial evidence rejection.
- `lib/research/monetary-support.server.ts`:shared reference query and separate monthly trend projection.
- `components/MonetaryRankings.tsx`:Δ1m column with unavailable state.
- `components/CurrencyRankings.module.css`:five-column desktop/narrow grid.
- `tests/market/monetary-support.integration.mjs`:monthly arithmetic, source gates and preserved core approval in retained fixture schema `monetary_accept_f6c2915159724625a87993b596f55ba7`.
- `docs/fundamental-pair-backtest-2026-10-16.md`:audit/results/provenance/limits and monthly acceptance.
- `docs/fundamental-ranking-method.md`:current monthly-delta contract and completed HTF status.
- `docs/project-overview.md`:current checkpoint.
- `docs/fx-tracker-migration.md`:task/evidence/file record.
- `/Users/vladmuklanovich/Documents/Brain/log.md`:task record.

Retained local artifacts (Git-ignored), under `reports/fundamental-pairs/2026-10-17-policy-timing/`:
- `cases.json`:changed signals,56 transitions and176 effects.
- `reviewed-events.json`:exact annotation input.
- `summary.json`:completed-day metrics by horizon/unit/year.
- `audit.json`:verification counts, original hashes, effects and limits.

Research artifacts/source observations and unrelated dirty changes remain. No paid/model call, working-data rewrite, migration, installed scheduler, commit/push or deployment.


## Ranking objective audit — 2026-10-19

Reassessed the test against the owner's HTF bias/filter goal. Recomputed active direction redundancy and post-hoc JPY-exclusion summaries from the retained8064-row completed-day set; checked the14-day set too. Original observation SHA matches retained completion. Confirmed directional redundancy, negative1/3m primary signed means, limited6m dates, incomplete selection/PIT/trading tests. Reviewed Federal Reserve/BIS primary research; expected-policy co-movement is not assumed predictive.

Files touched:
- `docs/fundamental-pair-backtest-2026-10-16.md`: findings, exact diagnostics, scope limits and proposed bounded test.
- `docs/project-overview.md`: current objective checkpoint; narrow the interpretation of prior edge findings.
- `docs/fx-tracker-migration.md`: verification and file record.
- `/Users/vladmuklanovich/Documents/Brain/log.md`: append-only task record.
- `/private/tmp/currency-method-audit-20261019.json`: recomputed counts/means and original observation hash; descriptive, no selected parameters.

No source code, production score, database, UI, paid API, scheduler, commit/push or deployment change. No application tests rerun for this audit/documentation task.


## Gap magnitude and fixed-trade filter — 2026-10-19

Executed the approved next test. Froze code/config/input/setup hashes before this extension; retained already-inspected-history warning. All-month1/3m panel:3,948 rows,96 exact policy packets, all quarterly phases, four boundary purges. Primary magnitude correlations are weak positive with intervals spanning zero; large3m gaps reverse between historical periods. Fixed recorded H1 sweep-fill comparison:341 eligible,119 change-aligned; conditional mean0.243R→0.269R while total modeled R falls82.79→32.02. No full strategy, net portfolio or discovery claim.

Read active System3.0, Daily Decision Card, trade/audit hubs and retained H1 source/library. `day` is the signal day. Baseline broker exports are absent. Existing H1 fill log supports a narrow fixed-record comparison; missing unfilled/busy/execution history prevents complete replay. Source files remain unchanged. Read-only DB yield inventory and official access research identify US DGS2 already present; no complete comparable seven-currency2Y/OIS panel. A single relative-yield repricing hypothesis is specified but not run with missing data.

Checks:10 Python guards passed in system and application venv;208 existing market Node tests passed. Independent Node verifier covers all row scores/cutoffs/source IDs, returns, prior-only risk and setup filters, including5,376 original-rule comparisons. Separate independent Node arithmetic covers16 magnitude/selection point-summary groups and6 setup arms. Bootstrap intervals, full original H1 execution and portfolio drawdown were not independently replicated. Frozen hashes verified; targeted ESLint/diff passed. No application build/DB migration required for offline-only code.

Source/document files touched:
- `data/fundamental-gap-study-v1.json`: fixed protocol, primary metric, bins, thresholds, exclusions and limits.
- `scripts/fundamental-gap-study.py`: explicit freeze/run/hash verification, monthly panel, clustered descriptive summaries and fixed-fill comparison; no provider/DB/model imports.
- `scripts/fundamental-gap-verify.mjs`: independent existing-engine score/price/risk/filter parity; no production writes.
- `tests/market/fundamental-gap-study.test.py`:10 guards for dates, phases/purges, future inputs, missing peers, ties, orientation, short samples and rejected-zero accounting.
- `scripts/check.mjs`: include the new Python guards in the existing quality gate.
- `docs/fundamental-pair-backtest-2026-10-16.md`: reproducibility, exact results and limits.
- `docs/fundamental-source-intake-2026-10-16.md`: actual yield inventory, official source differences/publication lags and next unrun hypothesis.
- `docs/fundamental-ranking-method.md`: current validation status; no promotion to a forecast.
- `docs/project-overview.md`: completed checkpoint and next source-data gate.
- `docs/fx-tracker-migration.md`: evidence/file record.
- `/Users/vladmuklanovich/Documents/Brain/log.md`: append-only task record.

Retained local run under `reports/fundamental-pairs/2026-10-19-gap-v1/` (Git-ignored): `protocol.json` (frozen hashes/rules), `observations.json` (complete panel), `decisions.json` (original policy evidence), `skips.json` (four purges), `summary.json` (IC/selection/bins/controls/phases), `setup-observations.json` (record-index/source-value bindings and decisions), `setup-summary.json` (exclusions/arms/slippage/pair counts), `report.md` (readable result), `completed.json` (artifact hashes), `verification.json` (independent Node acceptance).

Temporary files under `/private/tmp/fundamental-gap-work-20261019/`: `config.json`, `study.py`, `test_study.py`, `verify.mjs` (initial staged sources); `market-tests.log` (208-test result); `summary-verification.json` (independent point-summary acceptance); `expectations-inventory.json` (read-only source coverage). No original source/log rewrite, file deletion/move/rename, production score/bias/UI change, paid request, worker installation, commit/push or deployment.


## Score direction with FVG/swing entries — 2026-10-19

Owner chose separate H4 FVG and D1 swing-rejection entries, structural stops and2R target. Implemented an isolated frozen study using only the sign of the current score gap. Shared DB was read in repeatable-read/read-only mode;85,513 native H4/D1 bars and source/session IDs retained. Eleven supported FX pairs;18 existing H1 files support refinement for nine. No source fetch, paid request or production score/bias/UI/Position write.

Main H4 run:`2026-10-19-poi-v1`,16,300 candidate/delay records. H1 refinement:`2026-10-19-poi-h1-v2`,11,427 parent known-path records. Conservative nine-pair FVG gross mean0.0067R→0.0267R after alignment (5,537→2,813); swing0.0307R→0.0080R (572→279). FVG conditional improvement interval−0.0452 to+0.0817R. Static old-spread diagnostic leaves FVG−0.0312 to+0.0125R across remaining execution bounds; swing−0.1445 to−0.0692R. Not validated edge, broker P/L or complete portfolio replay. No winning pair/year/threshold promoted.

Guarded closed confirmation, first-touch consumption, source anomalies/weekday gaps, actual acquisition versus reconstructed clock, intrabar fill/target order, stop/target bounds, opening-gap slippage, one-H4 delay, Sunday entries and rejected-zero comparison. H1 is used only when four complete source bars aggregate to H4 prices within1e−8 and preserve trigger predicates. No interpolation, correction of outliers or filling prior missing H4 paths.

Checks:220 market Node tests including12 new guards;6 Python resolution guards; targeted ESLint and diff. Independent Python reproduces all11,427 known H4 bounds,769 policy packets/source bindings and formation/direction arithmetic. Independent Node reproduces primary mean arithmetic and adds descriptive absolute/cost intervals. Refined H1 execution has targeted scenario tests, not a second full independent implementation; bootstrap intervals are descriptive. All18 original H1 file hashes unchanged. Frozen accepted artifact hashes verify. No application build or DB fixture required for this offline-only delivery.

Rejected refinement `2026-10-19-poi-h1-v1`: independent parity caught an opening target credited before intrabar limit fill; no H1 summary published. Retained the failed protocol/input/rejection and exact old script. Added a regression test, verified all H4 records and froze correctedv2 before rerunning. No economic parameter changed to improve results.

Source/document files touched:
- `data/poi-bias-study-v1.json`: fixed signals, directional bias, delays, risk/cost scenarios, source exclusions and inference limits.
- `lib/research/poi-bias-study.mjs`: causal production-detector replay, execution bounds, source screening and matched/conditional summaries.
- `scripts/poi-bias-study.mjs`: explicit immutable freeze/run/hash verification using shared exports; no DB/provider/model imports.
- `tests/market/poi-bias-study.test.mjs`:12 temporal, execution, lifecycle, source and comparison guards.
- `scripts/poi-bias-resolution.py`: exact-price H1 normalization/refinement, independent H4/score/formation checks and retained uncertainty.
- `tests/market/poi-bias-resolution.test.py`:6 source-match, rounding, fill ordering and opening-gap scenarios.
- `scripts/check.mjs`: register the new Python resolution checks in the existing gate; Node tests already auto-discovered.
- `docs/fundamental-pair-backtest-2026-10-16.md`: exact rules/results, costs, rejected-run disclosure, reproducibility and limitations.
- `docs/fundamental-ranking-method.md`: current entry-filter validation status; no live rule promotion.
- `docs/project-overview.md`: completed checkpoint.
- `docs/fx-tracker-migration.md`: task/evidence/file record.
- `/Users/vladmuklanovich/Documents/Brain/log.md`: append-only task record.

Retained local artifacts under `reports/fundamental-pairs/` (Git-ignored):
- `2026-10-19-poi-v1/price-inputs.json` (shared raw bar/session export), `protocol.json` (frozen method/code), `observations.json` (candidate/entry/return evidence), `policy-packets.json` (original rates/IDs), `quality.json` (source/gap/exclusion coverage), `summary.json` (cost/delay/year/pair/conditional replay), `report.md` (readable results), `completed.json` (hashes).
- `2026-10-19-poi-h1-v1/protocol.json`, `h1-inputs.json.gz`, `rejected.json`: first failed refinement, never accepted.
- `2026-10-19-poi-h1-v2/protocol.json` (frozen refinement/source hashes), `h1-inputs.json.gz` (normalized immutable H1), `observations.json` (parent-record execution refinement), `summary.json` (cohorts/costs/year/pair/mean-improvement intervals), `base-verification.json` (independent original-H4/score acceptance), `report.md`, `completed.json`. Post-hoc supplements `cost-audit.json` and `source-integrity.json` retain old fixed-spread/absolute-interval evidence and original-source checks; they are separate from the frozen result manifest.

Temporary files under `/private/tmp/fvg-bias-20261019/`: `price-inputs.json`/`inventory.json` (read-only export/coverage); `config.json`, `engine.mjs`, `runner.mjs`, `tests.mjs`, `resolution.py`, `resolution-tests.py` (initial staged drafts); `run.log`, `market-tests.log`, `resolution-run.log`, `resolution-v2-run.log` (run/check results); `lower-timeframe-audit.json` (price parity/source hashes); `resolution-before-fix.py` (exact rejected implementation); `legacy-spreads.json`/`cost-audit.json` (explicit post-hoc cost evidence). No raw edit, deletion/move/rename, source refresh, installed scheduler, live publication, commit/push or deployment.


## Expected-rate plan and AUD repair — 2026-10-20

Delivered source repair; expectations implementation remains proposed. Cause: BIS `D.AU` latest numeric date8October crossed the10-day reference limit although its latest acquisition check succeeded. RBA F1 daily target now supplies AUD, with2,530 observations appended through the existing Macro worker. Rate formula/thresholds unchanged; all seven scores and monthly deltas are available. Current board is calculated, review inputs-changed; no AI review/cost. Earlier POI tests describe the chosen mechanical proxy, not an agreed actual trading strategy. Owner stopped further technical tests.

Files touched this task:
- `ingestion/rba_policy.py`:new strict daily-target definition/parser; no monthly/fixing substitution or invented publication time.
- `ingestion/macro_adapters.py`:register native series and use shared request/snapshot path.
- `lib/research/monetary-support.server.ts`:pin daily RBA AUD for every history reference; retain exact source URL/evidence.
- `components/MonetaryRankings.tsx`:display RBA attribution for native AUD.
- `lib/market/context.server.ts`:exclude only the nested monthly assessment clock from evidence fingerprints; preserve full saved payload.
- `tests/market/rba-policy.test.py`:five offline identity/definition/date/value/missing/source-snapshot checks.
- `tests/market/monetary-support.integration.mjs`:native AUD fixture, ignored BIS series and stale-native refusal; existing review/monthly checks retained.
- `tests/positions/integration.mjs`:native AUD fixture; unchanged-context and immutable-position acceptance.
- `scripts/check.mjs`:register RBA guards.
- `docs/fundamental-currency-analyzer-plan.md`:source matrix, architecture/derived-data contracts, pilot order, scoring boundary and readiness tests.
- `docs/fundamental-ranking-method.md`:source change and unchanged scoring scope.
- `docs/operations.md`:scoped daily RBA command and gates.
- `docs/project-overview.md`:current checkpoint, owner direction and remaining limits.
- Vault `log.md`:append task record.

Checks:220 market Node tests;5 new RBA,6 source-contract and6 Macro Python tests (SQL enabled on the final run); monetary and Positions/context PostgreSQL acceptance; targeted ESLint, TypeScript and diff whitespace. Two initial monetary fixtures were corrected for automatic economy ownership and same-client transaction visibility; accepted rerun retained as `monetary_accept_697230ce42eb42149faba72052aa4ea8`. Context fingerprint acceptance failed on the pre-existing nested monthly clock; fixed and passed in `positions_accept_2f37e5898e5d4f2e917be3654c41e51e`. Macro SQL fixture:`macro_refresh_accept_0ec0d529d29840d89ecf939b9ad11ce4`. No production build/browser visual claim.

Live proof:`/private/tmp/rates-expectations-20261020/live-board.json`:8 rows,7 monthly deltas,no issues,AUD7.8/4.60%,date16October,sourceRBA. Live `/macro` returned200; retained HTML has RBA/native series and no reference-gap message. Proof files:`macro.html`,`market-tests.log`. Original public source download:`/private/tmp/rba-f1-20261020.csv`. The downloaded RBA OIS columns end1December2022 despite a19October2026 table edition; do not enable them as current expectations.

Pre-intake consistent backup:`backups/2026-10-19T22-07-01.630Z-e0418085.dump` and manifest. No restore performed. Existing data/Positions, BIS and monthly RBA histories preserved; isolated test schemas and earlier artifacts remain. No deletion/move/rename, paid/model call, subscription, recurring worker, commit/push/deployment. Other BIS series can still reach their reference-age limit; native AUD repair does not certify seven-bank policy-release continuity.


## GBP OIS backend pilot — 2026-10-20

Delivered the GBP source/calculation substep. Other currencies, two-currency comparison, assessment/UI integration and score changes remain open. Owner stopped technical-entry tests; none resumed.

Files touched:
- `ingestion/boe_ois.py`:BoE archive/current-workbook source,7 native monthly zero nodes, exact quote/date/cell lineage and coherent curve hashes.
- `ingestion/macro_adapters.py`:shared registration/fetch;16MiB binary limit only for the exact BoE history archive, existing4MiB elsewhere.
- `ingestion/macro_refresh.py`:append unchanged OIS siblings when whole-curve content changes; original history preserved.
- `database/migrations/059_ois_zero_rates.sql`, `database/schema.sql`:one additive indicator identity; no new table or source owner.
- `data/rate-expectations-v1.json`:frozen pilot window/units/interpolation/coverage/freshness/lookback contract; no scoring weights.
- `lib/research/rate-expectations.ts`:deterministic forward, rolling delta, same-window repricing, roll-down, source/curve gates and exact arithmetic IDs.
- `lib/research/rate-expectations.server.ts`:bounded120-day shared-observation reader with revision/knowledge/publication/vintage cutoffs.
- `lib/research/source-audit.server.ts`:expose the same derived result in the existing source API.
- `scripts/rate-expectations.mjs`, `package.json`:read-only diagnostic command.
- `scripts/check.mjs`:register native-source and PostgreSQL acceptance checks.
- `tests/market/boe-ois.test.py`:8 native/bounds/definition/date/hash/coherence/source-transport guards.
- `tests/market/rate-expectations.test.mjs`:8 arithmetic, interpolation, decomposition, missing/future/stale/mixed-evidence guards.
- `tests/market/rate-expectations.integration.mjs`:isolated identity replay, Macro/research IDs, zero-write reads, whole-curve revisions and cutoffs.
- `tests/market/macro-refresh.test.py`:unchanged-node revision/reversion SQL guard.
- `tests/market/fixtures/boe-ois/latest.zip`, `README.md`:original340,385-byte public source sample with pinned hash; generated test mutations are explicitly synthetic.
- `docs/project-overview.md`:current checkpoint and remaining NZD issue.
- `docs/fundamental-currency-analyzer-plan.md`:implementation status, fixed-year-fraction choice and pending two-currency acceptance.
- `docs/fundamental-source-intake-2026-10-16.md`:native intake/provenance and source access findings.
- `docs/fundamental-ranking-method.md`:separate expectations scope; existing ratings unchanged.
- `docs/operations.md`:shared worker, read-only command/API and recency limits.
- This ledger and vault `log.md`:task/file/evidence record.

Live result:7 series,5,299 observations,757 curve dates20October2023–16October2026.6×9m simple forward4.63207493048951%.5-date rolling+3.514054bp =same-window+1.716495bp +roll-down+1.797559bp;20-date rolling+3.708634bp =same-window−4.158425bp +roll-down+7.867059bp. These are fitted market-implied period rates, not actual future policy targets/probabilities. The fixed0.5–0.75-year window and linear log-discount interpolation are model choices.5/20 refer to retained curve dates, not certified uninterrupted trading sessions. Historical publisher instants are unknown. No predictive/edge test is claimed.

Verification:full gate293 Node/195 Python, PostgreSQL/process checks, lint/types and isolated production build `research-check-build-6hvZXc`; the final2 extra source guards then passed within an8-test targeted rerun. Independent Python reads original snapshot ZIP/XLSX XML directly and checks all5,299 native numeric/cell/date/snapshot bindings plus Decimal forward/decomposition within1e−9bp. Live source API200 exposes identical values/IDs. Second due worker skips all7 with0 observations.

Retained SQL fixtures:initial `ois_accept_fbc77156b8ad4b29991fb108cb5824ad`; Macro revision `macro_refresh_accept_2673aa124d44498dbc0781afb8fe8858`; full-gate schemas are listed in the proof log. Pre-intake backup `backups/2026-10-20T08-36-07.532Z-2f8096cc.dump` plus manifest; no restore performed. Old328,281 observation IDs/values, unchanged monetary fingerprint and full Positions/publication row digests match preflight. Existing six-factor packets may contain new raw facts but no new assessment/interpretation was published.

Proof root `/private/tmp/boe-ois-pilot-20261020/`:original `latest.zip`,`history.zip`;`before.json`,`preservation.json`;original DB `source-snapshots.json`,`observations.json`;`live-expectations.json`,`source-api.json`;independent `independent-check.py`,`independent-check.json`;`full-check.log`;`bis-nz-check.csv`. Public BIS still ends9October at2.75%. Both ordinary RBNZ decisions HTML and discovered `hb2-daily-close.xlsx` requests returned403; no output file was created for those failed downloads. The NZD reference gate existed before OIS intake and remains. No guessed OCR, weakened freshness threshold, access bypass or manual current-date backfill.

No deletion/move/rename, separate data store/scheduler, paid source/model call, subscription, new UI page, score/bias change, commit/push or deployment. Existing Positions stay pinned; the expectations result is not yet injected into Daily/Position assessments.


## Free overnight curves — 2026-10-20

Connected USD/EUR/JPY native discount factors from [Eurex OTC settlement curves](https://www.eurex.com/ec-en/clear/eurex-otc-clear/settlement-prices), valuation19October2026. Original CSV SHA256 `75c37b00ec706a52bf17627386643c54c0d22cf86d5f30271bbda1c90f8d619d`;64,755,779 bytes.27 selected native daily-offset nodes:182,183,213,243,273,274,304,334,365 for USD.FEDFUNDS.1D, EUR.ESTR.1D, JPY.TONAR.1D. Source row, full precision, maturity/date binding and original binary retained in shared Macro snapshots. Zero-rate rows, EURIBOR and USD SOFR cannot substitute. Publication timezone/instant unknown; native23:59 clock retained as text, not invented UTC publication. Reference/collection-age gates do not certify latest publisher release. No historical PIT claim.

Model: standardized fixed0.5→0.75 ACT/365F fractions; linear log-discount interpolation; simple annualization. No native EUR ACT/360 quote claim, target-rate forecast, meeting probability or predictive-edge claim. Current6×9m forwards: USD4.625680683951027%, EUR3.086300792168686%, JPY1.7422134352511724%; GBP legacy output unchanged. New curves have one retained date;5/20-date repricing/roll-down withheld. Same-currency coherent revision hash extends existing source guards. No mixing across currencies or source contracts.

All333,580 pre-existing observation IDs/values unchanged. Original-file SHA/line/quote and snapshot binding independently checked for27 nodes; Decimal forward replay agrees within1e−10 percentage points. Live API matches CLI. Repeat collector skips27/new0.231 market tests;7 Eurex+8 BoE Python tests;7 refresh guards (2 SQL cases skipped in standalone invocation); expanded isolated OIS SQL integration; types/lint pass. SQL fixture retained as `ois_accept_b33f1ccb4e21499b9d91b37ecba0e262`. Production build/visual test not run because this change has no UI. Pre-intake backup `backups/2026-10-20T09-06-19.906Z-9fd75f8f.dump` plus manifest.

AUD/NZD/CAD are not connected. No suitable free source verified. [ASX legacy curve PDF](https://www.asx.com.au/data/trt/ib_expectation_curve_graph.pdf) is30June2023; final-expiry settlements are not a current futures strip. [CME public IRS directory](https://www.cmegroup.com/ftp/irs/) lists AUD/CAD OIS files but ordinary downloads failed transport; NZD IRS is bank-bill based and not OCR OIS. Montréal quotes returned403. JSCC JPY OIS PDF is par rates, not zero rates; Eurex discount factors avoid unverified par bootstrapping. Eurex CB001/CB002 “product and price” reports contain fees and were rejected. LCH public page provides no accessible curve file. No conclusion that free feeds do not exist; access remains unresolved. No subscription, account creation or paid source/model call.

Files touched (application paths relative to repository):

- `ingestion/eurex_ois.py`: dated download discovery, strict native discount-factor parsing and shared evidence.
- `ingestion/macro_adapters.py`: register source, dispatch existing collector, scoped64MiB binary limit; ordinary4MiB limit retained.
- `ingestion/macro_refresh.py`: coherent Eurex revision hash through existing append-only writer.
- `database/migrations/060_eurex_overnight_discounts.sql`, `database/schema.sql`: additive source/indicator only.
- `data/rate-expectations-discount-v1.json`: frozen source identities, nodes and calculation convention.
- `lib/research/rate-expectations.ts`: per-currency discount-factor forwards, gaps/freshness/history guards; GBP output retained.
- `lib/research/rate-expectations.server.ts`: same shared observation reader includes new source identities.
- `tests/market/eurex-ois.test.py`: native precision/identity/maturity/date/hash/transport/revision checks.
- `tests/market/fixtures/eurex-ois/discounts.csv`, `README.md`: exact native row excerpt and full-source hash; excerpt line numbers differ.
- `tests/market/rate-expectations.test.mjs`: extended coverage and independent currency/history/failure arithmetic checks.
- `tests/market/rate-expectations.integration.mjs`: idempotent source migration and shared SQL/currency isolation.
- `scripts/check.mjs`: include new source guards in existing gate.
- `docs/project-overview.md`: current status and verified limits.
- `docs/fx-tracker-migration.md`: this file ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Temporary source/proof files and preparation scripts remain under `/private/tmp/multi-currency-rates-20261020/`; no deletion/move/rename. Proofs: `expectations.json`, `api-sources.json`, `independent-forward-check.json`, `db-before.json`, `preservation.json`, `market-tests.log`, `verify.mjs`. Existing downloaded discovery files are retained but are not live inputs. TypeScript may update ignored incremental cache. No score weighting, pair bias, UI, current assessment/publication, scheduler, commit/push or deployment change. Next work: verify free AUD/NZD/CAD access and retain daily editions before evaluating cross-currency repricing or changing ranking weights.


## Ranking integration and cleanup — 2026-10-20

Owner closes expectations work after integrating available inputs. `monetary-support-v2` uses valid6×9m forwards for GBP/USD/EUR/JPY as the level term; observed policy levels remain the model baseline for AUD/NZD/CAD. Same1.5/.5 coefficients, common seven-currency median and six-month observed policy-change term. Mixed coverage is explicit in backend methodology/evidence; no forward is fabricated for unsupported currencies. This model has no established predictive edge. Originalv1/backtests remain untouched. Sources must be current; unavailable connected forwards block the board. New evidence/method fingerprints cannot inherit old review. Exact forward IDs reach source audit and pair evidence; unreviewed direction remains withheld.

V2 historical score deltas are not implemented and are hidden. Policy history is retained. UI has one layout with no coverage badges, empty toolbar, unused scope styling or duplicate6m detail. Pending data uses one brief global message; detailed reason remains in API.

234 market tests and20 targeted arithmetic/bias tests pass. Expanded monetary SQL verifies v2 method,4 forward inputs/7 rows, hidden incomparable deltas, new-method review rejection, exact pair lineage and source-failure blocking. OIS SQL and Positions/context integration pass. Types/lint/diff checks pass. Retained acceptance schemas: `monetary_accept_497721b91c6e42f4b1df9ec71c194192`, `ois_accept_2f0453f30b8a4ebb87be667d465d19a5`, `positions_accept_83ababc1564b43bb923238a3444132a9`. Earlier fixture attempts failed identity constraints; corrected fixture uses existing country/economy binding. Failed schemas are retained.

Live Macro/API responds; board still source-blocked by NZD. Repeat public BIS download ends9October2026 at2.75%; direct RBNZ root403. Search-tool official homepage extract also says2.75% but is cached; it was not imported as a fresh policy observation/check. No threshold relaxed, source date advanced or current approval invented. No production DB write, model call, deletion, move/rename, scheduler, commit/push or deployment. Production build/browser visual test not run; active table behavior is checked in isolated SQL and static types.

Files touched:

- `data/monetary-support-v2.json`: versioned mixed-coverage score contract; frozenv1 retained.
- `lib/research/monetary-expectations.ts`: deterministic combination and source/cutoff guards.
- `lib/research/monetary-support.server.ts`: common packet/board uses v2 and its fingerprint; incomparable deltas withheld.
- `lib/market/currency-bias.ts`: exact forward observation IDs in numeric pair evidence.
- `lib/research/source-audit.server.ts`: current score’s forward inputs in existing audit API.
- `data/rate-expectations-v1.json`, `data/rate-expectations-discount-v1.json`, `lib/research/rate-expectations.ts`: mark ranking integration enabled.
- `components/CurrencyRankings.tsx`: remove empty toolbar.
- `components/MonetaryRankings.tsx`: common compact table, omit unavailable history and duplicate change detail; brief global pending message.
- `components/CurrencyRankings.module.css`: three-column layout and unused scope-style cleanup.
- `tests/market/monetary-expectations.test.mjs`: formula, unchanged policy baseline, source failure, cutoff and nonmutation checks.
- `tests/market/monetary-support.integration.mjs`: full shared-board and pair lineage acceptance.
- `tests/market/rate-expectations.test.mjs`, `tests/market/rate-expectations.integration.mjs`: updated integration-enabled assertions.
- `docs/project-overview.md`, `docs/fx-tracker-migration.md`: current checkpoint and this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Temporary preparation/proofs retained in `/private/tmp/ranking-final-20261020/`; raw live API, Macro HTML, BIS response and market-test log. Ignored TypeScript incremental cache may update. No further source search or weight tuning scheduled.


## NZD source repair — 2026-10-20

Resolved the live ranking blocker with native [RBNZ B2 daily OCR](https://www.rbnz.govt.nz/statistics/series/exchange-and-interest-rates/wholesale-interest-rates), series `INM.DP1.N`, `%pa`→percent per annum identity conversion.2,203 actual daily rows from2018 through19October2026, edition20October; latest2.75%. This is the policy target, not the adjacent overnight deposit/interbank rate, bank-bill rate or swap rate. Original433,824-byte XLSX SHA256 `989c4539899ed7d1c20cd7b22137eb3ab9cbf983730c7124369090452e0769d3` retained in shared immutable snapshots and native fixture. Exact sheet/cell/native value, dates and edition retained; no invented original release timestamp.

Browser opened the publisher's current page and downloaded the workbook. Normal Python shared transport also returns the identical original workbook. Identical ordinary requests intermittently return403; first worker attempt failed, then a bounded single identical public-file retry was added and the source-specific attempt was rescheduled. No cookie/identity change, challenge bypass or alternate access route. Persistent403/401 still fails and retains evidence. One native source/series through the existing Macro collector; no separate store or scheduler.

Monetary reader selects native NZD for every reference after native evidence is known at the cutoff. It never switches back to BIS because the native source is unhealthy. Historical cutoffs before the intake retain BIS. Native daily history supplies current/6m/12m references; no monthly averages, backfilled dates or stale-gate changes. Six-metric/raw Macro source view retains the new observations under the same economy. Existing v2 forward weights/formula/UI layout unchanged; source label now identifies RBNZ in expanded evidence.

Live board: `calculated`,7 rows,0 issues. AUD7.3, USD7.2, GBP7.1, EUR5.0, NZD4.5, CAD3.5, JPY3.0. API and visible Macro table verified; all sections still initially collapsed. Arithmetic is available; no independent narrative review or directional approval was invented. All333,607 previous observation IDs/values unchanged. Independent replay matches every2,203 imported native row/value/cell/date/snapshot and seven score formulas. Repeat worker skips1 series/new0.6 Python source guards and234 market tests pass; SQL checks cover idempotent migration, native pinning, failure blocking and future acquisition cutoffs. Positions/context integration, types/lint/diff checks pass. No production build; browser acceptance confirms the actual table.

Files touched (application-relative):

- `ingestion/rbnz_policy.py`: strict native B2 OCR workbook contract and lineage.
- `ingestion/macro_adapters.py`: existing registry/dispatch, public host and one bounded identical retry.
- `database/migrations/061_rbnz_daily_policy.sql`, `database/schema.sql`: additive official-source identity; existing policy indicator reused.
- `lib/research/monetary-support.server.ts`: cutoff-aware native NZD source pinning for all references.
- `components/MonetaryRankings.tsx`: correct RBNZ source label in expanded evidence.
- `tests/market/rbnz-policy.test.py`: real workbook/identity/unit/date/hash/snapshot and bounded-retry guards.
- `tests/market/fixtures/rbnz-policy/hb2-daily-close.xlsx`, `README.md`: original source and provenance.
- `tests/market/monetary-support.integration.mjs`: native cutover, historical cutoff and failed-native checks.
- `scripts/check.mjs`: new source guards in the existing quality gate.
- `docs/project-overview.md`, `docs/fx-tracker-migration.md`: current checkpoint and this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Pre-intake backup `backups/2026-10-20T09-52-18.210Z-54a07fe3.dump` and manifest. Retained SQL schemas: `monetary_accept_c53faf29d3c745059a7266a95b2ec348`, `positions_accept_cb02f2bab1204328b820c1950f7341b1`. Native downloaded file remains `/Users/vladmuklanovich/Downloads/hb2-daily-close.xlsx`; successful Python probe remains `/private/tmp/rbnz-python-download.xlsx`. Preparation/proofs retained under `/private/tmp/nzd-repair-20261020/`: before/preservation, packet/board/source API, exact observations/snapshots, independent-check and market-test log, source/SQL preparation scripts and browser screenshots. Earlier `/private/tmp/rbnz-b2-current.xlsx` download failed403 and created no valid source. Ignored TypeScript incremental cache may update. No deletion, move/rename, paid call, commit/push or deployment.


## Daily currency comparison — 2026-10-20

Owner requested relative currency information inside expanded Daily cards. Extended existing `CurrencyBias` with optional comparison metrics; rule `currency-pair-policy-v3`. Ready FX pairs receive base/quote policy rates, six-month policy changes and signed base-minus-quote differences. Both verified6×9m forwards are required for the forward comparison row. Score gap retains the existing unrounded-score arithmetic; display rounding is explicit in the project checkpoint. No unsupported-currency score, unmatched forward comparison or unreviewed trade direction invented.

`CurrencyPairBias detailed` renders one small table inside existing card expansion: scores, rates, rate Δ6m and matched6–9m rates. No coverage badges, new page, API or client-side source fetch. Existing Instrument page keeps compact mode. Comparison payload enters the same context fingerprint; saved Positions remain pinned to their original captures and retain optional-field compatibility. Underlying score formula/source/publication remains unchanged.

235 market tests pass. Added reversed pair/unsupported/pending/matched-forward checks. Monetary SQL and Positions/context acceptance pass, including retained replay and version isolation. Types/lint/diff checks pass. Live API parity independently confirms11 supported FX pairs and4 matched-forward pairs against the same-cutoff Macro board; every displayed input and signed metric agrees. Browser verifies AUD/NZD and EUR/USD/EUR/JPY expansions. Unsupported CHF/PLN and non-FX instruments omit the block. Production build not run; live development render checked. No paid/source call, ingestion, policy/ranking weight change, deletion/move/rename, commit/push or deployment. Derived context reads may append the new context version as designed; original observations/publications and saved Positions are not rewritten.

Files touched:

- `lib/market/currency-bias.ts`: versioned comparison metrics from shared score rows; exact source evidence retained.
- `components/CurrencyPairBias.tsx`: optional detailed comparison; existing compact mode retained.
- `components/CurrencyPairBias.module.css`: compact numeric table matching Daily typography.
- `components/FxTracker.tsx`: enable comparison only inside expanded cards.
- `lib/i18n-ru.ts`: two brief metric labels.
- `tests/market/currency-bias.test.mjs`: pair orientation, availability and matched-forward guards.
- `docs/project-overview.md`, `docs/fx-tracker-migration.md`: current checkpoint and this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Evidence retained under `/private/tmp/daily-currency-20261020/`: preparation script, market-test log, Daily/Macro API responses, independent parity proof and browser screenshots. Retained acceptance schemas: `positions_accept_6a771e2cd21141d6816a3dce95d844b0`, `monetary_accept_50e8777c6e68402ea72071eaf4243079`. Ignored TypeScript incremental cache may update. No unrelated files changed.


## Score-only Daily and bias options — 2026-10-20

Owner narrowed the Daily comparison to scores and requested options for combining graphical, technical and fundamental analysis. Detailed mode now shows only currency names and scores; removed rates,6m changes, forwards and gap from this view. Shared backend facts, gap arithmetic, compact Instrument page and reviewed-bias behavior remain. Types/lint/diff checks and live browser AUD/NZD verify the change. No additional behavioral tests for this reversible display-only reduction. No DB/model/source/score/combined-bias change.

Discussed strict directional consensus versus hierarchy (fundamental direction; technical state/location/invalidation; closed-candle trigger). Recommended hierarchy is a proposal, not an approved strategy. Existing monetary score excludes geopolitical interpretation. Proposed separate reviewed risk overlay; unknown assessment cannot silently pass as clear. A++ denotes complete agreed conditions, not demonstrated edge/probability. No new thresholds, weights, timeframe selection or automated conclusion implemented.

Files touched:

- `components/CurrencyPairBias.tsx`: score-only detailed presentation.
- `components/CurrencyPairBias.module.css`: compact score line; unused table styles removed.
- `docs/project-overview.md`: owner scope and proposed three-layer design.
- `docs/fx-tracker-migration.md`: this file ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Preparation script remains `/private/tmp/daily-currency-20261020/score-only.py`; screenshot proof retained in the same folder. Ignored TypeScript incremental cache may update. No deletion/move/rename, paid call, commit/push or deployment.


## Daily layered bias — 2026-10-20

Implemented the approved hierarchy in existing context-v13: monetary score direction → closed-D1 technical state/location → closed-H4 candle trigger. Settings/rules are retained in [the methodology](daily-bias-methodology.md). Pullbacks and counter-candles wait; they never invert score direction. Missing/future/gapped data cannot complete a setup. Previous contexts/Positions remain immutable.

Daily expansion shows two scores, direction/state, D1 state, H4 pattern and one reason. Removed duplicate legacy metrics/technical verdict on11 supported FX pairs and duplicate reviewed-policy paragraph from detailed score mode. Unsupported assets keep their existing view. Missing scores on supported FX do not restore the legacy bias.

A++ needs actual reviewed fundamentals, geopolitical clearance and execution checks. These last review publishers are not connected; no review, probability, full-fundamental score or edge is fabricated. Review expiry/evidence binding includes news/calendar revisions; browser freshness removes expired Ready. No new source, API, database schema, scheduler or paid model call.

Checks:245 market tests, TypeScript, scoped ESLint, diff checks and Positions/context acceptance pass. POI SQL acceptance passes after replacing a host-clock-sensitive test boundary with exact archive timestamps. Initial clock-boundary test failure was retained in tool output; production archive gates were unchanged. Native refresh job `559041ec-bb60-42a3-988b-0dfdcc118116` succeeded28/28 with no failures. Existing historical lifecycle gaps/quarantined source rows still make POI partial; Wait remains honest. Live API and browser AUD/NZD verify scores7.3/4.5, Long·Wait, D1 Range and closed-H4 Shooting Star. No production build/remote deploy, deletion/move/rename, commit/push or strategy-rulebook change.

Files touched:

- `data/daily-bias-v1.json`: versioned scope, timeframes, periods, freshness and gates.
- `lib/market/daily-bias.ts`: causal structure/candle assessment, hierarchical decision and expiry.
- `lib/market/price-location.ts`: optional typed structure output.
- `lib/market/price-location.server.ts`: derive structure from the same native-bar query.
- `lib/market/context-contract.ts`: context-v13 and optional layered assessment fields.
- `lib/market/context.server.ts`: shared calculation, evidence binding, fingerprint and retained/current contexts.
- `lib/positions/repository.server.ts`: capture the displayed layered assessment.
- `app/instruments/[instrument]/page.tsx`: carry the retained assessment into instrument context.
- `components/FxTracker.tsx`: use the layered view for covered FX; retain unsupported views.
- `components/DailyPairBias.tsx`: minimal direction/state, layers and reason.
- `components/DailyPairBias.module.css`: typography, direction colour and wrapping.
- `components/CurrencyPairBias.tsx`: detailed mode contains scores only.
- `components/CurrencyPairBias.module.css`: remove unused detailed-policy style.
- `lib/i18n-ru.ts`: short Russian states/reasons.
- `tests/market/daily-bias.test.mjs`: orientation, missing/future data, causal zones, review gates, expiry and scope.
- `tests/market/price-location.integration.mjs`: precise PostgreSQL availability boundaries.
- `tests/positions/integration.mjs`: context-v13 and pinned layered assessment.
- `docs/daily-bias-methodology.md`: durable methodology and limitations.
- `docs/project-overview.md`: implemented state and working checkpoint.
- `docs/fx-tracker-migration.md`: this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Evidence/preparation: `/private/tmp/daily-bias-20261020/` contains implementation scripts, test logs, API snapshots, refresh log and browser screenshot `daily-aud-nzd.png`. Retained SQL schemas: `positions_accept_c4517d074c6f4969913b08008c53aa50`, `poi_test_035642a7860d4598adebfac55e021aa4`. Source refresh appended native revisions through the existing worker; original observations/captures were not rewritten.


## Daily bias archive test — 2026-10-20

Owner requested a backtest of the newly integrated mechanism. Read-only archive replay completed; performance validation is **not estimable**. Actual context-v13 exists only20October:8 versions,88 supported pair-state records, all Wait. First directional pair/day sampling yields11 observations on one shared date; all33 horizon rows await a future entry/outcome. No win rate/return is invented. USD/EUR/JPY each have one saved forward date; GBP757. Multi-year native OHLC is not a substitute for missing historical scores or review clearance.

Study freezes code and protocol before its outcome query. Features come from actual saved outputs; assessment/publication cutoffs control next-H4 entry references. Arms share one sampled pair-day. No same-bar fill, automatic2R strategy, older-ranking proxy, clear-risk assumption or historical code-identity claim. Development contexts have no per-context implementation hash. Results are not executable P/L or evidence of edge. See [report](daily-bias-backtest-2026-10-20.md).

253 market tests, scoped ESLint/diff checks pass. Separate Python verifies6 artifact hashes, every frozen source hash,11 unique decisions, publication timing,33 pending horizons and null outcomes. Preliminaryv1/v2 are retained. V2 adds source-code capture, missing-entry classification and a stricter assessment cutoff. Independent Python timing verification then rejectedv2 because JavaScript normalization lost publication microseconds. V3 preserves exact timestamps/order and passes the independent check; no outcome estimate changed. No production source/runtime/UI/database/score/Positions modification, provider collection, model call, scheduler, deletion/move/rename, commit/push or deployment.

Files touched:

- `lib/research/daily-bias-study.mjs`: sampling, timing, outcomes and diagnostic summaries.
- `scripts/daily-bias-backtest.mjs`: frozen read-only export/replay command.
- `tests/market/daily-bias-study.test.mjs`:8 checks for timing, deduplication, missing data, signs and absent reviews.
- `docs/daily-bias-backtest-2026-10-20.md`: findings, limits and reproduction.
- `docs/project-overview.md`: current validation status/checkpoint.
- `docs/fx-tracker-migration.md`: this ledger.
- `reports/daily-bias/2026-10-20-v1/{protocol,inputs,decisions,observations,summary,completed}.json`: preliminary immutable audit artifacts.
- `reports/daily-bias/2026-10-20-v2/{protocol,implementation,inputs,decisions,observations,summary,completed}.json`: preliminary code/data artifacts; rejected for timestamp precision.
- `reports/daily-bias/2026-10-20-v3/{protocol,implementation,inputs,decisions,observations,summary,completed}.json`: final frozen source/data audit.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Temporary preparation/evidence under `/private/tmp/daily-bias-test-20261020/`: `inventory.mjs`, `inventory.json`, `implement.py`, `docs.py`, `run-final.json`, `run-final-v3.json`, `verify.py`, `tests.log`, `tests-final.log`, `tests-final-v3.log`. The current official Eurex page was checked; it exposes the19October edition, while a multi-year public archive remains unverified. No new dataset was imported.


## Daily pair audit — 2026-10-20

Owner questioned GBP/USD Short·Wait and requested all available pairs. Audited14 FX pairs/11 scored plus the remaining10 legacy Daily assets. Every score direction independently matches base-minus-quote; GBP gap−0.115409 exactly decomposes into forward+0.009591 and6m policy-change−0.125. Direction labels use zero minimum gap; tiny GBP/USD and AUD/USD gaps are too categorical to imply a meaningful advantage. Current D1/H4 do not provide three-layer agreement. Scores remain calculated/unreviewed; no forecast/edge claim.

Read-only PostgreSQL check finds zero rejected rows in every latest POI batch, but the reader's historical-revision query keeps all14 source-quarantine flags. Recorded as a readiness defect, separate from actual lifecycle gaps, calendar staleness and missing risk/entry reviews. No method/threshold/runtime/source/score/Positions change, test-suite edit, provider collection, paid call, deletion/move/rename, commit/push or deployment. Recommended corrections remain proposals; no parameter chosen to fit GBP price behavior.

Files touched:

- `docs/daily-pair-audit-2026-10-20.md`:14-pair audit, remaining assets, exact GBP decomposition and proposed corrections.
- `docs/project-overview.md`: audit findings and current checkpoint.
- `docs/fx-tracker-migration.md`: this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append audit record.

Temporary evidence under `/private/tmp/daily-pair-audit-20261020/`: `snapshot.json` (Daily16:33Warsaw), `rankings.json` (same unchanged score inputs), `quarantine.mjs`, `quarantine.json`, `report.py`. No new regression tests were needed for this read-only audit. Decimal decomposition/all11 numerical directions and latest-batch quarantine evidence were checked directly.


## Daily bias fixes — 2026-10-20

Owner authorized fixes and deployment after the pair audit. Added methodv2/context-v14/pair-policy-v4. The existing monetary config's1-point convention defines the neutral band, applied to unrounded scores before rounded display. Exactly±1 qualifies direction. This is a design convention, not fitted or statistically validated. GBP/USD, AUD/USD and EUR/NZD now show Neutral; all seven currency scores,11 numeric pair gaps and source evidence are unchanged.

POI quarantine now chooses the latest canonical H4/D1 batch by generated/available time at the cutoff, matching archived input selection. Clean replacement clears older quarantine; a late-arriving older batch does not resurrect it. Historical dirty cutoffs remain dirty. No archived row is edited. Real holes/staleness/current quarantine still block. Partial state caused only by unrelated POI lifecycle gaps may proceed to the already-proven selected zone; missing/incomplete zones cannot complete the setup. Distinct Mixed/Pullback/Range reasons replace generic coverage noise. Neutral cards show scores, Neutral·Wait and one reason.

257 market tests, TypeScript, scoped ESLint and diff checks pass. Expanded POI SQL tests dirty→clean replacement, historical replay, late-old arrival and unchanged bar revision counts. Positions/context acceptance passes with pinned v14 assessment and immutable earlier captures. Live11-pair check matches earlier scores/gaps and confirms three Neutrals, no obsolete quarantine and no unreviewed A++. Browser GBP/USD verified; snapshot saved. Archive CLI now follows current context version and its read-only smoke run completes. No provider/model call, source ingestion, ranking coefficient change, new scheduler, deletion/move/rename, commit/push or remote deployment. Running local dev site is updated; no production build.

Files touched:

- `data/daily-bias-v2.json`: neutral band/version; v1 retained.
- `lib/market/currency-bias.ts`: shared direction rule, optional unrounded gap and pair-policy-v4.
- `lib/market/daily-bias.ts`: shared neutral decision, selected-zone data gate and precise waiting states.
- `lib/market/price-location.server.ts`: current cutoff-aware quarantine selection.
- `lib/market/context-contract.ts`: context-v14.
- `components/DailyPairBias.tsx`: Mixed state and compact Neutral presentation.
- `lib/i18n-ru.ts`: two brief Russian labels.
- `scripts/daily-bias-backtest.mjs`: current context version/config in future runs; frozen earlier studies retained.
- `tests/market/currency-bias.test.mjs`: raw-gap/rounding/boundary symmetry.
- `tests/market/daily-bias.test.mjs`: neutral, missing inputs, selected/unrelated coverage and waiting reasons.
- `tests/market/price-location.integration.mjs`: current/historical quarantine and source revision checks.
- `tests/positions/integration.mjs`: v14/v2 capture assertions.
- `docs/daily-bias-methodology.md`: v2 contract and limitations.
- `docs/project-overview.md`: implemented checkpoint.
- `docs/fx-tracker-migration.md`: this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Evidence under `/private/tmp/daily-bias-fix-20261020/`: `implement.py`, `tests.py`, `docs.py`, `tests.log`, `after.json`, `gbp-usd.png`, `replay.json`, `current-context-replay/{protocol,implementation,inputs,decisions,observations,summary,completed}.json`. SQL schemas retained: `poi_test_75d49b16742341308adf7f2dc0b5599b`, `positions_accept_964af948634b4de387ee114a19f5cc9b`.


## GBP/USD interpretation — 2026-10-20

Read-only evaluation of owner’s strong-long thesis. Loaded price is above MA20, but closed-D1 efficiency/MA slope and H4 trigger do not establish a strong confirmed trend. Official BoE/Fed September decisions show tightening concerns on both sides. Monetary Neutral is not a price forecast; separating price bias/monetary agreement is a proposal only. No threshold, score, UI, source collection or runtime change.

Files touched: `docs/project-overview.md` records evidence/proposal; `docs/fx-tracker-migration.md` records this audit; vault `/Users/vladmuklanovich/Documents/Brain/log.md` records the query. Current API snapshot: `/private/tmp/daily-bias-fix-20261020/gbp-opinion.json`. No code tests required.


## Model-reviewed Daily research proposal — 2026-10-20

Inspected Refresh worker, shared context, model transport, review and atomic budget. Proposed asynchronous source-bound analysis after explicit refresh, independent review, deterministic evidence checks, versioned persistence and a bounded quality pilot. Existing full-ranking agent requires complete economy packets; reuse infrastructure with a separate pair-research contract. No runtime edits, provider calls or tests; documentation only.

Files touched: `docs/project-overview.md` stores the proposal/checkpoint; `docs/fx-tracker-migration.md` records scope/files; vault `/Users/vladmuklanovich/Documents/Brain/log.md` records the query.


## Decision quality and prompt audit — 2026-10-20

Inspected actual analyst/verifier prompts, invocation, budget config and Daily methodology. Recorded current-versus-proposed scope, data comparability limits, research/execution separation, source-bound pair prompt requirements and quality/effectiveness evaluation. Existing prompts/runtime unchanged; no model call or code tests for this documentation task.

Files touched: `docs/project-overview.md` (audit/proposal/checkpoint), `docs/fx-tracker-migration.md` (scope/file ledger), vault `/Users/vladmuklanovich/Documents/Brain/log.md` (query record).


## Daily model research — 2026-10-20

Local delivery of `pair-research-v2`; [methodology](pair-research-methodology.md) is the current contract. Explicit full refresh chains price completion to source-bound research. No GET/poll/recovery/H4 paid calls. Shared frozen context, macro/profile facts, exact policy/forward comparisons, available original news excerpts and source limitations feed separate analyst/verifier invocations. Two bilingual claims per pair; host-generated structural invalidation. Current score weights and legacy layered rules unchanged. Model research cannot publish A++ or clear missing risk/execution reviews.

Pilots found two factual errors rejected by the verifier, then an inverted AUD/NZD invalidation falsely accepted. Withdrew that row without editing evidence. Added direction-bound host invalidation, price-only eligible directions, exact-count schemas, per-pair validation and blocking-issues versus warning separation. Later omitted/invalid rows were explicitly continued through new audited runs; no provider retry loop. Latest union covers14 rows, with USD/PLN unknown. GBP/USD price Long, rates Neutral, entry Wait. Data completeness and predictive quality remain limited.

Price refresh job `8354a2ab-b012-44af-89de-9cff5f6d83ea` succeeded28/28.272 market tests, TypeScript/scoped ESLint, research SQL (idempotent migration, atomic cross-feature budget, unknown usage, immutable inputs/results, withdrawal information time) and Positions/context SQL pass. Source scores unchanged; no fake A++. No production build or remote deploy. Live model development spend166006 microusd ($0.166006), under the shared$0.25 cap. Budget-blocked attempts made no model call.

Files touched:

- `lib/research/pair-research.ts`: packet/output contracts, transport view, schema and evidence gates, direction-bound invalidation, per-pair review and atomic two-stage reservation.
- `lib/research/pair-research.server.ts`: shared fact collection, immutable source runs, deduplication, bounded orchestration and explicit retained-review continuation.
- `lib/research/pair-research-store.server.ts`: reviewed rows, current/previous status, later macro invalidation and dated withdrawals.
- `lib/research/fundamental-ai.ts`: allow smaller bounded outputs for the explicit pair-research purpose; same pinned model/prices and shared cap.
- `lib/fx-tracker/repository.server.ts`: attach reviewed research to Daily snapshots.
- `lib/market/context-contract.ts`: optional research fields; existing context rule/version unchanged.
- `lib/market/context.server.ts`: matching reviewed research in current instrument context.
- `lib/positions/repository.server.ts`: preserve matching research and actual capture availability.
- `components/PairResearch.tsx`: compact bilingual lean/support/counter/invalidation with dated evidence link.
- `components/FxTracker.tsx`: expanded-card research, asynchronous review polling and brief failure/budget states.
- `app/api/fx-tracker/research/route.ts`: read-only retained evidence, with withdrawn rows unavailable.
- `app/api/fx-tracker/refresh/route.ts`: read-only research progress alongside price-job progress.
- `app/positions/[slug]/page.tsx`: render retained research in saved/current contexts.
- `scripts/daily-worker.mjs`: start research only after explicit full price refresh completion.
- `scripts/daily-pair-research.mjs`: no-call plan, pilot/all/subset and explicit review continuation CLI.
- `scripts/check.mjs`: research SQL in the full quality gate.
- `package.json`: `daily:research` command.
- `database/migrations/062_daily_pair_research.sql`: versioned research runs and immutable withdrawal records.
- `database/schema.sql`: matching fresh-install schema.
- `docs/prompts/pair-analyst-v1.md`: partial-evidence, separate-role, bilingual pair prompt.
- `docs/prompts/pair-verifier-v1.md`: original-source review, blocking issues and limitations.
- `tests/market/pair-research.test.mjs`:15 regressions for numerical/source/direction/partial-review/budget/refresh contracts.
- `tests/market/pair-research.integration.mjs`: isolated budget/immutability/withdrawal/known-at checks.
- `tests/positions/integration.mjs`: isolate new research tables from public rows.
- `docs/pair-research-methodology.md`: implemented contract, pilot failures, limits and operation.
- `docs/project-overview.md`: delivered scope/current checkpoint.
- `docs/fx-tracker-migration.md`: this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Generated artifacts: private consistent backup `backups/2026-10-20T15-17-24.892Z-7251ca96.dump` and its `.dump.json` manifest; retained isolated test schemas (latest research `pair_research_accept_aaf57fb74a3749339416ecf4ef3beced`, Positions `positions_accept_bec20a6852524ac9891b5adfe1b34432`). Temporary evidence `/private/tmp/pair-research-20261020/`: staging sources, `install.py`, original/corrected/all/final pilot JSON, final API snapshot, market test log and browser screenshot. Original API credentials stay in ignored local storage and were not printed. No file deletion/move/rename, commit/push or trading-rulebook edit.


## Daily source parity and compact cards — 2026-10-21

Delivered locally: bias/reason cards; source parity for9 currencies; asset/state/search filters. No new paid model calls, score changes, fabricated signals, remote deployment or build. Original captures/observations remain intact. New native USD/PLN history is additive. Source acquisition succeeds independently of AI publication; prior model results remain marked previous.

Checks:336 Node tests;38 Python checks (BIS4, economy contracts7, Stats NZ12 including SQL, coordinator5, native prices10), with2 additional coordinator SQL cases skipped. Types/scoped ESLint/diff whitespace pass. Retained SQL schemas: `pair_research_accept_ddeeb4b44381470ca6e007d39cea5855`, `poi_test_c7382bed358d405392f25b3b6c177005`, `statsnz_accept_03c6dfe3b8a1427dab21586fd04e5d6f`. Browser: Forex14, Indices5, Crypto2; combined search and compact Russian GBP/USD verified. Existing risk/entry checks remain separate from HTF bias.

The common-sense audit checks all14 retained accepted outputs against their frozen contracts: no invalid references/orientations/invalidation codes, no forced signal for unknown data;4 monetary disagreements stay visible. Cross-pair directions contain no cycle in this set. It is not expert validation or a profitability test. All45 macro slots exist; national definitions/frequencies and unverified latest releases remain explicit. Forward/news/positioning parity remains incomplete.

Files touched and purpose:

- `components/FxTracker.tsx`: compact expanded cards; asset filters intersect state/search.
- `components/PairResearch.tsx`: direction/reason, previous marker and date on hover.
- `lib/research/pair-research-view.ts`: concise presentation; preserve monetary disagreement and abstention.
- `lib/fx-tracker/presentation.ts`: catalog-based Forex/index/crypto/commodity classification.
- `lib/i18n-ru.ts`: brief Russian filter/action labels.
- `data/market-catalog.json`: two additive native USD/PLN series; existing identities retained.
- `data/price-location.json`: include USD/PLN in native acquisition.
- `lib/research/currency-research-facts.ts`: common five-field source contracts, deterministic transforms and cutoff/freshness checks.
- `lib/research/pair-research.server.ts`: all-nine source packets/history; current transaction cutoff; native quote gate.
- `lib/research/pair-research.ts`: reject stale/invalid/future/quarantined quotes before directional eligibility.
- `ingestion/bis_policy.py`: CHF/PLN policy benchmarks.
- `ingestion/macro_adapters.py`: CHF HICP/core/GDP in the existing Eurostat adapter.
- `ingestion/economy_definitions.py`: Swiss quarterly ILO unemployment, ages15–74, SA.
- `ingestion/stats_nz.py`: exact native core grouping, published annual changes and release binding.
- `ingestion/price_location.py`: retry quarantined D1 despite a same-day check; bound D1 acquisition by UTC date.
- `docs/prompts/pair-analyst-v1.md`: comparable-unit/definition discipline and brief displayed reasons.
- `docs/prompts/pair-verifier-v1.md`: matching macro comparability/staleness checks.
- `tests/fx-tracker/presentation.test.mjs`: asset identity and combined filters.
- `tests/fx-tracker/contracts.test.mjs`: additive catalog size; legacy universe unchanged.
- `tests/market/currency-research-facts.test.mjs`: all-nine contracts, transforms, exact history, future/unit/staleness failures.
- `tests/market/pair-research-view.test.mjs`: monetary conflict, neutral rates, missing entries and old/unknown results.
- `tests/market/pair-research.test.mjs`: invalid/quarantined quote gate.
- `tests/market/price-location.test.mjs`: additive USD/PLN scope.
- `tests/market/price-location.test.py`: native identities, quarantined same-day refresh and D1 date boundary.
- `tests/market/economy-sources.test.py`: CHF/PLN contracts; distinguish macro series from previously added OIS feeds.
- `tests/market/stats-nz.test.py`: published core basis, wrong grouping/change rejection and expanded SQL batch counts.
- `reports/daily-sources-2026-10-21.json`: frozen45-field lineage/coverage and14-output consistency audit.
- `docs/pair-research-methodology.md`: implemented common-source/display/quote rules and remaining limits.
- `docs/project-overview.md`: current status/checkpoint.
- `docs/fx-tracker-migration.md`: this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task record.

Temporary files in `/private/tmp/daily-polish-20261020/`: `source-audit.json` (initial gaps), `plan.json`, `final-plan.json`, `common-sense-audit.json` (read-only snapshots), `node-tests.log` (checks), `daily-final.png` (UI proof); `ui-edit.py`, `sources-edit.py`, `packet-edit.py`, `complete-sources.py`, `fix-types.py`, `nzd-core-edit.py`, `tests-edit.py`, `final-fixes.py`, `currency-research-facts.ts` (edit staging), `refresh-pln.py` (bounded native acquisition). No files deleted/moved/renamed or commit/push.


## Daily research rollout and forward evaluation — 2026-10-21

Executed fresh two-stage reviews, targeted explicit repairs, source intake, failure checks and a frozen forward evaluator within the existing architecture. At11:42UTC14 reviewed FX rows match current context. Shared actual day cost:$0.131300/$0.25; compact full-chain reservation:$0.240157. No additional paid calls are needed for verification. Day/context rollover, missing sources and budget stops preserve dated prior results.

Manual GBP/USD Long and AUD/NZD/EUR/JPY/USD/CAD Short checks retain monetary conflicts. Withdrew two false H4-to-D1 claims from run56510c9b-f57e-44f2-9921-3fc3c2ed3596; replacement966182ce-31c0-4edf-8a8c-3a582d8eb157 passes corrected review and host gates. Do not equate two model calls with independent expertise.

Source completion is partial:9 currencies have45 common macro fields;7 publisher groups use existing RSS. Dated policy excerpts exist for5 currencies at cutoff. AUD/EUR lack matching excerpts; NZD/PLN lack verified automated feeds. Comparable forwards remain4/9; CHF/PLN scores, some latest-release proofs and complete news/positioning remain unavailable. RBA next-meeting futures tracking and spot CORRA are not interchangeable with the existing forward contract; neither was substituted.

Checks:352 Node tests;14 Python refresh-worker,2 policy collector and14 RSS tests; TypeScript/scoped ESLint; isolated research SQL `pair_research_accept_56363eada20948939777a92842cef539`; RSS SQL `news_feed_accept_ce0182a5f6ae4c2a876ce3db3e0a036b`. Python independently verifies both artifact manifests, earliest-publication cohort sampling, future-only entries, null unmatured returns and3 retained withdrawn samples. Browser verifies the compact GBP/USD card, Forex filter and search. No production build, full coordinator HTTP acceptance, remote deployment, commit/push or rulebook edit. No file deletion/move/rename.

Files touched and purpose:

- `lib/research/pair-research.ts`: compact model transport, explicit H4 candle scope, single-pair direction schemas and deterministic D1 candle-claim gate.
- `lib/research/pair-research.server.ts`: shared policy facts, method fingerprint, native source H4 clock, exact budget reason and explicit withheld-subset review.
- `lib/research/pair-research-store.server.ts`: newly known, dated official policy evidence marks affected older reviews previous.
- `lib/research/pair-research-view.ts`: brief Russian technical labels; no factual rewrite.
- `lib/research/currency-policy-context.ts`: shared publisher registry, title/date/host/freshness gates and bounded excerpts. HTTP publisher links are retained as metadata only; no fetch/upgrade.
- `lib/research/currency-policy-context.server.ts`: shared revision/feed-health reader; no new evidence store.
- `data/currency-policy-publishers.json`: nine-currency publisher/source registry; unsupported feeds explicit.
- `ingestion/rss_news.py`: RSS2 Dublin Core publication dates for SNB.
- `ingestion/currency_policy_news.py`: bounded official collectors through existing RSS cadence/backoff, continuing after a publisher failure.
- `ingestion/fx_tracker_refresh.py`: explicit full Refresh checks policy publishers after source acquisition and before AI; partial failures retain successful data.
- `database/migrations/063_currency_policy_news.sql`: additive BoE/SNB metadata sources/feeds; applied locally.
- `database/seed.sql`: same sources for fresh installs.
- `docs/prompts/pair-analyst-v1.md`: distinguish supplied H4 candles from D1 structure.
- `docs/prompts/pair-verifier-v1.md`: exact neutral/invalidation mapping and H4/D1 scope check.
- `lib/research/pair-research-study.mjs`: immutable live-prediction sampling, source-bound future clock,20-session outcomes and common controls.
- `scripts/pair-research-outcomes.mjs`: read-only frozen study export, original implementation and artifact hashes.
- `package.json`: `daily:outcomes` command.
- `tests/market/pair-research.test.mjs`: compact packet, exact single-pair schema and candle-scope regressions.
- `tests/market/pair-research.integration.mjs`: isolated shared-news dependencies for research SQL acceptance.
- `tests/market/pair-research-status.test.mjs`: affected/unrelated/future policy and context rollover checks.
- `tests/market/currency-policy-context.test.mjs`: publisher/date/knowledge/freshness and metadata-only official URL cases.
- `tests/market/currency-policy-news.test.py`: collector cadence/failure continuation.
- `tests/market/rss-news.test.py`: actual SNB Dublin Core timestamp case.
- `tests/fx-tracker/worker.test.py`: combined-refresh policy phase isolation/ordering.
- `tests/market/pair-research-study.test.mjs`: first-publication sampling, neutral/withheld, withdrawals, cohorts, future prices, missing bars and common controls.
- `reports/daily-research-2026-10-21.json`: dated coverage/cost/output/withdrawal/check audit.
- `reports/pair-research/2026-10-21-initial/{implementation,protocol,inputs,observations,summary,completed}.json`: six immutable initial study artifacts.
- `reports/pair-research/2026-10-21-final/{implementation,protocol,inputs,observations,summary,completed}.json`: six immutable final artifacts;48 development rows,9 cohorts,0 matured,5 pending,43 legacy clock gaps.
- `docs/pair-research-methodology.md`: implemented policy/budget/repair/evaluation contracts and limits.
- `docs/project-overview.md`: verified current checkpoint and remaining source/outcome work.
- `docs/fx-tracker-migration.md`: this file ledger and evidence.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task outcome.

Temporary evidence under `/private/tmp/daily-next-20261021/`: no-call plans, source/model result snapshots, test logs, repair/install scripts, documentation staging and final browser proof. Credentials remain in existing ignored storage and were not printed. Existing unrelated dirty files were preserved.


## MA20 and closed-candle audit — 2026-10-21

At12:06UTC, independent Decimal arithmetic matches all15 current native SMA20 values; fresh GBP/USD, EUR/JPY and USD/JPY D1 windows match source values. No current native MA changed. Fixed two edge cases: a10–19-bar legacy mean labelled MA20, and a cached forming OHLC snapshot becoming closed through elapsed time. Preserved the first post-close source confirmation even for unchanged prices. Migration064 added15 references from existing retained batches. Original OHLC, source dates, captures and old context/research rows remain unchanged. No paid model call;14 retained FX reviews become previous under context-v15. No new weights or H4 MA introduced.

Checks:359 Node tests (including untouched legacy fixture parity);10 Python normalization checks; TypeScript/scoped ESLint; POI SQL `poi_test_dcbe79daa2cb45678a142740857bb0d7`; research SQL `pair_research_accept_d44b6b16871c42fcba35aa0f00cbcba8`; read-only outcome exporter with final-source gating. The additive migration is idempotent and historical reads cannot acquire later confirmation early. No production build, full coordinator acceptance, remote deployment or commit/push. New full-chain no-call bound:$0.243155, within$0.25; no model charge.

Provider D1 labels remain distinct from proven session boundaries. Twelve Data documents daily timezone as exchange-local/parameter ignored. The conservative UTC date-label cutoff does not promise equality with another broker's candles or EMA20. No forecast-accuracy/edge claim.

Files touched and purpose:

- `lib/market/price-location.ts`: shared closed-bar check requires post-close collection; use it for POI, ATR and weekly inputs. Forming H4 can still consume existing POIs, never confirm new ones.
- `lib/market/price-location.server.ts`: carry immutable source collection time into native bars.
- `lib/market/daily-bias.ts`: shared confirmed-close gate; explicit D1 SMA20 window, last close and20 bar IDs.
- `lib/market/context-contract.ts`: context-v15 separates corrected reads from retained versions.
- `lib/fx-tracker/calculations.js`: exact20-bar warmup; conservative UTC date-label and original collection cutoff; remove unused Warsaw-date helpers.
- `lib/fx-tracker/analysis.ts`: pass per-market acquisition times; synthetic DXY uses the earliest constituent acquisition.
- `lib/research/pair-research.ts`: omit repeated window bar IDs from model transport, retain original packet.
- `lib/research/pair-research.server.ts`: missing D1 side is unknown, not equal to MA20.
- `database/migrations/064_poi_closed_confirmation.sql`: additive first unchanged post-close confirmation; reproject existing cache batches without changing source times/values.
- `database/schema.sql`: same confirmation function for fresh installs.
- `scripts/pair-research-outcomes.mjs`: evaluate only bar revisions collected after close.
- `docs/prompts/pair-analyst-v1.md`: explicit SMA/D1/window and H4 distinction.
- `docs/prompts/pair-verifier-v1.md`: same MA/timeframe facts for independent review.
- `tests/fx-tracker/ma20.test.mjs`: exact20 observations, UTC/Warsaw midnight, cached provisional D1 after midnight.
- `tests/market/daily-bias.test.mjs`: exact native window, forming D1/H4 isolation and source-confirmed trigger.
- `tests/market/price-location.test.mjs`: elapsed time cannot finalize POI source candles.
- `tests/market/price-location.integration.mjs`: unchanged post-close proof, deduplication, idempotence and historical availability.
- `reports/ma20-audit-2026-10-21.json`: frozen before/after values,300 MA input rows, source comparisons and limitations.
- `docs/daily-bias-methodology.md`: exact calculation and finality contract.
- `docs/pair-research-methodology.md`: same source/window contract and remaining session limitation.
- `docs/project-overview.md`: current verified checkpoint.
- `docs/fx-tracker-migration.md`: this file ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append audit outcome.

Temporary `/private/tmp/ma20-audit-20261021/` holds before/after snapshots, credential-free provider responses, migration counts, no-call plan, test logs, edit/documentation scripts and six read-only outcome artifacts. No source key logged; no files deleted/moved/renamed. Unrelated dirty changes preserved.


## Common FX data standard — 2026-10-21

Delivered one checked base contract for14 FX pairs. At12:33UTC,14/14 pass required coverage,9 currencies have numeric monetary scores and45 common macro slots exist. CHF/PLN use shared BIS policy history and the same formula/freshness rules. Separate monetary v3 registry expands the common peer median; coefficients/neutral band stay unchanged. Decimal checks confirm all9 scores and unchanged11 existing pair gaps. USD/CHF, EUR/CHF and USD/PLN gain numeric comparisons. Old full-fundamental rubric/configs/publications/captures remain intact. Old AI reviews are previous under context-v16; no model call or synthetic review.

Every currency has the same score, forward and five macro slots. Missing is null. Required coverage checks source IDs/currency/known-at/window/freshness; optional forwards and policy news stay separate. Current optional coverage remains4/9 forwards and5/9 matching policy excerpts. AUD/EUR excerpts, verified NZD/PLN feeds and complete news/positioning/latest-release proof remain missing. Fixed title/date filtering before policy-query limit; this prevents available decisions being buried by newer speeches but does not invent absent articles. No UI labels/panels added.

Verification:366 Node tests, TypeScript/scoped ESLint and whitespace pass. Monetary SQL `monetary_accept_ae9243a78fbf4ec5907a28f9a862013f` covers9 currencies, three new pairs, source failures, date rollover, review identity and immutable evidence. Research SQL `pair_research_accept_3902321faeb94b34935dd03a15e0ef51` includes a decision behind110 newer speeches. Independent Decimal audit confirms9 scores and11 unchanged old gaps; old7-currency/legacy tests pass. No production build, remote deployment, commit/push or paid call. No-call full-chain bound:$0.238973 under$0.25/day UTC/run. Running Daily API returns200 with14 scored FX comparisons and context-v16.

Files touched and purpose:

- `data/monetary-economies.json`: separate9-currency monetary registry; full-fundamental registry unchanged.
- `data/monetary-support-v3.json`: common9-currency median with unchanged coefficients and explicit input bases.
- `data/daily-bias-v3.json`: CHF/PLN support; existing entry/risk thresholds unchanged.
- `lib/research/monetary-support.server.ts`: declared universe, shared CHF/PLN history, dynamic completeness and monthly-history gate.
- `lib/research/monetary-expectations.ts`: v3 nine-row forward/policy combination; connected bad forwards still block.
- `lib/research/fundamental-pair-study.mjs`: declared-universe size, preserving default7-currency historical arithmetic.
- `lib/research/monetary-review.ts`: exact declared coverage; reject empty/partial output, retain source/call independence.
- `lib/market/daily-bias.ts`: active v3 policy.
- `lib/market/currency-bias.ts`: same v3 neutral-band policy.
- `lib/market/context-contract.ts`: context-v16 retains old reviews as previous.
- `lib/research/currency-policy-context.ts`: shared policy-title pattern.
- `lib/research/currency-policy-context.server.ts`: filter title/publisher date before bounded selection.
- `lib/research/pair-data-standard.ts`: uniform slots, missing/stale/optional coverage and common matrix.
- `lib/research/pair-research.ts`: optional standard metadata, compact repeated monetary lineage/definitions in transport; raw evidence retained.
- `lib/research/pair-research.server.ts`: shared slot normalization, coverage and active-method fingerprints.
- `scripts/daily-pair-data.mjs`: no-provider/no-model matrix through the same builder.
- `scripts/monetary-support.mjs`: declared-universe review preflight.
- `scripts/daily-bias-backtest.mjs`: freeze active v3 configs alongside historical v2, avoiding implementation/config mismatch.
- `package.json`: `daily:data` command.
- `docs/prompts/pair-analyst-v1.md`: common mandatory/optional slots; null is not zero.
- `docs/prompts/pair-verifier-v1.md`: same data contract and missing-input checks.
- `docs/prompts/monetary-analyst-v1.md`: declared universe rather than fixed7.
- `docs/prompts/monetary-verifier-v1.md`: same common peer set and complete review.
- `tests/market/pair-data-standard.test.mjs`: slot parity, zeros, missing/stale/future/wrong-currency/evidence-free inputs, MA integrity and source immutability.
- `tests/market/monetary-expectations.test.mjs`: nine-currency score arithmetic and forward gates.
- `tests/market/monetary-review.test.mjs`: nine-currency complete review, partial/empty rejection; old7 fixture retained.
- `tests/market/monetary-support.integration.mjs`: expanded9-country source fixture and three CHF/PLN comparisons.
- `tests/market/pair-research.integration.mjs`: older policy decision remains selectable after110 newer speeches.
- `tests/market/daily-bias.test.mjs`: CHF/PLN support; existing risk gates preserved.
- `reports/pair-data-standard-2026-10-21.json`: coverage, nine scores/original evidence, old/new pair gaps and independent arithmetic audit.
- `docs/project-overview.md`: verified current checkpoint.
- `docs/pair-research-methodology.md`: common FX packet and remaining optional gaps.
- `docs/daily-bias-methodology.md`: current9-currency support.
- `docs/fundamental-ranking-method.md`: separate full-fundamental and monetary universes/current method.
- `docs/fx-tracker-migration.md`: this ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append task outcome.

Temporary `/private/tmp/pair-standard-20261021/`: original/final packets, score packet, matrix/no-call plans, test logs and edit/documentation scripts. No keys printed; no file deleted/moved/renamed; unrelated edits preserved.


## Independent FX bias audit — 2026-10-21

Audit only.15 ranked findings,14-pair matrix and explicit untested scope in `docs/fx-bias-audit-2026-10-21.md`.4 P1 concern semantic verification, provider session identity, current-result renewal and mixed monetary horizons. Arithmetic passes:14 SMA20 windows/280 confirmed stored bars and9 scores.379 Node/214 Python checks, lint, types,15 remaining SQL suites and isolated production build pass. Full gate fails Positions/context (old7-currency/context-v14 fixture) and lifecycle (missing new policy collector in copied fixture). Their later assertions were not reached. No new paid model/provider collection, production algorithm/source/position/output change, commit or remote deployment. Local snapshot readers can persist derived contexts.

Files touched and purpose:

- `docs/fx-bias-audit-2026-10-21.md`: all15 findings by priority,14-pair assessment, sources, scope and repair order.
- `reports/fx-bias-audit-2026-10-21/evidence.json`: frozen packet/live views, negative tests,280 native inputs, score replay, real false acceptances/withdrawals, budget and SQL/source evidence.
- `reports/fx-bias-audit-2026-10-21/reproduce.mjs`: synthetic two-call publication/coverage/currentness probes; no paid calls.
- `reports/fx-bias-audit-2026-10-21/reproduce-sql.mjs`: last-good retention stress in a new retained schema; production budget/source reads only.
- `reports/fx-bias-audit-2026-10-21/reproduce-numeric.py`: independent Decimal replay, no production calculation imports.
- `reports/fx-bias-audit-2026-10-21/full-check.log`: full gate until first failure.
- `reports/fx-bias-audit-2026-10-21/remaining-checks.log`: remaining SQL/lifecycle/build results.
- `reports/fx-bias-audit-2026-10-21/daily-expanded-ax.txt`: browser confirmation of all14 previous FX conclusions.
- `reports/fx-bias-audit-2026-10-21/daily-gbp.png`: visible prior-review/budget state.
- `reports/fx-bias-audit-2026-10-21/manifest.json`: artifact integrity hashes.
- `docs/project-overview.md`: current audit checkpoint; earlier historical claims retained.
- `docs/fx-tracker-migration.md`: this file ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append-only task record.

All three packaged reproduction commands pass execution; they intentionally report existing defects rather than asserting those defects as correct behavior. SQL reproduction retains `fx_bias_audit_623650e677bc46b6960bf47eca611247` plus a second packaged-run schema recorded in `/private/tmp/fx-independent-audit-20261021/packaged-sql.log`. Current evaluation:48 development decisions/9 cohorts,0 matured,5 pending,43 unknown legacy clocks. Temporary detailed evidence remains `/private/tmp/fx-independent-audit-20261021/`. No file deleted/moved/renamed; unrelated edits preserved.


## FX bias repair plan — 2026-10-21

Planning only. Mapped all15 audit findings to7 ordered stages with publication, session, arithmetic, lifecycle, source and end-to-end acceptance gates. Restore failing fixtures without weakening assertions; typed factual claims; verify native D1 boundaries before rebuilding technical evidence; propose a common9-currency monetary baseline with separate matched forwards; unify pair fingerprints/currentness, retry, retention and budget; verify due releases; finish cross-pair filters/compact explanations; then freeze prospective evaluation. Preserve existing architecture, archives/captures and$0.25/day UTC allowance. No implementation, paid call, tests/build, provider collection, deployment or commit.

Files touched and purpose:

- `docs/fx-bias-fix-plan.md`: proposed7-stage repair plan, all15 finding references and completion gates.
- `docs/project-overview.md`: plan checkpoint and unresolved design decisions.
- `docs/fx-tracker-migration.md`: this task ledger.
- Vault `/Users/vladmuklanovich/Documents/Brain/log.md`: append-only planning record.

The audit/evidence/hash manifest remains unchanged. No source file deleted/moved/renamed; unrelated edits preserved.


## FX bias repair — 2026-10-21

Implemented factual/session/monetary/currentness fixes in the existing stores/workers. Full400 Node/214 Python, SQL,21 process cases and build/API checks pass. Six current real reviews;1 invalid candidate blocked;7 await allowance. New spend$0.065897; shared total$0.197197. Source/forecast limits and exact proofs:[repair report](fx-bias-repair-2026-10-21.md).

Every app file touched by this repair (unrelated existing edits preserved):

| File | Purpose |
|---|---|
| `lib/research/pair-claims.ts` | typed factual claims and bilingual rendering |
| `lib/research/pair-research.ts` | v3 schemas, deterministic publication checks and limited scopes |
| `lib/research/pair-data-standard.ts` | finite, ordered, positive, source-bound evidence gates |
| `lib/research/pair-research.server.ts` | bounded changed-pair batches, reuse, retries and retained blocked states |
| `lib/research/pair-research-store.server.ts` | latest-per-pair retention and active-contract currentness |
| `lib/research/pair-research-contract.server.ts` | active methodology, prompt and model identity |
| `lib/research/pair-packet.server.ts` | shared frozen packet builder without context recursion |
| `lib/research/pair-research-fingerprint.ts` | pair decision identity separate from check metadata |
| `lib/research/pair-research-queue.ts` | ready-pair, allowance and retry policy helpers |
| `lib/research/fundamental-budget.server.ts` | shared remaining-allowance preflight; atomic reservation retained |
| `lib/research/monetary-support.server.ts` | active comparable policy v4 and explicit forward horizons |
| `lib/research/monetary-expectations.ts` | attach forwards without selective score replacement |
| `lib/research/currency-research-facts.ts` | exact release-proof status and expiry |
| `lib/research/currency-policy-context.server.ts` | query-only reader type for shared packet construction |
| `lib/research/economy-history.server.ts` | query-only reader type |
| `lib/market/economies.server.ts` | query-only reader type |
| `lib/research/pair-research-view.ts` | show material counter in compact reason |
| `lib/research/pair-research-study.mjs` | versioned Sydney/DST entry and outcome clock |
| `lib/market/fx-session-clock.mjs` | explicit labelled research session and DST boundaries |
| `lib/market/utc-session.ts` | six-confirmed-H4 daily reconstruction; filename preserved |
| `lib/market/price-location.ts` | derived session eligibility, weekly adjacency and weekend lifecycle coverage |
| `lib/market/price-location.server.ts` | derive FX D1 and all14 common market states |
| `lib/market/daily-bias.ts` | versioned session adjacency and retained source identity |
| `lib/market/currency-bias.ts` | compare only matching forward dates/horizons |
| `lib/market/context-contract.ts` | context v17 |
| `lib/fx-tracker/repository.server.ts` | one repeatable-read cutoff for context/research reads |
| `lib/fx-tracker/calculations.js` | opt-in cross-pair/session classification; legacy defaults unchanged |
| `lib/fx-tracker/daily-markets.ts` | project shared FX states, including added crosses |
| `lib/i18n-ru.ts` | Russian neutral label |
| `data/price-location.json` | v4 research-clock metadata |
| `data/monetary-support-v4.json` | comparable9-currency observed-policy method; v1–v3 preserved |
| `database/migrations/065_pair_research_validations.sql` | additive immutable validation evidence |
| `database/schema.sql` | bootstrap validation table/index/trigger |
| `docs/prompts/pair-analyst-v2.md` | typed-claim analyst instructions |
| `docs/prompts/pair-verifier-v2.md` | independent scope/omission review |
| `scripts/daily-bias-backtest.mjs` | retain new method/session implementation dependencies |
| `scripts/pair-research-outcomes.mjs` | versioned daily outcomes and complete entry-session extraction |
| `scripts/check.mjs` | include runtime prompt/method docs in isolated build copies |
| `docs/fx-bias-fix-plan.md` | implementation and remaining acceptance state |
| `docs/fx-bias-repair-2026-10-21.md` | findings resolved, proof and explicit remaining limits |
| `docs/pair-research-methodology.md` | active v3 claims, clock, common rates and lifecycle |
| `docs/daily-bias-methodology.md` | shared FX research clock/state contract |
| `docs/fundamental-ranking-method.md` | active v4 versus archived mixed-horizon v3 |
| `docs/project-overview.md` | current repair checkpoint |
| `docs/fx-tracker-migration.md` | this complete change ledger |
| `tests/market/fixtures/pair-research.mjs` | canonical numeric typed-claim fixture |
| `tests/market/pair-research.test.mjs` | semantic/translation/timeframe, scope, budget and chain regressions |
| `tests/market/pair-data-standard.test.mjs` | invalid technical lineage/time/range cases |
| `tests/market/pair-research-status.test.mjs` | pair/method invalidation, unchanged reuse and expiry |
| `tests/market/pair-research.integration.mjs` | immutable SQL, shared-budget races,102 partial updates, validation and precise cutoffs |
| `tests/market/pair-research-queue.test.mjs` | eligibility, complete-chain bounds and retry policy |
| `tests/market/pair-research-view.test.mjs` | visible material counter |
| `tests/market/pair-research-study.test.mjs` | prospective Sydney/DST outcome clock |
| `tests/market/currency-research-facts.test.mjs` | release binding, knowledge and expiry |
| `tests/market/currency-bias.test.mjs` | base/quote arithmetic and unmatched forward rejection |
| `tests/market/monetary-expectations.test.mjs` | score invariance and own-source forward horizons |
| `tests/market/monetary-support.integration.mjs` | v4 SQL arithmetic/deltas and optional-forward isolation |
| `tests/market/utc-session.test.mjs` | six-bar provenance, closure, gaps, DST and weekly boundaries |
| `tests/positions/integration.mjs` | active9-currency/context-v17 and preserved captures |
| `tests/fx-tracker/lifecycle.integration.mjs` | offline policy acquisition, isolated research tables/lock and disabled fixture AI |
| `tests/fx-tracker/module-loader.mjs` | load shared.mjs clock in pure tests |
| `tests/fx-tracker/research-state.test.mjs` | all14 state parity and forming next-label sessions |
| `reports/fx-bias-repair-2026-10-21/acceptance.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/daily-gbp.png` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/data-matrix.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/full-check.log` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/implementation.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/intervals.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/live-status.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/method-comparison.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/numeric-replay.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/packet.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/pilot.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/production-smoke.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/remaining.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/replay.py` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/revalidation.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/runtime-probes.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/source-checks.json` | retained repair evidence/reproduction; see report |
| `reports/fx-bias-repair-2026-10-21/verify-pipeline.mjs` | retained repair evidence/reproduction; see report |
| `reports/pair-research/2026-10-21-repair/completed.json` | frozen prospective evaluation;0 matured outcomes |
| `reports/pair-research/2026-10-21-repair/implementation.json` | frozen prospective evaluation;0 matured outcomes |
| `reports/pair-research/2026-10-21-repair/inputs.json` | frozen prospective evaluation;0 matured outcomes |
| `reports/pair-research/2026-10-21-repair/observations.json` | frozen prospective evaluation;0 matured outcomes |
| `reports/pair-research/2026-10-21-repair/protocol.json` | frozen prospective evaluation;0 matured outcomes |
| `reports/pair-research/2026-10-21-repair/summary.json` | frozen prospective evaluation;0 matured outcomes |

`reports/fx-bias-repair-2026-10-21/manifest.json` binds artifact hashes. Database: additive migration065, normal free source-check/cache/revision/context records,5 paid chains and6 immutable validation rows. Existing source values, histories and Positions are preserved. Tests use retained isolated schemas/builds. Vault:`/Users/vladmuklanovich/Documents/Brain/log.md` appends the task record. No file deletion/move/rename, commit/push, remote deployment or scheduler.


## Dated daily allowance and14-pair completion — 2026-10-21

Owner chose$0.50 total for today. Grant expires at22 October00:00UTC; standing$0.25/day/run and model/method stay unchanged.14/14 current analyses; actual day cost$0.313197, no unknown hold.403 Node/fast Python, shared-budget SQL and UTC/Warsaw expiry checks pass. Revalidation reuses14 at$0. [Acceptance/limits](fx-bias-allowance-2026-10-21.md).

| File | Purpose |
|---|---|
| `lib/research/fundamental-budget-policy.ts` | pure dated/feature-scoped allowance validation and UTC expiry |
| `lib/research/fundamental-budget.server.ts` | apply and retain authorization inside existing atomic ledger reservation |
| `data/fundamental-daily-allowance.json` | owner-authorized$0.50 ceiling for21 October UTC only |
| `tests/market/fundamental-budget-policy.test.mjs` | valid/invalid grants, feature/base isolation, UTC and Warsaw expiry |
| `docs/fx-bias-allowance-2026-10-21.md` | current14-pair acceptance, costs, recovery and limits |
| `docs/project-overview.md` | current completion checkpoint; preserve earlier historical state |
| `docs/fx-bias-fix-plan.md` | record14-pair live acceptance and remaining source/evaluation gaps |
| `docs/fx-bias-repair-2026-10-21.md` | link the later completion without rewriting its historical result |
| `docs/operations.md` | dated allowance operation, scope and expiry |
| `docs/fx-tracker-migration.md` | this file ledger |
| `reports/fx-bias-repair-2026-10-21/live-status.json` | status-only preflight refresh; no model/source mutation |
| `reports/fx-bias-repair-2026-10-21/manifest.json` | retain old/new hash and explain status refresh |
| `reports/fx-bias-allowance-2026-10-21/aud-nzd.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/authorization.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/batch-failure.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/fast-check.log` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/implementation.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/live-status.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/permanent-config-before.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/policy-tests.log` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/prior-repair-manifest.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/recovery.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/repair-status-refresh.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/sql-check.log` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/usd-pln.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/verification.json` | retained allowance/acceptance evidence; report explains each stage |
| `reports/fx-bias-allowance-2026-10-21/manifest.json` | artifact checksums for this completed increment |

Database: normal immutable run/output/budget/validation records only; no schema or Position change. Existing failed outputs remain. Vault:`/Users/vladmuklanovich/Documents/Brain/log.md`, append task record. No `.env`/permanent-config edit, file deletion/move/rename, commit/push, deployment or new scheduler.


## Audit follow-up and label removal — 2026-10-21

Removed the requested suffix. Currentness remains a backend fact; hiding it does not close finding3. Updated all15 statuses:2/3/8 partial,5/14 open; other reproduced defects fixed.64 targeted tests, TypeScript, scoped ESLint and browser check pass. No paid/model/provider call or full-gate rerun.

| File | Purpose |
|---|---|
| `components/PairResearch.tsx` | Remove the visible EN/RU previous-analysis suffix; retain cutoff/currentness attributes |
| `docs/fx-bias-fix-plan.md` | Per-finding status, evidence and remaining priorities |
| `docs/project-overview.md` | Current follow-up checkpoint; preserve16:34 historical acceptance |
| `docs/fx-tracker-migration.md` | This file ledger |
| `reports/fx-bias-status-2026-10-21/status.json` | Read-only live availability/coverage and unchanged-bar comparisons |
| `reports/fx-bias-status-2026-10-21/findings.json` | Structured statuses for all15 findings |
| `reports/fx-bias-status-2026-10-21/tests.log` |64 targeted regression results |
| `reports/fx-bias-status-2026-10-21/daily-no-previous.png` | Browser proof of the requested UI change |
| `reports/fx-bias-status-2026-10-21/manifest.json` | Artifact hashes |

Vault:`/Users/vladmuklanovich/Documents/Brain/log.md`, append query/change record. No analysis/method/source/Position rewrite, file deletion/move/rename, commit/push or deployment. Larger HTF/source changes were assessed, not implemented.


## HTF quote revalidation and release audit — 2026-10-21

Fixed the reproduced tick-invalidation defect without changing scores, horizon, source contracts or publication gates. Decision identity uses acquired-price side of closed-D1 SMA20; exact ticks/forming-H4 labels remain archived. New closed bars, numeric relations, relevant macro/policy/news, method and source eligibility still invalidate. Old contracts are not promoted.

408 Node / 214 Python tests, 15 PostgreSQL steps, 21 lifecycle cases and isolated production build pass. All 14 stored-input comparisons pass. After real free price acquisition changed all 14 quotes, 9 newly accepted reviews remain current and revalidate for $0, preserving original publication dates. Five new candidates are withheld: EUR/JPY and EUR/CHF omit opposing rate evidence; NZD/USD, USD/CAD and USD/CHF receive verifier issues. Older versions remain available. No repeated sampling for approval.

Latest-release flags now use exact shared proof validation, including native values before transformations and the 24-hour bound. Still 11 of 45 slots are certified latest. CHF/PLN source checks renewed without value changes. ABS labour returns 503; Stats NZ CPI is release-due. No synthetic proof or replacement source. Six paid calls cost $0.090473 this task; day actual $0.403670/$0.50, hold $0. Standing $0.25/day/run unchanged. One command with an unknown pair ID stopped before any API call, then used the actual catalogue. No commit/push, remote deployment, schema or Position changes.

| File | Purpose |
|---|---|
| `lib/research/pair-research-fingerprint.ts` | Numeric MA-side quote identity; preserve closed evidence/coverage invalidation |
| `lib/research/pair-research-contract.server.ts` | Include shared release validator in method identity |
| `lib/research/currency-research-facts.ts` | Exact latest-release certification before native-to-derived transformations |
| `lib/research/release-readiness.ts` | Reject missing/malformed proof and snapshot lists safely |
| `tests/market/pair-research-status.test.mjs` | Same-side quotes, crossings, closure changes, expiry/recovery and original timestamps |
| `tests/market/currency-research-facts.test.mjs` | Mismatched/expired/malformed proofs and native-index binding |
| `tests/market/pair-research.integration.mjs` | Real SQL reuse/crossing regression |
| `docs/pair-research-methodology.md` | Implemented HTF lifecycle and exact release verification rules |
| `docs/project-overview.md` | Current checkpoint and honest source/publication limits |
| `docs/fx-bias-fix-plan.md` | Update finding 3, retain 2/5/8/14 limits and failed-candidate status |
| `docs/fx-tracker-migration.md` | This file ledger |
| `reports/fx-bias-htf-2026-10-21/preflight.json` | All 45 source slots, exact proof bindings and budget preflight |
| `reports/fx-bias-htf-2026-10-21/input-replay.json` | All 14 historical input comparisons; explicitly not old-contract approval |
| `reports/fx-bias-htf-2026-10-21/final-status.json` | Real quote changes, current/withheld rows, API, budget and zero-cost validation |
| `reports/fx-bias-htf-2026-10-21/review-runs.json` | Three immutable live runs with exact packets, prompts and both model responses |
| `reports/fx-bias-htf-2026-10-21/full-check.log` | Full quality-gate evidence |
| `reports/fx-bias-htf-2026-10-21/abs-labour.log` | Actual failed ABS acquisition |
| `reports/fx-bias-htf-2026-10-21/statsnz-cpi.log` | Actual overdue Stats NZ acquisition |
| `reports/fx-bias-htf-2026-10-21/quote-refresh.log` | Real source-only refresh job |
| `reports/fx-bias-htf-2026-10-21/source-checks.json` | Source commands/results, no fabricated observations or paid acquisition |
| `reports/fx-bias-htf-2026-10-21/implementation.json` | Exact changed runtime/test sources and active contract |
| `reports/fx-bias-htf-2026-10-21/verify.py` | Offline artifact/numerical/state consistency replay |
| `reports/fx-bias-htf-2026-10-21/manifest.json` | SHA-256 completion hashes and test/cost summary |

Vault: `/Users/vladmuklanovich/Documents/Brain/log.md`, append task record. Earlier reports preserved. No file deletion/move/rename.


## Lean Daily and separate analysis — 2026-10-22

Implemented the approved reduction without removing source validation, shared budget or stored evidence. Daily uses two explicit actions and a lean projection. Archived conclusions are unavailable as current directions. Complete only a sole missing-counter failure using retained factual codes before the independent verifier; preserve raw output. AUD/USD now has an accepted current Long with falling MA20/negative H4 counter.10/14 current at07:17UTC; AUD/JPY, NZD/USD, USD/CHF and USD/JPY withheld. No repeated sampling to force acceptance.

422 Node/215 Python, SQL, production build and24 isolated process cases pass. The first full gate ran21 original lifecycle cases; the additional scope/projection/analysis cases passed in the separate final24-case run. One premature parallel lifecycle invocation stopped on its occupied fixture port before creating a test schema; it was rerun after the gate released the port. No production failure. Last CSS wrapping adjustment verified in browser after the full build. Lean payload83,649 bytes versus about1.9MB; server-side context still costs about6s in dev. New paid calls$0.094933, day$0.163228/$0.25. No cap change or trade/score/source-history rewrite. No commit/push or remote deployment.

| File | Purpose |
|---|---|
| `lib/fx-tracker/daily-snapshot.ts` | Dedicated Daily projection; preserve displayed screening/expiry and omit archived payloads. |
| `app/api/fx-tracker/route.ts` | Optional lean view; preserve default full API. |
| `app/daily/page.tsx` | Send lean initial state to the client. |
| `app/api/fx-tracker/refresh/route.ts` | Authorize and validate separate daily/analysis scopes. |
| `lib/fx-tracker/repository.server.ts` | Queue existing persisted singleton job with the appropriate worker. |
| `scripts/daily-analysis-worker.mjs` | Explicit retained-input analysis job; existing budget/gates; no acquisition. |
| `scripts/daily-worker.mjs` | Support the prices+screening Daily scope. |
| `ingestion/fx_tracker_refresh.py` | Daily scope skips country/policy collection and preserves source failures/history. |
| `components/FxTracker.tsx` | Separate actions; status-only active polling; remove general banners/counter and duplicate calendar. |
| `components/FxTracker.module.css` | Keep strength/actions readable on narrow screens; secondary analysis action. |
| `components/PairResearch.tsx` | Show timestamp only for an eligible current conclusion. |
| `lib/research/pair-research-view.ts` | Do not present an archived direction as current; combine duplicate MA statements. |
| `lib/research/pair-research.ts` | Complete only an otherwise valid missing factual counter before independent review. |
| `lib/i18n-ru.ts` | Translate separate analysis action/status. |
| `tests/fx-tracker/daily-snapshot.test.mjs` | Visible-state parity, original evidence preservation, screening expiry and omitted payloads. |
| `tests/fx-tracker/worker.test.py` | Daily prices+screening cannot collect country/policy data. |
| `tests/fx-tracker/lifecycle.integration.mjs` | Add three real HTTP/process checks for lean refresh/projection/separate analysis. |
| `tests/market/pair-research.test.mjs` | Bounded counter completion, raw response preservation and independent rejection. |
| `tests/market/pair-research-view.test.mjs` | Unavailable archived directions; compact statements preserve counter. |
| `README.md` | Document separate explicit actions and dated archive semantics. |
| `docs/project-overview.md` | Current checkpoint and measured limits. |
| `docs/operations.md` | Scope, scheduling, polling and budget operations. |
| `docs/pair-research-methodology.md` | Fact-only counter completion and current-only Daily rendering. |
| `docs/fx-tracker-migration.md` | Per-file completion ledger. |
| `reports/daily-simplify-2026-10-22/full-check.log` | Retained completion evidence; fixture tests and real Daily UI/status are identified separately. |
| `reports/daily-simplify-2026-10-22/lifecycle.log` | Retained completion evidence; fixture tests and real Daily UI/status are identified separately. |
| `reports/daily-simplify-2026-10-22/summary.json` | Retained completion evidence; fixture tests and real Daily UI/status are identified separately. |
| `reports/daily-simplify-2026-10-22/daily-aud.png` | Retained completion evidence; fixture tests and real Daily UI/status are identified separately. |
| `reports/daily-simplify-2026-10-22/verify.py` | Retained completion evidence; fixture tests and real Daily UI/status are identified separately. |
| `reports/daily-simplify-2026-10-22/manifest.json` | Retained completion evidence; fixture tests and real Daily UI/status are identified separately. |

Vault: `/Users/vladmuklanovich/Documents/Brain/log.md`, append task record. No file deletion, move or rename. Existing calendar/news background schedule remains; this task adds no macro or paid scheduler. Broader latest-release coverage/session alignment and predictive validation remain open.


## HTF validity and H4 cadence — 2026-10-22

Reproduced the reported AUD/USD, AUD/NZD and EUR/USD outage. The one-hour new-model-input quote gate and changed closed-H4/setup/calendar execution state were expiring an unchanged twenty-session thesis between H4 acquisitions. Added separate bounded `htf-retention-v1` reader renewal under the exact active original model contract. It does not change direction, source times or stored output; unsupported/old H4 prose is omitted. D1/MA side/macro/rates/policy/news changes, missing evidence, quarantine and native quote deadline still withhold. Current entry state remains separate. Model prompts, input/publication gates, cap and source cadence unchanged.

52 targeted research tests, research/Positions SQL (including archive immutability and actual H4 renewal), TypeScript, scoped ESLint, diff checks and isolated production build pass. Browser visibly restores AUD/USD Long, AUD/NZD Short and EUR/USD Short.10/14 current;4 previously withheld/obsolete-contract rows stay unavailable. No model API call, explicit quote acquisition, schema migration or trade rewrite; day actual remains$0.163228. Existing context resolution can retain ordinary context versions; this is not a claim that every application GET makes zero DB writes. No commit/push or remote deployment.

| File | Purpose |
|---|---|
| `lib/research/pair-research-validity.ts` | Versioned pure HTF retention; hard native quote cadence, unchanged D1/fundamentals and typed-proof checks; remove H4 clauses without changing the reviewed direction. |
| `lib/research/pair-research-store.server.ts` | Same-active-contract reader renewal; original run/cutoff/publication retained; current entry and validation policy/context/time. |
| `tests/market/pair-research-validity.test.mjs` | Reproduce two-hour expiry/H4 rollover; reject source deadlines, future/quarantined inputs, D1/MA/macro/policy changes and obsolete contracts; retain archive/entry semantics. |
| `tests/market/pair-research.integration.mjs` | Real SQL renewal with changed H4/two-hour quote; unchanged archived packet/output, expired source/crossing still withheld. |
| `README.md` | Clarify retained HTF validity versus new model inputs. |
| `docs/project-overview.md` | Current root cause, delivered behavior, measured acceptance and limits. |
| `docs/operations.md` | Bounded cadence, separate execution gates, current entry and renewal provenance. |
| `docs/pair-research-methodology.md` | Separate retained-thesis validity from immutable model analysis/publication method. |
| `docs/fx-tracker-migration.md` | This file ledger and evidence. |
| `reports/htf-validity-2026-10-22/aud-restored.png` | Retained root-cause/acceptance evidence; screenshot is the actual live app. |
| `reports/htf-validity-2026-10-22/build.log` | Retained root-cause/acceptance evidence; screenshot is the actual live app. |
| `reports/htf-validity-2026-10-22/manifest.json` | Retained root-cause/acceptance evidence; screenshot is the actual live app. |
| `reports/htf-validity-2026-10-22/positions-sql.log` | Retained root-cause/acceptance evidence; screenshot is the actual live app. |
| `reports/htf-validity-2026-10-22/research-sql.log` | Retained root-cause/acceptance evidence; screenshot is the actual live app. |
| `reports/htf-validity-2026-10-22/status.json` | Retained root-cause/acceptance evidence; screenshot is the actual live app. |
| `reports/htf-validity-2026-10-22/tests.log` | Retained root-cause/acceptance evidence; screenshot is the actual live app. |
| `reports/htf-validity-2026-10-22/verify.py` | Retained root-cause/acceptance evidence; screenshot is the actual live app. |

Vault: `/Users/vladmuklanovich/Documents/Brain/log.md`, append task record. No file deletion/move/rename. Wider source/session/edge limitations remain.


## Daily latency and public read cache — 2026-10-22

Profile: no acquisition job active; Daily5.107s first byte/API4.626s. Context computation3.979s; queries0.348s;91,948 interval bars rebuilt on every read. Added public per-process bounded cache and coalesced/serialized worker-thread calculation without changing source/model algorithms. Stream the shell independently; keep owner session plan per request. Source generation and DB health checked even for hits; exact review/proof/risk deadlines cap TTL. Browser clock also rejects expired directions. No artificial observation time, stale success on source failure or obsolete-method promotion.45s warming only within2min of demand; no acquisition/paid scheduler.

Development repeat page0.051s/API0.028s. Final isolated production cold first byte75ms, full cold data6407ms; warm page30ms/API35ms; status during calculation34ms. Cold reconstruction remains6–7s.60 targeted tests, cache/thread+research+Positions SQL, TypeScript/scoped lint/diff and real production worker/streaming/shared-cache HTTP acceptance pass.10 reviewed pairs remain current. No model/provider call by this change; day actual$0.163228 with8 budget events unchanged. No schema migration, trade rewrite, commit/push or remote deployment. Normal context retention remains.

| File | Purpose |
|---|---|
| `app/daily/page.tsx` | Stream shell, Markets and private owner plan independently; use shared public view. |
| `app/api/fx-tracker/route.ts` | Use the cache only for the Daily projection; preserve default full API and no-store. |
| `lib/fx-tracker/daily-read-cache.ts` | Single-flight public snapshot; serialized generations, TTL/deadline, explicit failure/retry. |
| `lib/fx-tracker/daily-read.server.ts` | Source/health-aware cache, bounded deadlines, one worker thread and demand-only prewarming. |
| `scripts/daily-snapshot-worker.mjs` | Existing retained-data calculation in an isolated thread; no model/provider invocation. |
| `lib/research/pair-research-store.server.ts` | Expose exact validUntil metadata without altering reviews, source times or model contract. |
| `lib/research/pair-research-view.ts` | Expire live browser directions independently of cached snapshot/polling; preserve historical view. |
| `components/PairResearch.tsx` | Use current view eligibility and timestamp rendering. |
| `components/FxTracker.tsx` | Pass the existing browser clock to the reviewed bias. |
| `lib/i18n-ru.ts` | Translate transient Loading label. |
| `scripts/check.mjs` | Include worker scripts in isolated builds and execute cache SQL/thread acceptance. |
| `tests/fx-tracker/daily-read-cache.test.mjs` | Coalescing, serialized source changes, source/proof/TTL expiry, failure/retry and valid background replacement. |
| `tests/fx-tracker/daily-read.integration.mjs` | Actual SQL generation, thread transport, cache hit, macro/withdrawal invalidation and DB-outage rejection. |
| `tests/market/pair-research-validity.test.mjs` | Exact returned HTF deadline. |
| `tests/market/pair-research-view.test.mjs` | A live cached view cannot extend validUntil; historical as-of view is retained. |
| `README.md` | Describe the public read cache and private per-request data boundary. |
| `docs/project-overview.md` | Current measured latency, delivered behavior, checks and cold-path limits. |
| `docs/operations.md` | Cache/source/deadline rules, idle behavior and runtime packaging requirements. |
| `docs/pair-research-methodology.md` | Presentation deadline metadata; model method unchanged. |
| `docs/fx-tracker-migration.md` | Per-file completion ledger. |
| `reports/daily-speed-2026-10-22/build.log` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/cache-sql.log` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/daily.png` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/development.json` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/manifest.json` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/positions-sql.log` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/production.json` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/profile-before.json` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/research-sql.log` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/status.json` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/tests.log` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |
| `reports/daily-speed-2026-10-22/verify.py` | Retained profile/latency/acceptance evidence; development and production measurements are separate. |

Vault: `/Users/vladmuklanovich/Documents/Brain/log.md`, append task record. No file deletion/move/rename. Cold path and full-root runtime packaging limits are documented in operations.

## NZD/USD withheld review — 2026-10-22

Diagnosis and one retained-candidate review, not a completed runtime fix. Initial reason contradicted blocking issue; independent repeat identified insufficient direct D1 structure evidence. Host checks pass but do not replace model interpretation. Preserve unavailable state,10 current other pairs, archives, cap and method contract. Cost$0.005649/day$0.168877. No further retry.

| File | Purpose |
|---|---|
| `reports/nzd-review-2026-10-22.json` | Exact decision IDs, reasons, preflight, costs and API acceptance bounds. |
| `docs/project-overview.md` | Current unresolved NZD review checkpoint. |
| `docs/fx-tracker-migration.md` | This per-file ledger. |

Vault: `/Users/vladmuklanovich/Documents/Brain/log.md` task record. No runtime/test changes, commit/push or deployment.

## Product direction and agent handoff — 2026-10-22

Read-only code/reference research; documentation only. Owner wants his own posts and trade records, with beauty, speed and convenience replacing predictive-tool expansion as the immediate focus. Proposed thought→trade→reflection flow and staged UX prototype; no destructive removal or broad redesign approved. Verified Research uses empty static post arrays, while Positions has persisted records/attachments/revisions. External study scope/attribution and existing test/cost limitations are explicit in the handoff. No new model call or runtime test run.

| File | Purpose |
|---|---|
| `docs/handoff-2026-10-22.md` | Copyable next-agent context: priority, delivered work, unresolved defects, file map, reference findings and proposed sequence. |
| `docs/project-overview.md` | Put owner's new product priority before the older feature backlog. |
| `docs/fx-tracker-migration.md` | This per-file task ledger. |

Vault: `/Users/vladmuklanovich/Documents/Brain/log.md` appended task record. No deletion/move/rename, runtime/UI change, plugin install, paid call, commit/push or deployment.

## Handoff token efficiency — 2026-10-22

Updated `docs/handoff-2026-10-22.md` with owner-approved rules for targeted reads, bounded outputs, justified verification, canonical documentation and concise reporting. This ledger and vault `log.md` record the edit. Documentation only; section content and diff whitespace checked.


## Journal FX identities — applied 2026-11-13

Owner explicitly authorized working application of four Journal-only pairs. Additive `070_journal_fx_instruments.sql` inserted EUR/GBP, EUR/AUD, GBP/AUD, GBP/JPY identities, preserving all existing31market rows and all constraints; repeat produced no changes. No DDL/bootstrap/baseline/series/bindings/acquisition. Catalog definitions + catalog composition SHA; existing Journal paths unchanged. Guarded55432 SQL/API lifecycle7groups and targeted confidence/Daily7groups PASS; isolated RUEN desktop/mobile picker/record UI PASS. Applied build `ndd3QdcsEdGCHMlUn63mR` at12:45:51Warsaw, based on latest concurrent Daily build `-wr70YVQj3SmqReBP-fhl`, preserving its fixes. Working HTTP/read-only acceptance and protected controls PASS; zero operational Journal fixtures or external calls. [Full report and recovery limits](journal-fx-pairs-2026-11-13.md).
