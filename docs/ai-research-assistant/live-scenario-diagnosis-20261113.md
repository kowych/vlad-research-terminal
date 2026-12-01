# Daily AI: GBP missing, no scenarios, RU absent — 13 November 2026

## Confirmed current saved run

Read-only operational PostgreSQL (`muklanovich_research`, port5432, `default_transaction_read_only=on`). Latest saved terminal reviewed: **7dbd756e-f9cf-4327-8d64-50a31c528571**, started12:02:35 / finished12:04:16 Europe/Warsaw, **partial16/17**, **$0.013859**, highlightsAUD/USD andBTC/USD. This is a NEW bilingual/scenario-format analysis, not the translated morning legacy result. Saved request usesLuna/low,32000output and `languages:[en,ru]`; provider instructions exactly match saved sent instructions. No truncation indicated by this replay; output12724tokens.

Evidence: [summary](../../backups/daily-ai-live-scenario-diagnosis-20261113/summary.json), [raw saved stages and response](../../backups/daily-ai-live-scenario-diagnosis-20261113/saved-evidence.json), [offline production-module replay](../../backups/daily-ai-live-scenario-diagnosis-20261113/offline-replay.json).

## 1. GBP/USD rejected because of a redundant citation dependency

Raw response contains a down/interesting GBP card and a reaction scenario at **H4 resistance1.32357–1.32455** (`zone-1e0989df2df430f433633cde`), cancellationclosedH4abovehigh. Snapshot contains that exact zone, with current source `fact-25d360ec4b1c3a308e5219e8`. Model selected the valid zone ID inPOI/scenario but omitted the zone factID from its8current citations (limit10).

`dailyAiCardIssues` marks `missing-zone-fact-reference` and removes the ENTIRE card before optional scenario isolation. Scenario validation independently also requires the repeated factID. This is not a missing candle, missing range or unsupported direction diagnosis.

Offline replay using the deployed runtime modules reproduces16cards/0scenarios. **Diagnostic clone only**, appending the exact already-bound zone factID, passes all card checks and retains17cards/oneGBPscenario, no scenarioIssues. Saved original/DB unchanged. This experiment is not a correction grant or permission for fuzzy ID repair. The local state observation is awaiting-return, not an entry.

## 2. Remaining16scenarios were null in model output

Snapshot has32host zone candidates. Raw model response contains exactly one nonnull scenario(GBP) and16nulls; application did not erase16valid scenarios. Original acceptance yields0scenarioIssues because GBP is rejected earlier.

ForAUD/USD the model explicitly refuses because H4 area is already `broken-awaiting-retest`, to avoid calling it a new event. ForBTC/USD it cites no fresh interaction and limited history. These are insufficient reasons to rule out a CONDITIONAL waiting scenario: pending retest is not a claim of observed retest. AUD has resistance0.67985–0.68104;BTC has71255.02–71710.05. This does not prove those are desirable trades; other evidence may still justify abstention. The observed response confuses an observation plan with a confirmed setup.

Prompt already describes waiting and manualH1, but nullable schema admits generic abstention and mock acceptance did not demonstrate real model adherence. Increasing complexity or forcing17scenarios is not justified. Correct the distinction explicitly and assess real saved output, not only renderer fixtures.

## 3. Russian generation failed in the same new response

All17raw `ru.thesis` fields contain English prose, with no Cyrillic. This is visible in raw response, not an inferred frontend bug. Among16accepted cards all16fail language validation; `ru` is removed and renderer correctly reports unavailable translation rather than presenting English as Russian. GBP translation is also English but its language stage is not reached after card rejection.

Some RU fields also paraphrase numeric/terminological tokens, causing additional literal-check failures. The saved morning translation remains separate and does not supply a translation for a different newrun. The request did explicitly instruct EN/RU; presence of the schema did not guarantee actual Russian. Do not weaken language validation to accept English or reuse another run's translation.

## Narrow repair recommendation — not implemented

1. Make source citations for selected known zones application-owned: resolve exact same-instrument/currentsnapshot zone→fact binding rather than demanding the model repeat an ID already determined by that binding. Preserve original response and track any derived citation separately. Unknown/foreign/stalezone/currentfact checks remain strict; do not append by guessed IDs or discard evidence to meet a cap. Isolate optional POI/scenario errors instead of hiding otherwise verified current conclusions.
2. Keep one primary conditional scenario or a specific evidence-based abstention. Explicitly distinguish waiting for future interaction from an observed entry. Missing fresh retest alone must not veto a waiting-retest scenario. Add concise positive reaction and pending-retest examples to instruction; do not force quotas or trade directions.
3. Require actual Russian prose inRU fields, faithful translation of shared decisions and literals. Preserve zero calls on reads/toggles. Do not silently auto-retry, launch translation repairs, hide failure or claim bilingual completion from the envelope alone.
4. Regress against this ACTUAL raw response: GBP boundcitations/unknownzone guards; pendingretetst supported versus genuine abstention; EN masquerading asRU rejected; validRU preserved; request/schema roundtrip and oldrecords supported. Fake generated responses only prove plumbing, not analytical adherence.

No application/runtime/config/model/DB changes, no Refresh, external collection or paidAI calls were performed. Only read-only queries, offline replay and new local diagnosis artifacts/docs. Runtime build stated by builder was not independently read from the running process in this investigation; replay modules came from its recorded runtime.
