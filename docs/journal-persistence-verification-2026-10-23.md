# Journal persistence — verified checkpoint, 2026-10-23

Historical first-slice acceptance. **Working067 was subsequently approved/applied on2026-10-24**: [activation and current status](journal-activation-2026-10-24.md). Pending-working statements below describe the earlier checkpoint.

Production source is implemented and locally verified. **Working migration067 has not been applied.** The user-approved first slice is closed at the separate working-DB approval boundary. No new general refactor or product stage starts automatically.

## Delivered

`/journal` keeps the prototype input flow and design. Pair/month journals reference canonical Positions ideas; several private prop/personal USD-risk entries, dated follow-ups/closes/stops/targets, exact-target images, manual source/translation revisions and retained Daily links persist in PostgreSQL. Continuation preserves the same idea/entry IDs across months. Other FX catalog pairs and months use the same contract. No old Positions/attachments are imported or published.

Initial planned risk remains1R after stop moves. Per-close R contributions are explicitly recorded relative to that initial base; missing data stays unavailable. No inferred money, balance/fill/lot/unit engine, percent prop-risk or winrate/max-RR. Entry parameters stay historical; later changes are dated events.

Owner-only authenticated, same-origin commands and uploads use the existing Positions session/write switch. Public DTOs recursively allowlist fields, including historical source/translation revisions. Account type, USD and unknown financial keys are absent from guest API/HTML/RSC/export-query output; file policy prevents private/legacy/orphan attachment bypass and uses generic guest filenames. Free text and image pixels remain the author's disclosure responsibility.

Private aggregates also never enter **owner SSR HTML/RSC**. Owner data loads after hydration through the no-store authenticated API; a small loading/retry state precedes it. Installed Next16.3.4 overrides development HTML cache headers, so correctness does not depend on a custom HTML header that dev will erase. API responses retain `private, no-store` and `Vary: Cookie`.

## Actual verification

| Check | Result / scope |
|---|---|
| Node contracts |532 passed,0 failed/skipped; Tracker/calendar/market/Positions/tooling/journal plus prototype adapter, with external network/Brain/working DB OS-denied. |
| TypeScript / ESLint / diff | Repository TypeScript, root ESLint and diff checks passed. |
| Migration / HTTP / restart | Real Next routes and constrained PostgreSQL test-role; all lifecycle/privacy assertions passed. Includes owner HTML loading shell with no financial/private canaries. |
| Save → reload → edit → reopen | Exact original text/images and source history retained; real browser flow repeated after owner bootstrap change. |
| Images after app restart | Exact bytes and links survive a stopped/restarted Next process. Several idea/entry/follow-up targets, broken-upload atomic rollback, cross-idea/orphan/private/legacy/optimizer denial tested. Two actual UI uploads were also exercised. |
| Multiple accounts / closes | Prop and personal under one idea, private USD, standard versus explicit custom Flag; per-entry40%/60% close, fixed original stop/R base, known0.8R and unavailable aggregate with unknown contribution. |
| Month / pairs | Same idea/entry IDs in October/November; GBP/USD and other month creation/reload. No copied entries. |
| RU/EN | Manual idea/pattern/follow-up translations, missing/stale/Show original, source revision binding, no-op versus actual edit, source and translation history, mixed/long text, numbers and terms. No translation service. |
| Concurrency / failures | Owner origin/auth/size/unit validation; request-key parallel replay has one effect; stale version409; retained form/text/images and explicit retry/reconciliation. |
| Daily | Only archived snapshots known/published by entry time; missing stays missing; immutable link and no new context/refresh job. |
| Legacy Positions | Legacy sentinel aggregate/revisions/bytes unchanged throughout journal tests; existing Positions integration passed separately in retained schema `positions_accept_46668e16bb5f498288d2a08782410ac2` (CRUD/auth/context/process/attachments/version/idempotency). |
| Production build | Passed in fresh copied source without DB/env/secrets, with local font fixture and OS denial of outbound network/Brain. This does not verify live Google Fonts or a deployed server. |
| Browser | Real owner login, server ack, reload/reopen, translations,409 draft preservation, continuation, both accounts, clean cancel/reload and internal Stay/Leave without duplicate prompt; mobile390 page /347 dialog, no horizontal overflow. Final owner-bootstrap/public pass:0 console warnings/errors. |

Recorded commands:

```sh
node node_modules/typescript/bin/tsc --noEmit --incremental false
node node_modules/eslint/bin/eslint.js
/usr/bin/sandbox-exec -f /tmp/research-journal-production-2026-10-23/offline.sb node --test tests/{fx-tracker,calendar,market,positions,tooling,journal}/*.test.mjs app/prototype/notebook/journal-model.test.mjs
/usr/bin/sandbox-exec -f /tmp/research-journal-production-2026-10-23/offline.sb node scripts/test-db.mjs run node tests/journal/persistence-http.mjs --serve
node /tmp/research-journal-production-2026-10-23/build.mjs
git diff --check
```

