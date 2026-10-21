# Official source intake — 2026-10-16

The additions feed the existing Macro store, country desks and seven-currency evidence packets. Current scores remain withheld. No analyst/verifier call or spending occurred.

## Delivered data

| Publisher | Currency | New series | Added observations | Scope |
|---|---|---:|---:|---|
| ONS | GBP | 7 | included below | Headline/core annual CPI, rolling unemployment, GDP growth/level, current account, NIIP |
| Statistics Canada | CAD | 7 | included below | CPI index, labour, real/nominal GDP, current account, NIIP |
| Bank of Canada | CAD | 2 | included below | Published daily target and CPI-trim; latest decision/version not certified |
| GBP/CAD subtotal | | 16 | 3,723 | Native definitions and scales retained |
| Stats NZ | NZD | 10 | 101 | CPI, GDP, labour, external balances and published trailing-year ratios |
| Statistics Bureau / e-Stat | JPY | 5 | 590 | National CPI index and four annual inflation baskets |
| ABS | AUD | 9 | 462 | Monthly annual CPI/trimmed mean, labour, GDP, current account, net liabilities |
| Total | | 40 | 4,876 | 243 shared series and 308,619 observations after intake |

Profile series counts are US 19, euro area6, GBP 15, NZD 17, JPY 18, AUD 22 and CAD 16. These include old/annual/FX observations and do not establish ranking readiness. There are 52 retained release checks covering 38 series and 69 response snapshots. The 82nd public table stores immutable checks bound to exact observation and snapshot UUIDs.

## Source controls and limits

- ONS validates dataset/CDID/title/unit and the latest edition. QNA GDP replaces a stale publication feed for this purpose. Unemployment retains its full rolling three-month window. Publication metadata supplies a UK calendar date, not a verified release instant.
- StatCan validates PID, coordinate, vector, frequency, scale and public quality status. Native millions/thousands are labelled without double scaling. Publication clocks retain Toronto DST semantics. BoC daily observations do not prove the latest decision or CPI edition.
- Stats NZ resolves the release through official indicator/topic pages and validates original workbook series. Published annual and quarterly growth, SA/NSA flows, stocks and trailing-year ratios remain distinct. Initial workbook windows vary; a ten-year request is not ten years of returned history.
- Japan cross-checks the national ministry page, e-Stat month/table/file edition and original workbook. Tokyo CPI, monthly changes, annual rates, basket definitions and index bases cannot substitute for one another. The official Japan schedule supplies the next date; no release clock is invented. Old CPI history ending2021 remains intact.
- ABS resolves files from each current release page, validates native IDs/headers/units/adjustment/counts/end periods and checks the publisher clock against UTC. Monthly CPI is distinct from the old monthly indicator and quarterly tables. Full quarters are represented as start/end windows. Displayed number precision and original cell bytes/formats are retained. Net international liabilities use a separate indicator with **liabilities minus assets** sign; values are not silently inverted.

Bounded XLSX parsing uses the standard library. Snapshots retain exact file bytes through base64 and SHA256. No macros/scripts are executed. New collection uses the shared locks, cadence and failure/backoff rules. Check validity ends within 24 hours or at the known next date, whichever comes first. A known due release cannot be certified by repeatedly fetching the unchanged previous edition.

## Research transport and interface

Country cards preserve fractional percentages and use published annual inflation directly. Unknown monthly/quarterly CPI bases do not become annual rates. Profiles show full units, growth/sign basis, original IDs, publication precision, publisher clock, edition check and next date. Proof screenshots are in the private proof directory below.

The frozen current packet contains113 observation facts and 55 original news revisions. Lossless aliases and source/edition defaults retain every field and reconstruct the canonical packet hash before transport. Current compact packet:149,107 bytes; analyst request:169,738; verifier base:169,305; remaining candidate headroom:10,695 under the unchanged180,000-byte cap. The actual complete request is checked again before transport. Input fit does not establish source readiness or guarantee that every possible candidate fits.

Retained run `0a7bdc36-32de-44fb-bf96-be0a65024fb3` is blocked only by source readiness at its recorded cutoff. It is a diagnostic packet, not an approved publication. Two new preparation runs were appended; the three earlier packets remain unchanged. Candidates0, reviews0, publications0, budget events0. Standing budget:$0.25 per UTC day/run; the separate first-run $1 allowance is unused.

