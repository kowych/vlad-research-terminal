# Daily SMA Refresh — applied runtime, 2 November 2026

**10 November deployed supplement:** [XAU / ECB / World runtime acceptance](daily-xau-ecb-world-repair-verification-2026-11-10.md). Working build `BzXHr3aZ2ZzoQkF1ggpwQ`, runtime `backups/xau-ecb-world-20261110/runtime`. XAU H4 is now at most150raw rows and shares existing150-row FX batches; four full-scope HTTP groups/20symbol credits remain unchanged. D1 boundary/metadata remains strict and independent; failed XAU D1 is unavailable in main with old accepted in Details. Earlier24-row XAU descriptions below are historical. New loading still requires the owner's real Refresh; underlying prior ECB transport cause is unknown, with precise diagnostics now installed. Current source manifest is in the new runtime's parent, not the old deployment's parent.

**Later contract repair (source/test only):**[documented single/GET batch parsing, H4/D1 time profiles, safe request/credit receipts and actual HTTP-fixture→archive→SMA regression](daily-sma-refresh-contract-repair-2026-11-02.md). No new production build/restart or live control; future detached workers read the repaired cwd Python source. Offline success is not production acquisition acceptance.

**Applied to localhost3000:**build `NxXe1vL4V-xbeOu5o21jq`; page/API and detached worker share the prepared same-root source slice. Daily scope17, bounded native inputs, instrument completion metadata, no implicit old AI or public preparation/translation/upload.15 retained native H4/D1 results, BTC/ETH unavailable until a separately authorized real source control. A later partial job of unattributed origin was found during final readback; it is not accepted as authorized live crypto control, and the whole acceptance cannot claim zero Refresh. Original accepted frames remain intact. [Deployment/recovery/acceptance and UI limitations](daily-sma-deployment-2026-11-02.md), [current coverage matrix](daily-sma-coverage.md).

The following earlier source/test acceptance is retained as history; its “not deployed” status is superseded only by the deployment report above.

## Earlier source/test acceptance, 2 November 2026

This slice is implemented and tested offline/against guarded test55432. **Not deployed.** No real provider/AI/Refresh/translation/upload or production restart was performed. The working runtime remains the previously accepted SMA build `xo0Myn1kj0HAZpwz3Xodi` until separately approved application. Existing WIP, history, env and sessions remain in place.

**Current Daily scope:** [17 instruments, excluded IDs, acceptance and deployment blocker](daily-sma-coverage.md). `data/daily-scope.json` is the shared Daily membership allowlist. Seven disabled candidates remain preserved outside Daily; source/test readiness is not working-runtime acceptance. The earlier24-instrument audit is retained in that document as history.

## Acquisition and consumer map

| Input / operation | Previous owner Refresh | Current source / retained consumers |
| --- | --- | --- |
| Native FX H4 | POI collector restored up to3 years before declaring success | At most150 newest rows per FX pair. One source supplies H4 and reconstructed Sydney D1. Exact current eligible saved windows are reused without HTTP. Same immutable interval archive remains usable by existing Context consumers. |
| Native XAU H4/D1 | POI3/5-year restoration plus overlapping legacy D1 request | At most24 newest rows for each independent TF; existing source IDs/sessions retained. |
| Native BTC/ETH H4/D1 | No native MA archive; old D1 only | Four additive versioned series on the existing Twelve Data source. At most24 newest rows each; UTC24/7 including weekends. No old D1→H4 substitution. |
| Legacy `market:*` D1 / Yahoo / derived basket | All old24-market inputs fetched for old quality/scoring | Removed from SMA Refresh. Saved caches, daily revisions, basket definitions, Context/Journal evidence and explicit legacy tooling are preserved; no new quote/currentness claim is made for that archived material. |
| Swings/FVG, quality/setup/monetary, old bias/context calculation | Invoked through `resolveTrackerContext` during prices/publication | No calls from the SMA worker. Existing frozen Context versions, export links, Journal links/images/history and explicit POI tooling remain; a new SMA observation does not create a new old-method Context version. |
| News / policy publishers | RSS, deterministic classification/threading, shared local news publication | Kept for news/Macro readers; independent stage results. No model translation. |
| Calendar | Current/next week and result check | Kept for calendar consumers; cannot gate SMA or its per-instrument completion time. |
| Macro | Existing US/GB/NZ/JP/AU/CA/CH/PL and euro-area collectors | Kept for Macro pages; failures are independent of already saved SMA. |
| Old analyst/verifier/monetary | Explicitly skipped | Still skipped; owner launch no longer reads/claims an archived scenario permit. No archived permission/history rewrite. |
| Public static preparation, AI translation, upload | Detached full worker called `prepareAfterOwnerRefresh` | Callback removed from the Daily worker. Publication stage explicitly skipped. Existing explicit `npm run public:build` / `public:deploy` and Journal publication intent paths remain intact; public DTO/export/data rights were not expanded. |

## Bounded input plan

`data/daily-scope.json` defines Daily membership:14 existing FX pairs, XAU/USD, BTC/USD and ETH/USD. `data/daily-sma-sources.json` keeps their source definitions and seven disabled candidates. Both JS and Python planners intersect source definitions with the shared Daily allowlist. New Daily computation/persistence/Refresh summaries contain17 instruments; the excluded seven are not counted as unconfigured. Existing24-record archives, old job summaries and the global catalogue remain unchanged. Missing native BTC/ETH data still means unavailable, independently of membership.

