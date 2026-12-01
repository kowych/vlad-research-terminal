# Currency research roadmap: selecting pairs for observation

> **Priority update — 10 November 2026:** the owner approved starting a manual contextual AI-assistant pilot without a prerequisite backtest or full ranking redesign. The active implementation sequence/roles are in [AI Research Assistant](ai-research-assistant/README.md). The factor-research stages below remain preserved as a research programme; C0–C3 completion is not a gate to the assistant pilot. No factor weights, paid data purchase or predictive edge were approved by this change.

10 November 2026. Product/research proposal, not an implementation or spending authorization. Read together with the supplied researcher assessment and current project checkpoint. Existing Daily SMA and Journal remain independent working features.

## Confirmed objective

The owner selected a horizon of **several days to several weeks**, with the first objective **helping choose pairs for further observation**. This is a research shortlist, not automatic execution, a probability of profit, permission to increase risk or a mandatory filter rejecting the owner's setups.

All stage details, factor definitions, evaluation horizons and new presentation below are proposals until accepted. No new calls, schedules, purchases, AI scoring or source ingestion authorized by this document.

## Verified starting point

- Working runtime and checkout match for current v5 configuration and inspected monetary/forward calculation modules.
- `monetary-support-v5` is experimental observed-policy support: clip(5 +1.5*(rate-common median rate)+0.5*(6month change-common median change),0,10). One median of all8currencies includes the assessed currency. Before clipping/rounding, common medians cancel from a pair's score difference. Weights are not validated return coefficients; clipping can create ties and alter difference magnitudes.
- Actual current fixed universe: USD/EUR/GBP/JPY/AUD/CAD/CHF/PLN. NZD excluded temporarily by a methodology decision; its return requires a versioned decision. This is independent of whether NZD candles work in Daily.
- Forwards are attached as separate evidence by `combineMonetaryExpectations`; not selectively inserted into common scores. Some inherited expectation metadata (`scoreUse`, `useInCurrentScores`) still says true and should be reconciled with actual method semantics before promoting a new version.
- Existing expected-rate modules target the fixed ACT/365F0.5–0.75year forward window, with SONIA forGBP and Eurex FedFunds/ESTR/TONAR curves forUSD/EUR/JPY; simple annualized output/log-discount interpolation. They separate same-window repricing from roll-down. Equal output units do not by themselves prove economic comparability or synchronized valuation times.
- Read-only DB coverage on10November: GBP773market dates20October2023–9November2026; USD/EUR/JPY13dates19October–9November2026 each. GBP historical data first ingested20October2026; old market dates are not proof of historical local knowledge or original vintages. Aggregate counts do not prove every daily curve complete; audit joint-date completeness before testing.
- Earlier seven-currency nominal-policy studies did not establish stable trading advantage after costs/uncertainty. They do not directly validate/reject current8currencyv5 or a new forward factor. Existing reviewed history is exploratory, not an untouched holdout.

## C0 — Make the current reference honest and freeze the objective

Deliver a short method contract: what current score measures/excludes; common median; mechanical6month window effects; source/cutoff; fixed universe; missing-data behavior. Decompose a score change into own policy, peer changes and window movement when needed; do not label every delta a new central-bank decision. Align contradictory inherited documentation/config flags without changing the current score formula silently.

Keep last complete table with its original date and individual underlying facts when a source fails. Do not recalculate common scores on the remaining currencies or fill missing data with neutral5. Current source reliability issues, including ECB DFR, remain visible independent of hypothesis validity.

**Pass:** clear reproducible baseline and one agreed user decision: which eligible pairs deserve closer observation over days/weeks. No new universal composite required.

## C1 — Audit forward evidence and start a limited pilot

Audit existing USD/EUR/GBP/JPY, beginning with comparable eligible pairs already supported in Daily. Suggested first pairs EUR/USD,GBP/USD,USD/JPY; optionallyEUR/JPY if comparability passes. These are correlated observations, not independent trading experiments. Do not add unsupported instrument adapters merely to complete all6crosses.

