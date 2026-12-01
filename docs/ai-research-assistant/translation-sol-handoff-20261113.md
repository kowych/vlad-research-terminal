# Daily RU failures and Sol migration handoff — 13 November 2026

## Confirmed latest working analysis

Read-only operationalDB (`default_transaction_read_only=on`): latest completedrun **31542ff6-e61b-4feb-9181-21e334911e3f**, finished **13:12:50 Europe/Warsaw**,17cards, **$0.014891**, only7effectiveRU. Ten entries have languageIssues. This is later than the separate frozencontrol7ee6b6af (14/17RU, $0.014888); control did not replace working review.

Raw stages/response saved locally: [evidence](../../backups/daily-ai-sol-translation-diagnosis-20261113/saved-evidence.json), [exact EN/RU literal differences](../../backups/daily-ai-sol-translation-diagnosis-20261113/literal-diffs.json). No Refresh/newAI/provider call, operationalwrite or runtimechange during diagnosis.

## Why a card loses its translation

`textPredicates` compares per-field SORTED MULTISETS of regex-extracted literals, including H4/D1, pair names and numbers. It also checks RU prose/array lengths. `acceptDailyAiResult` removes the ENTIRE `ru` object if any field fails, then `displayDailyEntry` returns null when any remaining check fails. A bad optional scenarioNote therefore hides an otherwise translated thesis/reasons.

False positive: USD/CAD contradiction EN usesD1once, RU repeatsD1twice to clarify both resistance and structure; multiset mismatch rejects wholecard. NZD/USD risk usesEN `NZD/USD` but RU spells separateNZDandUSD — a potentially harmless phrasing difference requiring source-context review, not proof of changed pair.

Real omissions and semantic divergence coexist: many scenarioNotes omitH4/D1; XAU EN permits limitedH4description with no scenario, RU says direction cannot be justified withoutD1. BTC loses limited-history caveat and adds no-observed-retest claim; ETH replaces future-wait/history/USD limitations with a different past-state explanation. Do not simply suppress all literal checks or normalize away timeframe differences. Regex equality cannot prove translation fidelity.

Earliercontrol has actual missing content too: NZD/USD andUSD/CAD have2ENPOIexplanations but1RU; EUR/USD omitsH4. Its original1-to-1 constraints validly identify missing text, while whole-card suppression is excessive. Prior old7dbd restoration still has English in allRUfields; it cannot be recovered by declaring that English is Russian.

## Repair direction

- Validate/show translated fields separately; a bad optional block must not hide correct thesis/reasons. Render a precise localized unavailable notice only for rejected field. Preserve original/source-hash-bound evidence; append-only recovery of demonstrably valid saved fields, no invented missing translation.
- Treat repeated identical timeframe mentions as repeat wording, not automatically a changed fact; preserve numbers/signs/units/timeframe/identity associations. Do not mistake set equality for semantic proof. Use per-zone association for bilingualPOI to avoid positional loss.
- Render numeric zone metadata/typed cancellation and observed zone state from application data once. Do not ask model to independently regenerate contradictory factual/prose versions. Keep any broader hypothesis reconsideration explicitly distinct from scenario cancellation.
- Scope allowed zone IDs by instrument. Check real retest/structure/kind/phase errors against immutable snapshot; don't semantically auto-rewrite paidmodelprose.

## Migration findings and authorized direction

Owner requestsSol now. Target previously discussed **gpt-6.1-sol / medium / Standard** forDailyonly, not a general replacement of allAIfeatures. Official model page confirmsmedium, Responses, structuredoutputs,128Kmaxoutput; current prices2input/10output/.1cached/2.5cachewrite USDper1M atshortStandard. Same74864in/14802out would be$0.297748 uncached/no-writepremium or about$0.335180 ifallinputwrittenat30mrate; actualmedium tokenusage may differ.

Currentsharedtransport `ai-context-pilot-model.server.ts` hardcodes Luna-only acceptance and .1/.5microusd cost/reserve. Cache read/write categories are ignored. Must migrate request/acceptedresponse/model-awareprice/reserve/settlement/timeout together, preserving Luna callers. Currentstanding aggregateUTCbudget$0.25 would block this workload, especially conservative reservation; do not silently underreserve or fabricateavailability. Ownerpreviouslyexplicitlyrejectedharddollarcaps andauthorizeshighercost; proposedbuildertask applies that to manualDaily only whilepreservingledger/unknownholds/otherfeaturepolicies. No budgetactivation ormodelchange executed bycenter.

Sources checked13November: https://developers.openai.com/api/docs/models/gpt-6.1-sol and https://developers.openai.com/api/docs/pricing .
