# Country News and Relationships — Rebuild Plan

Updated: 2026-10-13 · Europe/Warsaw  
Status: reviewed energy pilot, typed admission and initial case updates delivered2026-10-13. Targeted automatic collection, the expanded reference benchmark and72-hour shadow remain pending. Earlier bounded country-news stages remain delivered. No provider subscription or installed scheduler.

## 1. Product requirements and recommendation

**Confirmed by Vlad:** each country needs a page reached through the Macro globe; the product should show current developments and meaningful relationships between countries, including Russia–Ukraine and Iran–United States. News must share the existing database and evidence identities with Macro, Daily and Positions. Prefer a small relevant feed and free or inexpensive sources. Persist evidence for later historical and AI research.

**Recommendation:** retain PostgreSQL, the existing Python acquisition layer, Next.js readers, country pages/globe, shared calendar/market identities and immutable saved contexts. Replace the weak acquisition, classification and threading rules incrementally. The main unit should become an **event with attributed claims and evidence**, grouped into a longer-running **case**. An article is evidence, not automatically a new event. Country relationships are explicit actions supported by evidence, not links inferred from countries appearing in one headline.

Build a useful country feed first, then case timelines, then evidence-backed globe connections. Do not start with an AI summary, a global risk score or a large collection of feeds. No graph database or general application rewrite is needed at the current scale.

## 2. Research baseline before Stage1 (2026-10-07 00:08 Warsaw)

This section preserves the pre-implementation audit. See Stage1 delivery below for the current acquisition/date/health behaviour; earlier failure counts are historical observations.

### Acquisition and publication

`ingestion/run_news_pipeline.py` runs RSS ingestion, optional Alpha Vantage, opt-in GDELT discovery, optional Federal Register, classification, threading and retained news publication. It also runs legacy official-calendar steps; those should eventually become separate jobs. The common Forex Factory calendar has a different owner and remains the calendar/Actual/Forecast source.

`rss_news.py` reads active RSS/RDF/Atom feeds from the database, storing supplied titles, summaries, links and raw metadata. It does not download arbitrary article pages. GDELT searches one broad geopolitical query; Alpha Vantage searches broad macro/energy/technology topics when configured. Federal Register supplies regulatory documents.

`classify_news.py` assigns countries/topics/materiality through English keywords and hardcoded transmission mappings. `thread_news_events.py` groups headline tokens using Jaccard similarity, overlapping countries, the same event type and a 72-hour window. The shared news publisher archives the result; Macro global/country views and Daily read the same publication. Positions can pin the selected version.

The foundation is already shared. The problem is acquisition coverage and the meaning/quality of the records, rather than each screen having a separate news database.

### Read-only database audit

Snapshot taken at approximately **2026-10-07 00:08 Warsaw**. Counts describe retained local data, not a global coverage or accuracy benchmark.

| Observation | Meaning |
|---|---|
| 21 registered countries | The globe/page infrastructure already exists for a bounded country set. |
| 13 active RSS feeds across 8 RSS source identities | Fed, ECB, Bank of Canada, RBA, IAEA, EIA, EU Council and BBC; some sources have several feeds. |
| 733 articles → 733 clusters → 725 threads | Threading barely reduces the number of records. This does not prove all singleton records are duplicates. |
| 718 singleton threads; largest groups contain 3 articles | Event consolidation is weak in this retained sample. |
| 150 research-relevant clusters; 45 market-moving clusters | Classification is a selective heuristic, not demonstrated economic importance. |
| Latest publication contains 45 visible threads | It is bounded to the current 45-day window, unlike the lifetime counts above. |
| Latest successful main RSS retrievals were about 48 hours old | A recent publication does not establish recently checked sources. |
| RBA feeds have never succeeded in the retained runs; latest failure 403 | Actual input coverage differs from having a connector configured. |
| EU Council latest failure is a source/external-ID uniqueness conflict | The current canonical-URL conflict handler does not cover the second identity constraint. |
| 22 EU Council items lacked a publisher date | The importer supplied acquisition time as publication time. |
| CH, SE, NZ and NO have no country-linked articles | Even registered desks have gaps. AU has 2 linked articles, none marked research-relevant. |
| 0 market-reaction records | The stored news cannot currently demonstrate a measured market response. |
| All 733 records are labelled English | This is imposed by current ingestion, not a measured language distribution. |

The most recent shared publication was generated on 2026-10-06 at about 23:57 Warsaw. Its recency should not conceal the age/failure of underlying inputs. GDELT's last successful retained run was September 16, with no GDELT articles in the current article store; Alpha Vantage has only two old retained articles. Merely enabling these connectors would not establish current, broad country coverage.

### Specific defects and design weaknesses

1. **Time semantics are mixed.** Missing publisher dates become `now()`. GDELT's `seendate` becomes publication time. A thread's latest article time appears as occurrence time. Republished coverage can look like a newly occurring action.
2. **Corrections are lost.** Same-URL items are ignored, even if the headline/summary changes. URL and provider external-ID collisions need one consistent identity resolution path.
3. **Classification scans all retained articles repeatedly.** English keyword boundaries miss ordinary inflections such as `strikes`; some US references are missed; broad terms can create false geopolitical signals. Old associations can remain after rules change.
4. **A policy area is confused with national geography.** ECB information is attached directly to several euro-area countries. An EUR policy decision is shared exposure, not four separate national events.
5. **Deduplication is title-driven and English-only.** ASCII tokenization and a fixed window cannot reliably distinguish a repeated report, an update, two different attacks, or a multilingual report of one occurrence.
6. **Verification combines unrelated axes.** An official source establishes provenance, not independent verification of its claims. Two publishers may repeat one wire report. A price move does not prove the reported event occurred or caused the move.
7. **Freshness is incomplete.** One scoring field is a constant; publication freshness can advance while sources remain stale. Source-level run status can obscure a failure in another feed from the same publisher.
8. **The globe shows metric coverage, not live relationships.** Its existing country navigation can be extended; it does not currently model actors, directed actions or case timelines.
9. **Page polling is not acquisition.** Current 60-second country reads and 5-minute global reads query stored data. No installed continuous news scheduler keeps those inputs current.
10. **A global cap precedes country filtering.** Future volume could crowd quiet countries out of a shared publication. Country pagination/coverage must not depend on winning a global top-500 selection.

Relevant code boundaries: `ingestion/rss_news.py`, `gdelt_discovery.py`, `alpha_vantage_news.py`, `federal_register_risk.py`, `classify_news.py`, `thread_news_events.py`, `run_news_pipeline.py`; `lib/news/context.server.ts`, `context.ts`, `lib/newsCoverage.server.ts`, `data/newsCoverage.ts`; `components/MacroGlobe.tsx`, `GlobalRiskTape.tsx`, `CountryMacroDesk.tsx`.

## 3. Sources: what is usable and what it costs

Prices/access rules were checked against primary sources on **2026-10-07**. Published plans are not a tested ingestion SLA. Availability, regional coverage, retention, AI use and public redistribution are separate checks. No account, API key application or subscription was created during this research.

### Recommended source layers

| Layer | Proposed use | Practical limit |
|---|---|---|
| Thematic central-bank feeds | Monetary decisions, statements and speeches; prioritise the eight major currencies. | Select relevant feeds rather than every press release; confirm each endpoint and usage policy. An official institution is authoritative about its own publication, not every external claim. |
| US/EU regulatory and sanctions sources | Trade restrictions, sanctions, regulatory action; link the actual document and effective date. | Daily/document-oriented sources do not cover all breaking diplomacy. |
| IAEA, UN and verified maritime notices | Primary statements relevant to nuclear negotiations, security and shipping. | Distinguish the institution's observation from statements it quotes. Not a complete conflict feed. |
| A small editorial RSS selection | Fast reporting that primary institutions do not publish. | Current BBC feeds exist; additional publishers remain candidates until endpoints and rights are checked. Store only permitted fields. |
| GDELT | Discover candidate reports across languages and publishers, scoped to selected cases. | Automatic extraction needs validation; not a canonical truth source or an exhaustive news feed. |
| ReliefWeb | Humanitarian consequences, situation reports and country context. | Useful secondary context rather than a minute-by-minute conflict ticker. Registration is now required for API use. |
| UCDP | Later historical validation of organised lethal violence and actor/dyad identities. | Monthly/annual research data, not breaking news. |
| OpenSanctions | Optional entity/alias and sanctions enrichment. | Eligibility and reuse depend on licence/use; official sanctions actions remain the first input. |