For each currency/date verify benchmark, valuation timestamp/time zone, native convention, normalized forward window, interpolation bounds, calendar, complete node set, publication/ingestion times, revisions, stale/gap states and source terms/cost. Validate same future start/end dates when calculating changes; separate roll-down. Check actual5and20retained-date coverage instead of treating arbitrary retained dates as consecutive sessions.

**Deliver:** coverage matrix, comparable subset and a frozen candidate factor. Initial hypothesis proposal: relative same-window forward repricing over5eligible curve dates; primary subsequent outcome10trading sessions;5/20session outcomes secondary. Freeze definitions/decision cutoff/earliest tradable observation before examining outcomes. The0.5–0.75year forward window is an economic feature horizon, not the proposed holding period.

**Pass:** at least one comparable pair with sufficient5date history and honest availability. Block unsupported comparisons; do not replace a missing forward with a policy rate or2Yyield inside this factor. If joint history remains short, start prospective recording rather than presenting a weak historical backtest as proof. No automatic paid data purchase.

## C2 — Shadow observation list with immutable evidence

Create an isolated/read-only pilot from existing evidence: pair; which currency has stronger relative repricing and over what dates; nominal-policy context; price confirmation/divergence shown separately; next High event; source/date limitations. Proposed small list of up to3pairs with a short reason and access to details. Clearly label pilot/research priority; insufficient evidence is not a neutral forecast. Display missing coverage and eligible denominator so a partial universe does not look complete.

Keep existing v5 reference. Do not alter Daily SMA, auto-create Journal entries, veto entries or change position sizes. Context/risk notices do not become additive hidden score weights. Save full eligible pilot universe at each authorized evaluation, including pairs not selected; link an observation to its then-known packet through existing context mechanisms where feasible. User selection notes/outcomes can be added without implying every discretionary decision is reconstructible.

**Pass:** user can explain in one sentence why a pair is on the list, and a later reviewer can reproduce what was known then. Snapshot collection must use existing authorized refresh/research operations; no new hidden schedule. Early6–8week review is for usefulness/data continuity, not proof of trading profit.

## C3 — Test incremental usefulness and stop when unsupported

Compare on identical eligible dates/pairs and knowledge cutoffs:

1. Nominal rate differential.
2. Current policy score/gap, retaining its actual redundancy rather than counting it as independent evidence.
3. Fixed price-only baseline (e.g. existing SMA/momentum, frozen precisely).
4. Forward repricing alone and the incremental addition to the same baseline.

Primary shortlist evaluation concerns subsequent directed/volatility-normalized price movement and selection coverage on the declared horizon, including nonselected opportunities. It is not an expectancy-in-R calculation until entry, stop, exit, risk and executable cost rules exist. Simple percentage/volatility outcomes must not be labelled tradable netR.

For an actual setup filter, keep the exact same eligible setups, execution, spread/slippage and financing assumptions. Include discarded winners, total opportunity count, portfolio concentration, drawdown/tail losses and uncertainty; do not reward a higher win rate obtained by deleting most opportunities. Manual Journal entries alone omit counterfactual setups and cannot prove filter value.

Use chronological frozen evaluation, leave-one-currency/year/regime checks where data permit, sensible parameter perturbations and time-blocked uncertainty accounting for overlapping horizons/shared currencies. Do not optimize/look at20variants then report only the winner. Old downloaded current vintages are labelled exploratory; build a truly future known-at sample.

**Gate:** retain a factor as actionable research priority only if its practical incremental benefit survives costs/coverage/robustness at a predeclared meaningful threshold. If evidence weak/uncertain, retain transparent context or retire it; do not automatically add more factors to rescue the result. Define the quantitative acceptance threshold after the data/cost audit and before evaluation, not after seeing outcomes. No promised sample size or calendar date establishes significance.

## C4 — Add one justified factor at a time

Only after the pilot provides a useful decision or identifies a specific missing explanation:

