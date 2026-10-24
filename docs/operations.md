# Local operation and recovery

Current journal activation — 2026-10-24: working migration067 is applied after separate owner approval, fresh verified backup/restore and bounded private smoke. [Exact activation/access/backup/rollback evidence](journal-activation-2026-10-24.md). Use `/journal` and existing owner access. Never rerun bootstrap/baseline or launch a pre-journal Positions reader during rollback; retain the tested kind/file guards and journal data. R remains manual. No provider activation is implied.

Current closure — 2026-10-22: [local HTTP acceptance and exact preservation limits](technical-stage-closure-2026-10-22.md). Existing key retained; no regeneration required, live authorization still absent. Fixtures own preview3117 on test55432; working preview3000/operational5432 is never a fixture target.

Current implementation — 2026-10-22: [bounded worker and isolated test DB runbook](bounded-worker-test-db.md). One-job/no-retry EUR/USD D1 acceptance and the separate constrained test instance are implemented/offline-verified. No actual live permit, key rotation or routine budget activation. General `confirm-budget` refuses after any acceptance record; reopening needs separate review and consumption reconciliation. Earlier preparation/stage notes below remain historical.

## Twelve Data runtime cutover — 2026-10-22

Live acceptance is still blocked. [Current account/key/one-credit worker plan](twelvedata-live-acceptance-plan.md): owner supplied Basic8,67/800 usage at a snapshot, not a live authorization. Do not run general `confirm-budget` or `--prices-only` to test a single request; the bounded worker is implemented/offline-verified. The [dedicated test instance and constrained role](bounded-worker-test-db.md#dedicated-test-postgresql) are implemented; no working PostgreSQL change or migration baseline is authorized.

Provider code/configuration/limiter now live in Research. Private secret and durable state: `var/providers/twelvedata/`, ignored by Git/lint; environment override is server-only. Account allowance is unknown, so TD collection fails closed before HTTP. [Exact configuration precedence, bounded activation with the retained key, launchd preservation, offline checks and rollback](twelvedata-runtime.md). Do not initialize/reset the migrated ledger or enable collection from an assumed full daily quota. Old embedded credential remains valid; whole-account exclusivity is not claimed. Earlier dated Brain-helper references below describe historical implementations.

Updated: 2026-10-22. The enabled Research Node server starts its existing local data loop; Research does not install an OS or paid-analysis scheduler. Brain has separate pre-existing digest cron/launchd definitions, so this is not a machine-wide absence of schedules. Starting the enabled server can collect data even without a manual refresh. [Project boundaries and observed dependencies](brain-research-boundary.md).

For read-only audits, inspect source/configuration and use explicit read-only SQL rather than starting the server, running import/refresh/check commands or requesting application pages. Some GET paths retain a context version or reconcile expired jobs; “no acquisition or AI” does not mean “no database writes”.

## Verify changes

`npm run check` runs lint, Next route-type generation (without a build), types, all Node domain/parity/tooling tests, Python worker/calendar tests, PostgreSQL cache/calendar/automatic-CPI/owner/Positions/context/macro/news acceptance, the fixture-based failure/restart lifecycle and a separate production build. It requires `.venv` and an explicit `TEST_DATABASE_URL` selecting a local `research_test` or `research_test_<suffix>` database. Missing/unsafe targets fail before connection, Python or type generation; the operational `DATABASE_URL` is never the fallback. Connection-target overrides are rejected. DB tests still create isolated schemas within the selected test DB; artifacts remain retained.

Use a separately configured test database for the full gate. Neither full nor fast checks are read-only: type generation/cache/build outputs are written. Retained test/build/restore artifacts require a later explicit retention decision; never remove operational data or evidence by a name-only rule. This runner guard does not sandbox direct integration-script invocations or replace a constrained test role; those are separate planned stages.

`npm run check:fast` explicitly excludes DB acceptance, lifecycle and production build. It removes inherited `DATABASE_URL`, `TEST_DATABASE_URL` and `CALENDAR_TEST_DATABASE_URL` from child environments. Passing it is not full acceptance. Python DB tests are deliberately disabled in this mode. The first foundation stage was checked with `node --test tests/tooling/check-environment.test.mjs`, including actual rejected runner startup; no SQL or full/fast gate was run for that change. [Plan, quota decision and remaining acceptance](technical-foundation-plan.md).

The GitHub workflow uses a fresh PostgreSQL16 service and fixture credentials, not local secrets or providers. `check:db:init` uses the same `checkEnvironment` target guard before creating its pool: explicit PostgreSQL URL, loopback host, `research_test` or `research_test_<suffix>`, no connection-target overrides. Its catalog child receives the guarded environment and automatic collection disabled. It still refuses existing public tables; this stage did not initialize SQL or rerun the successful-bootstrap path. Fifteen scoped guard/startup tests pass, including unsafe bootstrap targets. This remains an accidental-misconfiguration guard, not a substitute for a restricted test role. The workflow is configured and its bootstrap/full command passed locally; no GitHub run is claimed before a push.

## Diagnose / restart

1. Run `docker compose up -d postgres` if PostgreSQL is stopped.
2. Run `npm run doctor`. It reports schema availability, shared market freshness, last FF schedule/result checks last market refresh state and CPI/macro/news publication health. Stale/partial data remain usable and explicit; diagnosis makes no provider request or context write.
3. Run `npm run dev` (webpack), or `npm run build` then `npm start` for production. Opening a page uses stored last-good data.
4. Only when acquisition is wanted: `npm run calendar:refresh` for one due FF check. After schedule/results, eligible US CPI events also request the fixed BLS page at most once per six hours (separate lock/backoff). BLS only confirms the reporting period; FF remains the calendar/value source. Existing cooldown/lock/backoff apply. Market Refresh Data retains its separate D1 worker.
5. The enabled local Next server starts its own guarded 60-second data loop. It requests a missing current-week calendar and due news feeds only. `AUTO_DATA_REFRESH_ENABLED=0` disables it; no launchd/cron installation. `npm run calendar:watch` remains an optional separate foreground worker.

## Backup and verify recovery

```bash
npm run db:backup
npm run db:restore-check -- backups/<printed-filename>.dump
```

Backup exports a single PostgreSQL snapshot and records table row/content digests from that same snapshot. It archives the public operational schema, including Positions attachments and saved contexts. Private dump/manifest files use0600 permissions, the backups directory0700, and are ignored by Git. Test schemas, source repository, vault files and environment secrets are outside this backup's scope; keep the repository in Git and preserve those external files separately. No automatic retention deletion.

The local default uses the configured Docker PostgreSQL container only if its published port matches `DATABASE_URL`. Native/remote clients require explicit `PG_DUMP_BIN` and `PG_RESTORE_BIN` paths; use PostgreSQL clients compatible with the server. Connection secrets go through environment variables, never command arguments/logs.

Verification checks the archive SHA256, creates a uniquely named new database, restores all public objects except the redundant public-schema creation, and compares every table's row/content digest and constraint validation. It cannot overwrite the working database. The restore database and private artifacts are retained. A partial dump without a valid manifest is not accepted as a backup.

After an actual machine/database failure, first verify the selected backup this way. Then point a separately configured preview at the verified database and inspect key user paths before explicitly choosing it as the operational database. No script automatically changes `DATABASE_URL`, replaces an existing database or deletes history.

## Recorded acceptance

- 2026-10-06:74 Node checks,33 Python checks with DB enabled, SQL cache/job invariants, calendar reader, owner/Positions/context,12 process lifecycle checks, lint/types and isolated production build passed.
- Working backup restored into `research_restore_1791306669609_acb369ed`:52 public tables with identical contents and validated constraints.
- Empty CI bootstrap/full gate exercised on retained `research_test_1791306506368`; Linux portability uses `os.tmpdir`, not a macOS-only path. Actual GitHub execution remains unverified until push.


## Shared macro/news publication

Existing explicit `ingestion/fred_us.py --country US` publishes the US descriptive assessment after a successful ingest. `ingestion/run_news_pipeline.py` publishes shared news after successful classification/threading. They retain their existing provider/environment requirements; running them is acquisition, not an app GET. No new provider/API key is required for publication. Failed source/classification/publication leaves previous retained assessments available and exits visibly. Node must be available to Python workers; optionally set `RESEARCH_NODE_BINARY` to the installed Node executable if their PATH differs from the terminal.

Re-publish already stored evidence without fetching anything:

```bash
npm run macro:assess
npm run news:publish
```

Publication is deduplicated/versioned. Reopening pages does not refresh observations/news sources, install workers or regenerate historical assessments. Macro/news are served from the latest locally available publication; inspect doctor/source coverage when acquisition is delayed. The retained as-of label is deliberate. Other countries do not inherit the US model.

CPI automatic period verification supports only USD CPI m/m, CPI y/y and Core CPI m/m; it must match a known FF release day. The fixed current BLS page may no longer cover an older release. In that case do not guess a period: retain the raw result, withhold arithmetic unless explicit reviewed evidence exists. FF times remain unverified even when a BLS reporting month is confirmed.

Instrument context → Export evidence downloads a retained JSON research packet. It makes no AI request and requires no provider choice. Macro/news labels are descriptive heuristics; the packet does not establish price causality or forecasting validity. FF/article association and intraday measured-reaction coverage remain separate work.

Latest acceptance:83 Node/45 Python checks, SQL/DB/automatic-CPI/macro/news readers,12 failure/restart cases, types/lint/build and light/dark390px browser passed. Additive migrations039–041 are installed. Backup `2026-10-06T21-54-22.248Z-ad1bc0c9.dump` restored56 public tables/contents/validated constraints into retained `research_restore_1791323694024_99f3b856`; later news publications require a newer backup for recovery to that exact point.

## Reliable country-news collection (Stage1, migration042)

Run from the repository with PostgreSQL and the existing Python virtual environment available:

```bash
npm run news:refresh    # One due curated RSS cycle; no optional APIs/calendars
npm run news:watch      # Foreground; Ctrl+C stops the loop and active child workers
npm run doctor         # Stored per-feed health; no provider requests
```

The current curated catalogue has17 active feeds with persisted per-feed cadence. The watcher wakes every60 seconds; persisted individual cooldown/backoff decides whether to issue HTTP. It uses conditional ETag/Last-Modified checks, with304/valid empty feeds counted as healthy checks. Failed/incompletely normalized feeds remain attention; Retry-After is respected and incomplete-body validators are discarded. One publisher failure does not stop successful feeds. A pipeline advisory lock prevents overlapping command cycles; per-feed locks protect direct collectors. At most25 active endpoints are allowed; requests use20-second timeout,2MB response and500-item bounds. Repeated reads/page polling do not acquire sources. A quiet feed may update its source checkpoint without advancing article/assessment time.

Successful changed metadata is archived as immutable item revisions and classified incrementally before the existing shared publication. Existing raw documents/publications/Positions are retained. Unknown publisher dates stay unknown; index/update/check times have distinct meanings. AI is disabled for these feed policies; no article-page scraping or paid news API is included. The registry scopes are monitored inputs, not a claim of complete national news coverage. Doctor aggregates all sibling feeds instead of trusting one successful source run.

`news:publish` still snapshots stored data without provider calls. The older Python `run_news_pipeline.py` supports optional configured adapters when explicitly used without `--rss-only`; legacy official-calendar steps now require `--with-legacy-calendars`. Those optional adapters are outside the new RSS revision lifecycle. FF remains the common calendar/value owner. A page refresh or restarting Next does not install/restart collection. A foreground watcher runs only while its terminal/process and laptop are awake; no launchd/cron/cloud service was installed.

Migration042 was tested on a verified restore before working deployment. Fresh schema+seed bootstrap was tested separately with13 scoped feeds/thematic Fed/AI off. Latest full acceptance:86 Node/56 Python, SQL/DB/12 existing market failure-restart checks, types/lint/private production build; all21 country/shared Daily HTTP and light/dark390px UI. Post-delivery backup `backups/2026-10-07T07-27-51.832Z-440ee740.dump` and manifest restored58 tables/identical contents/validated constraints into retained `research_restore_1791358138363_822b298c`. Backups/test schemas/builds remain retained and private as described above.

Final worker lifecycle acceptance: the actual news command refused an overlapping pipeline lock, the foreground watcher completed a cooldown-only cycle and exited cleanly on SIGINT, and its lock was released. This ran in retained `research_test_news1791358243132` with future cooldowns: zero provider calls/feed runs. No watcher was left installed or running.


## Reviewed Essential/Context evidence — 2026-10-07

Migration 043 adds immutable operator reviews and editorial decisions. Apply it for an existing database after a verified backup; fresh schema bootstrap already includes it. `doctor` checks both new tables. Preserve migration 042 source-health/revision tables.

Import a reviewed JSON batch, classify/thread and publish without contacting providers:

```bash
npm run news:review -- data/news-review-2026-10-07.json
```

The checked-in batch is a dated operator review, not an automatically maintained feed. For a new batch preserve the contract: allowlisted HTTPS citation, source identity, original short factual title/brief, reviewer, nullable exact `publishedAt` with timezone, optional explicit `eventDate`, and a validated release currency/kind/period/releaseDate. Exact release periods must come from evidence, not a guessed headline. Same batch is idempotent; corrections append a new review with the actual current knowledge time. Existing RSS metadata/original dates are preserved. Do not backdate `knownAt` or provide credentials in a review/console argument.

`news:refresh` collects only due configured feeds; `news:watch` remains foreground. BLS/BoJ RSS are active; Eurostat/ISM/OPEC/financing review entries are not automatic connectors. EIA enrichment is bounded to allowlisted recent release pages; extraction failures are visible and metadata remains retained. Optional discovery APIs remain separate/opt-in; AI is disabled. Do not infer universal coverage from 16 healthy endpoints.

For a read-only reader rollback, set optional `NEWS_CONTEXT_PIN` to an existing retained publication UUID and restart the app. The selected version must actually exist and be known before the requested cutoff; invalid pins fail. An old publication's stale-source rules still apply. This neither rewrites publications nor rolls back prices, calendar, Positions or schema. Clear the pin to resume the latest publication.

Final delivery acceptance: 91 Node / 66 Python checks, 12 market lifecycle scenarios, lint/types/SQL/DB and isolated production build `research-check-build-MOCnsB`; 21 shared country/Daily APIs without news writes; 390 px/light/dark UI. Publication `1e50ba71-1045-41db-8658-04421ba4ec72`, shared-news-v4 / essential-news-v1.6. Private backup `2026-10-07T10-59-42.122Z-86e2d874.dump`+manifest restores 60 identical public tables and validated constraints into `research_restore_1791370963204_ff2a8a94`. The backup covers its snapshot instant; later newly captured instrument contexts can postdate it. No source file/history deletion or installed background collection.


## Retained country/case timelines — migration 044

The existing country pages now render news independently of macro metric availability. Case/event/source links pin the shared publication. The original `/macro/news/<publication>` route and optional `NEWS_CONTEXT_PIN` reader rollback retain old semantics. Pinning a v4 publication gives the legacy country view; it does not add today's cases/claims to historical snapshots.

After a verified backup, apply additive `database/migrations/044_news_case_timelines.sql` through the configured PostgreSQL migration workflow. Fresh `database/schema.sql` includes it; doctor requires its six tables. Import an explicitly inspected bounded retained-metadata batch without fetching providers:

```bash
npm run news:case-review -- data/news-case-review-2026-10-07.json
```

This dated batch references stored article IDs. The importer freezes the current item revision or explicit legacy metadata snapshot. Inspect changed inputs and re-review claims before reusing an old batch. An unchanged batch with unchanged inputs is idempotent. Correct/retract by reviewing the same stable key, supplying cited evidence and a nonempty `correctionReason`; the command appends current knowledge and invokes the common publisher. Unknown actors/dates remain unknown. Cases cannot independently promote Essential; shared editorial selection owns admission. Ambiguous existing occurrence merges are rejected; no web merge/split editor is supplied. A rejected review rolls back; a later publication failure leaves the previous shared snapshot readable, and the explicit command can be retried. No source acquisition or credentials are part of the batch.

The country reader polls saved news every 60 seconds while visible; this performs no collection/publication. Macro metrics and news coverage are separate. A recently saved publication may contain delayed source checks; do not label it freshly collected. `news:refresh`/`news:watch` remain separate commands and no scheduler was installed.

Delivery publication: `bf5af82e-fce0-412c-8fd3-f47312e9dd20`, shared-news-v5 / essential-news-v1.6. Full gate:97 Node/71 Python, SQL/DB/12 lifecycle/type/lint/private build; 21 common country APIs, case/event/global/Daily evidence and 390 px/both-theme/missing-macro UI checked. Private final backup `backups/2026-10-07T13-22-09.059Z-42b23f2a.dump` + manifest restored66 identical public tables/validated constraints into retained `research_restore_1791379395027_a60bdd08`. Its snapshot predates later captures. Pre-migration working backup `2026-10-07T13-05-53.289Z-868d3f21.dump` was restore-verified before 044, and the migrated populated shadow was also backed up/restored. All temporary previews stopped; working dev server restarted on3000 during final interactive acceptance.

## Primary case facts and discovery (045)

Install `database/migrations/045_news_primary_case_sources.sql` additively after044; fresh bootstrap includes the same registry. The one new UK sanctions feed uses existing bounds, conditional requests, feed/pipeline locks and cooldowns. `npm run news:refresh` runs one due cycle; `news:watch` is foreground only. UK discovery keeps same-host recent news/speeches by Atom update date, without converting that date into a publication/action instant. Its CURRENT status means the endpoint was checked, not that the case is complete. OFAC RSS is retired; Treasury has no automated feed in this delivery.

The explicit working review sequence is:

```bash
npm run news:review -- data/news-primary-case-review-2026-10-07.json
npm run news:case-review -- data/news-case-primary-review-2026-10-07.json
```

The first batch retains four checked factual syntheses/citations with bounded optional `admission` fields (`disposition`, `channel`, `phase`, `reason`). These are explicit operator decisions, never trusted publisher-supplied classification. It contacts no providers; a reviewer must check source content before changing the batch. The second batch cites working-database article IDs and freezes exact current editorial review and item revision IDs. A restore preserves those IDs; independently bootstrapped databases require resolving/reviewing their own evidence IDs first. Inspect changed retained evidence before replaying a dated batch: no expected-revision precondition is implemented. Essential promotion still belongs to the shared selector, not the case importer.

IAEA HTTPS citations adopt existing official-feed HTTP identities, failing on ambiguity. Identical retained inputs preserve occurrence IDs across classifier-thread changes; changed/ambiguous evidence still needs explicit review. No old publication is rewritten. Source pages show frozen reviewed facts and local review time; unknown publisher instants remain unknown even when a civil action/report date is reviewed.

Final recovery/checkpoint: `backups/2026-10-07T14-26-38.724Z-1b66753f.dump` and its private manifest, restored66 identical-content tables into `research_restore_1791383307788_1c7462a5`. Keep dumps private. No scheduler was installed, no working dev restart was needed, and temporary previews were stopped.


## Country macro collection — migration 046,2026-10-10

Migration 046 is applied to the working database. New setups use the same tables in `database/schema.sql`; apply migrations through the existing checked migration workflow after a verified backup. Run from the repository with PostgreSQL available:

```bash
npm run macro:refresh -- --plan
npm run macro:refresh
npm run macro:refresh -- --country US
```

`--plan` reads the registry without providers or database writes. Refresh runs one bounded cycle over due statistical datasets. Country selects datasets, not exclusive write scope: shared WDI/ECB responses update other supported countries too. Cooldown skips already checked series. Exit 1 reports partial failure; successful series remain updated and failed series retain last-good observations/checks. Repeat after the persistent backoff, not in a tight loop.

The worker uses the configured Python runtime and existing database environment. FRED uses the primary environment key or the existing `ingestion/.env` fallback, without copying credentials. Do not log keys or connection URLs. Checks are daily, annual WDI weekly. Only changed values/status/periods append observations; same-day corrections retain distinct revision ordinals. Source vintage stays unknown when the provider does not supply it.

Cards and Coverage share source/freshness selection. Approximate age windows respect frequency; ECB MRO uses effective dates, and H.10 daily USD points have weekly publication. CURRENT means supported reference age and a recent valid check, not a trading recommendation or complete country coverage. Annual reference and missing connectors remain explicit. Opening a page reads saved data only.

Working acceptance:157 configured statistical series/53 datasets;51 updated,104 unchanged,2 failed,248 observations appended; repeat 157 skipped/0 observations. Old Japanese FRED `IRSTCB01JPM156N` and `JPNCPIALLMINMEI` returned no observations. Their replacement is pending; separately checked BoJ policy data remain usable.

Manual Daily “Refresh Data” runs prices first, then due country series through the same macro coordinator. Final job text reports checked/failed/skipped series; skipped means cooldown, not newly downloaded data. Country-source failures retain values and produce a partial result without undoing prices. Price-provider failures still allow country checks. The UI polls progress; it does not need to remain open for the detached job to finish. Automatic price-gap recovery explicitly requests price-only scope. No country provider is fetched by GET.

Daily market prices, official FX reference collectors and FF calendar are separate owners. Use their existing refresh commands; `macro:refresh` does not update them. No `macro:watch` or installed scheduler exists yet. Full plan, validation and recovery: [overview](project-overview.md#country-data-maintenance--execution-plan-2026-10-10) and [file ledger](fx-tracker-migration.md#country-data-maintenance--2026-10-10).


## Trading exposure and World context reads — delivered2026-10-07

Open `/macro` for Trading/Week, inline World context and Day/Week/Month; `/macro/world?country=FR` shows the retained France school-protest topic with three separate sources. Global JSON remains `/api/risk-signals`, with optional `decision` metadata derived from reviewed saved evidence. Country/case/event readers reuse the same pinned publication and stable occurrence IDs. `/api/news/world?country=FR&period=week&q=school` queries saved metadata only; literal search narrows matching reports before grouping. Supported periods: day/week/month/retained (45 days). Country must be in the existing registry, search at most120 characters. Invalid filters return400; database failure returns503, not an empty successful archive. No browser/API GET fetches original publisher pages or invokes AI.

The World query is bounded to300 matching reports and labels truncation, unknown publication instants and mentioned countries. It is not exhaustive global news. Three protest reports share an explicit topic rule; other stories remain separate. Current `decision-news-v2` labels exposure, not buy/sell direction or historically stored classification. Daily's existing exact-time/72h/source-health/two-item limits remain; legacy evidence payloads/Positions remain immutable. The WebGL fallback preserves country links and news if the renderer fails.

Use existing `news:refresh`, foreground `news:watch` and reviewed-evidence commands when collection/review is required. This delivery added no collector, scheduler, migration, model call, credentials or recovery procedure; source/publication data is unchanged. Acceptance and complete file list: project-overview.md and fx-tracker-migration.md.


## Macro presentation refinement —2026-10-07

Main news controls are only Trading/World context and Day/Week/Month. World mode reads `/api/news/world?period=<selected>` inline; standalone `/macro/world` keeps country/search archive filters. Asset/verification selectors, All Research, named descriptive headings, main coverage counters and Result coverage footer are removed. Per-item asset tags, provenance, honest stale/error/truncation notices and the dedicated coverage tool remain. Shared calendar controls use Geist Mono and match news button height. Acquisition/recovery commands and saved evidence contracts are unchanged. Latest acceptance/file accounting is in fx-tracker-migration.md.


## Macro news button and language — migration 047

Apply additive `database/migrations/047_news_refresh.sql` after a verified backup; fresh schema includes it. Macro and country pages expose Refresh news through the existing local same-origin/refresh-token guard and `FX_TRACKER_REFRESH_ENABLED=1`. The button runs the same `--rss-only` pipeline as `news:refresh`, checks due feeds and refreshes the saved reader on completion. Active jobs, one-minute UI throttle and per-source cooldown disable repeated starts. Source failures show a partial result and preserve saved evidence. CLI and UI share the pipeline advisory lock. Worker expiry, unavailable Python and interruption report failure; no GET starts collection. Prices, country statistics and FF calendar keep separate refresh owners.

`news:watch` remains a foreground loop, not an installed scheduler. Opening/reloading Macro only reads stored reports. Successful checking can leave the same old Trading items visible because publication dates and reviewed asset exposure still govern selection.

ENG/RU beside theme saves a one-year first-party language cookie, plus optional localStorage for cross-tab preference sync. English is the default; invalid cookies fall back to English. Selection works for the current page even when persistence is blocked. Switching does not reload forms. Interface labels/dates/numbers change; original reports, calendar names and user-authored content retain their language. Codes, saved values, APIs, trading rules and evidence are not translated or rewritten. Browser metadata/URLs retain English.

Acceptance on2026-10-13: full gate115 Node/82 Python,19 market/10 news lifecycle cases, lint/types/build; final targeted locale/process/lint/types after refinements. Working button17 checked/0 failed;28 protected table histories unchanged. Final private backup70 public tables restored identically with validated constraints. Exact artifacts/file accounting: [migration ledger](fx-tracker-migration.md#manual-news-refresh-and-engru--2026-10-13).


## Reviewed energy news pilot — 2026-10-13

For a reviewed update with case claims, publish both under one pipeline lock:

```bash
npm run news:review -- data/news-energy-review-2026-10-13.json --cases data/news-energy-cases-2026-10-13.json
```

This dated batch is already installed; replay is idempotent. For new facts create a reviewed batch with cited original short wording, actual reviewer identity, explicit event date, nullable exact publisher time and supported exposure. Preserve contrary evidence. Case evidence can use canonical HTTPS article URLs instead of database-specific IDs; each URL must resolve to exactly one retained article. It does not fetch the URL. A correction appends history at current knowledge time. The combined command publishes after all stages succeed; failure retains the prior publication, though completed import stages remain stored. Use the same command to retry.

The shared `data/news-energy-contract.json` validates WTI supply risk, products access, energy-truce risk and refining operations. A reviewed report/proposal can qualify only through this explicit contract; ordinary geopolitical mentions do not qualify. Nonofficial reviewed exposure is Reported, never fake corroboration. New records use shared-news-evidence-v6 / decision-news-v2 / essential-news-v1.8. Existing saved contexts stay readable.

Refresh news still collects only the17 configured RSS feeds. Reuters citation and Ukraine source identities added by migration048 are not collectors. All news includes official/international/market reports. Unknown publisher instants withhold these cards from primary-only Daily selection. Source-health warnings remain independent of manual card publication. Next: stable permitted targeted collection, OFAC checks and a measured72-hour shadow; no continuous-coverage claim.


## Daily Bias research

```bash
npm run bias:backtest -- --saved --explain-date 2026-05-12
```

The command reads cached H1/D1 from `$HOME/Documents/Brain` and optionally audits current-v5 saved Daily contexts in a read-only DB transaction. No collectors or database writes run. Omit `--saved` for a fully file-only study. Alternate inputs/output:

```bash
npm run bias:backtest -- --vault /absolute/path/to/Brain --output /absolute/path/to/new-run
```

Output directories must be new; a run cannot overwrite prior results. Default: ignored `reports/bias/<timestamp-id>/`. Read `report.md`; `report.html` has filters for instrument/horizon/period. Visual/browser HTML acceptance remains unverified because the browser tool rejected file URLs. No HTTP preview workaround was used.

`manifest.json` freezes source/code hashes, clock, unavailable features, costs, source checks and exclusions. `observations.csv` contains Warsaw-H1 reconstruction; `observations-native-d1.csv` contains next-open/closed-native-D1 observations. `summary.json` keeps those modes separate with all costs/periods/horizons and block intervals. `signals.json` records H1 directions; `saved-daily.json` records version IDs/availability/parity without scoring missing intraday outcomes. With `--explain-date`, `explanation.json` retains the entire available input set for that date. The report links all artifacts.

Current profile:14:02 assumed H1 publication,15:00 opening reference,1/3/5 weekday sessions,20-session warm-up,minimum20 H1 bars/day,2-minute assumed latency and0/0.01/0.025/0.05 ATR total-cost sensitivity. These are research contracts, not observed broker execution. Provider-native D1 and Warsaw-H1 aggregation differ; unavailable calendar/risk inputs and long-run PLN withhold full general Bias. There is no automatic Daily rule/weight edit, predictive-probability label, scheduler or live trade from these results.


## Daily news/data screen

Refresh Data retains its existing price→country workflow. The price worker now requests60TD D1 rows; it does not add symbol batches. The existing prices-only scope skips country collection. Calendar refresh remains separate. No unattended schedule is installed.

Collapsed cards show scheduled-red-news veto, missing/old inputs or no known red release. Default window: up to72hours, ending Friday21:00 Warsaw. Planned-exit support is currently a domain function, not an editor control. The screen requires at least21closed D1 bars, expected closed coverage, current-day input and a snapshot≤1hour old; it does not certify a live quote. DXY uses constituent quality. Cache-level18hour freshness remains separate.

Calendar clearance needs known, fresh≤6hour export membership for every covered day and supported currency. Missing next week/PLN or truncated reads remain incomplete. FF times remain approximate. Known future High releases remain a veto even from stale evidence. Refresh failure/sleep cannot preserve an old positive screen: the client check expires after90seconds. No known release is not a setup/entry permission.

Context-v7 retains `daily-news-data-v2` results; old captures remain unchanged. H1 setup/scanner integration and a compact candidate shortlist are next.


## H4+ screening operations — 2026-10-15

Apply additive `database/migrations/049_price_location.sql` after048 on an existing database. `database/schema.sql` includes049 for a new database; run `ingestion/market_catalog.py` with the existing `DATABASE_URL` environment to install the six minors/28price series before acquiring. Existing histories and Positions remain.

```bash
npm run poi:refresh
# Explicit EUR/USD + EUR/JPY bootstrap/recheck:
npm run poi:refresh -- --pilot
```

Uses the existing Python runtime/key, durable refresh job, advisory singleton and shared8credits/min throttle. No new dependency. First run backfills3yearsH4/5yearsD1 in bounded5000-row pages; repeat H4 uses7days, D1 checks once per UTC day. Errors retain last-good inputs. Raw rejected rows retain their reason; typed archive stores valid nativeH4/D1 and derivedW1 never enters the legacyD1 table. `poi:*:history` holds earlier pages without replacing current snapshot metadata.

Daily Screening Refresh Data sends `scope=poi`. With local Daily visible/open, the client requests once after a nativeH4 end+2minutes, protected by the shared worker and session guard. No OS/hosted scheduler is installed. Closed/sleeping pages do not acquire. All markets retains existing price/country refresh; calendar/news buttons remain separate.

`data/price-location.json` freezes universe/session/history and0.25ATR14H4 proximity. Price is a savedH4 snapshot; after255minutes it cannot remain a fresh candidate. Only closed candles form pivots/FVG; observed formingH4 may retire/fill existing zones. UTC native session/partial history can differ from OANDA17:00NY. Source-quarantine warnings remain conservative across history; no holiday/exhaustive news coverage is claimed.

Context-v9 includes optional pinned price-location evidence. Old context payloads and real Positions remain unchanged. New minor routes omit unavailable legacyBias. Pre-change backup `backups/2026-10-15T15-30-25.492Z-97a4cadd.dump`/`.dump.json` restored identically into retained `research_restore_1792079934695_d5ca6e4a`; do not restore over working data without an explicit recovery decision. Final acceptance/proofs: migration ledger.


## Unified Daily refresh and owner red-news policy — 2026-10-15

This replaces the separate Screening/All markets views described above. Daily uses one24market list; Screening is a filter. POI coverage remains14 instruments. A card is marked only while saved price is fresh and near an eligible point. Missing H4 coverage never becomes a negative trading conclusion or invented Bias.

FVG v2: remove at first observed contact, including equality at the boundary or a formingH4 touch. No partial-fill exception. Closed D1 also checks older history. D1 swing rules and0.25ATR14H4 proximity remain. Source-history gaps/quarantine and approximate native-session agreement still limit observations. Old v1 context pages keep their original explanation.

The UI Refresh Data button POSTs `scope=all`: existing prices, POI checks, then due country data in one durable job/advisory lock. Error in one stage retains successful/last-good data and country checks continue. Progress totals include all three stages. `scope=prices`, `scope=poi`, `npm run poi:refresh` and the native-H4 open-page refresh remain available; calendar/news refresh stays separate. No scheduler is installed.

`lib/market/red-news.ts` is the explicit High-impact consumer-inflation/PCE, US-NFP and rate-decision allowlist. It controls Daily veto and POI news labels. PPI/GDP/retail/ADP/ordinary jobs, speeches/minutes/conferences and regional CPI stay context. Extend aliases only when the provider title/meaning is verified. Existing holding window/data-coverage checks remain. `data/price-location.json` versions detector rules separately from unchanged `seriesSelectionPolicy=price-location-v1`; no catalogue/schema migration or repeated backfill is needed for this delivery.

New publications use context-v10 / daily-news-data-v3 / price-location-v2; saved old contexts/Positions remain exact. Private pre-change backup `backups/2026-10-15T16-11-27.202Z-b5390d7e.dump` and manifest restored identically into retained `research_restore_1792081063415_e23651eb`. Working refresh202/202 succeeded; all33 file purposes and acceptance artifacts are in the migration ledger.


## Fundamental source inventory — 2026-10-15

```bash
npm run fundamental:audit
node tests/market/fundamental-audit.integration.mjs
```

Audit prints JSON from one repeatable-read READ ONLY transaction over existing USD/EUR-country facts and shared identity/calendar/news metadata. No provider calls, publication, acquisition-state writes or private Position content. Redirect stdout to a new local file to retain a snapshot. Database errors suppress connection details. No historical-cutoff option: current registry/checkpoints do not have complete historical vintages. Internal period gaps, repeated versions and missing publisher times do not establish release readiness or currency scores.

The integration check uses connection-local temporary tables; public tables are untouched. `check` includes it; `check:fast` includes the four unit tests. The dated source contracts, shared-network map and pending data gates are in [the source audit](fundamental-source-audit-2026-10-15.md). No migration or recovery action is needed for this audit-only delivery.


## Shared economy identities and pilot facts — migration050

After verified backup, apply `database/migrations/050_shared_economies.sql` additively to an existing database. Fresh `schema.sql` plus `seed.sql` includes the same model and deferred membership registration. Doctor now checks its five tables. Existing country/source/observation UUIDs and saved contexts stay unchanged; inactive membership-only countries are not enabled desks. Do not substitute the euro-area economy ID for a national country ID.

```bash
npm run macro:refresh -- --economy us --plan
npm run macro:refresh -- --economy euro-area --plan
npm run macro:refresh -- --economy us
npm run macro:refresh -- --economy euro-area
```

These use the existing macro singleton, per-dataset locks/checkpoints and FRED environment-key fallback. Scope selects shared datasets, not exclusive write ownership: US WDI groups can contain other countries, and ECB MRO is fetched once for old national bindings plus the canonical union. Bootstrap of missing new series can check a healthy cooled-down dataset once; failure backoff remains. First pilot requests about 10 years; repeat requests use existing overlap/cooldown. No `--force` or permanent scheduler was added.

`macro_dataset_snapshots` retains normalized-response hashes/bodies and safe source URLs. New observation payloads pin snapshot IDs and source definitions; no inferred release instant is assigned. A date-only Eurostat dataset update and FRED local acquisition date are not official publication times. Current source-series definition/checkpoint metadata is not a full historical registry.

Open `/macro/economies/us` or `/macro/economies/euro-area`; APIs use `/api/macro/economies/<slug>`. Reads share existing observations/news publication/FF calendar and do not acquire or publish. The profiles show native facts; no scores or reviewed AI conclusions. `releaseReadiness=not-verified` remains deliberate until release-aware contracts pass. Source response snapshots, case evidence and instrument-context snapshots are separate version types.

Working bootstrap added 10 series/7, 984 observations/14 source-response snapshots with 0 failures; repeat added 0 observations. There remain 21 active desks; 17 inactive country identities supply complete union membership. Pre-change fresh backup `backups/2026-10-15T20-02-50.279Z-fd97949b.dump` restored 71 identical tables into `research_restore_1792094610567_1949c706`. Final `backups/2026-10-15T20-07-17.033Z-77ee52a7.dump` restored 76 identical tables with valid constraints; exact restore ID is in the ledger. No automatic rollback over working data.


## Currency-support ranking — migration051

Apply051 additively after a verified backup. It adds five immutable research/cost tables and changes no original rows. Doctor checks their presence. `/macro/rankings` and `/api/macro/rankings` are read-only; missing checks produce no rank or score. Existing globe/country navigation and Positions remain unchanged.

See [ranking method](fundamental-ranking-method.md) for the fixed rubric, exact CLI, provenance and all limitations. Model connection is configured in an ignored mode0600 `.env.openai.local`; source configuration now enables a standing USD 0.25 limit per UTC day and per run under the owner’s later budget instruction. `fundamental:agents -- --plan` shows safe configuration only; `--check-connection` reads model metadata without generation. The later owner reply authorizes at most USD 1 for one run after readiness checks. Use `--preflight UUID --max-usd 1`, then `--run UUID --max-usd 1` only for that ready packet; that separate exception is never applied automatically. The later standing budget is USD 0.25 per UTC day and per run. The one-run allowance is unused because current source contracts remain incomplete. Do not add a scheduler or a hidden API call to GET/Refresh.

The existing coordinator uses exact shared-calendar release hints to check healthy cooled-down datasets sooner. Failure backoff remains; missing calendars do not imply freshness. Official release readiness is still unverified. No real scores, analyst conclusions or ranking publication were generated in this delivery. Recovery/check details: latest migration-ledger entry.


Development UI acceptance uses `http://localhost:3000/macro/rankings`. The local dev server logged a rejected 127.0.0.1 HMR origin during browser verification. Its process was restarted without manually removing cache/source files; canonical localhost passed actual hydration/language/clock controls. No allowedDevOrigins/security setting was changed. Production preview acceptance remains separate from the local dev-origin policy.


One-run operational checkpoint2026-10-15: preflight checks both economies, evidence fingerprint and cutoff before any provider request or reservation. Run-bound reservations prevent duplicate role/economy attempts and allowance changes, including after a failure or UTC-day change. A rejected attempt is not automatically retried. Latest packet `a912b944-539c-4647-983e-a0885eba1c50` was withheld; 0 provider calls/0 spend events. The due FF check succeeded with 111 events/0 schedule revisions/7 results. Official-release and external-position gates remain open. No config/secret/schema change or scheduler. Acceptance and all file purposes are in the latest [migration ledger](fx-tracker-migration.md#one-run-allowance-and-current-ranking-preflight--2026-10-15).


Standing-budget update2026-10-15: enabled=true/dailyUsd=0.25/runUsd=0.25. `fundamental:agents -- --plan` confirms the effective settings without generation. Normal `--run UUID` uses these limits; the separate approved one-run exception requires its explicit flag. Whole-comparison readiness and the existing locked cost ledger remain mandatory. No scheduler or paid run was started by changing the budget. Earlier zero-budget checkpoints are historical.


## Seven-currency ranking scope — 2026-10-15

`/macro/rankings` now uses `currency-support-v2`: USD/EUR/GBP/NZD/JPY/AUD/CAD. Profile slugs are us/euro-area/gb/nz/jp/au/ca. All reuse existing shared identities and observations; no migration or collection is required for this delivery. V1 and retained packets are unchanged. New-country critical contracts remain unverified, so current scores/paid analysis remain withheld. Existing country-scoped refresh commands retain their scopes; this change does not add adapters or extend the `--economy` collector CLI beyond its existing US/euro-area contract.

Default budget stays USD 0.25 per UTC day and per run. Seven economies imply at most14 separate analyst/verifier slots, subject to readiness, price/input and cost gates; no promise that all requests fit the budget. The USD 1 exception is still explicit/unused. Do not increase limits or start a scheduler implicitly. Full tests/build and working read-only/API/preservation acceptance passed. Coverage and source priorities: [method](fundamental-ranking-method.md#seven-currency-scope--2026-10-15).

## Official statistics and release checks — 2026-10-16

Migrations052–055 add the shared release-check table and native source contracts. Apply in order; repeated ordered application preserves retained checks. New selectors use existing locks/cooldown/backoff:

```sh
npm run macro:refresh -- --economy gb --source ons --plan
npm run macro:refresh -- --economy ca --source statcan --plan
npm run macro:refresh -- --economy nz --source stats-nz --plan
npm run macro:refresh -- --economy jp --source statistics-bureau-japan --plan
npm run macro:refresh -- --economy au --source abs --plan
```

`--plan` is read-only. Removing it starts collection. Publisher checks expire within 24 hours or at the known next release date, whichever is earlier. Date-only schedules expire conservatively at local midnight. They cannot certify an unchanged previous edition after that date. Failed acquisition preserves last-good data.

Ranking profiles: `/macro/economies/{us,euro-area,gb,nz,jp,au,ca}`; board: `/macro/rankings`. Latest retained preflight run `0a7bdc36-32de-44fb-bf96-be0a65024fb3` is blocked by source readiness. Re-prepare when its fingerprint changes or its one-hour window expires. No paid run is authorized by a successful connection or by this blocked packet. Keep the standing $0.25 caps; the unused $1 exception remains explicit and one-off. Backups, release limitations and current evidence: [source intake report](fundamental-source-intake-2026-10-16.md).


## Dynamic currency-strength clarification — 2026-10-16

Each ranking-economy profile now has “Observation history” with 1Y/2Y/3Y controls. The read-only API is `/api/macro/economies/{economy}/history?months=36`; allowed windows are12/24/36. Unknown/duplicate options return400; unknown economy404; unavailable database503. It does not collect data, queue jobs or call AI.

The reader selects latest known vintages at one repeatable-read cutoff. It includes completed reporting periods overlapping the window, preserves native values/IDs/times and labels current-definition unit fallbacks. Current-history analysis is not an as-released backtest. Actual source coverage can be shorter than the selected window.

Current ranking packets include `history-context-gap`. Resolve it only when frozen temporal inputs/calculation lineage are implemented and reviewed; the UI viewer alone is insufficient. `currency-regime-*-v2-draft.md` files are inactive; CLI prompt constants and paid workflow are unchanged. [Full contract and implementation boundary](fundamental-dynamic-strength.md).

## Monetary pilot · 2026-10-16

- `npm run macro:refresh -- --source bis-policy-rates`:due shared BIS collection. ECB deposit-facility history remains in its existing collector.
- `npm run monetary:support -- --plan`:read-only source/calculation/budget preflight.
- `npm run monetary:support -- --run`:explicit two-context review and monetary-only publication; standing$0.25/day UTC/run cap. No automatic retries or scheduler. Unchanged evidence needs no repeat model call.
- `npm run fundamental:backtest -- --output NEW_DIRECTORY`:read-only shared-data export and offline policy experiment. Never overwrite an earlier run. Saved source/code hashes and observation IDs permit offline replay.

Migrations056–057 add the benchmark identity and immutable raw agent outputs. Existing full-ranking and pinned Position data remain separate. Monetary interpretation approval expires after24hours or on changed evidence/method. Current numerical calculations remain available while source gates pass; failed/stale or incomplete sources withhold them. A source reference date is not proof of a later policy decision. Profile history UI is removed; diagnostic history endpoints remain. [Test and limits](fundamental-pair-backtest-2026-10-16.md).


## Seven-currency source status · 2026-10-16

`npm run fundamental:sources` and `GET /api/macro/sources` read the same shared economy facts, ranking packet and current reviewed policy publication. No provider request, assessment write or model call. No query parameters. Responses are not cached; unavailable storage returns503. The older `fundamental:audit` remains a retained USD/member-country inventory.

Output separates required native series, actual full-assessment packet inclusion and exact observation IDs used by the current policy score. It includes source/dataset/series identities, units, release checks, snapshot IDs, history depth/gaps and current collection checkpoints. Full-ranking issues remain explicit. Original publisher proof is available through the existing `/api/macro/economies/{slug}` facts.

Latest-reference lineage reports first retained observation, first acquisition of the selected numeric value, retained versions and distinct numeric values. Version count is not economic revision count. All observation/publication/vintage cutoffs apply; checkpoints are current operational state, not historical health. Delay uses retained minute/second publication precision; date-only/unknown/negative clocks return null. Backfill delay does not measure an ongoing collection SLA.

Stats NZ CPI now cross-checks annual all-groups changes in the latest release CSV against workbook table1, columnS. It retains the workbook history with its current edition date, not invented original-release dates. Only the CSV's latest reference gets its explicit FINAL status. The versioned history contract allows one healthy bootstrap through the existing coordinator; failure backoff/cadence/locks remain. An unchanged repeated scoped cycle skips all ten Stats NZ series. No scheduler was installed.


The same source-status response now includes `economies[].externalPosition`; full packets retain optional `externalPositions`. `external-position-v1` supplies typed trailing-year current-account/GDP and quarter-end NIIP/trailing-year-GDP calculations for GBP/NZD/AUD/CAD. Every term names its original observation, unit, period, knowledge time and transform. CAD SAAR GDP is divided by4; AUD net liabilities are explicitly negated. Native seasonal bases stay labelled. Results are arithmetic, not independently reviewed economic claims or score contributions. Full comparability gates remain.

The existing `macro:refresh -- --economy au --source abs` now collects separate SA current-account series `A3535187L` through the same ABS dataset. The old NSA source is retained. No new job, table or API route.

## Native USD / EA21 / JPY external inputs · 2026-10-17

All seven native contracts now use the existing registry, coordinator, observations, economy links and source-status readers. Migration058 registers ESRI as an official source; no table is added. Dataset-scoped collection respects existing locks, cooldown and failure backoff. An unknown or incompatible key fails before writes. Preview first:

```sh
npm run macro:refresh -- --economy us --dataset fred:GDP --plan
npm run macro:refresh -- --economy jp --dataset esri:nominal-gdp --plan
```

Remove `--plan` to collect that registered dataset. Other added keys: `fred:IEABC`, `fred:IIPUSNETIQ`, `boj:external:current-account`, `boj:external:niip`. Exact Eurostat keys are in the registry and the intake report. This selector does not create a new worker or schedule.

USD GDP is billion-unit SAAR: multiply by1000 and divide by4 for each quarterly flow. FRED metadata pins title, frequency, units, adjustment and quarter-start labels; its update timestamp is not a BEA publication clock. EUR uses fixed EA21 composition, union-only `bop_eu6_q` current account and `bop_iip6_q` NIIP against `EXT_EA21`; member desks remain separate. No EA20 substitute or lagging-quarter fallback.

JPY original nominal GDP and NIIP are in billions; current account is monthly in100millions. Convert explicitly to millions. Sum12 consecutive current-account months ending at the GDP/NIIP quarter-end. Later monthly releases remain saved and visible in `result.sourceCoverage`; they do not enter the earlier annual window. Japanese publisher instants/vintages remain unknown; knowledge starts at acquisition. These are current-vintage calculations, not as-released history.

On17October, six economies calculate. EUR refuses because GDP/current account reach2026Q2 but actual NIIP values end2026Q1. Full comparability/release/policy/risk gates remain. The monetary board was already pending before intake; its retained publication and Positions are unchanged. [Verified results and source limits](fundamental-source-intake-2026-10-16.md#native-usd-ea21-and-jpy-inputs--2026-10-17).

## Rating calculation versus review · 2026-10-17

The shared monetary reader now returns `reviewed`, `calculated` or `pending`. Both successful states supply current deterministic rows and original observation IDs. `pending` means a real source/history gate failed; the UI groups the specific reason and affected currencies. GET performs no collection, review or publication.

`review.status` independently records current, missing, expired, changed-input/method or source-blocked approval, with the retained publication/time. Top-level `publicationId` is populated only for an exact, unexpired review. Changed IDs never inherit old approval. Numeric scores can update without a model; inferred direction cannot.

Currency-pair-policy-v2 carries current base/quote scores, gap and evidence even when calculated-only, with no policy direction/publication ID. UI shows Rate scores, not a fabricated Neutral. An exact reviewed board restores the existing conditional policy comparison. Context-v12 freezes these semantics; older Position/context versions stay unchanged. Full fundamentals and their source gates are separate.

The explicit existing `monetary:support -- --run` reviewed today's seven rows through separate analyst/verifier contexts for$0.021078. Current publication:`2a36a362-b0b6-4cbb-90dc-22bfec3830fc`. No automatic paid worker, retry or scheduler was added; standing$0.25/day UTC/run limits remain. Source checks still need the existing collection path; numerical availability does not certify an unverified official release or promise continuous provider availability.


## Native daily AUD target — 2026-10-20

`npm run macro:refresh -- --economy au --source reserve-bank-australia-data --dataset rba:https://www.rba.gov.au/statistics/tables/csv/f1-data.csv` refreshes only daily `FIRMMCRTD`. It also joins ordinary due scoped/full Macro cycles. No new scheduler was installed. Use `--plan` for a read-only scope check.

The source validates table/native ID, target versus fixing/monthly definitions, units, edition, ordered dates and finite values. Empty final target cells stay empty. Original CSV and native metadata are retained; edition date does not invent an original policy announcement instant. Monetary calculations use the native daily series throughout their reference history. Existing freshness failures still block output; no automatic BIS/monthly fallback. A new edition alone does not certify the current decision for all banks.


## GBP OIS pilot — 2026-10-20

- `npm run macro:refresh -- --economy gb --source bank-of-england --dataset boe:sonia-ois`:due public archive/current-month collection. Use `--plan` to inspect scope without writes/network.
- `npm run fundamental:expectations`:read-only current GBP calculation, changes, source IDs and unsupported currencies. No arguments/model calls.
- `/api/macro/sources`:same derived result under `rateExpectations`; raw nodes remain in `/api/macro/economies/gb` and shared history.

Ordinary Macro cycles include the7-node dataset. Existing locks, cadence/backoff and snapshots apply; no scheduler was installed. A second fresh run skips7/collects0. Whole-curve content revisions preserve coherent siblings even when one numeric value is unchanged. Empty latest nodes, invalid definitions or mixed revisions block expectations; earlier rows remain. Reference≤5calendar days and source check≤24hours are pilot recency gates, not certified latest-publication proof. Original publisher times stay unknown. No score or UI integration is enabled.


## Dated pair-research allowance — 2026-10-21

Standing `data/fundamental-ai-config.json` remains$0.25/day UTC and$0.25/run. Owner's `data/fundamental-daily-allowance.json` grants a$0.50 shared-spend ceiling for pair research on21 October UTC only. It expires at22 October00:00UTC (02:00 Warsaw). No automatic renewal. Preflight and locked reservations use the same policy; ledger metadata retains `dailyAuthorization`. Invalid/missing/expired grants fall back to the standing cap. Other AI features do not inherit the higher allowance. No scheduler/key/model change. [Acceptance](fx-bias-allowance-2026-10-21.md).


## Backend data loop and session plans — 2026-10-21

`instrumentation.ts` starts a guarded in-process loop on the Node server. Enabled only with refresh access in development/local mode; test/build/explicit disable stays offline. Calendar queueing atomically checks complete FF provider-week membership for the current Warsaw Monday week. It does not infer coverage from the last event. Repeated visits/ticks cannot create another current-week job. News uses the existing persisted per-feed due times, conditional HTTP, locks and backoff. Manual POST controls and read-only GETs remain. Source errors preserve last-good evidence; sleep/offline cannot be called current collection.

Daily risk v4 treats complete known weekly membership as retained schedule coverage. It no longer expires an otherwise covered week after six hours. Missing future-week days, unsupported currencies, unknown times, truncated coverage and known red releases remain blocked. This does not certify intraweek amendments, exact provider times, current actual values or primary release completeness. Context v18 and the research method bind this policy; older reviews are retained, not promoted. The compact date belongs to the original model packet. New model review remains on explicit full Refresh Data only.

Migration066 adds current owner session plans and immutable revision history. Owner same-origin authentication protects `/api/session`; guest GET/POST is denied. Saves validate Warsaw day and optimistic version, no invented defaults. Existing Positions pin the available plan when first activated; later edits cannot forge/replace that version. Completed-trade process fields are self-reported. Weekly totals use the first completed revision in the Warsaw week and state result/review coverage; unknown R is not zero. No broker integration or automatic financial lock is implied.

Current ONS CPI was independently checked against its bulletin and release calendar and imported through the existing reviewed-evidence path. The ONS source is allowlisted to its own HTTPS host; no review gate was weakened. Future unreviewed material remains outside MARKET MOVING. Manual review is still required; automatic collection alone cannot make arbitrary articles verified.

## Lean Daily controls — 2026-10-22

- Daily Refresh Data: `scope=daily`, prices and D1/H4 screening, no macro/policy acquisition or paid call.
- Update analysis: `scope=analysis`, local-authorized persisted job, retained facts only, existing shared budget/reservations and independent verifier. Zero source acquisition. Rejected pairs remain unavailable in Daily; dated archives stay in Context.
- Existing `scope=all` is retained for an explicit comprehensive collection+analysis operation; Daily no longer calls it. `npm run macro:refresh` and policy publisher collection remain separate operations. Calendar/news use their existing backend cadence. There is no new automatic macro/AI scheduler.
- Daily transports `/api/fx-tracker?view=daily`; default API remains the complete snapshot for existing consumers. Active polling reads job status every3s and the lean data on completion; idle reads every60s. No paid GETs.
- Counter completion repairs only `omitted-counter` when it is the sole validation failure. It selects an existing opposite-direction non-H4 fact (rates, structure/close, then slope), preserving required limitation and raw output. All other failures remain rejected. The independent verifier sees the completed candidate and can reject it.

## HTF renewal — 2026-10-22

The one-hour quote gate still applies to new AI inputs. It no longer alone expires a previously reviewed twenty-session thesis. Reader policy `htf-retention-v1` requires the exact active analysis contract, an originally valid typed candidate, unchanged non-execution facts and required data coverage, source-backed native price/D1/H4, no quarantine and a native quote inside its actual four-hour interval. Allow up to10 minutes after the interval end for collection, with a hard acquired-quote age cap of4h10m. A missing/malformed/future interval or quote fails closed. This is acquired data, never a live/executable quote guarantee.

H4 candles/setup legs and calendar entry state do not alone change HTF direction. Remove H4 clauses from the current view, preserve the original run/cutoff/publication, and return the current entry state. Calendar risk still gates execution separately. D1, numeric MA side, macro/rates/coverage and relevant official policy/news must match. Missing/expired data or any model contract change still withholds. No auto-paid renewal, new judgement, modified model packet or obsolete-contract promotion. Full old strict-fingerprint path remains; this policy provides the separately versioned bounded HTF renewal path.

## Daily read performance — 2026-10-22

- Public Daily SSR and `/api/fx-tracker?view=daily` share one process cache; the default full API remains fresh. Separate owner-plan Suspense keeps auth/session data outside the public cache. `Cache-Control:no-store` remains; `X-Daily-Cache` is diagnostic only.
- One worker thread runs the existing retained-data pipeline and slim projection. Coalesce concurrent reads; one source generation calculates at a time. Timeout30s, generic errors, close the thread's DB pool. No model/provider call. Normal immutable context retention remains possible.
- Source generation/DB health is checked for every cache hit. Track retained inputs/bars, macro observations/checks/proof deadlines, calendar snapshots/revisions/completion/period evidence, news publication and analysis/withdrawal state, active contract/HTF policy and Warsaw day. Cache TTL<=60s; clamp to exact research `validUntil`, risk event/check and official-proof expiry. Never restamp cached `observedAt` or analysis cutoff. Client clock hides an expired direction independently of polling.
- Prewarm every45s only while Daily has been accessed within2min; one background job, no overlap. Disable with `AUTO_DATA_REFRESH_ENABLED=0` or `NODE_ENV=test`. This is a model-free read-cache warmer, not an acquisition/AI scheduler. Bump `daily-read-v1` when changing the cached read policy/shape across hot reloads.
- Cold/new-source calculation can still take6–7s; the shell streams immediately and other web requests remain responsive. Repeated reads are about30–50ms in the observed runs. The cache is process-local, not a persistent/shared multi-host publication store.
- Run the Node app from its project root with `scripts/`, source/data/prompts and `typescript` available (same runtime loader used by existing analysis workers). Full dependency install is required; a standalone deployment that omits scripts/source/runtime compiler is not supported by this worker path. The isolated production check copies scripts and executes the actual worker, not just a bundle build.
