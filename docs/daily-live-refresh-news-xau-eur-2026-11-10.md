# Live Daily Refresh: 16 SMA accepted, XAU gaps/time identity, ECB and news

Read-only investigation of owner job `ed390d3d-9158-455c-ad5a-57e23365df10`,10November2026,15:10:29–15:13:09UTC /16:10:29–16:13:09Warsaw. No new market/provider ingestion, Refresh, AI, upload or trading writes. External official documentation/news pages were checked for explanation only.

## Live acquisition now proved for16 instruments

Four HTTP200 requests,20symbol/timeframe inputs requested,19received,1failed XAU D1. Transport receipts have attempt1 each and20local reserved credits total; provider `reportedCreditsUsed` values are minute-window counters and must not be summed as per-request charges.

All14FX plus BTC/ETH have both accepted frames. BTC and ETH H4 latest close10November12UTC; D1latest close10November00UTC; both Short/Short in this saved run. Known crypto UTC24x7 profile accepted actual absent exchange timezone. Old universal metadata rejection no longer occurs.

## Why XAU counts as retained, not partial

Two independent failures:

1. **D1:** actual receipt reports time/exchange_timezone expected UTC daily boundary compatible with saved session, observed null. Its successful D1 batch response had no usable exchange timezone for XAU. Crypto-specific fallback correctly does not apply to metal; no confirmed XAU day-boundary profile was supplied.
2. **H4:** HTTP/parser/archive received input,24rows,1forming,12closed accepted bars,0reported rejections. Calculator rejects `Gap in the 20-candle window`. Fresh archived starts span6November16UTC through10November08UTC, excluding weekend. Prior most recent retained input ends5November16UTC; next fresh bar starts6November16UTC, leaving24hours of expected weekday coverage absent. The21selected bars combine older and new fragments, so the last20are not continuous. `received` means successfully stored input, not a guaranteed full SMA window. Fixed24-row request cannot guarantee20closed market bars across weekend/filtering and an old archive gap.

Thus neither XAU timeframe produced an accepted fresh SMA;1retained is correct. Old accepted H4Long from5November16UTC and D1Short from31October00UTC remain historical, not newly revalidated.

Next XAU repair needs a documented metal D1 day-boundary profile and a bounded candle-window sufficiency plan that reaches20/21actual usable bars, without fabricating gaps or using crypto24x7 for gold.

## Macro EUR

Euro-area run failed1,skipped39,updated0. Only `ecb:dfr`/ECB deposit facility series `FM.B.U2.EUR.4F.KR.DFR.LEV` failed: `request-or-format-error`, attempted15:12:44UTC, last successful check9November10:27:57UTC. Existing saved observation is2.5%, effective16September2026; official ECB rate table independently shows the same2.50%. Old data retained, not a new rate decision: https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html .

`ingestion/macro_adapters.py` wraps non-HTTP/unclassified transport/decode failures into request-or-format-error and discards underlying detail. Saved state cannot distinguish timeout/TLS/decoding versus other request-format problem; do not invent HTTP403/429 or a changed upstream schema. Need narrow adapter diagnostics/reproduction for exact repair.

Other country stages completed with mostly cadence/backoff skips; this does not prove previously failing RBNZ/JP endpoints repaired. Independent Macro does not gate accepted SMA.

## What the news scraper found

Latest retained news publication15:12:38UTC has106events within existing45-day window:27MARKET_MOVING/79RESEARCH_SIGNAL before stricter UI decision admission. These are retained topics, not106new discoveries.19feed health rows CURRENT, no feed warnings in the Daily stage.

Exactly12new articles normalized during this run;66added today,total2144at inspection. All12classified, **0admitted research-relevant,0new essential events**. Previous and current publication both106events with identical event IDs. New raw articles include BBC CPI explainer, Ukraine talks report, AnthropicIPO story, ECB digital-euro speech, IAEA COP31 pieces and EU sanctions alignment notices; they remain archive/background under current metadata admission rules.

Most important current retained item: official BLS October CPI release, first ingested by earlier10November13:46UTC Daily, already present before this run. Title: CPI all-items+0.4%month, shelter rises. Current saved shared calendar independently records CPI0.4%vs0.3%forecast(previous0.6%), core0.3%vs0.2%(previous0.3%); forecastQuality pre-schedule-snapshot. Official primary source: https://www.bls.gov/news.release/archives/cpi_11102026.htm . No realized market reaction/causal price direction inferred.

Other recent retained context includes BOJ Summary of Opinions for29–30October meeting and EU extension of Ukraine military-assistance mission. These entered the earlier same-day ingestion, not this run. Their current classification is watch/context, not a proven trading signal.

Quality limitation: deterministic classification uses headline/summary plus retained reviews/primary facts, not a full independent analysis of every fetched article. The new BBC Ukraine-talks article was filtered out altogether with generic no-evidenced-financial-channel reason. Whether this meets desired World context recall needs a separate narrow review; successful news stage is collection/pipeline health, not proof all important developments were admitted. Some historical unverified BBC local-inflation items carry MARKET_MOVING in raw payload, but stricter `newsDecision` excludes UNVERIFIED from Trading; do not conflate raw label with UI trading admission.