The dedicated approved instance is `research_test` at loopback55432, role `research_test_runner`; the protected server instance marker and actual schema/search_path are checked on every preview connection. OS sandbox permits only test55432/owned3134; operational5432/3000, Brain, real provider state and external network are denied. Tests clone definitions/catalog into fresh retained fixture schemas, never rerun the migration baseline. The historical full Python/SQL/DB/CI gate was not rerun; CI has not run.

Issues found and corrected during acceptance: JSONB key ordering caused false no-op revisions (semantic comparison fixed); generic test-loader regex mistook SQL quoted text for imports (AST import rewrite shared and tested); a test canary had incoherent duplicate history revisions (fixture corrected); a copied dev server had transient HMR hydration warnings (clean restart verified); private SSR/header reliance was removed as described above. Rejected/failed runs were not reported as passes. A nested sandbox invocation initially failed before running tests; approved execution then applied the intended restrictive OS profile. No test schema/evidence was deleted.

## Limits and preservation

- Browser standard `beforeunload` is dirty-only and browser-controlled. Internal Stay/Leave and clean reload passed. Native unload/tab-close buttons are not exposed by IAB automation and remain a short manual acceptance boundary; custom native text or guaranteed OS/mobile unload is not promised. Unsaved drafts do not survive process/tab loss. No screenshot localStorage.
- 409 conflict resolution is manual; there is no automatic merge. Failed saves retain input. A server-acknowledged form becomes clean; another dirty draft still keeps protection active.
- Images: PNG/JPEG/WebP only,12 per command,8MB each/24MB total. Image metadata/pixels are not automatically redacted.
- Nested entry/event identities live inside the versioned Positions aggregate and command validation, not separate fill tables/SQL foreign keys. This matches the approved minimal model.
- No working SQL was issued by these tests; the working instance/volume and the user's preview3000 were not restarted or used for fixtures. Existing background news activity prevents any global unchanged-working-DB claim. Existing Positions preservation is verified in fixture regression; no working-row mutation is claimed/performed.
- Brain, providers/AI, real keys/quota/env/schedules and existing datasets/backups were untouched. No dependencies installed, commits, pushes, Git index/HEAD changes, reset/stash/clean, file deletion/moves, old-schema deletion or baseline changes.
- The initial929 source files are fingerprinted; every changed existing file has an exact initial before-image. All other initial source files retain their hash. Complete file purposes/hashes and before-images: [manifest](journal-persistence-evidence-2026-10-23/manifest.json).

## Exact working migration and remaining approval

[067_journal.sql](../database/migrations/067_journal.sql): one additive transaction; four new tables (`journal_months`, `journal_memberships`, `journal_image_links`, `journal_entry_contexts`), two explicit indexes, three functions/four triggers. The only trigger attached to an existing table protects **journal-kind** `position_revisions` from update/delete. No old rows/columns are rewritten, imported or deleted; no migration baseline change.

Ready for separate approval to apply **only067** to the working DB after a verified backup, schema/role/partial-object check and old Positions/history/attachment fingerprints. Do not import fixtures or run bootstrap. A narrow post-apply owner/read/privacy check belongs to that final step. Nothing has been applied automatically.

Rollback: failed migration rolls back its transaction. For deployed code, stop writes using existing `POSITIONS_WRITES_ENABLED=0` (also pauses old Positions writes), retain all new tables/rows/bytes/backups and journal-kind guards in legacy readers/session/file routes. **Never run an unpatched old Positions reader against a DB containing journal aggregates**: it has no financial-field projection. Do not drop/reverse-migrate or restore an old DB over newer records. Source before-images require a current after-hash check before any restoration. Detailed contract: [updated existing plan](journal-persistence-plan-2026-10-23.md).

## Review artifacts

Final owned preview: [test journal](http://127.0.0.1:3134/journal?instrument=eur-usd&month=2026-10). Fixture-only, not the user's working preview. Runner PID34509, detached Next PID34570; work `/var/folders/cj/1p286cr1345806dsxcgdgcx40000gn/T/research-journal-http-YwFSzU`, schema `market_http_fe9c05ed7c844989aed181a725e5d3fc`. It is deliberately retained for review without a service/schedule. To stop only this preview, verify that runner PID still belongs to `tests/journal/persistence-http.mjs`, then send it SIGTERM; its finally handler stops only its owned server group and retains fixture schemas. Never use a broad process kill.

Build copy: `/tmp/research-journal-build-HWmFMU`. Browser screenshots and JSON distinguish earlier full form acceptance from the final clean owner-bootstrap pass. Synthetic USD/canary strings in internal evidence are test fixtures, not real account data. [Evidence](journal-persistence-evidence-2026-10-23/manifest.json).

![Public entry: R without account or USD](journal-persistence-evidence-2026-10-23/public-r.png)