## Verification and preservation

Final gate:221 Node and150 Python tests, PostgreSQL integration,21 process checks, lint/type checks and isolated production build `research-check-build-2L0uty`. Final formatting only removes an extra blank line. Both schema and provider-specific binding tests cover ordered migration replay and reject mismatched observations/snapshots/sources. Live profile APIs return200 for all seven economies; country APIs preserve GBP/NZD fractional rates, rolling periods and current JPY/AUD inputs. The board returns200, seven pending economies and no score.

The untouched pre-intake restore confirms all 303,743 preceding observations,203 source-series rows,203 ownership links,14 snapshots and three original research packets unchanged. Every unrelated table retains its digest, including Positions, economy/member identities, calendar, prices and news. Source definition metadata was added only to newly introduced native links. Euro area remains separate with 21 current members; future globe interaction is still pending.

Final private backup `backups/2026-10-16T08-30-13.840Z-ddc05d8a.dump` restores82 public tables with identical counts/content digests and validated constraints. Isolated restore:`research_restore_1792139445450_a2741271`. Earlier pre-intake and staged backups remain retained. No restore targeted the working database.

Private proofs: `/private/tmp/fundamental-sources-20261015/`: `final-preservation-checked.json`, `working-abs-result.json`, `working-jp-result.json`, `final-api-verification.json`, `final-source-run.json`, `final-source-preflight.log`, `full-final-verified.log`, `aud-native-provenance.png`. Test schemas/builds and private backups are retained. No key appears in these reports.

## Remaining work

1. Verify each central bank's actual target, decision date, effective date and guidance; keep overnight averages and monthly averages distinct. RBNZ ordinary HTML and discovered public XLSX requests returned403. No bypass or substitute was used.
2. Complete US/euro-area publisher-edition proof and remaining native Japanese activity/external inputs.
3. Add bounded historical evidence and typed, reproducible comparisons with observation lineage. Align currency/scale, quarter versus trailing-year flows, SA/NSA bases and position signs.
4. Refresh calendar and risk evidence, evaluate separate analyst/verifier prompts against labelled cases, then freeze a fully ready comparison before the unused $1 first run.