Concrete official sources verified: [Fed RSS](https://www.federalreserve.gov/feeds/feeds.htm), [ECB RSS](https://www.ecb.europa.eu/home/html/rss.de.html), [Bank of Canada RSS](https://www.bankofcanada.ca/rss-feeds/), [RBA RSS](https://www.rba.gov.au/updates/rss-feeds.html), [Bank of Japan](https://www.boj.or.jp/en), [SNB digital services](https://www.snb.ch/en/services-events/digital-services), [Central Bank of Russia RSS](https://cbr.ru/development/RSS/), [EU Council RSS](https://www.consilium.europa.eu/en/about-site/rss/), [Federal Register API](https://www.federalregister.gov/developers/documentation/api/v1), [OFAC recent actions](https://ofac.treasury.gov/recent-actions/sanctions-list-updates) and [UN news](https://www.un.org/en/events-and-news). A website/catalogue being available does not establish a tested connector. OFAC/UN/BoJ endpoint choices need the implementation-stage check. BoE, RBNZ, Ukrainian and Iranian official inputs need that check too; do not claim an unverified free API for them. [RBA acknowledges feed protection](https://www.rba.gov.au/qa/rss.html), so a 403 must become a visible gap/support issue, not an instruction to bypass it.

[GDELT's open data](https://www.gdeltproject.org/data.html) updates its structured version-2 streams every 15 minutes. Its [DOC API](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/) searches multilingual reporting through translated text. Publisher country is not event country; indexed time is not publisher time. Its automatically coded actor/action stream can later supply candidates, but the [event codebook](https://data.gdeltproject.org/documentation/GDELT-Event_Codebook-V2.0.pdf) uses distinct date/timestamp and country-code conventions. Do not import the whole stream to obtain a few useful country links.

[ReliefWeb](https://apidoc.reliefweb.int/) is free, with 1,000 calls/day and up to 1,000 results/request. A [pre-approved appname has been mandatory since November 2025](https://apidoc.reliefweb.int/parameters). Preserve original report date/author separately from ReliefWeb publication; each original document still has its own reuse conditions.

[UCDP datasets](https://ucdp.uu.se/downloads/) use CC BY 4.0; its Candidate releases are monthly and its [API](https://ucdp.uu.se/apidocs/index.html) supports versioned subsets. This is a historical checking layer. [ACLED's current access tiers](https://acleddata.com/myacled-faqs) give personal-email Open users aggregated data without API access; Research API/event access is lagged and depends on eligibility. ACLED is not the free live event-API baseline for this personal project.

[OpenSanctions bulk data](https://www.opensanctions.org/docs/commercial/exemption/) can be free for eligible noncommercial personal/research use. Free API grants target public-interest uses; they are not automatic hobby keys. Reassess rights if the terminal's public/commercial use changes.

### News API comparison

| Provider | Current free tier | Small paid option | Decision for this project |
|---|---|---|---|
| [Mediastack](https://mediastack.com/pricing) | 100 calls/month; delayed; noncommercial. | Standard $24.99/month, 10,000 calls/month, live access; annual billing differs. | First inexpensive candidate to benchmark if free sources leave important gaps. Confirm archive/AI/display rights before adoption; prevent billable overages. |
| [GNews](https://gnews.io/pricing) | 100 requests/day; 12-hour delay; development/testing restrictions. | Essential €49.99/month, 1,000 requests/day, up to 25 articles/request. | More expensive comparison candidate; free tier does not meet near-live production needs. |
| [Currents](https://currentsapi.services/en/product/price) | 250 requests/day, up to 20 results/request; no tier-imposed delay. | Builder $69/month. | Potential transient discovery input. Self-service terms exclude long-term archives/persistent vector indexes; not the durable evidence store without suitable permission. |
| [NewsAPI.org](https://newsapi.org/pricing) | 100 requests/day; 24-hour delay; development only. | Business $449/month; no full article text. | Poor fit for this budget and near-live goal. |
| [NewsData.io](https://newsdata.io/pricing) | 200 credits/day; 12-hour delay. | Basic $199.99/month, 20,000 credits/month. | Current entry price is too high; free tier is delayed. Credits are not an unlimited article stream. |
| [NewsAPI.ai / Event Registry](https://newsapi.ai/plans) | 2,000 trial searches, not a recurring unlimited free tier. | $90/month / 5,000 tokens; event search costs more tokens than article search. | Optional later benchmark of outsourced event/entity clustering; not required for the baseline. |
| [Guardian Open Platform](https://open-platform.theguardian.com/access/) | Noncommercial developer access, 500 calls/day. | Commercial terms by agreement. | Exclude from the baseline: [archive and AI restrictions](https://www.theguardian.com/open-platform/terms-and-conditions) conflict with this project (§5, §6g). |

For editorial RSS, feed availability is not blanket permission to archive full articles, redistribute them or run AI over them. The [BBC's published terms](https://downloads.bbc.co.uk/usingthebbc/bbc_terms_of_use_19September2022english.pdf) distinguish personal and business uses; current retention/AI permissions still need checking. Reuters/AP scraping, paywall workarounds and unlicensed social-media harvesting are not source strategies.

**Proposed budget:** $0/month for source access initially, excluding hosting and any AI. Begin with about 15–25 curated endpoints, not hundreds. Add one paid service only after measuring missing useful events and checking retention rights. A single shared 15-minute query is approximately 2,880 requests per 30-day month; 21 separate country queries at the same cadence are 60,480. Collect once, route to several countries. A paid quota is not an instruction to spend automatically.

## 4. Comparable products and useful patterns

| Product inspected | Borrow | Avoid / boundary |
|---|---|---|
| [World Monitor](https://www.worldmonitor.app/dashboard), [source catalogue](https://www.worldmonitor.app/sources/), [repository](https://github.com/koala73/worldmonitor) | Country navigation, contextual map layers, source visibility and a selected country/case focus. The live dashboard was visually inspected. | Its many panels/layers would recreate the noise Vlad wants to remove. Hosted API/MCP access is a paid product, not assumed free infrastructure. Repository is AGPL-3.0-only: borrowing ideas is different from copying code. |
| [Liveuamap](https://liveuamap.com/) | One reported occurrence tied to a place, time, evidence and a timeline; regional navigation. | A place marker is still an attributed report. Current API price/access was not verified; do not plan on its free reuse. Avoid a tactical incident firehose. |
| [CFR Global Conflict Tracker](https://www.cfr.org/global-conflict-tracker) | Long-running cases, concise context and explicit developments/trends. | Its importance framing is US-oriented; not a universal country-risk measure. |
| [CrisisWatch monthly overview](https://crisisgroup.org/sites/default/files/crisiswatch/cw-global-overview-may-2024_1.pdf) | Explain what changed and keep continuing conflicts as cases. | Monthly editorial context is not a live acquisition source. Reviewed official materials, not a working automated feed. |
| [Crucix](https://github.com/calesthio/Crucix) | Periodic collection and a delta since the previous sweep, rather than redisplaying the whole feed. | Its connector-access claims must be rechecked: current ACLED/ReliefWeb requirements differ from README assumptions. Do not copy its source list as an access guarantee. |

The desired product combines a small case tracker, an attributed event timeline and country navigation. It is not a clone of a general OSINT control room.

## 5. Target architecture

```mermaid
flowchart TD
  S[Curated official and editorial sources] --> C[Bounded collectors and per-feed checkpoints]
  G[Scoped discovery sources] --> C
  C --> R[Retained permitted source-item revisions]
  R --> E[Claims and stable event occurrences]
  E --> K[Long-running cases and typed actor relations]
  K --> P[Atomic shared news publication]
  P --> M[Macro globe and country pages]
  P --> D[Daily linked Reasons]
  P --> F[Positions frozen evidence]
  X[Shared FF releases and macro observations] --> L[Reviewed event associations]
  Q[Shared market prices] --> L
  E --> L
  L --> P
  P --> A[Later evaluated AI interpretations]
```

### Data model and identities

Use additive PostgreSQL tables and existing source/country/instrument IDs where compatible. The names below describe responsibilities, not a committed migration specification.

| Object | Responsibility |
|---|---|
| Source/feed registry | Publisher, aggregator, original reporting family, endpoints, language, permitted fields/retention/AI/display, cadence, quotas and owner. |
| Feed runs/checkpoints | Last attempt/success, HTTP status, 304, ETag/Last-Modified, retry time, discovered changes and processing lag. |
| Source item and revision | Stable external/URL identity, changed title/summary/metadata, original author, language, payload hash and local knowledge time. |
| Entity and alias | Country, policy area, government/organisation, person, armed group, location/chokepoint or commodity. Explicit ISO/CAMEO/provider mappings. |
| Claim and revision | Who says what, evidence references, claim state, time precision and corrections. Conflicting reports coexist. |
| Event occurrence | A particular action/release/development; typed actors, target, location, occurrence interval and supported claims. |
| Case | A continuing subject such as Russia–Ukraine or Iran–US nuclear negotiations; many distinct occurrences, dated context and substantive changes. |
| Event-country role | Actor, target, location, policy-area exposure or indirect effect; never a single ambiguous country list. |
| Directed relationship | Actor → target, action type, case/event/claim IDs, validity interval, evidence, uncertainty and revision. |
| Publication | Immutable selected records and source-health manifest; rule version, input IDs, known-as-of cutoff and pagination/coverage limits. |
| Financial hypothesis/observation | Separate suggested transmission and observed price change, each with its own inputs/rules; neither overwrites source facts. |

Countries being mentioned together do not establish a directed relationship. An Iranian domestic announcement is not automatically an Iran→US action. Governments, proxies and other actors must not be flattened into country identities. An ECB decision belongs to an EUR policy-area occurrence; national desks reference their exposure to that same occurrence.

For Russia–Ukraine, two separate strikes stay separate events in one case; reports of the same strike can share an event. A negotiation or sanction is a different event type. Owner merge/split/correction decisions append revisions and retain aliases so historical links and saved Positions remain resolvable.

### Time, evidence and uncertainty

Keep `published_at` nullable if the publisher did not supply it. Record `retrieved_at` and locally established `known_at` independently. Keep GDELT indexing time separate. Store an occurrence interval and precision (`exact`, `date`, `approximate`, `unknown`) rather than inventing an exact time. Country pages render Warsaw time with the date/precision retained; the database uses UTC where an instant is actually known.

Four independent axes replace the current overloaded verification badge:

1. **Provenance:** first-party statement, editorial reporting, discovery-only, or user-entered evidence.
2. **Claim state:** reported, corroborated by independent origins, contested, corrected or retracted.
3. **Research priority:** relevance to a case/country/instrument, with a readable reason.
4. **Market observation:** an observed move over a defined interval, when sufficient data exists.

Two links that syndicate one wire report count as one origin. A government statement about its own issued sanction can establish the announcement; its claim about damage inflicted on an opponent remains attributed. Contradiction must remain visible. A price move cannot confirm the truth of an attack report or establish causation.

### Collection and processing

- Separate news, calendar and macro jobs while reusing existing refresh ownership/locks. Page GETs read the database and never acquire upstream data.
- Use conditional requests where supported, per-feed state, timeouts, content-size limits and Retry-After/backoff with jitter. Never bypass a protected endpoint.
- Resolve canonical URL and provider identity consistently; append changed revisions and make retries idempotent. Process only new/changed records under a versioned classifier.
- Start with Unicode-aware normalization, actor aliases, country roles, action types and time/place constraints. Use headline similarity only as candidate retrieval. Ambiguous grouping enters a small owner review queue rather than silently rewriting events.
- Keep a source-policy registry. Persist only permitted evidence fields; unknown AI/retention rights block that enrichment. Do not automatically delete existing archives or change prior retention in this task.
- Preserve staged raw revisions after partial failures; publish a consistent last-good view atomically. Expose a failed feed or unfinished stage without removing unrelated countries' usable data.
- Restrict fetches to the owner-managed source registry and validated HTTPS destinations; protect against XML external entities and arbitrary URL/redirect targets. Provider secrets stay server-side.
- Use indexed PostgreSQL tables/JSONB. An embeddings service is optional only after measured failures; no Kafka, Neo4j or Elasticsearch is necessary for the initial volume.

### Freshness contract

Show source-check age, processing lag and publication age as separate internal facts. A successfully checked quiet feed is healthy even if its newest article is old. A fresh publication of stale inputs is stale coverage. An absent country input is a gap, not a peaceful country.

Suggested starting cadence, subject to source rules and measured limits: selected fast feeds every 5–15 minutes; official thematic feeds every 10–30 minutes; bounded discovery every 30–60 minutes. These are local polling targets, not guarantees of upstream reporting speed. Visible-page database reads every 30–60 seconds are sufficient initially; SSE can follow a proven need. Do not call APIs separately for each visitor or country.

When the laptop is closed, a local worker cannot provide continuous coverage. Genuine 24/7 operation needs an always-on host running the same bounded worker. Keep this deployment choice explicit; do not label local polling a live world feed.

## 6. User-facing design

### Macro globe

Preserve the current globe and country navigation. Separate selectable **Macro data coverage** and **Developments** layers so metric availability is not read as conflict risk. Default to a quiet globe. A selected country/case shows only a few relevant, directed arcs with a readable action, date, claim state and source. No automatic web of all co-mentioned countries. Provide an accessible country list and relationship list for mobile/keyboard use.

Extend the registry to the ISO country set without fabricating macro indicators. Every country can have a route; unsupported metrics and news coverage remain explicit. A world-sized registry does not establish world-sized reporting coverage.

### Country page

1. Compact country heading and one coverage/update indicator.
2. **What changed**: a bounded event timeline, grouped by day; one entry per substantive occurrence/change, with a short attributed title and source count.
3. **Active cases**: continuing subjects involving this country, with recent changes and cross-navigation.
4. **Relationships**: actor/target/action rows that open the relevant event/evidence. Distinguish direct actions from proposed financial spillovers.
5. Existing macro charts, shared FF calendar and linked instruments; retain their established typography/layout.

Filters: day/week, case, action type and direct/affected country role. Default news includes useful geopolitical developments even when they do not qualify for Daily's market-moving selector. Evidence/revisions expand on demand. Repeated syndicated stories do not create repeated notifications or cards. Use project Geist/Geist Mono, shared line tokens, restrained status colours, light/dark and 390px layouts; no emojis or extra Data details blocks in FX cards.

### Daily, Positions and future research

Daily continues to show at most two selected news Reasons with the same event/publication identities as Macro. Initially the new model is display-only: do not change volatility badges or directional rules. Saved Positions pin the exact facts/claims/version known at capture; current corrections appear in a separate live view.

Keep the FF release identity and Actual/Forecast contract. Link a related policy article to an exact release through reviewed identity, reference period and evidence, not headline resemblance. Avoid counting one release and five articles about it as six catalysts.

Later research may model a chain such as shipping disruption → energy supply/cost → inflation pressure → possible policy response. This is a hypothesis with assumptions, not a factual country relationship or guaranteed FX direction. Existing D1 prices cannot evaluate a five-minute reaction; add a separate intraday dataset only if an evaluated experiment requires it.

## 7. Delivery stages — each ends with a working feature

### Stage 1 — Reliable, curated country news

**Status: delivered2026-10-07 in the bounded existing-source scope.** Migration042, immutable item corrections, honest source dates, conditional/per-feed checks, incremental processing, foreground worker and common coverage are implemented.13 active endpoints were verified; Fed was narrowed to monetary policy. Additional central-bank/conflict sources and validated event semantics remain later work.

**Result:** current country pages display the curated-source feed with honest per-feed/country coverage and retained corrections. Semantic relevance remains legacy; the weekly audit in section 10 demonstrates false promotions and missed essential events.

1. Add the source/feed policy and coverage contract; inventory existing endpoints and restrict initial categories. Prioritise US policy, the two requested conflict cases and major-currency policy inputs.
2. Fix publication/index/knowledge timestamps, external-ID/URL conflict handling, changed-item revisions and language detection/declared-language handling. Retain earlier data unchanged with an explicit legacy quality marker.
3. Add conditional requests, bounded retries, per-feed state, incremental processing and a runnable bounded collection cycle/watch mode. Repair or visibly disable unavailable inputs; verify each new endpoint/rights before activating it.
4. Publish honest source health and per-country coverage through the existing common reader. Keep known gaps visible, without a cluttered diagnostics block on every card.
5. Run meaningful parser/database/restart tests and inspect populated/empty/stale country views in both themes and mobile.

**Acceptance:** unknown dates remain unknown; same-URL corrections survive; duplicate provider identities do not fail the feed; 304/quiet feeds are healthy; one failed feed does not stop others; pages never fetch providers; all current desks show actual coverage. No paid key is required. A first-party policy update and a relevant case report are visible end to end where verified feeds supply them.

### Stage 2 — Events and continuing case timelines

**Result:** a case page such as Russia–Ukraine shows distinct dated developments, supported by several reports when available.

1. Add stable occurrence/claim/case/revision identities and explicit country roles, with backward-compatible references to retained legacy threads.
2. Implement deterministic candidate matching using Unicode, actor/action/time/place constraints and origin families. Review ambiguous merges/splits through owner-only actions.
3. Add case/event pages and country timeline integration, with attributed reported/contested/corrected states and expandable evidence.
4. Run the new model beside the old publisher on retained permitted data. Compare a labelled sample before making it the common current view.

**Acceptance:** repeat coverage of one event creates one occurrence; a second action in the same case stays separate; an old retrospective article does not become a new action; conflicts/corrections remain readable; existing saved contexts resolve unchanged. No AI is necessary for this first event model.

### Stage 3 — Country relationships and the globe

**Result:** selecting a country shows supported interactions and opens the other country or case directly.

1. Extend country/entity aliases and ISO mapping; support routes for the broader country registry while preserving existing 21 desks and explicit metric gaps.
2. Add directed, typed, evidence-backed actor/target relationships. Keep groups/organisations distinct and provide owner review of uncertain mappings.
3. Add country relationship lists and a quiet selected-country/case arc layer to the current globe, separate from macro coverage.
4. Verify Russia–Ukraine and Iran–US examples, shared-event navigation, no false links from co-mentions, keyboard/mobile fallback and both themes.

**Acceptance:** each displayed arc resolves to an action and evidence; actor/target direction is readable; unrelated Iranian news does not invent a US edge; a selected event has one identity on both country pages. Every registered country route works, including an honest empty/gap state.

### Stage 4 — Dependable near-live operation

**Result:** country/case pages show substantive new developments without manual refresh, with visible interruption/recovery state.

1. Package the existing bounded worker for a chosen local/always-on runtime; configure source-specific cadence, leases and quota limits without multiplying requests by page count.
2. Add restart checkpoints, out-of-order/delayed-report handling, backoff and a bounded delta history. Keep missed acquisition intervals explicit after downtime.
3. Refresh visible database views without losing filters, expansion or scroll. Show what changed since the previous visit; add SSE only if polling proves inadequate.
4. Run at least a 72-hour shadow observation spanning busy/quiet periods, an upstream failure and restart; compare priority-case coverage to a manual reference sample.

**Acceptance:** quiet healthy feeds and failing feeds are distinguishable; no duplicate events on restart; no provider call is caused by a reader; request/cost limits hold; source-to-local latency is measured. Continuous coverage is claimed only for the runtime actually kept online.

### Stage 5 — Shared economic context and catalyst links

**Result:** a relevant event opens the same evidence from Macro, Daily and saved Positions, and related calendar publications are not counted twice.

1. Introduce reviewed FF occurrence↔event associations using exact release identities/periods, retaining the FF schedule/value source.
2. Connect relevant country/policy-area/commodity exposures through the existing instrument catalogue. Keep direct evidence separate from inferred transmission.
3. Update the common news publication/Reason selector and captured manifests compatibly; preserve legacy snapshots and the two-item Daily bound.
4. Add price-response observations only at a supported time resolution, with inputs and noncausal wording; withhold unsupported intraday claims.

**Acceptance:** one release plus repeated coverage is one catalyst; all sections resolve the same event/release versions; saving and later correction does not rewrite past knowledge. Technical volatility/direction remains unchanged unless separately evaluated and approved.

### Stage 6 — Evaluated research assistance and selective expansion

**Result:** an optional concise country/case brief explains documented changes and labels scenarios, with reproducible evidence.

1. Expand sources only where the coverage benchmark shows useful missed events. Evaluate any paid provider in the same labelled sample, with explicit retention terms and a hard cost ceiling.
2. For permitted inputs, trial schema-constrained entity extraction/briefing. Require existing evidence IDs, source attribution, known-as-of boundaries and an explicit interpretation field.
3. Validate citations and contradictions automatically; route uncertain relationships to review. Keep deterministic event pages usable when AI is absent or fails.
4. Use versioned UCDP/history or a reproducible market experiment to evaluate claims rather than equating plausible prose with forecasting ability.

**Acceptance:** every factual brief sentence resolves to retained permitted evidence; unsupported links fail closed; assumptions are distinct; a historical brief cannot use later knowledge. No model/provider spending begins without a chosen budget and authorization.

## 8. Quality gates, migration and operational boundaries

Before switching the shared current publisher, construct a roughly 200-item labelled evaluation set containing repeated/syndicated coverage, different actions in one case, multilingual headlines, missing dates, retrospectively published reports, EUR policy-area information, corrections, disputed official statements and quiet countries. These examples are a benchmark, not a claim of global recall.

Proposed promotion targets: at least 95% correct automatic merges and 90% useful/relevant default-feed items on that agreed sample. Measure missed useful events against a defined priority-case reference, not the whole internet. Tune targets after reviewing error costs; false country/action links deserve stricter treatment than a report staying unmerged. Displayed event/relationship records must always have resolvable evidence and explicit time precision/unknown state.

Automated contracts must cover idempotency, identity collisions, conditional checks, corrections/retractions, source isolation, timezone/unknown time, known-as-of selection, no duplicate catalyst, publication rollback, old saved contexts and request caps. Database acceptance runs in isolated stores. UI acceptance covers populated/empty/error/contested states, light/dark, desktop/mobile and shared navigation. Measure classification quality separately from tests of plumbing.

Migrate additively. Back up and restore-check before working-schema changes; keep legacy source records and published contexts. Backfill only a bounded permitted window initially, with honest local knowledge dates. Use a shadow publisher and feature switch, compare IDs/counts/evidence, then atomically select the new current projection. Reader rollback must not lose newly collected raw revisions or mutate historical Positions. No historical source cleanup/deletion is implied.

Open implementation choices: the exact approved editorial endpoints; unresolved archive/AI permissions; whether/where the worker stays online; measured country/source coverage priorities; whether a paid API adds sufficient value. These do not prevent designing a free, bounded first stage. They do prevent claiming universal, verified, real-time news coverage.

## 9. Current checkpoint and next delivery

**Historical Stage 1 checkpoint:** retained for chronology. For current operation use section 11 and `project-overview.md`; the remaining Stage 2 specification is section 12.

Stage1 is implemented and tested. Current retained data:825 articles (20 unknown publisher dates),51 visible shared threads and13 successfully checked feeds across8 source identities. These counts describe the local store, not complete country coverage. Macro/Daily share the same publication; old Positions remain retained. Full scope,86 Node/56 Python acceptance,21-country HTTP, theme/mobile checks and58-table verified recovery are recorded in `project-overview.md`. `operations.md` documents due collection and foreground watch commands. No paid API, installed scheduler or AI provider was added.

The next proposed delivery is **Stage2: essential-market-news selection, stable events and continuing case timelines**. The weekly audit in section 10 makes a validated admission/channel/change contract the first acceptance requirement, before broadening feeds or drawing globe relationships. Source-item revisions now provide a sound input boundary, but the existing country keywords/Jaccard threads and verification labels remain legacy. Do not claim actor/target relationships, validated event deduplication or price causality until that model and its labelled acceptance sample are implemented. Source coverage gaps and future endpoint/rights checks remain explicit.

The original research task changed documentation only. Stage1 was separately authorized by Vlad and includes the application/schema/live RSS work recorded above; the preceding audit/source comparisons remain dated research rather than current execution claims.


## 10. Weekly market-news quality audit — 2026-10-07

### Scope and confirmed requirement

**Confirmed by Vlad:** prioritise quality over quantity. The working feed should contain only necessary developments that can affect the markets he follows; important news must not be buried by routine communications, repeated reporting or unrelated articles. Country pages still need relevant local developments. A small feed is not successful if it omits the week's main catalysts.

**Audit window:** 2026-09-30 09:42:57 through 2026-10-07 09:42:57 Europe/Warsaw (07:42:57 UTC at both boundaries). Compared retained article metadata/current classified publication with primary releases and original reporting available by this cutoff. Reviewed the retained FF calendar separately. Priority reference: major-currency policy/labour/inflation/activity, energy supply/shipping and systemic financing; a Brazil-only market event is a separate country example. This is a deliberately selected reference set, not exhaustive global recall or a backtest of profitable trading signals.

Read-only, repeatable-read database snapshots; no source refresh, classification, republishing or working-data change. Current classifications are not a reconstruction of what a user saw on each historical day. Some records were acquired/adopted later; Stage 1 was not continuously operating throughout this week. Internet evidence discovered during this audit is known locally now and must not be backdated into a saved Position.

### Observed stored/publication facts

| Measure | Observed result |
|---|---|
| Dated stored articles in the rolling window | 139: BBC 101, ECB 13, IAEA 9, EIA 5, Fed 4, Federal Register 3, Bank of Canada 3, RBA 1. These include legacy retained inputs. |
| Dated week threads in current shared publication | 12;4 labelled MARKET_MOVING. Current publication `4b0db10f-b56a-4afc-9558-68f5781907ff`,51 visible threads across its 45-day window. |
| Unknown publisher dates | 20 across the lifetime store, not 20 established week events. The official G7 statement is among them. |
| Common FF calendar in the audit window | 48 scheduled occurrences. The retained FF archive starts 2026-10-04;82 occurrences extend through October 9. Thus October 1–2 releases are absent from this archive, not evidence that FF itself omitted them. |
| Stored ISM Services | Occurrence `380c1438-68c6-53b1-9b4c-14fe1ee43789`: October 5, Forecast 55.1, Previous 55.4, Actual 54.9; Actual first observed locally October 6. |
| Stored OPEC calendar | October 4 OPEC-JMMC schedule exists; it does not establish the meeting's decision/outcome. |

Dated counts use retained publisher/legacy date fields; legacy timestamps remain unverified. Unknown dates are not silently included using ingestion time.

Raw metadata retained for research is not itself UI spam: the service already excludes most local/crime/consumer BBC articles. The observed defect is the importance and meaning of selected items, plus missing priority-event coverage. Successful checks of 13 configured feeds do not establish those feeds cover all important events.

### Priority reference and current gaps

Facts below are independently checked source facts. The proposed financial channels/selection are the audit's interpretations, not source-certified directional forecasts. Related releases remain distinct occurrence identities even when grouped into one weekly country brief.

| Date | Source fact / necessary development | Proposed relevance | Current stored state |
|---|---|---|---|
| Oct 2 | US September payrolls +29,000; unemployment 4.2%; July/August jobs revised down 60,000 combined. [BLS archived release](https://www.bls.gov/news.release/archives/empsit_10022026.htm). | USD/rate expectations and labour/inflation balance. Do not invent a consensus from the official release. | BBC article `4813847b-9357-4f33-85c4-96c06247c52e` is saved but classified irrelevant and hidden. No corresponding older FF occurrence in the retained archive. |
| Oct 2 | Euro-area September flash HICP 3.8% y/y versus 3.2% in August; core excluding energy/food/alcohol/tobacco 2.5% versus 2.4%. [Eurostat](https://ec.europa.eu/eurostat/en/web/products-euro-indicators/w/2-02102026-ap). | EUR/ECB expectations. Flash estimate, not final data. | No corresponding news article found; pre-October 4 FF history not retained. |
| Oct 1 | US Manufacturing PMI 54.5 versus 54.6; Prices index 77.9 versus 71.1. [ISM report](https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/pmi/september/). | Inflation/input-cost pressure is more substantive than the 0.1 headline move. Prices is a diffusion index, not inflation 77.9%. | No ISM news article; pre-October 4 FF history absent. |
| Oct 5 | US Services PMI 54.9 versus 55.4; Prices 74.0 versus 72.6; Business Activity 56.5 versus 61.7, while Employment improves 50.1 versus 47.8. [ISM report](https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/services/september/). | Mixed growth/cost signal for USD/rates; not simply an across-the-board weakening. | Headline outcome is already in FF. Add evidence/subindex context to that occurrence; do not create a duplicate catalyst or replace FF Forecast 55.1 with another publisher's consensus. |
| Oct 1 onward | Broad sovereign-bond selling; US 10Y touched 5.34% before retreating; French budget/financing stress and widening spreads were prominent. [Reuters original report, syndicated by AOL](https://www.aol.com/articles/bonds-teeter-us-treasuries-worst-060015000.html). | Systemic financing conditions, USD/EUR and fiscal-risk context. Intraday quoted yields are historical observations, not today's live quote. | No corresponding bond-rout/French-financing article found in retained titles. Group related reporting in a financing case, without equating co-movement with proven single-cause attribution. |
| Oct 1 | Tankan large-manufacturer DI 24 versus June 22; BoJ also published opinions from its September 17–18 meeting. [BoJ Tankan](https://www.boj.or.jp/en/statistics/tk/gaiyo/2026/tka2609.pdf), [published opinions](https://www.boj.or.jp/en/mopo/mpmsche_minu/opinion_2026/opi260918.pdf). | JPY/business conditions and competing policy views. The survey's17 forward projection is not market consensus; published opinions are not a new October rate decision. | No Tankan/opinions article found; BoJ official input is not configured. Distinct releases, one JPY brief is acceptable. |
| Oct 2 | G7 agreed 100 million barrels of diesel/crude releases over four months, front-loading much of the diesel within 20 days; members commit to refrain from mutual energy export bans. [Official G7 statement](https://www.consilium.europa.eu/en/press/press-releases/2026/10/02/g7-leaders-statement-on-global-energy-security-and-market-stability/). | Concrete oil/diesel supply action and energy-inflation context. Export-ban threat is not an enacted ban. | BBC threat and subsequent decision plus official statement are separate threads. BBC energy stories link to US 10Y but no oil instruments; official statement has no instrument links and unknown publisher date. Make a single case with distinct threat→decision updates/evidence. |
| Oct 4 | Seven OPEC+ participants maintain September required production for November. [OPEC official release](https://opec.org/pr-detail/616-4-october-2026.html). | Oil supply-policy decision, relevant alongside G7/disruption changes. Unchanged target is not a new production cut; actual surprise is not established here. | Meeting appears in FF, but no outcome news article found. Link outcome evidence to the scheduled occurrence where identity is confirmed. |
| Oct 6 | EIA raises its Q4 Brent forecast to $105/b, $14 above last month's forecast, and projects continuing inventory draws. [EIA October release](https://www.eia.gov/pressroom/releases/press593.php). | Material energy-outlook revision; forecast assumptions, not measured future prices. | Saved/published as RESEARCH_SIGNAL 3.2 under a generic winter-cost headline. Its stored summary omits this material oil revision. Extract bounded permitted first-party release evidence rather than discarding the whole item or promoting all EIA posts. |
| Oct 4–6 | Saudi-backed Yemeni forces launch an offensive around the Bab el-Mandeb/Red Sea corridor; territorial changes and attacks are attributed to the reporting officials/parties. [AP October 6 report](https://apnews.com/article/67d70a6b39c0c4fb3149e3f3981805ee), [AP October 5 update](https://apnews.com/article/e87beb84a0d146e4f0546b50508f7e32). | Concrete shipping-route exposure warrants the energy/shipping case. Do not assert a new quantified oil outage, that transit stopped, or that belligerent claims are independently proven. | BBC announcement `33aced98-bb93-43b1-9fd2-1eff226db754` is saved but hidden/irrelevant. Iran/Russia-centric keywords miss this route/action. |
| Oct 4–5, country-specific | Brazil's first-round election changes local market expectations; Reuters reports strong Brazilian-asset gains afterwards. [Reuters market report](https://economia.uol.com.br/noticias/reuters/2026/10/05/ibovespa-fecha-acima-dos-200-mil-pontos-pela-1-vez-apos-flavio-bolsonaro-liderar-1-turno.htm). | Necessary for a Brazil/BRL desk; no automatic major-FX global alert. First-round lead is not election to the presidency. | BBC preview/polls/video metadata retained; no substantive result/market-reaction article found. Country discovery must seek actual decisions/results, not publish all election commentary. |

The 11 rows above are a selected review checklist, not a fixed quota or a measured percentage recall. Some rows contain related distinct occurrences. Calendar coverage and narrative evidence coverage are separate; one successful forecast/Actual lookup does not supply the report's subindices or policy explanation.

### Manual review of all 12 dated published week threads

| Current title/topic | Audit disposition / reason |
|---|---|
| EIA mixed winter fuel costs, Oct 6 | **Keep a substantive update:** extract/link the major Brent outlook revision above; current title/summary do not communicate it. |
| BBC G7 release, Oct 3 | **Keep confirmed decision:** use official evidence; correct oil/energy exposure and occurrence timing. |
| BBC US diesel-export-ban threat, Oct 2 | **Earlier update in same case:** preserve conditional threat and knowledge date; show current confirmed decision once in the compact feed. |
| IAEA medical assistance for Ukrainian nuclear workers, Oct 2 | **Exclude from essential market feed:** medical/equipment/psychological support, not evidence of a plant outage or nuclear escalation. Current MARKET_MOVING 5.0 is a clear false promotion. [Actual IAEA content](https://www.iaea.org/newscenter/multimedia/videos/iaea-medical-assistance-supports-ukraines-nuclear-workers). |
| BBC White House defence of Trump's Iran comment, Oct 6 | **Case context/review:** rhetoric alone does not establish a new military action, supply disruption or implemented policy; current MARKET_MOVING 4.8 is not justified by retained evidence. |
| BBC Kyiv bridge attack/German visit, Oct 4 | **Russia–Ukraine case context:** assess the distinct action/scale; no demonstrated global energy/market channel in retained metadata. Do not generate oil-up/TTF-up automatically. |
| BBC Ukraine railway-passenger disruption, Oct 6 | **Case context:** update if systemic transport/energy/export impact is substantiated; passenger reporting alone does not justify global MARKET_MOVING 4.8. |
| EIA Q3 prices/refinery-margin recap, Oct 5 | **Background:** retrospective prices, not a new current supply-policy action. |
| EIA July gas-production record, Oct 2 | **Background:** lagged structural statistic without a demonstrated material new surprise. |
| EIA H1 propane-export record, Oct 1 | **Background:** retain for commodity research, exclude from default major-FX feed. |
| EIA EV electricity-demand growth, Sep 30 | **Background/sector context:** not a necessary global macro alert. |
| ECB August bank-interest-rate statistics, Oct 1 | **Background:** commercial lending/deposit statistics are not a policy-rate decision. Current indicator mapping conflates them. |

This disposition is a recommendation, not applied database labels. None of the four automatically MARKET_MOVING threads established a necessary global financial development under this review; this is not a claim that those events can never affect a market. Two of the 12 items contain a clear essential action/outlook update, but need corrected extraction/linking. Keep useful country-case detail accessible without promoting it into every instrument's Reasons.

IAEA's separate Ukraine Update 369 (Oct 2) reports concrete plant power/diesel-reserve conditions and is hidden by the title-only classifier. That deserves nuclear/energy-case monitoring with conditional risk wording; it does not establish a radiation release or a proven global price response. Central-bank interviews/speeches need the same treatment: an actual new guidance delta matters; a speaker's name alone neither qualifies nor disqualifies an item. RBA'sOctober Financial Stability Review is retained but routine vulnerability discussion is not automatically a new crisis or policy decision.

### Root causes verified in code/data

1. `classify_news.py` contains `nuclear` in conflict terms; Ukraine/Russia/Iran plus a broad conflict term can manufacture a geopolitical event. `market_moving_decision` then accepts that event type unconditionally. This explains medical support's5.0 score and automatic oil/TTF directions.
2. Named-release/source allowlists miss ordinary jobs/hiring wording and important publishers, while treating generic bank-interest-rate language as policy information. BBC NFP is classified as a macro release but rejected by relevance rules.
3. Acquisition stores titles/feed summaries. Essential facts can be absent from those fields: EIA's$14 outlook revision and central-bank guidance cannot be evaluated from a generic title. Missing body evidence should mean review/unknown, not automatic low relevance.
4. Current weights/materiality/source-country reach are heuristics; official provenance raises a score without proving newness, scale, surprise or financial relevance. Scores are not probabilities or observed market response.
5. Title/Jaccard threading does not consolidate energy decision coverage or distinguish reported threat, decision and implementation. Country co-mentions/source scope also produce wrong exposure links.
6. Configured source success is not priority-topic coverage. The archive lacks BLS/Eurostat/BoJ/OPEC narrative evidence and original broad financing coverage. The FF archive also starts mid-window; retaining successive weeks is necessary for historical comparison.

### Proposed selection contract and next implementation

**Essential admission is a gate before ranking.** Require an identifiable new released datum/action/material condition change; explicit country/instrument exposure and a concrete monetary, growth/inflation, financing, trade/sanctions, supply or shipping channel; evidence for scale/surprise or material policy change; attributable source and honest publication/occurrence/knowledge times. Do not infer a directional financial outcome solely from a conflict word. An observed price move is optional corroborating context, not mandatory for admission and not proof of causation.

Separate **essential development**, **case/watch context**, **background** and **pending review**. These are proposed internal editorial dispositions; they are not a request for extra badges/tabs on every card. The default reader should stay compact. There is no mandatory daily item count: a quiet day can have no update. Pagination must not suppress a genuinely material extra event. Repeated coverage supplies evidence to one event; a substantive later action remains a separate occurrence within the same case.

1. Turn this week's must-include/must-exclude/conditional/duplicate examples into a retained labelled evaluation fixture before expanding feeds. Store the audit's new evidence with its real knowledge date; do not rewrite old publications/Positions.
2. Implement the admission/channel/change model as the first part of country-newsStage 2; remove unconditional conflict promotion and source-name-driven importance. Version the rules; compare a shadow publication before switching current readers. Preserve source health, unknown dates, old snapshots and the two-item Daily bound.
3. Add bounded, source-specific permitted primary-release extraction where summaries hide essentials. Prioritise exact BLS/Eurostat/BoJ/OPEC/ISM/EIA evidence gaps, checking endpoints/retention rights before ingestion. Original market-report discovery must be scoped and licensed/permitted; manually consulting Reuters here is not permission or a tested free Reuters connector.
4. Consolidate stable event/case identities and reported-threat/proposal/decision/implementation/correction states. Associate release evidence with existing FF occurrences using reviewed identity; FF remains the schedule/Forecast/Actual owner. Retain successive available calendar weeks honestly rather than invent historical capture times.
5. Accept the change on missed essential updates, false promotions, duplicated catalysts and wrong exposures, not article counts. In this seed set: no medical-assistance-as-conflict, no central-bank-rate mapping for retail bank statistics, no enacted-ban claim from a threat, jobs/Yemen not hidden solely by keywords, EIA revision understood, ISM Services represented once, and distinct release periods/actions preserved. Broaden the labelled set beyond one week before claiming general precision/recall.

**Verification and scope:** this task produced the audit and updated working documents only. Database access was read-only; all 139 dated article metadata and 12 dated published week threads were reviewed; primary release facts were checked externally; the common FF archive/outcomes were compared. No app/schema/classifier/source-policy change, source acquisition, subscription, scheduler, deletion/move/rename, commit/push or deployment. Application tests are not rerun for documentation-only changes. Public-metadata query artifacts/helper scripts are retained in `/private/tmp/news-audit-20261007/`; they contain no credentials or private Position content. They are temporary audit artifacts, not a new app data owner.


## 11. Quality delivery following the audit — implemented 2026-10-07

This checkpoint supersedes the audit-only/current-label statements in section 10 for current operation; the dated audit itself is preserved.

**Working feature:** one shared Essential/Context news publication for Macro/global/countries, Daily and captured Positions. Necessary released/actionable developments are admitted before ranking. Low-value context and background do not manufacture global alerts. The weekly acceptance view contains ten Essential developments and seven Context items, without NFP/Tankan/G7 duplicate cards.

Steps completed:

1. Retained 46 labelled priority/adversarial examples; added actual civil-nuclear/crime false positives found in browser QA. Separate PostgreSQL tests prove append-only review/decision evidence and current reclassification without old publication rewrites.
2. Added immutable editorial reviews/assessments in migration 043; versioned admission `essential-news-v1.6`. Shadow-checked a restored real database before switching current readers. Preserved historical raw metadata, source health and saved contexts.
3. Added BLS employment/CPI and BoJ RSS, extending active endpoints to 16; all returned 200/304 in the actual due cycle. Imported a bounded operator review of primary releases and one attributed original financing report. Review time is local now, not the old publication date.
4. Added bounded EIA oil-outlook fact extraction (two eligible same-host releases per full feed response maximum, size/time/age limits, visible failure). Offline parsing/bounds passed. EIA's actual feed was 304, so no live enrichment execution is claimed in that cycle.
5. Replaced fuzzy merging with explicit reviewed release/action identity. NFP and Tankan each join two inputs; G7 statement and BBC report join one reviewed decision date, preserving the earlier threat. Other uncertain occurrences stay separate.
6. Linked reviewed ISM Services to shared FF occurrence `380c1438-68c6-53b1-9b4c-14fe1ee43789`; joined Calendar/News Reasons so one occurrence is displayed once. This does not import an external consensus or validate a reference period/causal reaction.
7. Verified full checks/build, actual shared 21-country/Daily HTTP identity, zero news acquisition/publication from GETs, repeat import/publication idempotency, light/dark/390 px, empty-country handling and a 60-table backup restore.

**Source boundaries:** Eurostat/ISM/OPEC/original financing reports are manually reviewed factual inputs, not automatic success claims. Access restrictions/login challenges were not bypassed. The BLS RSS requests later succeeded with 200; an earlier temporary denied probe is not the current feed status. There is no automated Reuters/Guardian connector, paid API or installed scheduler.

**Acceptance limits:** the ten-topic set is a selected market-relevant audit, not general precision/recall. The retained publication has 38 events / 15 Essential across 45 days. English rules, older source geography mappings, unmonitored-country gaps and missing measured reactions remain. Daily requires current primary evidence with known time and retains its two-item limit; Macro can expose older reviewed context. The full attributed-claims/case-timeline/actor→target design remains unimplemented.

**Next complete delivery:** country/case timelines with stable occurrence IDs, attributed claim revisions, explicit source-supported actor/target/location roles, and retained correction/merge/split decisions. Broaden editorial evaluation and prioritise missing primary coverage alongside this work; add globe relationships only after those roles are dependable. Current publication/recovery IDs and exact file purposes are in project-overview.md and fx-tracker-migration.md.


## 12. Remaining Stage 2 — Country/case timelines implementation plan — 2026-10-07

**Status: original broader implementation proposal; narrowed priority delivery is recorded in section 13 below.** This task specifies the next complete feature; it does not implement migrations, routes, claims or live acquisition. The latest completed application feature remains section 11. Previous full checks and feed counts are historical acceptance, not checks rerun for this plan.

### User result and initial boundary

From the existing Macro globe, open Russia, Ukraine, Iran or the United States. The country page shows a compact chronological **What changed** timeline and **Active cases**. A case opens a continuing subject with distinct actions; an event opens attributed claims, exact evidence revisions, country/entity roles and correction history. The first cases are Russia–Ukraine developments and Iran–United States policy/security developments. Broad membership never implies that every event is an action by both countries. Subcases such as nuclear negotiations can be added when retained evidence supports them.

Essential remains the country/global default; relevant geopolitical Context remains explicitly available. A case page can show admitted Essential and reviewed relevant Context developments, each labelled, without turning all reporting into an Essential alert. Routine/background articles remain evidence rather than timeline cards. Historical actions and corrections stay accessible even when no longer the current headline. Do not promise a populated or complete case if retained permitted evidence is insufficient: an empty or limited timeline is a valid honest state.

Reuse the 21-country registry, PostgreSQL, existing article/item/review identities, source health, shared FF occurrence IDs and instrument catalogue. The existing globe remains the entry point; arcs are Stage 3. Source expansion, installed scheduling/72-hour evaluation, intraday price response, AI and canvas editing remain separate deliveries. This stage does not need a new provider or paid account. A dated operator batch is not an automatic source.

### Code findings that determine the implementation

| Current code | Consequence for this delivery |
|---|---|
| Migration 042 retains `news_item_revisions`; migration 043 retains editorial reviews/assessments. | Claims must cite the exact immutable input revision/review, not only mutable `news_articles.current_revision_id`. |
| `news_selection.py` emits string `caseKey`, nullable `occurrenceKey` and a phase. | These are selection hints, not a case registry, stable occurrence identity or claim history. Carry supported identities into the new model explicitly. |
| `thread_news_events.py:similar` joins matching non-null occurrence keys and otherwise returns false. Its old docstring/constants still describe Jaccard matching. | Fuzzy matching is no longer the active merge rule. Preserve current NFP/Tankan/G7 grouping; similarity may retrieve candidates but cannot authorize a merge. |
| `editorial.ts:markCaseUpdates` marks older Essential records `supersededBy`; current Essential readers suppress them. | Current headline selection is not timeline history. Do not apply this suppression to a case history or interpret a newer action as a correction of an older action. |
| `news_event_countries` holds `direct/regional/spillover`; `news_entities` and `news_event_entities` already exist with limited kinds/roles. | Reuse entity IDs, but add supported actor/target/location and exposure semantics. Do not create a second country/entity catalogue or promote legacy keyword roles without evidence. |
| `context.server.ts` freezes a repeatable-read payload in immutable `news_context_versions`; saved instrument contexts retain news evidence. | Extend this publication boundary. All new readers must share a retained version and exact claim/event/case revision IDs. Preserve older contracts. |
| `/macro/news/[id]` expects a publication UUID and renders `#event-{threadId}` anchors. | Keep this route and anchors. Add distinct occurrence/case routes rather than reinterpreting the existing ID. |
| Country news lives inside `CountryMacroDesk`; the country page hides it for MISSING macro coverage, and the macro API returns 404 when no series exists. | Render developments independently of macro metrics, via a shared news-only reader/API. Missing metrics must not hide valid country evidence. |
| `CountryMacroDesk` sorts cards by score first; `sourceCount` counts publishers; provenance supplies `OFFICIAL`. | Add chronological timeline ordering; separate publisher count, independent origin families and claim state. Official provenance alone cannot corroborate damage or assign price direction. |

### Additive data model

Reserve the next available migration, expected `044_news_cases_claims.sql`, after checking the tree again at implementation time. Include it in fresh `schema.sql` and fixture bootstrap. Names below are proposed SQL responsibilities; settle exact DDL in step 1. Avoid rewriting 041–043 or existing mutable classification tables into the historical model.

| Proposed object | Identity and minimum contract |
|---|---|
| `news_cases`, `news_case_revisions` | Stable UUID/slug; append-only title, scope, status, reviewer, revision number and actual local knowledge time. A case is an editorial continuing subject, not evidence that an action occurred. |
| `news_occurrences`, `news_occurrence_revisions` | Stable UUID independent of article/headline/cluster; append-only action type, phase, factual title, state, occurrence time/precision, material-change reason and revision number. Repeated reporting adds evidence without creating a new action. |
| `news_claims`, `news_claim_revisions` | Stable claim UUID, occurrence UUID, attributed speaker/entity, bounded original factual proposition, claim state, preceding/corrected/contradicted claim revision references, reviewer/method/rule and `known_at`. Conflicting speakers' propositions coexist; a correction appends a revision, and never replaces another speaker's statement. |
| `news_claim_evidence` | Immutable claim-revision → existing article/raw/item-revision/review references, support/contradiction/correction role, citation and reporting-origin family. At least one exact retained item revision or editorial review is required for a displayed claim; legacy raw-only inputs need a newly known reviewed adoption. |
| `news_occurrence_entity_roles`, `news_occurrence_country_roles` | Revision-scoped actor, target and location links, each backed by a claim revision; separately typed policy-area exposure links with a reviewed rationale. One country can have several roles. Country IDs reference the existing registry. |
| `news_occurrence_exposures` | Revision-scoped financial spillover/affected instrument or policy-area association, evidence, rationale and method. This is an interpretation, separate from action roles, and does not establish a directed relationship or a price forecast. Reuse canonical instrument IDs. |
| `news_case_occurrence_changes` | Append-only attach/detach decision linking case and occurrence revisions. Many actions can share one case; an occurrence may have more than one supported case membership. A case membership does not imply an actor/target pair. |
| `news_entity_alias_revisions`, `news_origin_families` | Reuse `news_entities`/`sources` IDs. Retain reviewed aliases and origin-family assignments; extend existing entity-kind constraints additively only where needed for armed groups, locations and policy areas. Government/organisation affiliation is explicit, never automatic proxy ownership. Unknown origin families remain unknown. |
| `news_occurrence_legacy_links`, `news_editorial_commands` | Retained legacy thread/cluster → occurrence mappings; append-only correction/merge/split/membership/role commands, reason, reviewer, expected revisions, request idempotency key/payload hash and resulting revisions. Include merge/split lineage and knowledge times. |

Every revision/evidence/link/command row is immutable with foreign keys and rejection of update/delete, following the existing retained-evidence pattern. Current heads may be indexed derived projections; historical reads use revisions, not current pointers. Uniqueness covers object/revision sequence, source-revision processing keys, supported exact occurrence keys and command idempotency. Index occurrence/case IDs, country roles, knowledge time and timeline ordering; use bounded cursor pagination rather than an unbounded join over all history.

Persist actual database-generated `known_at`; callers cannot supply historical availability. Keep publisher time, collection time, claim/review knowledge time and occurrence time separate. Exact instants use UTC; date-only actions retain the reported civil date and its known timezone basis without synthetic noon/midnight instants. Approximate intervals preserve bounds; wholly unknown times remain explicit and outside dated-only sorting/filtering. A publication is eligible only when its `as_of` and `published_at` are within the requested knowledge cutoff, and every included revision/link/evidence input was known then. Preserve any publisher future timestamp as source metadata without making the fact a future-known historical assertion.

### Claim state and grouping rules

- Start with **reported** and the named speaker/source. A first-party record can establish that an institution issued its own decision; a statement about opponent losses remains attributed. **Corroborated** requires reviewed independent reporting origins, not two URLs or publisher names. Unknown syndication does not count as independence.
- **Contested** retains both supported propositions and the dispute links. **Corrected** retains the earlier proposition and its replacement; **retracted** retains the withdrawal. Additional evidence and editorial interpretation do not silently correct a source. Claim state is independent of Essential/Context, provenance and event phase.
- Reuse exact reviewed currency/kind/period/release-date identities and common FF associations. For other actions require supported actor, action, target when applicable, time/precision and place when applicable. Missing fields or overlapping uncertainty produce a candidate for review, not an automatic merge. Repeated attacks on the same day/place are not uniquely identified by that combination alone.
- Threat, decision and implementation are distinct occurrences/phases within a case. Two strikes remain two occurrences. A retrospective report of an old action attaches to that action with today's knowledge time; it does not create today's action. A materially corrected claim can create a labelled update in What changed without duplicating the occurrence.
- Unicode normalization/explicit aliases support Russian and English source text. Similarity and co-mentioned countries can retrieve candidates only. Retain original short phrasing when needed; do not introduce a general full-text crawler or AI extractor.

### Implementation sequence and reviewable outputs

1. **Contracts and labelled cases.** Create a small reviewed mapping of permitted retained evidence for the two initial cases, plus NFP/Tankan/G7 and ISM compatibility controls. Specify expected occurrence IDs/memberships, speaker/roles, independent origins, dates, disputes and corrections. Build approximately 200 labelled input scenarios, keeping the existing 46 editorial regressions and a distinct holdout of at least 40. Report retained real examples separately from synthetic adversarial fixtures. Existing broad 95% merge/90% relevance targets remain proposals; the stricter release gates below apply to this bounded delivery. Read the bundled Next.js route/page/caching guides before code changes. Output: contract/fixture review and exact additive DDL ready for isolated execution.

2. **Isolated persistence and revision safety.** Implement the additive tables, constraints, indexes and repository writes in an isolated schema/database, including empty bootstrap and populated migration. Implement compare-and-set revision checks under transaction/object locks; an identical request returns the same command/result, the same key with a different payload is rejected, and a stale revision returns 409. Owner provenance and evidence availability are recorded server-side. Output: event/claim/case history and legacy mappings that survive conflicts/retries without touching working news or Positions.

3. **Deterministic retained-evidence projection.** Add a Python normalization/projector using only existing item revisions and reviewed facts. Initial owner-authored batches specify claims/roles/cases; bounded extraction can attach only supported exact identities. Ambiguous actions go to a compact queue. Keep the existing admission layer, source policy/health and shared calendar ownership. Process new/changed revisions incrementally under pipeline coordination; an interrupted/repeated cycle never duplicates occurrences. Backfill only the retained 45-day window first, and label its historical limits and actual present adoption time. Output: shadow occurrences and claim histories with evidence coverage/error counts.

4. **Common publication and readers.** Extend `news_context_versions` with a new explicitly versioned payload containing stable occurrence IDs plus exact event/claim/case/role/evidence revisions and legacy IDs. Retain v1–v4 decoding; old payloads are not regenerated against today's heads. Read cases/country timelines through the same publication ID, not a second independently latest case store. Add read-only repositories and proposed `/api/news/countries/[country]`, `/api/news/cases/[id]`, `/api/news/events/[id]`; cursor filters include country/case/action/role/channel/date and bind to one publication. Initial pages show 50 developments, with explicit `hasMore` and a retained-evidence window. Case pagination walks stored adopted history without claiming evidence before the archive. New captures pin these revisions; archived captures continue rendering the original facts. Keep `NEWS_CONTEXT_PIN` and test its old-contract rollback. Output: reproducible shared shadow API and retained evidence export.

5. **Country/case/event UI and owner review.** Add proposed `/macro/cases/[slug]` and `/macro/events/[id]`, a reusable chronological developments component and a bounded owner review panel. Render country developments/active cases even when macro charts are missing; preserve the existing metric and calendar sections. A row explains what changed, occurrence date/precision, Essential/Context, claim state, role and a short attributed fact; expand evidence/revisions on demand. Case history includes prior distinct actions regardless of current headline suppression. Unknown dates have a separate readable placement. Keep Day/Week/Month, action/case/direct-or-affected filters, country/case navigation, theme tokens, keyboard access and 390 px layouts. Standard refresh reads the DB while preserving filters, expanded items and scroll; it does not promise dependable near-live coverage.

   Owner commands preview the evidence and affected IDs for correction, merge, split, role and case-membership review, then atomically append decisions. Reuse existing owner-session validation and exact-origin checks without changing credentials; apply bounded-body validation and a news-specific write gate. Do not depend on a Positions-only write flag. If owner credentials are unconfigured, show read-only pages and a clear disabled review state; owner tests use isolated fixture credentials. Merge retains a canonical current target plus an explanatory old-ID landing; split retains an explicit lineage landing linking all children, never an arbitrary redirect to one child. Historical publication requests show the pre-decision snapshot. Reject lineage cycles and cross-object evidence reassignment without a reason. Output: usable country → case → event → evidence flow and review commands.

6. **Acceptance and controlled adoption.** Compare shadow against the retained current publication and labelled holdout. Exercise owner corrections/merge/split, contention, retries and interruption in isolated data. Complete the full gate, HTTP/UI checks and a verified backup/restore on a populated migrated copy before applying an additive working migration. Only then switch the common current publisher once; never switch countries independently. A failed projection/publication retains last-good for every reader. Verify working shared identities/read-only behavior and recovery after rollout. Document exact delivered scope, tests, remaining source gaps and all touched files. Output: the complete bounded Stage 2 timeline feature, with a read-only retained-publication rollback and no historical rewrite.

### Measurable acceptance

| Area | Release gate |
|---|---|
| Identity/deduplication | Every labelled repeated report has one occurrence; every labelled distinct action remains distinct. Zero false automatic merges on the holdout; report numerator/denominator and unresolved-review rate rather than passing by refusing all grouping. Preserve all existing reviewed NFP/Tankan/G7 positive joins. |
| Country/action semantics | Zero unsupported actor/target pairs on the labelled holdout. Co-mention, country affiliation and proposed financial spillover cannot create an action relation. Every displayed role resolves its claim revision/rationale. EUR policy-area and government/proxy examples remain distinct. |
| Attribution/independence | Every displayed claim resolves at least one retained permitted input revision/review and an attributed source/speaker. Repeated wire/syndicated reports count as one origin. No corroborated state from unknown independence or official provenance alone. |
| Corrections/lineage | Reported, contested, corrected and retracted fixtures remain inspectable; earlier text/evidence is unchanged. Correction, merge and split leave old URLs/IDs resolvable. Split children remain separate actions and pre-decision requests reproduce the old membership. |
| Time/reproducibility | Exact/date/approximate/unknown, Warsaw/UTC boundaries, retrospective adoption and late correction fixtures pass. Knowledge cutoff never includes a later claim, role, case membership or command. All pre-delivery news publication hashes and saved-context JSON/content hashes remain unchanged, checked privately without exporting Positions content. |
| Shared readers | All 21 country news APIs, case/event/global, Daily and new captures agree on the selected publication ID. Daily stays at two fresh eligible Reasons with unchanged technical badges; linked ISM remains one FF/news catalyst. Pure news GETs create zero runs, input revisions, semantic commands or publications. Existing Daily/context capture can still persist deduplicated instrument context; do not conflate that with provider/news acquisition. |
| Country availability | A registered country with no macro observations can still open permitted developments/cases, or an explicit news gap. Unknown registry codes return 404. No fabricated metrics, peace label or universal coverage claim. |
| Owner writes/recovery | Unauthorized/foreign-origin/expired/revoked commands fail; concurrent stale revision yields 409; same-command retries add no rows; different payload/key collision is rejected. Interrupted transactions publish no partial semantic view; failed publishing retains last-good and can resume. No personal credential change. |
| Quality/regression | Existing 46 labelled admission regressions and all ten audited market topics remain covered. Report useful timeline items and missed reference occurrences per initial case/channel on the roughly 200-example set and held-out subset. Aim for at least 90% useful displayed items on the labelled holdout; do not generalize that figure to global precision/recall or use it to waive a wrong action link. |
| Product/runtime | Country/case/event, empty/missing-macro, contested/corrected and review flows pass desktop/390 px, light/dark, keyboard, no overflow/console errors. Pagination and refresh preserve selection/scroll. `npm run check` including PostgreSQL/lifecycle/build passes; `check:fast` alone does not qualify. |
| Recovery/promotion | Fresh bootstrap and populated migration pass; pre-migration backup and migrated-copy restore digests/constraints match. Reader pin can select an earlier immutable publication with its original fields. No synthetic fixtures enter the working database. |

### File responsibilities and next concrete action

Expected implementation areas, not files changed by this planning task:

- `database/migrations/044_news_cases_claims.sql`, `database/schema.sql` and bootstrap tests — additive identities/revisions/lineage and safe adoption.
- `ingestion/news_review.py` plus a focused occurrence projector; existing selection/classification/threading integration only where needed — bounded reviewed claims, deterministic matching and incremental processing. Preserve the existing acquisition owners.
- `lib/news/` contracts/repositories/publication plus `lib/market/` context/evidence compatibility — one retained version and old/new decoding. Reuse `lib/positions/owner.server.ts` session/origin primitives through a news-specific access wrapper.
- New case/event/read-only API routes and owner commands, existing country page/components and compact shared timeline/review components — accessible navigation independent of metric coverage. No globe arc work in this delivery.
- `tests/market/` labelled Python/Node, isolated DB/HTTP/owner/compatibility acceptance and `scripts/check.mjs` — real semantic and historical safety checks. Update operations only when new executable commands actually exist.
- Existing overview, this plan, migration history, vault project and append-only log — current facts, scope, verified outcomes, next action and complete accounting.

**Next concrete implementation action:** prepare the reviewed two-case fixture and the proposed 044 contracts/DDL, then execute bootstrap/revision/lineage tests only in an isolated schema. That is the first dependency for the complete UI delivery above. No runtime/provider choice is needed to begin it; missing real case evidence remains an explicit coverage limit, not a reason to synthesize working developments.


## 13. Priority country/case timeline delivery — 2026-10-07

**Status: implemented and verified.** Vlad's later usability/common-sense instruction narrowed the first deliverable from section 12. It provides country → case → occurrence → claims/evidence with stable identities and frozen history. A general claim graph, owner merge/split UI and the approximately 200-example benchmark are deferred; their proposal gates must not be reported as passed.

### Delivered user behavior

- All 21 registered country pages have a news-only retained reader. Missing macro observations cannot hide developments or cases. Unknown registry codes return 404.
- Countries open Essential/Week; an empty Essential view offers Context where available and Retained for older/undated reports. Cases open All/Retained. Chronology uses explicitly reviewed action dates or visibly labelled Warsaw report dates; publication dates are never silently treated as action dates.
- Active cases link Russia–Ukraine and Iran–United States. Four reviewed Context occurrences cover EU targeted listings, the Kyiv Northern Bridge reports, US munitions findings and conflicting El Gaia accounts. Case membership is broader than action-country roles and does not imply bilateral action.
- Occurrence pages show attributed claims, linked contrary propositions, supported roles and original source links. Two BBC links count as two reports from one publisher. No corroborated state or attacker is inferred from provenance, co-mention or conflict vocabulary.
- Shared immutable v5 publication snapshots extend existing global/Daily evidence. Every case/event link pins its publication. Old v1–v4 views keep their original publication route, wording and anchors; saved Positions remain untouched.

### Minimal retained implementation

Migration 044 adds six immutable identity/revision/review/mapping tables. Claims and source-supported roles live together inside an occurrence snapshot, avoiding a separate general graph. The publisher uses one repeatable-read transaction and preserves PostgreSQL microsecond knowledge cutoffs. Existing exact thread grouping remains; reviewed duplicate-report mapping is explicit. A reviewed stable key survives correction even when replacement evidence has no prior thread. Ambiguous already-mapped merges fail safely; they need a later supervised merge workflow.

`news:case-review` validates bounded cases, claims, contrary links, source-backed roles and correction reasons, freezes the current retained input revision (or an explicitly labelled legacy metadata snapshot), appends knowledge at the actual import time and invokes the common publisher. It cannot independently promote an Essential alert. Reviewer attribution describes this as a Codex retained-metadata review, not Vlad's personal review. The dated batch is not a live source; if retained inputs change, inspect them and review the proposition again before reusing it.

### Acceptance and practical limits

Full gate passed 97 Node / 71 Python tests, including 19 adversarial review subcases and the existing 46 labelled quality examples; SQL/PostgreSQL, calendar/macro/news/owner/Positions, 12 worker lifecycle scenarios, types/lint and isolated production build. New semantic acceptance proves distinct actions, same-origin consolidation, contested accounts, immutable prior versions/cutoffs, correction/replacement evidence, stable adopted IDs, idempotent retry and failure/last-good behavior. These are bounded regressions, not measured global accuracy or held-out case recall. No approximately 200-example benchmark was claimed completed.

All 21 country news APIs and case/event/global/Daily/pinned instrument reads resolve one working publication. News GETs append zero source runs, reviews, revisions or publications. All 15 earlier publication hashes and retained instrument/Positions rows match privately. Real shadow data retained all ten major-market audit topics and 38 global events / 15 Essential. Four reviewed case records are real retained inputs; synthetic fixtures stay in isolated schemas.

Browser checks cover the usable country/case/event/source/contrary-account flow, both themes, 390 px, empty CH and a fully missing-macro country using a shadow-only empty observations override. No overflow or recorded warnings/errors. Pre-migration 60-table and populated-shadow/final-working 66-table backups restored identical contents and validated constraints. The current publication, recovery paths and individual file purposes are in project-overview.md/fx-tracker-migration.md.

This is selected evidence within a 45-day/500-occurrence projection (undated reports remain explicit), not an exhaustive case archive. IR reports currently come from September; unknown action dates remain unknown. Source checks are delayed; this task did not refresh providers or independently verify original article pages. No always-on runtime, new subscriptions/providers, affiliation graph, price-impact claim, directed globe arcs, AI or owner web editor. The next priority is useful missing primary-source coverage, followed by broader evidence evaluation.

## 14. Priority primary case coverage — 2026-10-07

**Delivered:** four primary-source additions in the existing timelines, bringing each case to four selected developments. UK LNG listings/licensing exceptions and US industrial-sector determinations are Essential trade-policy decisions; the A7 designation/FinCEN proposal and IAEA backup-power report are Context. The proposed transfer restriction, earlier outage and contemplated standby reduction are not represented as implemented new restrictions/disruptions. Government allegations remain attributed. No financial price direction or independent corroboration is inferred.

**Sustainable discovery:** migration045 adds the [publisher-advertised UK sanctions Atom feed](https://www.gov.uk/search/news-and-communications.atom?topic%5B%5D=4b3a5f4d-b2c8-43f2-879f-2e74fa1a781c), under GOV.UK's Open Government Licence. Same-host news/speech entries updated within45 days are eligible discovery inputs; unknown/future updates and older entries are excluded. The feed has20 entries, of which four were recent at the actual check. Update time is retained as metadata, never promoted to occurrence/publisher time. Future article discovery does not automatically assign continuing cases. One ordinary news refresh checked the other16 due sources; all17 feeds were CURRENT at acceptance, with no errors. This is transport freshness, not completeness.

**Reviewed factual inputs:** [UK LNG package](https://www.gov.uk/government/news/new-uk-sanctions-target-kremlin-war-chest-propagandists-and-torturers), [US industrial determinations](https://home.treasury.gov/news/press-releases/sb0643/), [A7 designation/proposed restriction](https://home.treasury.gov/news/press-releases/sb0644/) and [IAEA update369](https://www.iaea.org/newscenter/pressreleases/update-369-iaea-director-general-statement-on-situation-in-ukraine). Original factual synthesis and citations are retained with today's actual local knowledge time. There is no general full-text archive or automated Treasury/IAEA page connector. The IAEA HTTPS review adopts the existing HTTP feed identity. [OFAC's official retirement notice](https://content.govdelivery.com/accounts/USTREAS/bulletins/3c36623) rules out its old RSS; no subscription or access restriction was bypassed. EIA press RSS returned304, so automatic oil-page enrichment did not execute.

**Product fixes required by real evidence:** bounded reviewed admission carries disposition/channel/phase/rationale, preventing negated/historical disruption terms from inventing a supply event. Exact fact-review IDs/briefs are frozen within case evidence. Source review time is visible, while unknown publication instants remain explicit. Identical retained inputs can map classifier-version thread changes back to one reviewed occurrence; new identity links append revisions. Ambiguous or changed inputs cannot silently merge or update the old proposition.

**Acceptance:**97Node/74Python,46 existing editorial labels, DB/macro/news/calendar/owner/Positions,12 lifecycle checks and isolated production build passed. Real shadow then working checks retained all earlier topics and claims/roles/IDs;21country/eight-event/two-case/global/Daily/instrument readers agree. Pure news GETs have no writes, review retry is idempotent,16 old news publication hashes and saved context/Positions rows are unchanged. Working client filters/source navigation and390px wrapping passed; final66-table recovery restored identical contents and valid constraints. See the overview checkpoint and exhaustive file ledger.

**Still open:** military/diplomatic/shipping gaps, independent reporting, broader labelled holdout and review of later primary changes. Selected45-day case evidence is incomplete; one refresh does not provide24/7 collection. Do not expand globe relationships or AI until the evidence supports them. Earlier sections13/12 retain their dated delivery/proposal context.


## 15. Trading-decision-only news — user clarification,2026-10-07

Vlad exclusively wants news capable of affecting whether he opens, holds, closes or avoids a position. This narrows default admission beyond broad country relevance or the present Essential label. The earlier case coverage is retained, but geopolitical chronology/source counts alone are not a product outcome. A useful item needs an identifiable followed instrument, a new material fact, a supported policy/growth/financing/supply channel, holding-horizon relevance and separate uncertainty/interpretation. Actual-versus-consensus is required to call a release a surprise; prior-period changes are not a substitute. A quiet default feed is valid. No classifier change was made in this clarification task.

The working publication has44 events/17 Essential. Current useful retained candidates are US Sept employment/revisions, ISM Services growth/cost tension, euro-area flash HICP, G7 reserve supply and EIA's revised oil-supply scenario. Their existence does not imply a new signal today or an immediately executable direction. Narrow Iran auto/rail designations, named LNG-vessel measures, routine nuclear-support updates, general war declarations and unchanged OPEC baseline do not automatically justify gold/major-FX entry/exit alerts without new supported exposure/scale/expectations evidence. Old medical/tanker/report evidence remains retained; unsupported causal/directional inference is excluded from the proposed default.

Use the active vault System3.0/Daily Decision Card: news informs conditional thesis and scheduled risk; technical gates still own entry. No holding through relevant scheduled red news. No panic exit from an opposing headline in place of structural invalidation; swing extension past1R requires its existing three conditions. Do not infer that this discussion edits the owner's trading system or current personal positions.

The overview's Trading-decision news scope records exact official references, timestamp/consensus/Daily gaps and proposed item/decision contracts. The original-source recheck confirms ISM's body/table is September2026 despite its stale2025 page title; the premature contrary commentary inference was corrected. EIA October STEO supports the retained outlook even though its press-page probe failed. Current unknown-time/72h rules, primary-source requirements and D1 resolution can suppress useful context; any future changes must preserve honest dates, old publications and shared evidence ownership, without manufacturing precise release times or price causation.


## 16. Asset-labelled Trading and World context — delivered 2026-10-07

**User requirement:** default news must help assess decisions for followed assets. Each admitted trading item needs an asset label and supported transmission channel. General world reporting remains accessible for future geopolitical/news briefings; France school protests belong there unless a financial channel is separately established.

**Delivered facts:** `decision-news-v1` derives conservative display exposure from the existing reviewed publication; it does not reclassify or republish historical evidence. Global and country defaults are Trading/Week, with USD, Gold, EUR, JPY and WTI tags on the actual retained examples, an asset selector on the global feed, and conditional explanations on pinned occurrence evidence. Geography alone cannot assign a currency. Case All/Retained and original publication archives preserve all prior evidence. Daily and new current instrument selection apply the same exposure contract, preserving the known-time/72-hour/primary-source/two-item gates and immutable saved Positions.

The working publication `50f84267-a80a-4669-b40d-5687afea3c98` still contains44 events/17 original Essential classifications. The stricter display admits7 reviewed developments: US ISM Services, US ISM Manufacturing, US employment/revisions (USD/Gold), euro-area flash inflation (EUR), Japan Tankan (JPY), G7 reserve release and EIA revised outlook (WTI). Named sanctions, unchanged OPEC baseline and unquantified geopolitical statements are not automatically trading alerts. EIA's Brent outlook is explicitly cross-market WTI context, not a fabricated Brent instrument. Prior-period change is not consensus surprise; announced barrels are not demonstrated supply delivery; a forecast is not an observed outcome.

**World reader:** `/macro/world` and `/api/news/world` expose existing retained report metadata, publisher links and honest publication/knowledge times, with country, literal search and day/week/month/45-day filters. Limit300 matching reports; truncation is explicit. Country tags mean mentions, not exposure. Three existing BBC France school-protest reports are one navigable topic with all three original reports retained separately. Grouping is an explicit topic rule, not general semantic deduplication or proof of one event. No source acquisition, full-text archive, model call or AI briefing was added.

**Usability and acceptance:**105 Node/74 Python tests, existing46 editorial labels, isolated PostgreSQL/calendar/news/macro/owner/Positions checks, new World provenance/revision/read-only acceptance,12 worker lifecycle scenarios, lint/types and isolated production build `research-check-build-r3Zs2B` passed. Actual working APIs return7 tagged developments and the3-report France topic; invalid filters return400. All937 article/266 acquisition-run counts and all19 news publication payload hashes are unchanged. Hash-guarded adoption changed25 implementation/test files and preserved287 other tracked/untracked files. Browser checks verified asset selection (WTI2, Gold3), country→pinned occurrence explanations, World filtering/source expansion, and wrapping at the existing431px working viewport and1280px preview, without horizontal overflow.

A real browser WebGL failure previously replaced the entire Macro page with its error screen. A local globe boundary now provides country links and keeps the news controls usable. The browser can still log the caught renderer error; this is graceful fallback, not restored WebGL support. Public screenshots: `/private/tmp/news-assets-20261007/working-trading.png`, `working-world.png`. Existing theme/viewport and working port3000 server are preserved; owned preview3021 is stopped after acceptance.

**Limits and next useful action:** this is a small deterministic, review-dependent exposure filter, not validated market-impact prediction or a complete useful-news recall benchmark. Newly collected stories require substantive review before strict admission. World context covers saved curated sources within a bounded window, not all events worldwide; country aliases and the single explicit protest topic rule are limited. Historical tags are labelled current display interpretation, never stored as original historical classifications. Daily may suppress useful unknown-time/older context and has no guaranteed nonempty news Reasons. Actual-versus-consensus, market repricing, holding-horizon personalization and broader editorial evaluation remain future work. AI briefings and automatic asset extraction remain deferred. Country economic-data maintenance remains the earlier proposal. No migration, production data write, new dependency/credentials, installed scheduler, commit/push or deployment.


## 17. Owner UI simplification — delivered2026-10-07

**Facts:** main Macro news now has exactly five controls: Trading/World context and Day/Week/Month. Removed Assets, All Research and verification filter groups; individual asset tags and provenance badges remain. World context loads the retained World reader inline for the selected period, including the France school-protest topic with three separate original reports. Pending period changes withhold older-period rows, aborted requests cannot replace newer results, and failed updates retain last-good data. The standalone country/search archive remains available.

Removed Macro Country Registry and its introduction, the geopolitical/news headings and explanatory intro, repeated generic review text in main cards (still available in pinned evidence), main CoverageSummary and the shared calendar Result coverage footer. The dedicated coverage tool and calendar currency/impact controls remain. World single-report headlines appear once. No selection/acquisition/database contract changed.

News and calendar align on the same outer grid. Geist Sans is used for prose/headlines, Geist Mono for controls/metadata; calendar generic monospace was replaced. News/calendar buttons share size, padding and line height (33.14px measured). Narrow controls/metadata wrap; unavailable-globe navigation aligns with the page and sizes to its content. Calendar spacing is scoped to Macro, while shared typography/footer changes apply wherever EconomicCalendar is reused.

**Verification:** final fast gate passed lint, route types, TypeScript,105 Node and52 executed Python tests (22 DB-dependent Python cases skipped by fast mode); separate isolated webpack production build passed. DB/lifecycle checks were not rerun for this presentation change. Working and production checks verified five controls, removed requested text/blocks, Trading Day1/Week7, World Day41/Week115/Month233 at initial acceptance, and expansion of all three France sources. These are dated saved-data counts, not world completeness or live refresh. Desktop1280px and narrow390/431px had no horizontal overflow. At431px, news/calendar shared26.40px left edge/378.20px width; at1280px,26.40px/1227.20px. Buttons both33.14px and Geist Mono. Stale notices remain visible. Existing WebGL fallback catches renderer failure; no unrelated browser errors were recorded.

Hash-guarded adoption changed10 source files and preserved303 other tracked/untracked files. Resume verified all10 source hashes unchanged; final UI proof is `/private/tmp/macro-cleanup-20261007/preview-macro.png`, with earlier working proof `working-macro.png`. Existing theme/viewport were preserved and the temporary390px override reset. Owned3023 preview/tab are stopped/closed after acceptance. No DB mutation/migration, new provider/model/dependency/credential/scheduler/test files, raw edit, file deletion/move/rename, commit/push or deployment. The owner refinement supersedes the earlier global asset-selector UI. Conditional asset interpretation, bounded World coverage, future AI and proposed country-data maintenance remain.


## 18. Energy and geopolitical news coverage — plan, 2026-10-13

**Owner requirement:** Macro must include developments that can change a trading thesis: Iran/Houthis, oil/shipping, Russian refinery attacks, Russian diesel access and the proposed energy ceasefire. Preserve All news and its sources; useful items may remain there. Improve Market moving recall without turning every geopolitical headline into an asset alert. This section is research and a proposed delivery sequence, not installed collection or published news.

### Verified gaps

Read-only working snapshot, October13 at19:18 Warsaw:17 active RSS endpoints with no recorded feed errors,1,032 saved articles/181 with publication-or-normalization dates within7 days; latest publication has51 events,13 with explicit editorial reviews. Energy reviews cover the old EIA outlook, G7 release and unchanged OPEC baseline. Two BBC reports on diesel backlash and the energy ceasefire are already saved but do not enter Market moving.

The gaps occur at two stages:

- **Acquisition:** the17 feeds focus on official macro releases plus broad BBC news. No dedicated crude/products/shipping news feed or automatic OFAC action connector is active.
- **Selection:** `decisionNews()` requires an Essential event, manual review/brief and verification; rejects proposal/threat phases; its energy path requires oil words, any digit and a supply-change expression. It has no trade-policy→diesel access or explicit risk-premium path. A credible attack, material negotiation or signed diesel authorization can be absent without a quantified outage. A casualty count also cannot establish lost barrels.

A healthy collector does not establish useful coverage. Adding feeds alone leaves these admission gaps intact. Geography alone must not assign WTI/Gold/FX exposure.

### Dated reference cases

| Case | Verified evidence | Initial treatment |
|---|---|---|
| Middle East escalation and tanker risk | Reuters' October12 report relates the prior day's oil advance to Saudi attacks despite potential Russian supply. Its October13 update describes competing supply risks and diesel expectations; at14:20UTC Brent was down0.6% and WTI was unchanged. [October12](https://www.marketscreener.com/news/oil-falls-on-hopes-russia-ukraine-energy-ceasefire-will-boost-supplies-ce785ddcdc8fff21), [October13](https://www.marketscreener.com/news/oil-falls-as-russia-diesel-supply-prospects-counter-gulf-supply-risks-ce785dddda8af023). | WTI: attributed supply/security risk. Preserve opposing supply evidence. No confirmed refinery loss or single cause of the full day's move is inferred. |
| Russian diesel market access | OFAC GL135, dated October9, permits specified Russian-origin diesel transactions through April7,2027, with exclusions. [Primary license](https://ofac.treasury.gov/media/937216/download?inline=). | Enacted market-access change for diesel/refined products. WTI relevance is indirect; authorization is not delivered volume or removal of every Russian energy sanction. |
| Russia–Ukraine energy ceasefire | Ukraine's president described conditional readiness and alleged violations on October12. Reuters' October13 update reports Moscow denying a direct link between the diesel deal and its peace-talk position. [Ukrainian statement](https://www.president.gov.ua/en/news/zvernennya-prezidenta-ukrayini-do-uchasnikiv-varshavskogo-be-106853), [Reuters update](https://www.marketscreener.com/news/oil-falls-as-russia-diesel-supply-prospects-counter-gulf-supply-risks-ce785dddda8af023). | Announced/contested energy-infrastructure restraint. Retain actor attribution, terms, violations and actual restart/shutdown evidence separately; no completed peace agreement is implied. |

Price observations need instrument/contract, timestamp, session and source. A report published today may describe yesterday. A news attribution is evidence about the narrative, not a causal price model; existing D1 data cannot validate an intraday reaction.

### Source shortlist and actual access checks

| Priority/source | Contribution and collection path | Checked limitation |
|---|---|---|
| P0: existing BBC plus the primary documents above | Reuse saved reports and add a small reviewed, cited energy sample before expanding infrastructure. | BBC video/summary metadata can lack the substantive terms; verify the underlying statement. No new general BBC feed is needed. |
| P1: [Investing.com publisher RSS](https://www.investing.com/webmaster-tools/rss) | Commodities `https://www.investing.com/rss/news_11.rss`; Economy `https://www.investing.com/rss/news_14.rss`. Commodities captures crude/products; Economy can capture sanctions/export developments. | Both returned200/valid RSS with10 items at19:23 Warsaw. Oil/diesel updates dated October13 were present. Four advertised feeds were checked; Forex/Indicators are optional, not initial additions. Sampled `pubDate` strings lacked timezone: keep unknown until a permitted publisher field establishes it. The page states reuse restrictions; resolve the permitted retention/display scope before enabling a public connector. RSS availability does not itself grant redistribution rights. |
| P1: [OFAC Recent Actions](https://ofac.treasury.gov/recent-actions) and [license index](https://ofac.treasury.gov/selected-general-licenses-issued-ofac) | Exact sanctions/license changes, expiry, commodity and affected parties. A bounded official-index/PDF adapter can follow after the RSS pilot. | Index HTTP200 and GL135 document verified. The general index did not itself mention diesel; follow the actual release/license link. No new OFAC RSS is assumed. Do not treat every administrative listing as a systemic oil event. |
| P1/P2: [UKMTO incidents](https://www.ukmto.org/recent-incidents) | Primary maritime reports: location, vessel type, incident time, warning ID and corrections. Retain reporter/unknown attacker explicitly. | Direct HTTP200, but web extraction alternated between populated search snapshots and0 reports. Incident extraction/freshness is not yet verified. Empty rendered output must not become healthy “no incidents.” No public RSS/API was verified. |
| P2: [S&P Global Energy RSS](https://www.spglobal.com/energy/en/rss) | Publisher lists crude, refined-product and shipping headline feeds, well matched to the gaps. | Publisher catalogue verified by browsing; direct HTML request failed. Working feed URLs, access terms and actual coverage remain unverified. Use an authorized path; no anti-bot workaround or full-text promise. |
| P2: [official Ukrainian statements](https://www.president.gov.ua/en/news/all) and operator advisories | Confirm what a party/operator announced, accepted, denied, shut or restarted. Company statements establish that company's operations, not the entire shipping route. | Ukraine article readable through browsing; direct index request failed. Treat wartime party claims as attributed claims. Add bounded connectors only after stable extraction is demonstrated. |
| P2: [GDELT DOC discovery](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/) | Reuse existing opt-in `gdelt_discovery.py`; search energy action+geography, then inspect original publishers. Never use mirrors as independent confirmation. | One7-day probe returned20 links; its newest stored sample carried October10 index times despite being checked October13. Useful for discovering misses, not demonstrated near-live coverage. `seendate` is index time, not verified publisher/event time. Keep it separate from `--rss-only`. |
| Deferred: [Reuters Connect](https://reutersagency.com/content-delivery-platforms/reuters-connect/), [AP Media API](https://developer.ap.org/ap-media-api/) | Licensed wire delivery, revisions and attribution. Evaluate only if the pilot still misses required cases. | Official delivery documentation requires subscription/licensed entitlements. No account, price quote, API key or budget chosen; neither is a free drop-in RSS feed. |

Prefer two targeted publisher feeds plus official evidence, not another broad World feed. Start with19 RSS endpoints if the two candidates pass access/rights/date checks. Keep the existing25-endpoint bound, cooldowns, source health and last-good retention. Do not disable or remove current All news inputs.

### Selection contract

Market moving needs a **new fact or material risk update + supported exposure + usable evidence**. It may admit:

1. **Observed operations:** attack/disruption/restart affecting named energy infrastructure, exports or a major transit route. Unknown damage remains unknown; an airport strike can support escalation risk without proving an oil outage.
2. **Enacted access:** a signed oil/products sanction, waiver or export restriction with defined scope and effective dates; volume may be unknown.
3. **Credible scenario change:** a specific, attributed energy ceasefire term, denial, breach, evacuation or operational shipping decision that changes a relevant scenario. Label it announced/claimed/contested, rather than implemented. Routine threats and recycled commentary stay All news.

Do not remove the evidence/review gate globally. First admit the labelled manual sample. Then trial narrowly validated source rules with explicit rule provenance/version and exact evidence revisions. Automated validation must not impersonate a human review. Ambiguous candidates remain pending; failed extraction does not publish guessed terms.

Primary tag is the existing WTI instrument when supported; diesel is a product exposure, not a fabricated traded instrument. Do not attach Gold/USD/EUR just because conflict is mentioned. Houthis are an actor distinct from Iran; Saudi Arabia/Yemen geography is relevant even without a full macro desk. Missing macro coverage must not hide a supported commodity event or create broken country links.

Use the existing case model for Middle East energy/shipping and Russia–Ukraine energy infrastructure, with diesel authorization as a distinct occurrence. Announcements, implementation, alleged breaches and observed flows remain separate revisions/actions. Reuters syndication copies are one origin. New wording alone is not a new event; contrary evidence must remain visible.

Card remains short: **changed fact → asset/channel → uncertainty/status**, with source/time and evidence link. Keep All news/Market moving and Day/Week/Month; add no filters or redesign. Example draft briefs:

- **WTI · supply risk:** regional attacks keep shipping/infrastructure risk elevated; measured lost production is not established.
- **WTI · products, indirect:** US diesel authorization changes market access; quantities actually delivered remain unverified.
- **WTI · contested ceasefire:** parties differ on energy-infrastructure restraint; confirmation and violations change the scenario.

### Delivery sequence

| Step | Concrete output | Pass condition |
|---|---|---|
| 1. Reference and first useful cards |12 labelled events/updates across the three cases, with originals, dates, phase and intended exposure; include at least12 noise/contradiction controls. Prepare the3 draft briefs above through existing review/case contracts. | All3 owner examples have a dated evidence path and supported exposure. Negatives include airport attack≠confirmed lost barrels, ceasefire claim≠signed peace, diesel≠all crude, old article≠new action, medical backup diesel≠oil-market event. Nothing is fabricated to fill a feed. |
| 2. Shared admission refinement | Versioned `news_selection.py`/`decision.ts` energy-access and material-risk paths over retained evidence. Keep old publication/Position meanings. | Labels match the reference; new quantified-volume rules require commodity/unit context, not an arbitrary digit. All news stays readable. |
| 3. Targeted RSS pilot | Two approved publisher feeds via existing RSS collector. Retain source dates or explicit unknowns, revisions and underlying origin. | Exact source URLs/terms documented;304, empty feeds, timezone-less dates, redirects,429 and provider failure covered. One source failure cannot clear saved reports. No optional API is silently added to the RSS button. |
| 4. Primary official checks | A bounded OFAC index/license adapter, then UKMTO if stable extraction is demonstrated. Reuse ingestion/revision/checkpoint storage; add schema only where an actual connector field is missing. | Known host/link/type/size/date bounds; document diffs preserved; dynamic empty pages fail honestly. A separately documented curated coordinator includes only approved connectors; legacy RSS-only remains truthful. |
| 5. Case updates and shared reading | New decisions and counter-developments appear in Macro, relevant countries and WTI context; Daily keeps its current eligibility/horizon/two-item limits. | Same event/publication identities; one wire origin not counted twice; no guessed FX direction, broken external-country link or retroactive saved-thesis rewrite. |
| 6. Shadow and working adoption |72-hour shadow against the labelled reference; one busy/quiet period, interruption and retry. Record missed events and publication lag, then guarded deployment with backup/history checks. | At least90% precision and85% recall on the held-out relevant set; all3 named case families represented. Report actual counts/sample size, not global accuracy; a small or incomplete sample cannot establish these targets. With the watcher online, target≤20min source-to-collection lag for publisher RSS; review delay reported separately. No continuous-service claim while the laptop/worker is off. |

Stages1–2 provide the first useful result. Stages3–4 improve replenishment; Stage6 verifies it. A larger graph, AI summary, intraday price model, paid feed and installed scheduler are deferred until a measured gap requires them. The reference must include later updates, so a correct initial alert does not become a stale one-sided story.

Implementation touchpoints: `lib/news/decision.ts`, `ingestion/news_selection.py`, `ingestion/rss_news.py`, `ingestion/news_review.py`, `ingestion/news_cases.py`, `ingestion/news_primary.py`, `ingestion/gdelt_discovery.py`; existing news publication/world/country readers and tests. Future implementation should pin a new rule version and compare a read-only shadow before publishing. No blanket replay of old reviews against changed source metadata.

**Research completed now:** read-only code/database audit, original-document/news checks and bounded public endpoint probes. No working news/source/classifier/publication change, deletion, acquisition into the operational store, subscription, automation or trade change. Audit/probe artifacts: `/private/tmp/news-coverage-plan-20261013/`. Complete five-document task accounting is in the migration ledger.


### Section18 execution checkpoint — 2026-10-13

- Steps1–2: first four reviewed cards delivered across all three requested case families; shared typed exposure and conservative risk/access admission implemented. The planned12-positive-event reference remains incomplete. Invalid-contract/noise controls and contradictory evidence passed; no precision/recall claim follows from this small pilot.
- Step5: two focused cases with four stable occurrences delivered. Macro/country cards share the latest publication; All news includes official/international/market reports. Unknown publisher instants exclude the sample from primary-only Daily selection. Saved publications keep their earlier meaning.
- Step6: bounded restored-database checks and working adoption passed, including idempotent combined import,40 protected-history hashes and70-table recovery. The planned72-hour busy/quiet source shadow has not run.
- Steps3–4 remain next: demonstrate stable permitted publisher collection, then bounded OFAC document checks. Keep the17 current RSS endpoints and their honest health states. Investing reuse/timezone constraints, UKMTO dynamic extraction and S&P access remain unresolved; no candidate feed was enabled. Reuters remains a reviewed citation source, not an automated subscription.

Implemented contracts/commands, acceptance and exact file accounting are in the overview, operations guide and migration ledger under “Reviewed energy news pilot — 2026-10-13”. The preceding research-completed paragraph records the earlier planning task, not the current operational state.