The shared calculator reads only a bounded set of the newest distinct native candle starts (150 FX H4;24 other inputs), retaining every known revision for each selected start so equal-time conflicts and forming-to-final confirmation cannot be hidden by a SQL LIMIT. It checks the same source finalization, latest expected close and continuity as before. An H4 input needs a usable21-candle sequence to reuse crossover history; a20-candle window still supplies bias independently. FX H4 is requested once if either its H4 or reconstructed D1 window needs data. Current D1/H4 sources for other instruments are reused independently.

For FX,20 complete D1 sessions require120 H4 candles.150 requested rows allow a partial current session, the forming row, boundary loss and several spare sessions; this is a bounded safety margin, not permission to fill gaps. Other24-row requests allow21 H4 or20 D1 closed rows plus forming/boundary margin. There is no start_date/end_date historical pagination, history-completeness prerequisite or second restoration pass. Insufficient/truncated/gapped source data remains unavailable with the previous accepted result retained.

With no reusable windows, a healthy first pass has20 symbol inputs in four batched requests:14 FX H4 (two batches), XAU/BTC/ETH H4, XAU/BTC/ETH D1. That is20 normal first-attempt symbol credits, **not** a guarantee about a real response or transport retries. Existing Twelve Data shared limiter,8/minute,41/job and800/UTC-day rules, account/standing-allowance gates and charged existing transport retries are unchanged. No new provider, key, subscription or parallel throttle was introduced. The preflight retains its existing conservative41-credit headroom requirement.

## Crypto source contract

BTC/USD and ETH/USD use the existing Twelve Data API/symbols. D1 opens00:00UTC and closes the next00:00; H4 opens00/04/08/12/16/20UTC. Saturday/Sunday are ordinary sessions. Normalization validates original OHLC, identity metadata and grid; forming/future/conflicting rows never supply an accepted frame. Expected close, adjacency, D1/H4 SMA and current-event expiry use the shared calculator with the explicit `crypto-utc-24x7-v1` session. FX/XAU session rules are unchanged.

The provider documents [4h/1day time series](https://twelvedata.com/docs), [crypto UTC24/7 sessions](https://twelvedata.com/exchanges/digital_currency?group=core) and [major-crypto history on Basic](https://twelvedata.com/cryptocurrency). These support implementation feasibility, not verified access/entitlement or actual candle alignment on this private key. The four additive series are registered through the existing catalog deployer inside the next authorized acquisition; no migration or working catalog/data write was performed here.

## Attempts, retained results and UI

Each new saved attempt carries its own job, per-instrument `finishedAt`, source errors and outcome: updated / one TF updated / unsuccessful with prior result retained where available / source unconfigured. H4 and D1 remain independent. A source failure cannot turn reuse of an old archive into a newly accepted frame. A missing worker completion also fails that requested input explicitly.

The main card's Last Refresh comes from this completed instrument attempt, never the newest global run's start/finish or `lastSuccessfulAt`. While a new job is running, the previous completed instrument time remains; after the SMA stage it updates even while Macro/calendar continue. Unsupported sources have no invented completion time. Existing initial states with accepted data fall back to their own original cutoff, never the last global successful run.

Closed Details distinguish the completed data attempt, its outcome/error, the retained candle close, original calculation cutoff and calculation time. Reusing the exact same immutable input window preserves the accepted frame and its original dates. A genuine new accepted source window/revision replaces it. The owner grid is independent of an old snapshot's card eligibility/presence; archived material is only nested history. Polling reads saved SMA during running and terminal jobs independently of the legacy snapshot endpoint. Expansion starts no requests; no stale/outdated badges or design/precision changes.

## Acceptance and remaining limits

| Status | Evidence |
| --- | --- |
| source-ready | Bounded planner/collector, metadata normalization, additive crypto series, shared session-aware calculator, persistence, per-instrument reader/UI and detached Refresh wiring. |
| test-accepted |70 Node tests (SMA/presentation/manual stages/POI/public DTO/Journal model),3 new collector +12 preserved POI +26 provider/quota Python tests; TypeScript, scoped ESLint, separate production build `OJsXV91oPgwgRx5CduIL0` in `/tmp/research-sma-refresh-build-h4Aje5`. Guarded actual schema: owner POST→singleton→worker→synthetic provider→real normalization/trigger/archive→shared calculation→saved reader;17 configured /7 unconfigured in the earlier acceptance before the later Daily scope reduction; now17 total/0 excluded,20 symbol credits/four fixture batches, exact-window reuse/zero new price calls, completion during Macro failure, late error/replacement/idempotence/corruption and no AI/context/publication side effects. |
| isolated-UI-tested | Owned3199 on guarded55432: BTC/ETH current summary events; BTC retained Long / D1 Sideways after H4 failure. RU/EN,390px without overflow, closed Details. With global running/Macro state and an old global success date, polling updates the BTC data attempt10:38→10:45Warsaw without reload while accepted calculation remains10:38. This timestamp transition is a UI fixture, not a real source acquisition. |
| working-runtime-accepted | **No, intentionally.** Production restart/deployment and actual provider requests were prohibited in this task. Prior working build/env remain unchanged. |

Temporary evidence is under `/tmp/research-sma-refresh-20261102/`: baseline copies/hashes, unit/Python/DB/type/lint/build logs, isolated build location, UI fixture receipts and screenshots. Current DB runner registers both SMA integration suites. A separately authorized future external check must verify account allowance, BTC/ETH entitlement/metadata and actual closed candle alignment, then apply the tested source safely. No next stage starts automatically.