The methodology remains a pilot. No schedule, new dependency, commit, push or deployment was added. Every touched file and purpose is in the latest [migration ledger](fx-tracker-migration.md#native-source-intake-and-release-proof--2026-10-16).


## Reliable input increment · 2026-10-16

Stage1 has started; it is not complete. A read-only seven-economy source view now reuses the ranking packet and published policy inputs: `npm run fundamental:sources`, `/api/macro/sources`. Availability, assessment inclusion and actual score use remain separate. Latest-reference lineage and publication-to-acquisition delay are derived from existing immutable observations; no new table or data owner.

[Stats NZ's current CPI release](https://www.stats.govt.nz/information-releases/consumers-price-index-june-2026-quarter/) supplies33 quarterly annual-change observations, June2018–June2026, instead of one. The current36-month packet includes11 completed reference quarters, December2023–June2026, with original IDs/units/known times. NZ's history gate now passes; its source/comparison/risk gates remain. Workbook headings, all-groups basket, annual versus quarterly change, display precision, continuity and latest CSV equality are enforced. This is release-edition history acquired locally on16October, not an as-released backtest archive.

Thirty-two new historical periods and32 append-only status corrections were saved. The first pass copied the current CSV's FINAL status to past workbook periods; this was corrected before delivery. Only the latest reference has that explicit flag; historical flags are unknown. All earlier rows remain. The archive holds325,252 observations; the current rate-only publication is unchanged.

### Expectations access findings

- [BoE](https://www.bankofengland.co.uk/statistics/yield-curves) publishes estimated sterling OIS curves and downloadable archives, targets next-business-day noon availability and permits storage subject to its terms. It explicitly has no API. These are fitted, revisable, continuously compounded curves, not meeting probabilities or guaranteed historical vintages. Candidate only: file/tenor/revision/reuse validation remains before ingestion.
- [CME](https://www.cmegroup.com/market-data/market-data-api.html) offers futures/Term SOFR data APIs and historical access; [licensing](https://www.cmegroup.com/market-data/license-data.html) distinguishes display and calculation use. Term SOFR is a term benchmark, not a ready-made seven-bank probability path. No subscription, entitlement or cost was assumed.
- [ECB's public yield curves](https://www.ecb.europa.eu/stats/financial_markets_and_interest_rates/euro_area_yield_curves/html/index.en.html) use government bonds. They do not close the euro OIS contract. No new expectations feed is approved for any currency.

Next: remaining native/release and policy-continuity contracts, Japanese activity/external data, typed external-account comparisons, and tested expectations access. Calendar and risk review are currently stale; no source-status read clears them. Provider OHLC/session identity and the retained NZD H1 anomaly also remain outside this increment. No scoring rule/UI change, paid request or new scheduler.

Verification:249 Node/157 Python, PostgreSQL/process checks, isolated production build; final CPI status/continuity tests rerun on a shadow DB. All seven live profiles and the new API passed. All325,188 prior observations,154 retained contexts, the original monetary publication and complete owner/Positions contents remain exact. Six old model calls still total$0.062965. Final83-table backup `2026-10-16T15-42-43.311Z-10bb3ed8.dump` restores identically into `research_restore_1792165398935_7f1620d2`. Proofs:`/private/tmp/reliable-inputs-20261016/`. Every changed file/purpose:latest migration ledger.


## External calculation inputs · 2026-10-16

Shared full packets and `/api/macro/sources` now retain `external-position-v1` arithmetic and original observation lineage. No new store/UI. Formula: four quarterly current-account flows / four quarterly nominal GDP flows; NIIP is one quarter-end stock / the same GDP denominator. Both ratios use percent. CAD's native quarterly SAAR GDP is divided by4 before summing. AUD's native net-liability stock is explicitly negated to assets minus liabilities; raw values remain.

New ABS native SA current-account series `A3535187L` supplies38 observations through the existing adapter/coordinator. The existing NSA series is preserved. GDP and current-account flow adjustments now match within each supported economy; NZ uses NSA, the other three use SA. This does not establish harmonized seven-economy comparability. No external readiness gate, current policy score or rating weight was relaxed.

| Currency | Current account / GDP | NIIP / GDP | Native flow basis |
|---|---:|---:|---|
| GBP | -2.800418% | -6.340770% | SA |
| NZD | -3.192344% | -39.021283% | NSA |
| AUD | -3.223361% | -21.803649% | SA |
| CAD | -0.166622% | 58.459254% | SA, GDP converted from SAAR |

Flows cover July2025–June2026; positions are at30June2026. Six decimal places describe deterministic arithmetic on published rounded amounts, not source precision or confidence. NZ's recomputed ratios reconcile with the publisher's -3.2%/-39.0% after native one-decimal rounding. Separately revised vintages that fail reconciliation are withheld. Current-vintage history is not an as-released backtest.

Contracts pin source/native ID, indicator, frequency and observation-native unit. Missing quarters, mismatched latest quarters, unknown/changing units, future-known/publication/vintage values, nonpositive GDP or unexpected published-ratio precision block the result. Values use exact integer fractions until output rounding. Numeric results do not imply release freshness, reviewed interpretation, a currency score change or a trading direction. USD/EUR/JPY refuse calculations until their native contracts are verified.

Primary definitions: [ABS current release/table4](https://www.abs.gov.au/statistics/economy/international-trade/balance-payments-and-international-investment-position-australia/jun-2026), [ONS GDP/current-account identifiers](https://www.ons.gov.uk/economy/nationalaccounts/uksectoraccounts/methodologies/aguidetotheuknationalaccountsmarch2020), [StatCan annual-rate convention](https://www.statcan.gc.ca/sites/default/files/15-547-x2002001-eng.pdf), [Stats NZ published ratios](https://www.stats.govt.nz/information-releases/balance-of-payments-and-international-investment-position-june-2026-quarter/). No publisher's single-quarter ratio is relabelled as our trailing-year measure.

Verified256 Node/157 Python, PostgreSQL/process checks and isolated production build `research-check-build-81gCru`. All four live API results bind exact packet IDs and match an independent Python Decimal reconstruction. Original325,252 observations,154 old contexts, policy publication and complete Positions/owner data remain exact; existing app activity appended one context. Total observations325,290;250 series. No paid call, schema/dependency, scheduler, commit/push or deployment. Final backup/recovery and every changed-file purpose:latest migration ledger. Private proofs:`/private/tmp/external-inputs-20261016/`.

## Native USD, EA21 and JPY inputs · 2026-10-17

Added9 native series and427 observations through the shared coordinator. Archive:325,717 observations,259 series/links,83 public tables. No separate analyzer store or UI. Migration058 adds only the Cabinet Office/ESRI source identity.

| Economy | Native inputs | Added observations | Definition |
|---|---|---:|---|
| USD | FRED/BEA `GDP`, `IEABC`, `IIPUSNETIQ` |117| GDP billion USD SAAR; CA million USD SA quarterly flow; NIIP million USD quarter-end stock |
| EUR | Eurostat `namq_10_gdp:CP_MEUR:NSA:B1GQ:EA21`; `bop_eu6_q:MIO_EUR:NSA:CA:BAL:S1:S1:EXT_EA21:EA21`; `bop_iip6_q:MIO_EUR:FA:N_LE:S1:S1:EXT_EA21:EA21` |116| Fixed EA21; million EUR NSA flows and quarter-end net assets against outside EA21 |
| JPY | ESRI `SNA:nominal-original:GDP`; BoJ `BPBP6JYNCB`, `BPBP6PN9` |194| Original quarterly GDP in billion JPY; monthly CA in100million JPY; quarterly NIIP in billion JPY |

ESRI's identity names its table/column, not a publisher API vector. The adapter follows the official index to the latest preliminary edition and selects the original nominal GDP table, rejecting a nearby alternative file. BoJ archive names, collection, native codes, labels, units, periods and hashes are checked. Full response snapshots are retained by real acquisition. Offline fixtures distinguish original files from bounded derived excerpts.

USD GDP terms use multiplier1000/4; Japan GDP/NIIP use1000 and CA uses100. All native numeric strings/signs remain unchanged. JPY sums12 months from July2025 throughJune2026. July/August data remain in the archive and source coverage, outside that window. Six calculations bind original packet observation IDs and match an independent Decimal reconstruction:

| Currency | Current account / trailing-year GDP | NIIP / trailing-year GDP |
|---|---:|---:|
| USD |-2.966060%|-70.552780%|
| GBP |-2.800418%|-6.340770%|
| NZD |-3.192344%|-39.021283%|
| JPY |5.264671%|82.698478%|
| AUD |-3.223361%|-21.803649%|
| CAD |-0.166622%|58.459254%|

Flows end30June2026; stocks are at that quarter-end. Original four results are numerically unchanged. Six output decimals indicate arithmetic rounding, not economic confidence. Native SA/NSA differences remain; this table is not a currency-support ranking.

EUR inputs are saved but calculation is withheld: GDP/CA have2026Q2 values; available NIIP ends2026Q1. The API's Q2 category has no numeric NIIP observation. No zero fill, Q1 fallback, EA20 substitution or member-desk reassignment. Euro-area identity remains `3a42fefa-17b0-43d4-aabe-2d9f28695007`.

[FRED GDP](https://fred.stlouisfed.org/series/GDP), [CA](https://fred.stlouisfed.org/series/IEABC), [NIIP](https://fred.stlouisfed.org/series/IIPUSNETIQ); [Eurostat GDP](https://ec.europa.eu/eurostat/databrowser/view/namq_10_gdp/default/table), [union BOP](https://ec.europa.eu/eurostat/databrowser/view/bop_eu6_q/default/table), [union IIP](https://ec.europa.eu/eurostat/databrowser/view/bop_iip6_q/default/table); [ESRI official index](https://www.esri.cao.go.jp/en/sna/sokuhou/sokuhou_top.html), [BoJ files](https://www.stat-search.boj.or.jp/info/dload_en.html).

FRED update metadata does not certify BEA's original release instant. All194 new Japan observations retain null publisher instants and local-acquisition vintages. These histories do not support point-in-time backtests. Remaining official-release/definition, policy-guidance, expectations, external comparability and current risk gates stay open. The policy board was already pending before this work; the original publication is preserved, with no automatic reapproval or new score.

Verification:259 Node/167 Python, PostgreSQL checks,21 process cases, lint/types and production build `research-check-build-D5euDM`. All seven live profile APIs and source API passed; exact observation/value/unit/period binding and six independent calculations passed. Original325,290 observations,165 contexts and monetary publication remain exact; ordinary application activity appended8 contexts. Complete Positions/owner rows remain exact. No model call; the ledger remains6 earlier calls/$0.062965. Recovery proof and every changed file:latest migration ledger. Private proofs:`/private/tmp/external-core-20261017/`.


## Yield-repricing feasibility — 2026-10-19

Read-only repeatable-read inventory: US `DGS2` already exists, daily1990–14October2026,28,746 retained observations including versions. Existing AU/JP/US10Y histories do not fill the2Y/OIS requirement. No complete seven-currency comparable expectation panel is stored. Inventory proof:`/private/tmp/fundamental-gap-work-20261019/expectations-inventory.json`.

Candidate next hypothesis, **not run or enabled**: one-month change in the relative2Y yield, measured before each monthly decision, versus subsequent1/3m FX returns. Compare incremental value with current policy gap/change and prior momentum on identical dates. Yield repricing includes term/credit/liquidity premia; do not label it pure policy expectations. Same-period yield/FX correlation is not forecasting evidence.

Official access checks:
- [BoE](https://www.bankofengland.co.uk/statistics/yield-curves): government and OIS curve archives, next-business-day noon target, revisable fitted continuously compounded curves. No API.
- [ECB](https://www.ecb.europa.eu/stats/financial_markets_and_interest_rates/euro_area_yield_curves/html/index.en.html): euro government yield curves; AAA/all-bond scope is explicit, not euro OIS or a member-country substitute.
- [Japan MOF](https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/qa.htm): constant-maturity secondary-market JGB yields, semiannual compounding, next-business-day09:30 release. [CSV archive](https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/historical/) exists; no ingestion/parser parity claim.
- [RBA release frequency](https://www.rba.gov.au/statistics/tables/frequency-statistical-releases.html): daily F2 values are published weekly on Friday for daily yields through two business days earlier. Do not use observation date or a universal one-day lag as release availability.
- [RBNZ B2 change](https://www.rbnz.govt.nz/statistics/stats-alerts-and-updates/2025/sa-04):1/2/5/10Y daily government-close series changed source from25August2025. Preserve source break; definitions/download access remain to validate.
- [BoC](https://www.bankofcanada.ca/rates/interest-rates/canadian-bonds/):2Y benchmark is a selected bond near the indicated maturity; benchmark replacement differs from fitted constant maturity.

These are access/definition candidates, not a validated uniform panel. Before ingestion: lock instrument/tenor/quote basis, compounding, publication lag, vintage and source-break contracts; acquire into the existing Macro source/observation store, then freeze the research export. Do not splice OIS, government yields and policy rates into one unlabeled feature. No API subscription, paid/model request or operational source write was made.


## GBP OIS intake — 2026-10-20

BoE public archives now supply7 native fitted OIS zero tenors6–12m,5,299 observations/757 dates20October2023–16October2026. Same `bank-of-england` source, shared Macro snapshots/observations/economy ownership and explicit worker; migration059 registers only `ois-zero-rate`. Exact XLSX numeric strings, cells, tenor headers and original ZIP/member hashes remain. Older values are current downloaded vintages with local availability; no publisher instants were fabricated. Personal/non-commercial local use was checked against [BoE storage guidance](https://www.bankofengland.co.uk/statistics/yield-curves) and [terms](https://www.bankofengland.co.uk/legal); public/commercial redistribution is not claimed.

A changed node versions unchanged siblings using the common curve-content hash. Readers reject incomplete/mixed curves, invalid units, future-known revisions and failed/stale checks. Transport expands to16MiB only for the exact binary BoE history URL; ordinary requests retain4MiB. Parsing checks archive/member bounds, workbook identity/date system, zero-curve sheet, numeric monthly tenors and quote dates. No executable workbook content runs.

GBP-only derived6×9m forward and5/20 changes use the shared read-only source API/CLI. Current16October forward4.63207493%;20-date same-window repricing−4.15842bp, versus+3.70863bp rolling. Fitted/model-implied period rates are not policy targets or probabilities; interpolation and roll-down are explicit. The current score does not use them. Publisher latest-edition certification, other currencies and historical as-released comparisons remain open.

Full gate, live API, source lineage and independent Decimal replay pass. All328,281 old observation IDs/values, monetary fingerprint, Positions and publications stay exact. Native NZD policy collection is still unresolved: BIS ends9October and normal RBNZ history/daily-XLSX requests return403. The monetary board was already pending before OIS intake. [Full file/proof ledger](fx-tracker-migration.md#gbp-ois-backend-pilot--2026-10-20).
