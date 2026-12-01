# Daily AI: deduplication and request guard

2026-11-15. Builder contract prepared after owner instruction to remove repetitions and resolve the guard. No production implementation, deployment, DB writes or AI calls by the coordinating assistant.

## Baseline and measured design

Continue the isolated Fib/FVG candidate `1yIAgAkTX4j6uC7aWd5XQ`, `backups/daily-ai-fib-fvg-20261114/runtime`. Working runtime remains a separate scope; inspect the latest checkpoint before preparing a candidate.

Pure offline prototype on the exact candidate request:

| Frozen input | Existing full body | Prototype full body | Saved bytes |
| --- | ---: | ---: | ---: |
| Expanded snapshot + real previous day | 311556 | 298912 | 12644 |
| Expanded snapshot + new price-context prior | 366707 | 348686 | 18021 |

Prototype retained all17 cards and reconstructed the ORIGINAL projected input by deep equality. It did not edit application code. It is not a model-quality or tokenizer result; final reference explanations may add a small instruction overhead. Evidence: `backups/daily-ai-wire-design-20261115/lossless-prototype-sizing.json`.

The measured saving is about5% of the larger serialized body, not a claim of5% fewer tokens or5% lower total cost. Most of the growth is meaningful new current/prior context. Do not force everything below the old262144 guard by discarding facts.

## Allowed projection changes

Keep full native snapshot, prior, raw evidence, provenance and historical records unchanged. Modify only the model projection and the small instructions explaining its normal JSON references.

Proven exact repetitions in the prototype:

1. `snapshot.omissions.calendar` is identical to `snapshot.events.coverage`: keep the latter and a clear `coverageRef` at the former when FULL equality holds.
2. Prior facts repeatedly carry static metadata. A type-scoped `previous.factDefaults` may hold exact shared values for a small whitelist: publisher, url, status, acquisition, rights. Keep factID/type/data and explicit overrides. Absent and null remain distinct. Every inherited value must reconstruct exactly.
3. Repeated complete `referencePeriod` objects may be stored once in `previous.referencePeriods`, referenced by `referencePeriodRef`. Keep all window dates/counts/knowledge cutoffs intact. Current/prior namespaces remain distinct. Do not infer equality from a zoneID or rounded price.
4. Shared OIS calculation definitions may be factored only for exact identical methods. The prototype found no universal identical method across its full current set, so DID NOT apply this optimization. No blanket merging of different methods.

Use readable domain-specific field names and local references. No generic object codec, positional arrays, abbreviated keys, base64/gzip, arbitrary-path execution or external references. A resolver for round-trip assertions may be test-only. Reject dangling/ambiguous references before payment. Do not merge relative-rate calculations of different pairs merely because values happen to coincide.

Unique macro/news/events, units, signs, periods, dates, missing-data statuses, conflicts, original source associations, price context, Fibonacci/FVG and prior hypotheses must survive. Existing omission of raw calculation evidence from the model view remains explicitly documented; it stays fully saved outside the model payload. No new question-based selection, summary replacement or silent truncation.

## Daily-only guard

- Set the full serialized UTF-8 request guard for the approved Daily Sol path to **524288 bytes (512KiB)**.
- Keep the private pilot/translation/other assistant request guard at262144. Do not change all requests through one global constant.
- One trusted feature/model limit policy must be used by request preparation, service preflight and shared transport. The transport computes the real byte count, including schema/tools/parameters, and must not trust a caller-supplied `context.limit` to grant a larger allowance.
- Keep the response byte guard524288, max_output_tokens32000, one call, Sol medium/Standard,600s and no retry behavior unchanged.
- At524288 the request may pass; at524289 reject BEFORE reserve/beforeSend/send. The byte guard is a transport bound, not a token count or dollar cap. No automatic guard growth when a future input exceeds it.

## Model accounting and context safety

Current `assistant-pricing.ts` assumes Standard SHORT-context Sol rates. A larger byte guard removes the earlier short-context conservative bound; update this assumption rather than underreserving.

Official model page checked2026-11-15: https://developers.openai.com/api/docs/models/gpt-6.1-sol . Sol has922000 maximum input tokens/1050000 context; for input above272000 tokens the FULL request uses2x input/cache rates and1.5x output rates. Standard short rates USD/1M: ordinary2, cachedread0.1, write30m2.5, write12h5, output10. Long:4/0.2/5/10/15 respectively. Recheck official documentation when implementing.

Settlement chooses the tariff using ACTUAL total input_tokens, including cached tokens, and uses disjoint ordinary/read/write buckets. Reasoning is included in output_tokens and not charged again. Test272000 versus272001. Preserve historical prices/ledger rows, and audit applied context band/rates in new invocation metadata.

Reservation remains a conservative upper estimate, not an asserted tokenizer measurement or actual charge. Review the existing wireBytes+8192 protocol allowance against the larger approved text-only request. If the upper input estimate can exceed272000, reserve using the long tariff and the highest applicable input bucket rate, plus full permitted output. Verify the estimate/input+output fit the model's limits; if not, block before sending. Do not use a guessed bytes/4 conversion as a protective bound.

Actual settlement still uses returned usage and its actual tariff; an actual short input must not be charged long merely because the reservation was conservative. Unknown usage/model/tier/unsupported pricing keeps existing hold/review behavior; no automatic retry or model fallback. No changes to other feature dollar policies or prior paid receipts.

## Checks, packaging and scope

1. Reconstruct complete pre-dedup projected input by deep equality for legacy/no-prior/real-prior/new-context-prior and differing-period fixtures. Check null/absent distinctions, exact identities, methods, dates, sign/unit orientation, current/prior separation and all17/source IDs. Different methods/periods must not be merged.
2. Measure exact final full body for all four receipt cases, max-supplied facts, Unicode/escaped strings and a fully populated prior. Store new evidence separately; never overwrite old sizing receipts.
3. Test feature-specific byte boundaries, service→transport consistency and pre-payment rejection; the private pilot cannot acquire the Daily allowance by forging context.limit.
4. Test short/long tariff boundary, cachedread/cachewrite disjointness, optional12h accounting if already supported, fractional-microusd rounding, conservative reservation versus actual settlement, unavailable usage and unknown holds. Existing Luna callers retain behavior.
5. Guarded55432 mock full flow for expanded17 snapshot+new prior: now reaches exactly one mocked send, saves/reads/reloads, preserves focus/RUEN/source bindings and repeats without another send. Missing support/confluence/untouched FVG/Fibonacci decisions remain unchanged by projection.
6. Run relevant scoped tests/lint/types and package the combined Fib/FVG+wire candidate. Separate the documented8baseline legacy failures from new regressions; do not rewrite tests just to hide them.
7. No new UI is needed. No real provider/API/Refresh/paid requests, operational writes, deployment, commit or push. Keep current runtime and all other WIP/Journal changes intact. Deliver a technically ready isolated candidate with exact delta, measured sizes, recovery and honest unverified live-quality status.
