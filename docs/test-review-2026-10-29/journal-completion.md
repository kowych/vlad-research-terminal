# Journal test migration completed — 2026-10-29

This completes steps1–3 of [implementation-steps.md](implementation-steps.md). The earlier approval-review blocker is resolved. Other backend domains still require their bounded migrations; this is not acceptance of the whole backend or completion of all251 historical rewrite groups.

## Final test structure

- `tests/journal/api.integration.mjs`:14 named scenarios, actual route handlers and current PostgreSQL. Each scenario creates its own records. The shared schema initializer applies the unchanged bootstrap through066, subsequent067/068 and real seed/catalog; no partial tables or SQL mocks.
- `tests/journal/persistence-http.mjs`: the old dependent221-line monolith is replaced with3 named HTTP scenarios. An owned temporary Next process serves only the actual selected routes/pages and their dependencies; the fixture supplies a minimal root layout. The existing preview preload verifies the actual SQL connection and denies external/operational sockets. No copied full app, background instrumentation, provider/AI/deployment call or page-copy/JSX/DOM assertion.
- `tests/journal/ui-contracts.test.mjs`: remaining2 AST checks removed. Actual canonical pattern persistence is checked through Journal commands; real login rejects GET/wrong-password and authenticates POST. These outcomes do not claim to test the browser's select or native form wiring. Cheap client/model units remain.
- `scripts/check-tests.mjs`: both Journal modules now belong to `check:db`; Journal is removed from the legacy list. The22 remaining old Node integrations and optional Python DB suites stay explicitly separate from current-schema acceptance. Other newer integrations also still require assessment/migration.

## Accounting for useful old contracts

| Old monolith concern | Final owner |
| --- | --- |
| Current constraints, immutable revisions/context, month identity | API: migrations/links scenario; dedicated FK fault probe |
| Guest/foreign origin/revocation, replay and version races | API: access, create/replay, concurrent edits; HTTP: Next cookie integration |
| Exact author input/images, atomic rollback, cross-record ownership | API: create and upload scenarios; HTTP: old file routes and orphan attachments |
| Initial USD risk, both account types, custom pattern, followup editing and explicit/unknown R | API: entry/context and pattern/note scenarios; retained arithmetic/model units |
| Known-time/missing Daily, no generation on reads | API: saved evidence and read-only GET; HTTP: activity counts across restart |
| Explicit repeatable continuation, future event refusal, month visibility, no automatic carry | API: continuation scenario, including before/after event acceptance and public month isolation |
| Analysis without trade, cancellation before entry | API: create/cancel scenario |
| Source edits, manual translations, stale refusal, translation history | API: translation scenario |
| Public nested allowlist, private ideas/instruments/summary | API: public projection and summary scenarios |
| Summary persistence, canonical version conflict, translation/history, clearing and input bound | API: summary scenario; HTTP: persistence across actual Next restart |
| Legacy records/files remain owner-readable, Journal cannot use legacy mutation/file paths | HTTP: archive/session and bypass scenarios; SQL comparison of retained fixture |
| Image optimization/download cannot expose private bytes | HTTP: private screenshot/download/optimizer scenario |
| Process restart retains session, records and bytes; all SQL uses guarded test instance | HTTP: restart scenario and actual server connection trace |

Removed old locale/instrument matrices, exact service-copy/HTML assertions, hardcoded preview port, full app clone, manual LIKE-table setup, historical migration recreation and fixed historical result-directory writes. No full-app HTML/RSC confidentiality acceptance or native-form/browser wiring acceptance is claimed by this focused HTTP fixture.

## Verification

- Final `node scripts/test-db.mjs run node scripts/check-tests.mjs db`: **17/17 pass** (14 API +3 HTTP), plus dedicated role/HBA/instance-isolation acceptance. Fresh current schemas, test55432 only. HTTP evidence: `/var/folders/cj/1p286cr1345806dsxcgdgcx40000gn/T/research-journal-http-jClKbc`.
- A temporary copy of the final API suite drops only `journal_entry_contexts_dashboard_id_fkey` in its own new schema. The migrations/link scenario then fails with **Missing expected rejection**, proving a broken reference can no longer pass. Product source and existing schemas are not mutated. The broken schema is retained as isolated fault evidence.
- Final unit runner: **648 Node pass** across78 files; **233 Python pass**,37 DB cases explicitly skipped across31 files. Two fewer Node cases than the previous650 are the retired AST checks. The67 DB-target/entrypoint safety cases are included in the Node count.
- Scoped ESLint:0 warnings/errors. TypeScript `--noEmit --incremental false`: pass. Whole-repository ESLint:0 errors/3 existing warnings outside this slice (`docs/journal-ui-integration-evidence-2026-10-24/restart-preview.mjs` and `tests/fx-tracker/manual-pipeline.integration.mjs`); strict `--max-warnings 0` therefore exits1. Those unrelated files were not changed.
- Source/migration hashes captured at start remain unchanged for Journal handlers/library and all migration files. No production build, deployment or whole-backend acceptance was performed. No commit/push, working5432 access, old schema deletion or provider/AI calls.

Task-only backups, run logs, FK mutation copy and source hashes: `/tmp/research-journal-cleanup-final-2026-10-29/`. The initial report's audit IDs/scores/source hashes remain historical. Resolved entries in this slice: T0203 (split/rewrite), T0204/T0208 (retire AST assertions in favour of the bounded API/HTTP outcomes, with browser-wiring limitation above); T0929 was previously rewritten and is now covered by the final unit run.

## Utility / maintenance ratings for added scenarios

The initial11 API scenarios retain their utility9–10/cost2–4 ratings from [implementation.md](implementation.md); their previously unverified additions now pass. New named cases:

| File | Scenario | Utility | Cost | Purpose / limit |
| --- | --- | --- | --- | --- |
| api.integration.mjs | pattern and note edits preserve recorded execution and previous author revisions | 9 | 3 | Real history/persistence and private second-account risk; no browser wiring claim |
| api.integration.mjs | invalid units, visibility and untargeted uploads leave the saved state unchanged | 9 | 2 | Invalid commands cannot partially write; bounded distinct inputs |
| api.integration.mjs | an analysis can be cancelled without creating an entry or an inferred R | 8 | 2 | Saved no-trade outcome, not a UI label |
| persistence-http.mjs | Next cookies protect the archive and legacy bytes; logout revokes access | 10 | 5 | Actual Next cookie context, real session storage, rejected GET/wrong password |
| persistence-http.mjs | legacy routes and the image optimizer cannot bypass Journal attachment ownership | 10 | 5 | Actual alternate access paths; no duplicated model matrix |
| persistence-http.mjs | a fresh Next process retains the saved record, summary, image bytes and owner session | 9 | 5 | Actual process boundary and exact persisted results; framework startup cost |

Next bounded group: Owner/Positions/session/files on the same current-schema helper. Preserve useful outcome units; replace partial-DDL and fake SQL tests only after their real entrypoint replacement passes.