- **Macro surprises:** exact measure/period with consensus saved before release, actual/revisions and availability. Existing calendar provides part of this foundation. Keep missing consensus missing; do not turn each higher CPI into a currency bonus or count one CPI repeatedly through policy, growth and price.
- **Risk and feasibility:** event proximity, realized volatility, actual spread/slippage versus planned stop, broker financing where known. Policy differential is not broker swap income. Currency exposure count is possible from existing position legs; quantified weighted risk needs recorded amounts and compatibility. USD remains private; equal1R labels do not establish equal money risk.
- **Risk regime/growth:** separately test relative growth/labour changes and observable stress conditions, without a hindsight regime label or a changing unexplained interpretation each refresh.

Each factor has a rationale, data contract, simple display and the same incremental gate. Do not start all modules at once, add an own term-premium model or generate AI scores as part of this roadmap's first stages.

## C5 — Expand only after value is demonstrated

Extend comparable forward coverage to other currencies when accessible evidence justifies maintenance/licensing costs. Restore NZD/change universe through a new explicit method version; preserve old calculations. If adding ranking order, distinguish a research-priority order from a tested directional return forecast and document missing-input treatment.

Later context: external balance/energy dependence, terms of trade, REER relative history, delayed futures positioning. No daily directional score from slow annual data; REER100is a base, not fair value; COT is a delayed partial market view, not total FX positioning.

Potential product path: currency evidence profiles → explained pair observation list → saved original context linked to Journal → retrospective what-helped/what-misled review. Changes since prior snapshot are often more useful than another decimal score. A composite, probabilities or risk-size recommendations need separate evidence/approval and are not a default endpoint.

## Main risks and treatments

| Risk | Treatment |
|---|---|
| Short/asymmetric history | Audit common dates; honest pilot; future evidence; source access decision before expansion |
| Asynchronous/incomparable curves | Exact conventions, benchmark, timestamp, fixed window; abstain instead of mixing proxies |
| OIS includes risk premia | Label market-implied repricing; do not claim pure expected central-bank path; defer expensive decomposition |
| Historical leakage/revisions | Preserve known-at snapshots; no backdating late-downloaded data; exploratory versus future tests separated |
| Moving-window changes mistaken for news | Separate policy/peers/window and repricing/roll-down |
| Overfit/duplicate information | Single factor and frozen protocol; matched baselines; clustered uncertainty and ablation |
| USD concentration | Show signed currency-leg concentration; weighted estimates only with known comparable risk |
| Operational regressions | Reuse shared archive/collectors and pinned actual runtime; source failure retains dated evidence; targeted validation |
| Complexity without decision benefit | Each stage must improve selection/explanation; explicit stop/keep-context gate |

## Delivery and permissions

Start with **C0+C1 research-only brief**: actual data matrix, feasible factor/protocol and a small proposed view; no expensive universal ranking rebuild. Then review findings before implementation of C2. No code/runtime, DB schema, source collection, provider/AI spending, public publication or trading behavior changed by this planning task. Use proportionate tests/read-only diagnosis; no full repeated browser takeover.

## Sources and supporting files

- Fed2024: relative rate expectations are associated with FX movements, but explanatory power is limited and broad risk conditions matter; association is not a forward strategy validation: https://www.federalreserve.gov/econres/notes/feds-notes/monetary-policy-and-exchange-rates-during-the-global-tightening-20240510.html .
- BoE17July2026: one episode's rising OIS forward curve largely reflected risk premia rather than a rising central expected policy path; decompositions remain uncertain: https://www.bankofengland.co.uk/bank-insights/2026/bank-rate-expectations-uk-curve-following-the-war-in-iran .
- BIS EER definitions/base-year interpretation: https://data.bis.org/topics/EER .
- CFTC reports Tuesday open interest released Friday; futures-only/futures-options coverage: https://www.cftc.gov/MarketReports/CommitmentsofTraders/AbouttheCOTReports/index.htm .
- Current `data/monetary-support-v5.json`, `lib/research/monetary-support.server.ts`, `monetary-expectations.ts`, `rate-expectations.ts`, `rate-expectations.server.ts`; `docs/fundamental-pair-backtest-2026-10-16.md` including method audit. Earlier broad analyzer/AI method docs are historical proposals, not instructions to reinstate an unvalidated composite.
