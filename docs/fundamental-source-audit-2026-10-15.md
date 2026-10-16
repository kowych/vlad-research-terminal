# Fundamental analyzer: USD/EUR source audit

Date: 2026-10-15 · Europe/Warsaw
Status: first audit delivered; pilot data-readiness gate remains open.

The owner approved work after the checkpoint commit `0ca699c`. This delivery starts Stage 1 of the [execution plan](fundamental-currency-analyzer-plan.md). It supplies a repeatable read-only inventory, a [67-series matrix](fundamental-source-audit-2026-10-15.csv), tested cutoff selection and the shared-network design. It does not publish a currency score or alter acquisition.

## Confirmed facts

Database snapshot: **2026-10-15 16:55:28.610768 UTC / 18:55:28 Warsaw**. The command uses one PostgreSQL repeatable-read, read-only transaction. It reads no private Position content and sends no provider request.

- 71 public tables; 21 country identities; no separate economy/currency-union registry.
- 67 source series for the US and the four retained EUR-country desks: 10 FRED, 25 WDI, 20 Eurostat, eight ECB and four Bank of Canada FX series.
- 141,207 numeric observation versions, including repeated periods. There are 2,191 null values, zero nonfinite numeric values and no inverted period ranges. Nulls are missing source values, not fabricated zeros or necessarily corrupt data.
- No numeric observation in this scope has `published_at`. Local ingestion time is retained. A date in `as_of_date` is not proof of official publication time or an original historical vintage.
- Only 65 series-period combinations have different stored numeric values across versions. For example, DFF has 13,406 repeated periods but zero changed-value periods; PAYEMS has 248 repeated periods and two changed-value periods. Repeated vintages must not count as independent economic changes.
- US CPI/core CPI and unemployment lack October 2025. BLS confirms missing CPI collection/release and missing household-survey estimates during the shutdown: [CPI explanation](https://www.bls.gov/cpi/additional-resources/2025-federal-government-shutdown-impact-cpi-faq.htm), [employment release](https://www.bls.gov/news.release/archives/empsit_12162025.htm). Keep these gaps; do not shift lookback periods or interpolate a measurement.
- Other monthly/quarterly/annual series have no internal missing period between their first and last numeric observations. This does not prove the latest release was acquired. Daily gaps were not classified without publisher calendars.

The CSV preserves every existing source-series UUID, selected observation UUID/value/vintage, units, frequency, range, revision counts and collection checkpoint. It is an audit artifact, not a second operational macro store.

## USD metric contract

All ten existing FRED definitions resolve to US source-series identities. Metadata was checked against the linked publisher pages; authenticated FRED API/vintage retrieval was not newly exercised.

| Fact | Existing source key | Native meaning | Last stored period | Required handling |
|---|---|---|---|---|
| Headline CPI | [CPIAUCSL](https://fred.stlouisfed.org/series/CPIAUCSL) | Monthly SA index, 1982–84=100 | Sep 2026 | Preserve index. Derive changes from exact months; published headline YoY normally uses NSA, so do not present SA-index YoY as the exact headline release. |
| Core CPI | [CPILFESL](https://fred.stlouisfed.org/series/CPILFESL) | Monthly SA index, excluding food/energy | Sep 2026 | Keep SA/index/derived-rate identity explicit. Not the same exclusion basket as EUR core HICP. |
| Unemployment | [UNRATE](https://fred.stlouisfed.org/series/UNRATE) | Monthly SA unemployment, percent | Sep 2026 | Changes in percentage points; preserve October 2025 gap. |
| Employment | [PAYEMS](https://fred.stlouisfed.org/series/PAYEMS) | Monthly SA level, thousands of employees | Sep 2026 | Derive net jobs from adjacent levels under the same cutoff; FF NFP release values/revisions are separate objects. |
| Real GDP level | [GDPC1](https://fred.stlouisfed.org/series/GDPC1) | Quarterly SA annual rate, billions of chained 2017 dollars | Q2 2026 | Metadata currently omits base year and SAAR. Retain level; do not compare with nominal WDI GDP. |
| Real GDP growth | [A191RL1Q225SBEA](https://fred.stlouisfed.org/series/A191RL1Q225SBEA) | Quarterly change, SA annual rate | Q2 2026 | Before comparison to EUR q/q, use `100*((1+g/100)^(1/4)-1)`; retain the original annualized rate and exact revision. |
| Effective overnight rate | [DFF](https://fred.stlouisfed.org/series/DFF) | Effective federal funds, percent | Oct 13 | Context only; not the policy target/range. |
| 2Y / 10Y | [DGS2](https://fred.stlouisfed.org/series/DGS2), [DGS10](https://fred.stlouisfed.org/series/DGS10) | Daily Treasury constant-maturity yields | Oct 13 | Market proxies with term/liquidity effects; not OIS probabilities. |
| Broad USD | [DTWEXBGS](https://fred.stlouisfed.org/series/DTWEXBGS) | Daily broad trade-weighted index; H.10 publication cadence | Oct 9 | Context; distinct from ICE/synthetic DXY. |

Critical missing policy inputs: [DFEDTARL](https://fred.stlouisfed.org/series/DFEDTARL), [DFEDTARU](https://fred.stlouisfed.org/series/DFEDTARU), decision/publication/effective dates and guidance. Also missing from the inspected series: [PCEPI](https://fred.stlouisfed.org/series/PCEPI), [PCEPILFE](https://fred.stlouisfed.org/series/PCEPILFE). These are candidate extensions to the shared macro collector, not new analyzer-owned series. Add published expectations only when a permitted source/time contract is verified; no market-pricing claim from their absence.

## Euro-area contract and access probes

The common `countries` table contains FR, DE, IT and ES with currency EUR. It does not contain an aggregate euro-area economy. Existing Eurostat adapters collect national releases, and ECB MRO/official FX observations are duplicated under country-specific series identities. A simple average or sum of those four economies cannot represent the euro area.

Six bounded public API requests returned HTTP 200 with usable responses. Bodies, checksums, exact dimension codes, status flags and check times are retained in `/private/tmp/fundamental-audit-20261015/source-probes.json` and the six `.response` files. Nothing was imported into the working database.

| Candidate shared fact | Exact API identity / dimensions | Last returned observation | Limit |
|---|---|---|---|
| Headline HICP | `prc_hicp_minr`, `freq=M,unit=RCH_A,coicop18=TOTAL,geo=EA21` | Sep 2026: 3.8% y/y, flag `e` | Estimated value; not silently final. |
| Core HICP | Same dataset, `coicop18=TOT_X_NRG_FOOD` | Sep 2026: 2.5% y/y, flag `e` | Excludes energy, food, alcohol/tobacco. Annual rates alone cannot reconstruct 3/6-month index momentum. |
| Unemployment | `une_rt_m`, `freq=M,s_adj=SA,age=TOTAL,unit=PC_ACT,sex=T,geo=EA21` | Aug 2026: 6.4% | September category exists but has no numeric value; category existence does not establish a release. |
| Real GDP growth | `namq_10_gdp`, `freq=Q,unit=CLV_PCH_PRE,s_adj=SCA,na_item=B1GQ,geo=EA21` | Q2 2026: 0.6% q/q | Not annualized; dataset update time is not each observation's publication time. |
| ECB DFR | `FM.B.U2.EUR.4F.KR.DFR.LEV` | Effective Sep 16: 2.50% | Sparse effective-date series; no daily fill is required. |
| ECB MRO | `FM.B.U2.EUR.4F.KR.MRR_FR.LEV` | Effective Sep 16: 2.65% | Matches existing country rows; keep separate from DFR. |

API bases: [Eurostat statistics](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?freq=M&unit=RCH_A&coicop18=TOTAL&geo=EA21&sinceTimePeriod=2026-08), [ECB DFR](https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.DFR.LEV?format=csvdata&lastNObservations=4), [ECB MRO](https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.MRR_FR.LEV?format=csvdata&lastNObservations=4).

EA21 is the returned 2026 aggregate geography. Store exact geographic composition and validity; never splice EA20/EA21 histories under an undocumented identity. Eurostat's 2026 HICP classification/base-year changes also need explicit series metadata: [HICP information](https://ec.europa.eu/eurostat/web/hicp/information-data). The modern ECB policy stance is steered through DFR: [ECB framework](https://www.ecb.europa.eu/press/pr/date/2024/html/ecb.pr240313~807e240020.en.html). Historical regimes need their own rate-role validity, rather than treating this rule as timeless.

Missing EUR inputs include aggregate employment momentum, HICP index levels for monthly momentum, policy guidance, a comparable permitted 2Y/expectations proxy and current external/risk evidence. No composite is ready.

## Shared-network map

| Existing identity / store | Current consumers / links | Required extension |
|---|---|---|
| `countries.id`, ISO currency codes | Macro desks, `source_series`, calendar currency, instrument base/quote/exposures | Shared economy identities and dated country membership. EUR is a currency; EA21 is an economic/statistical scope. |
| `sources.id` → `source_series.id` → `observations.id` | `macro-rows.server.ts`, shared country/Coverage readers; US descriptive assessment uses the same tables | Economy-backed source scope; units/SA/annualization/price base; observation publication/revision provenance. |
| `macro_*_refresh_state` / `macro_refresh_runs` | Existing Python macro coordinator, Daily combined job | Release-aware due checks inside this coordinator; no second collector/cache. |
| `calendar_occurrences.id` → revisions/results/period evidence | Common FF calendar, Daily risks, context manifests | Reviewed observation↔occurrence links with exact reference periods/measure/versions. No observed FK currently connects observations to calendar occurrences. |
| `raw_documents` → `news_articles` → item/editorial revisions → occurrences/cases → `news_context_versions` | Macro/global/country/case views; Daily news Reasons | Evidence-version-backed event→mechanism→economy/currency links. Existing 682 indicator and 261 instrument links are classified relationships, not validated causal FX effects. |
| `market_instruments.id` / slug / base+quote; market catalogue exposures | Daily, price-series archive, Positions | Reuse EUR/USD identity and exposures; do not copy instruments into the analyzer. |
| `macro_context_versions` / `news_context_versions` → `instrument_context_versions` | Daily/instrument evidence, immutable saved Position context | Add versioned currency/pair assessments and their evidence references; current view separate from saved snapshots. |

Latest retained news at the snapshot: `5398931a-509b-46ca-9e52-a4459b230e87`, `shared-news-evidence-v6`, 59 published events/occurrences, as of October 14 11:50 UTC. The broader archive contains 123 occurrence identities and four case identities. Publication size is not total archive size or a recall measure.

Calendar inventory: EUR 34 occurrences/12 with results/zero with explicit period evidence; USD 59/eight/three respectively. Seven EUR and eight USD occurrences have a linked forecast revision saved before the scheduled instant. This is not proof of a correct pre-actual consensus or complete expectations coverage. The retained schedule begins October 5; there is no historical calendar for a ten-year backtest.

## Freshness and historical limits

`macro_refresh.cadence()` still returns 24 hours for nonannual datasets and seven days for annual datasets. Release schedules do not override this cooldown. `macroHealth()` uses frequency-based reference-age estimates; its CURRENT state is not latest-release certification.

Concrete observed lag: the [September BLS CPI release](https://www.bls.gov/news.release/cpi.nr0.htm) was scheduled for October 14 08:30 America/New_York / 14:30 Warsaw. The selected September CPI index was first stored October 15 10:26 Warsaw, about 19h56m later. This is one local acquisition example, not a provider SLA or proof that cooldown alone caused the delay.

Keep the existing FF economic-calendar owner. Publisher schedules are acquisition/readiness metadata, not a second trading calendar: [BLS](https://www.bls.gov/schedule/2026/home.htm), [BEA](https://www.bea.gov/news/schedule), [Eurostat](https://ec.europa.eu/eurostat/web/main/news/release-calendar), [ECB](https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html). Resolve America/New_York and Europe/Brussels with DST, not a fixed UTC/Warsaw offset. Scheduled, publisher-updated, locally checked and first-known times remain separate.

FRED history starts in 1990 for most core US series but local knowledge starts in September 2026. The common refresh writer records local acquisition dates when source vintage is absent. [ALFRED real-time dates](https://fred.stlouisfed.org/docs/api/fred/realtime_period.html) need separate verification and cannot supply an invented intraday instant. [Eurostat](https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-introduction) supplies current dataset versions; a dataset update timestamp is not a complete past-vintage archive. Precise release-to-ingest latency is unavailable for almost all retained observations.

## Next implementation and gates

1. Add shared economy/currency identities and dated membership in the existing PostgreSQL model. Backfill country scopes; aggregate source series need an economy scope without inventing a country. Preserve existing UUIDs and observation/context history. Additive migration must handle current `source_series.country_id NOT NULL` and unique constraints explicitly.
2. Extend the existing macro adapters with US target bounds/PCE and canonical EA21 facts/DFR. New inputs must appear through the shared Macro reader too. Keep duplicated historical country MRO/FX rows intact; use explicit canonical source bindings for new assessments.
3. Add release-aware checks and source freshness to the existing coordinator, including mid-refresh releases, sparse policy effective dates, failures and unchanged checks. Retain checked response hashes and publication/effective/first-known times without backdating old rows.
4. Add reviewed calendar↔observation and geopolitical mechanism links. Verify shared cutoff and quality in Macro/analyzer. Validate signed source access, ten-year coverage and practical release lag per critical series.
5. Freeze scoring rules and missing-input policy only after the common data contracts pass. AI/model/budget, OIS/consensus source, comparable EUR 2Y yield and exact scoring weights remain unresolved. No paid service or model call was activated.

Stage 1 inventory/access research is usable. Its full gate is **not passed**: critical inputs, historical vintages and release-lag contracts remain incomplete. Work can continue under the owner's approval; no new approval is needed for routine shared-data implementation. Do not publish USD/EUR scores until the required inputs and method pass their gates.

## Verification and reproduction

Run `npm run fundamental:audit` for JSON on stdout; it makes no database/provider writes. Redirect to a new local file if a retained snapshot is needed. The command intentionally has no historical-cutoff option: registry/checkpoint history is incomplete. The CSV is this dated snapshot, not a live feed.

Four unit tests cover internal gaps, enforced read-only transactions, one cutoff and rollback on failure. PostgreSQL temporary-table tests cover future local/publisher/vintage/reference dates, null/nonfinite values and exact observation revision selection. Temporary fixtures belong only to that connection and do not touch public data.

Final check results and every changed-file purpose are recorded in [the migration ledger](fx-tracker-migration.md#fundamental-analyzer--usd-eur-audit-2026-10-15). No UI, working schema, acquisition policy, existing source file, saved Position/context, dependency, credentials, scheduler, commit after the checkpoint, push or deployment was changed.
