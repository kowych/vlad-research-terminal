# Dynamic fundamental currency strength

Owner clarification: 2026-10-16. This replaces a latest-observation interpretation of the requested product. The index measures fundamental currency support and monetary-regime change across the seven currencies. Institutional/economic stability remains relevant evidence, but does not define currency strength on its own.

## Required output

- Current strength:0–10, with separate factor evidence and review status.
- Direction of change:improving, stable, weakening or unassessed. A weak currency can already be improving. Missing evidence has no direction.
- Historical evidence for offline validation. No profile history viewer. Published assessments retain immutable evidence and review versions.
- Drivers of the index change:which input/factor changed, against which past observation, the stated mechanism, counterevidence and invalidation.
- Observed exchange-rate movement and its reviewed explanation, for an explicit pair and time window. Fundamental support can diverge from realised price action. Unexplained movement remains visible.

Internal input context:36months; diagnostic windows12/24/36. The lookback describes evidence for the current regime. The old pilot rubric retains its one-to-three-month horizon in historical records; a new version must align the scoring method with the clarified current-regime purpose. No return forecast is added. The minimum analysis context is one year per required contract; individual series coverage must be checked. One annual point is not a one-year trend. New observations, revisions, verified policy decisions/expectations or material risk changes trigger recomputation. Unchanged economic evidence reuses its assessment. Source-health rechecks must not fabricate an economic change or force another model call by themselves. Price-only movement belongs to price attribution and must not circularly determine the fundamental score. Collection, assessment and price-window timestamps remain separate. Published index history uses dated assessment steps; gaps are explicit and no smoothed past trajectory is invented. No scheduler is installed by this clarification.

## Monetary regime and the yen example

The monetary factor must examine policy levels, changes over the lookback and relative stance. Separate nominal targets, actual overnight rates, real-rate proxies and expected paths. A published target range needs an explicit documented representation; an overnight average cannot silently substitute for the target. Derived interest differentials, target midpoints and their changes require host formulas with original observation IDs, units and timestamps. Expected tightening and its later implementation must not receive duplicate credit for the same policy transition.

Low Japanese rates against higher foreign rates can be evidence of a funding-currency regime. A shift towards tighter Japanese policy, especially alongside a narrowing relative rate gap, can improve the monetary component before the overall level becomes strong. The other currency's policy, inflation, expected path, volatility, liquidity and risk conditions can alter this inference. A rate increase alone does not establish an increase in the overall score or a fall in USDJPY. Falling USDJPY means JPY appreciation relative to USD; this quote orientation must be explicit.

The owner's yen example is a mechanism to test, not a historical ranking to encode. No rule forces JPY below USD in every historical window. No score is fitted to the price chart it later claims to explain. In a 2025 speech, a BOJ deputy governor described the 2024 unwinding of yen-funded positions as one contributor to market fluctuations. BIS authors also documented deleveraging and macro-news interaction in that episode. These are attributed retrospective analyses, not proof of every yen movement or a measure of all carry positions. Sources:[BOJ speech](https://www.boj.or.jp/en/about/press/koen_2025/ko250305a.htm), [BIS Bulletin90](https://www.bis.org/publications/bulletin-90-market-turbulence-and-carry-trade-unwind-august-2024).

## Historical integrity

The implemented history reader returns original observation IDs/values, reference windows, source vintages, publication and local known times. It selects the latest version actually available at the read cutoff. Future-known/published/vintage rows and unfinished calendar periods are excluded. Native observation units are retained; a fallback to current series metadata is labelled. Requested windows start at the first calendar reference month and include completed reporting periods that overlap the window. Calendar ends used for filtering a legacy row with no native end are not presented as source-reported dates. Actual returned coverage is shown; no missing points are interpolated or silently truncated.

Much of the current archive was downloaded recently. Reading older reference periods today does not recreate the exact information set available to a trader years ago. Current vintage analysis, reconstructed estimates and true as-released replay must have separate labels. Backtests need contemporaneous vintages/expectations; downloading current history cannot satisfy that requirement.

## Review contract

Facts and host calculations remain distinct from interpretations. The analyst needs frozen historical evidence, relative comparison inputs and contrary cases. A separate verifier receives the same original inputs, checks every source-to-mechanism step and can reject the interpretation. Score-change explanations and FX-movement attribution are separate claim types. Neither may be generated from a single current observation.

For price attribution, require exact instrument orientation, archived prices and a stated window. Surprise/pricing claims require saved expectations from before the release. A carry-flow claim needs actual position/flow evidence or an explicit attributed proxy; cheap funding alone does not prove the use of funds. A post-event news story is not contemporaneous evidence. Explanations can report supported contributors and conditional mechanisms; they must retain conflicting evidence and the unexplained remainder. Percentage causal contributions need a separately validated identification method.

Before activation, evaluate typical, contrary, missing-data and revision/lookahead cases. Include an anticipated hike with no appreciation, simultaneous foreign tightening, an inflation-driven rate hike, risk-driven JPY demand, a stale carry proxy and a curve reconstructed with future data. Use reviewer-labelled cases and fixed holdouts; agreement between two models is not calibration. This local evaluation design follows [official OpenAI evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices); no hosted eval service or model request was used.

## Implemented versus pending

Implemented:read-only12/24/36-month diagnostic API; profile viewer removed at owner request; original time/value/unit lineage, cutoff guards and a `history-context-gap` that prevents latest-only ranking packets from passing readiness. Configuration records this clarified product contract. Existing rubric versions, published/pinned history and budget remain unchanged.

Pending:bind histories and typed comparisons into bounded frozen assessment inputs; validate temporal feature/normalisation contracts; introduce a versioned dynamic scoring method; retain/query published score trajectories and exact changes; build reviewed FX-price attribution. New v2 prompt drafts are deliberately inactive until these inputs/schemas/host checks exist. The current v1 agent workflow remains blocked. The dynamic score and FX explanation are not delivered by merely exposing history.

## Pair validation and numeric pilot · 2026-10-16

Owner requested a backtest of cross-currency bias, including AUD/NZD, and current numbers. Published seven **monetary-only** scores using fixed rate-level/change rules, shared observations and separate analyst/verifier prompts. Full fundamental scores remain withheld. Expectations, inflation, activity, external accounts and risk are excluded from this pilot.

The three-year,21-pair exploratory test found no stable predictive edge. It uses current-vintage histories and monthly decisions; it is not a point-in-time or daily-entry validation. [Results and limits](fundamental-pair-backtest-2026-10-16.md). No forced JPY ranking or guaranteed FX response.

## Owner purpose refinement · 2026-10-16

The target is broad HTF currency support and the general macro picture, not daily analysis. Keep overall support, its direction of change, structural resilience and evidence confidence distinct. The present nominal-policy pilot does not fulfil that broader scope. Proposed1/3/6-month validation and additional factors are documented in the [method audit](fundamental-ranking-method.md#htf-purpose-and-method-audit--2026-10-16); they are not implemented scoring changes.
