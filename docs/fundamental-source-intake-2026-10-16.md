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
