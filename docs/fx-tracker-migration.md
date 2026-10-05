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
