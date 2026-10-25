# Daily retained-first acceptance — 2026-10-25

The interrupted retained-first delivery is accepted locally on the final source, within the isolated scope below. This does not close all Daily performance work or accept operational3000. Source remains uncommitted/unpublished. The accepted Journal stage remains closed; no feature, redesign or translation workflow was started.

## Final source and correction

The eight Daily files from the [original WIP manifest](final-readiness-evidence-2026-10-24/daily-wip-2026-10-25/manifest.json) are preserved. This continuation changed only `lib/fx-tracker/daily-read.server.ts` and `tests/fx-tracker/daily-retained.test.mjs`: an authoritative source-probe failure with an unexpired memory entry previously rejected the page read, hiding available historical cards. It now falls through to explicitly historical/unvalidated display. Strict API reads still reject the failed source probe; no producer bypasses it, and the original snapshot is not mutated or relabelled fresh. Added a regression for that failure.

The final runtime copy matches checkout bytes across367 files in app/components/lib/scripts/data/content; all eight Daily file hashes, complete source copies and the six tracked-file patch are in the [final manifest](final-readiness-evidence-2026-10-24/daily-acceptance-2026-10-25/manifest.json). There is no source profiling or browser timing instrumentation in the final runtime. Test-only preloads verify every SQL connection and count actual worker messages/completions.

## Final real-expiry acceptance

Two fresh owned source copies/builds used ordinary production paths on3143/3145 and the existing protected representative schema `market_http_ca86dbc0bedc461bb50a4f5e3eacda56` in research_test/55432. No private data was copied. Instance identity was checked against `f33d27bf-c343-4a6e-aca6-b52c0bdf29d3`;341138 observations,888 input revisions and92308 interval revisions remain. Acquisition, AI, writes to Positions and demand warming were disabled. OS network rules denied outbound access except the named test ports; Brain/provider-state access and working5432/3000 were denied. No working HTTP request was made.

Strict snapshots were seeded sequentially, then allowed to pass the actual60s deadline. No cache clear, clock override or concurrent CPU benchmark was used. The final pair was measured at00:46 Warsaw on October25:

| Ordinary production HTTP result | Before | Final after |
| --- | ---: | ---: |
| First response bytes containing24 market cards after TTL | 4014ms | 51ms |
| Subsequent page hit with24 cards | 31ms | 31ms |
| Actual worker completion after TTL | 3890ms | 4077ms |

The after page returned `rebuilding`, preserving the exact seed `observedAt`. Four concurrent strict API requests then waited about4117ms for one successful calculation, all receiving the same newer `observedAt`; the worker message log records exactly one producer, using the same loaded thread as the seed. The next page returned `ready` and the next strict API returned a true cache hit. An unchanged context ID is valid here: the saved source fingerprint did not change, while the new snapshot clock did. [Exact expiry results](final-readiness-evidence-2026-10-24/daily-acceptance-2026-10-25/expiry-final.json).

These are single paired HTTP observations on the protected representative copy, not browser paint/latency distributions or working3000 measurements. The previously recorded4772→416ms useful-browser-content result and376ms browser hits remain historical evidence from the preceding source; they were not rerun or reclassified as this final expiry result. Dev compilation and production build are separate from these already-built production requests. No final amended-source cold-browser/dev timing is claimed. The saved-response path avoids blocking first content; it does not remove the remaining roughly3.3–4.3s reconstruction, chiefly Price Location/POI/session work.

## Verification and limits

- Required `tsc --noEmit --incremental false` passed. Scoped ESLint passed.
- The two required cache/retained test files passed14 tests. The broader recorded regression command passed71 tests including those14, covering Daily DTOs, HTF validity/deadlines, source gaps, price-location lifecycle/session rules and retained Journal contracts. The earlier76-contract run is retained separately; do not add these overlapping counts.
- `node scripts/test-db.mjs run node tests/fx-tracker/daily-read.integration.mjs` passed on the final source: real retained SQL ID/time, no extra publication while its controlled producer is pending, page/API sharing, source/withdrawal invalidation, strict source failure, worker reuse/replacement/exit recovery. Fixture-clock reconstruction29ms is not representative market-data latency.
- Final before/after context payload, manifest and strict pair research matched exactly in one fixed-as-of repeatable-read READ ONLY transaction on the representative schema, including14 research pairs. No trading math, source/trading rules, migration or new cache/scheduler was introduced.
- Automated failure contracts cover calculation rejection without stale strict success/retry, failed source probes with retained display, source changes/proof/TTL boundaries, no saved context, and concurrent source probes/page/API producers. Final browser verification covered successful completion to24 ready cards, no alerts and no horizontal overflow. Browser fault injection was not rerun.
- No full historical gate/CI, Safari/Firefox, physical-device, overnight operational process or global unchanged-working-DB claim. NZD/USD remains unconfirmed. Public Journal output remains manual R; private USD/account data and original history are unchanged.

Both final builds passed. The baseline's first build attempt encountered a type error because the new unused after-only helper had been copied alongside the older reader signature; excluding that helper from the baseline copy's typecheck resolved it. Checkout/build-after configuration was not changed. Initial sandbox-local SQL access was unavailable; the authorized test runner was rerun with access only through its existing identity guards and the additional offline OS profile.

Only owned previews3143/3145 were stopped after verification. Their data/schemas, source copies and earlier evidence remain. Working3000 PID71811 and preexisting3134 PID34571 were preserved; no working cache clearing/restart, provider/AI/Brain/config/schedule/credential/migration/commit/push occurred. `.env.local.example` changes and five starter SVG deletions remain local. Git publication blockers are unchanged.

No new stage begins automatically. Any further work on reconstruction cost or operational acceptance needs a separately bounded instruction; publication must wait for the existing SSH/credential-history blockers to be resolved.
