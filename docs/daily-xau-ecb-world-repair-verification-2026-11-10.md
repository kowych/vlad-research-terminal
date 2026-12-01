# XAU / ECB DFR / World context — implementation and runtime acceptance

10 November 2026. Implements the [approved repair plan](daily-xau-ecb-news-repair-plan-2026-11-10.md), using the [last live Refresh evidence](daily-live-refresh-news-xau-eur-2026-11-10.md). No real Refresh, provider/AI request, public upload or Git operation performed.

## Applied runtime

- Working [Daily](http://localhost:3000/daily), build **`BzXHr3aZ2ZzoQkF1ggpwQ`**.
- Listener94755, parent94724; switched at16:25:54UTC /17:25:54Europe/Warsaw.
- Permanent runtime: `backups/xau-ecb-world-20261110/runtime`.
- Exactly10 approved runtime files overlaid on the verified previous runtime;2629 other source fingerprints preserved,2639 total. Checkout WIP was not deployed wholesale.
- Authoritative full source manifest: `backups/xau-ecb-world-20261110/source-manifest.json`. Composition contract `td-sma-wire-v3-xau-ecb-world`,30 pinned files, now also covers the affected Macro/news modules and XAU presentation. An old/missing loader, classifier or adapter fails the existing composition check.
- Confirmed actual listener cwd/build/HTTP build-manifest bytes and actual runtime `.venv/bin/python` imports of daily_sma, twelve_data, macro_adapters, macro_refresh, news_selection, news_countries and classify_news, with module paths/SHA matching deployed files. Manual worker subprocesses use this cwd/Python; neither checkout readiness nor only a Next build was used as proof.

Evidence: `backups/xau-ecb-world-20261110/{deployment.json,working-acceptance.json,runtime-before.json,runtime-after.json,source-manifest.json}`.

## 1. XAU H4 and independent D1

Proven defect:24 raw H4 rows left only12 closed eligible bars in the owner run; the remaining old archive could not bridge its weekday gap. A successful HTTP response was correctly insufficient for SMA.

`data/daily-sma-sources.json` now sets `metalH4:150`; the collector chooses that explicit bounded window. XAU joins the existing150-row FX groups. Full17-instrument fixture still makes **4 HTTP batches /20 symbol credits /20 reserved credits**, with existing41/job and800/UTC-day limits unchanged. This reuses existing batches instead of adding a fifth48-row request group. No pagination, historical restoration, artificial closes or gap fill. Crypto and D1 windows remain24. Existing session/closedness/source/continuity/SMA checks remain strict.

Fixture acceptance includes weekend slots in the raw response, forming rows, missing recent H4 data, a subsequent continuous current window and21-bar crossing. The fresh window is checked before the all-instrument fixture can populate a complete archive and hide the defect. Genuine gaps still fail; exact accepted data survives rejection. XAU H4 succeeds independently when D1 fails; outcome is partial.

### D1 boundary decision

Twelve Data's [Commodity reference](https://twelvedata.com/exchanges/commodity?group=core) identifies Gold Spot / US Dollar, Commodity Aggregate, **Australia/Sydney**. Its [XAU historical-data reference](https://twelvedata.com/markets/300755/commodity/xau-usd/historical-data) also lists that timezone. The documented daily timezone behavior is exchange-local; an intraday `timezone=UTC` request does not establish a UTC daily boundary.

This does **not** confirm compatibility of the existing UTC-day XAU D1 series when the response omits exchange_timezone. No new Sydney-day series, historical relabelling, crypto UTC24/7 fallback or changed session model was introduced. Missing or contradictory metadata still fails. Explicit compatible UTC metadata remains subject to the existing strict source/session contract; it is not fabricated for an absent field.

The primary XAU D1 line now shows unavailable whenever the latest D1 attempt is unavailable, while Details still reads the intact retained accepted D1. This is a presentation rule only: original closes, cutoff, timestamps and history are unchanged. Current real saved XAU is still the previous retained attempt until the owner runs Refresh; no claim of fresh live H4 acceptance is made.

## 2. ECB DFR: proven diagnostic loss repaired; live transport cause remains unknown

Operational readback confirms `ecb:dfr` failed at15:12:44UTC, last successful check9November10:27:57UTC. Series remains `FM.B.U2.EUR.4F.KR.DFR.LEV`; saved2.5% effective16September2026 is untouched. The latest retained snapshots are successful prior responses, not the failed body.

The old request wrapper discarded the non-HTTP exception and saved only request-or-format-error. That code identifies the request/decode wrapper, but cannot distinguish its underlying TLS/DNS/timeout/read/decode cause. The original exception/failed body is unavailable. **No specific upstream outage, certificate problem or changed ECB schema has been established.** The TLS rejection used in tests is explicitly synthetic evidence, not a reconstruction of the live failure.

Repaired the proven loss of diagnostics:

- ECB transport distinguishes certificate verification, other TLS, timeout, DNS, connection, HTTP status and UTF-8 decoding; Retry-After and existing backoff remain intact.
- CSV errors distinguish malformed/absent columns, empty response, wrong series, invalid effective date and invalid/non-finite value. An empty/HTML response no longer silently resembles a valid check.
- Safe details carry source/stage/field/expected/observed. No arbitrary upstream exception messages, headers, credentials or raw failure body are persisted. Wrong-series evidence includes counts and response hash.
- `macro_refresh_runs.result.sourceFailures` and existing worker output preserve the ECB detail through the same mechanism already used for RBNZ. Dataset/series failures keep checked_at and previous observations; a valid unchanged rate is a successful unchanged check with its original effective date.

Macro remains an independent pipeline stage and cannot veto saved H4. No changes to series identity, dates, source, cadence/backoff or history.

### Minimal remaining external diagnostic, NOT executed

One GET, current date substituted at execution, no automatic retry/fallback:

`https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.DFR.LEV?format=csvdata&endPeriod=2026-11-10&lastNObservations=1`

Use the actual runtime Python/request adapter, existing headers,25s timeout and4MiB bound. Validate series/date/value before treating it as a successful source check. A successful request cannot retroactively explain the old failure. No separate request is authorized/executed here; the next owner-triggered normal Refresh can instead validate the configured adapter and retain precise evidence if it fails.

## 3. World context, strict Trading

The observed archived article is `c7c8cfc4-72dc-4307-b4de-b9bc766a9ac2`, source bbc-news-local, title **“First day of Ukraine peace talks 'very productive', US says”**, published14:36:57UTC / normalized15:12:32UTC. Original summary identifies Kyiv/Washington/Moscow delegations and trilateral talks. The working archive still has its old v1.8 classification because production classification/Refresh was not run in this task.

The existing classifier now admits specific negotiations, conflict developments and attributed political statements for relevant countries as **watch / security or policy**, with a reason explicitly distinguishing reports/claims/talks from agreements, implementation and financial effects. Shared country vocabulary is extracted unchanged into `news_countries.py`; this is not a second feed/pipeline. No automatic asset-direction exposure or Trading admission was added. Existing `decisionNews` requirements and Essential financial rules remain unchanged. Local crime, career/training, consumer and underspecified items remain excluded.

Rule marker: `essential-news-v1.8+world-context-v1`. A marker change no longer blindly reclassifies the archive: unchanged-version candidates are limited to the existing45-day World window, previously excluded background, and only newly admitted geopolitical context is actually reprojected. Already admitted Trading/World items, unrelated background and old history are not rewritten merely for the new marker. New/revised/reviewed articles still follow the ordinary classifier path. Original publisher/ingestion/revision timestamps remain unchanged; previous clusters/publications remain retained. This bounded re-admission lets the already saved missed item enter the next normal publication without a historical backfill.

Guarded acceptance uses the actual missed headline/summary plus independent China-US negotiations, French ceasefire statements, Iran-related warnings, conflict/noise and enacted-policy/official-CPI counterexamples. It verifies classifier → canonical thread → saved context publication → read projection, not merely news:complete. The talks item reaches World context with `decisionNews===null`; a second run is idempotent and the frozen publication is unchanged.

## Verification

| Scope | Result |
| --- | --- |
| SMA wire/profile and collector |12 +4 Python tests PASS. Full fixture HTTP→real transport/parser→guarded quota→archive→common SMA PASS against candidate runtime files; full17,4 batches,20 credits; XAU weekend/gap/21st cross and H4 independent of D1. |
| XAU presentation |5 component regressions PASS, including RU/EN main D1 unavailable while old accepted D1 remains in closed Details; real saved working XAU state also rendered with deployed component in RU/EN. No state mutation. |
| ECB |3 precise-diagnostic/CSV contracts PASS; real adapter→cycle→save→reread on guarded55432 confirms successful unchanged rate, retained effective date/observations and checked_at unchanged on synthetic TLS failure, precise persisted result and backoff. |
| News |2 new multi-case tests,46-example existing editorial reference,10 strict Trading tests PASS. One prior sample intentionally changes background→watch under the approved World policy; it remains outside Trading. |
| Persisted World projection |Full guarded schema `market_http_fdc8c74917e149369e443961033a1c1f`, actual candidate runtime imports: missed article re-admitted; old/unrelated/Trading classifications unchanged; immutable times/revisions/publication and idempotence PASS. |
| Runtime integrity |3 drift tests PASS;30 pins and2639 full source hashes match. Actual Python modules are in the new listening runtime. |
| Types / lint / build |TypeScript PASS, scoped ESLint zero warnings/errors, one network-blocked production build PASS. Existing nested-lockfile root-inference warning retained; dependency/launch mechanism unchanged. |
| Working smoke |Home/Daily/Journal200; guest SMA API403; new build-manifest bytes match; no active jobs/workers created by reads. |

SMA runtime integration receipt: `backups/xau-ecb-world-20261110/sma-runtime-test.log` (guarded schema `market_http_94ceefdcdb974ab1b984bac7602dafad`). ECB/World receipt: `ecb-world-runtime-test.log`. Build/lint logs and working acceptance are in the same evidence directory. The older optional DB branches in fast legacy Python tests are skipped; the new actual adapter/persistence/projection integration above is the DB acceptance.

No browser audit: one conditional D1 presentation change introduces no new layout/interaction; targeted component rendering and real saved-state RU/EN readback are sufficient here. No production Save or fixture write was used.

## Preservation, rollback, remaining live acceptance

25 protected operational DB/cache/input/env/session controls compare exactly before/after; canonical shared Twelve Data credits.json bytes unchanged. Accepted bars/history, Journal/R/entries/images, old jobs, existing news publication and public pointer59 remain intact. No migrations/new source/budget changes/production fixtures/AI/provider/Refresh/upload/Git operations. Old runtime/build is intact; [recovery procedure](../backups/xau-ecb-world-20261110/RECOVERY.md) restores page and workers together without rewinding DB/env/sessions/quota.

**Source-ready / isolated-tested / runtime-applied: yes. Live acceptance of new source loading: pending owner Refresh.** Confirm XAU fresh continuous H4 and its receipt/window; D1 honestly unavailable unless a compatible boundary is actually evidenced; ECB successful unchanged/new check or precise source failure; saved Ukraine-talks item in actual World context and absent from Trading. Current old XAU H4 remains retained until that Refresh. No next stage started.
