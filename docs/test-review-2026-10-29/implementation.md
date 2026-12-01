# Test simplification — first implementation slice, 2026-10-29

**Later completion checkpoint:** the approval blocker below is resolved; final14 API +3 HTTP tests pass, and the old monolith/AST checks have been replaced. See [Journal completion](journal-completion.md) for current results, limits and contract accounting. The rest of this file preserves the earlier implementation checkpoint.

The owner authorised the staged sequence in [implementation-steps.md](implementation-steps.md). This checkpoint is partial implementation, not completion of the251 reviewed rewrite groups.

## Changes

- `tests/_support/current-schema.mjs`: one guarded initializer, unchanged bootstrap through066 followed by all later migration files, seed and the real catalog deployer. Each suite receives a new schema on the explicitly verified test55432 instance. Existing occupied schemas are refused; operational5432 and existing public test tables are not upgraded. No production migration/baseline was edited.
- `scripts/check-db-init.mjs` reuses this initializer. Do not run bootstrap on an already occupied test database; use the per-suite helper.
- `tests/journal/api.integration.mjs`:11 independent scenarios invoke the existing route exports with standard Web Requests, real login/session cookies and real PostgreSQL. No repository/SQL mocks, copied application or HTML assertions. External fetch is denied, deploy disabled and English source fixtures avoid background AI translation. Fixture inserts supply known-time Daily evidence to the actual Journal store. Source text/spacing assertions protect persisted author input, not page wording.
- `scripts/check-tests.mjs`: separate `check:unit`, `check:db` and explicit `check:legacy-db`; the main checker delegates to this runner. Unit files are discovered, including public/prototype and Python parsers. The external legacy SOURCE suite still requires a separately supplied directory. DB skips and legacy migration limits are printed, including by the final normal-gate message.
- DB-safety tests discover actual DB-capable test entrypoints instead of a second manual JSON list. Invalid-target cases now change one field of a valid configuration so unrelated errors cannot hide a broken hostname/role/port guard. Early rejection is verified by executing real child processes.

The23 old Node DB gate entries and Python suites with optional DB cases remain available in the legacy command; they are no longer described as current backend acceptance. Several newer workflow integrations also remain outside the migrated gate. This is a visible migration gap, not proof those suites are unnecessary. No new test framework or dependencies.

## New Journal scenario ratings

File for every row: `tests/journal/api.integration.mjs`. Utility and maintenance cost are each1–10. These are intended ratings; final added assertions still require the blocked rerun.

| Scenario | Protected result | Utility | Cost | Remaining limitation |
| --- | --- | --- | --- | --- |
| current migrations enforce journal links and immutable revisions | Real FK, instrument consistency, immutable history, occupied-schema refusal | 9 | 3 | Final refusal addition not rerun |
| guest, foreign origin and revoked sessions cannot write | Access denied by current handlers/session storage | 10 | 3 | Next routing and `next/headers` session GET remain separate |
| create persists exact authored content; replay has one saved effect | Lossless persistence, concurrent replay, conflicting command rejection | 10 | 3 | No arbitrary UUID/copy/layout assertion |
| parallel edits admit one version and a stale edit leaves the saved result intact | One concurrent winner, no stale overwrite | 10 | 3 | Outcome compared with the actual winner |
| continuation preserves one idea and GET never carries it into a future month | Explicit membership, no duplicated identity/automatic carry | 9 | 2 | Legacy/archive cases still need accounting |
| entries retain original risk/parameters and pin only Daily evidence known at entry time | Original risk and evidence survive followups; later evidence excluded | 10 | 4 | Uses saved evidence fixtures, not a Refresh run |
| failed image upload rolls back all records; linked bytes persist and private images stay private | Atomic rollback, exact bytes, ownership/privacy, hash-bound consent | 10 | 4 | Final consent/hash additions not rerun |
| public projections exclude nested private fields and private instruments | No private financial fields/canary or hidden instrument in public results | 10 | 3 | Actual Journal projections; static export remains separate |
| manual translation becomes stale after source edit without changing the original or its history | Source/history survive translation and stale update is refused | 9 | 3 | No AI translation transport exercised |
| monthly summary persists independently and rejects a stale concurrent version | Stored summary, stale-version rejection, independent idea content | 9 | 2 | Browser UI excluded |
| GET is read-only and a fresh connection reads the same persisted record | No tracked generation/spend/history writes; persistence across clients | 9 | 3 | Selected relevant tables; not a digest of the entire DB |

## Verification

- Initial fresh-schema smoke:106 foreign keys,42 user triggers,31 instruments, no preexisting Journal rows. All11 initial Journal scenarios passed. Only new isolated schemas were created; retained schemas were not dropped.
- Final offline runner:650 Node pass/0 failures across79 files;233 Python pass/37 DB skips across31 files. Scoped ESLint passed. No claim of DB acceptance from these counts.
- Negative environment/entrypoint checks:67 pass. Real test bodies reject operational fallback before a database connection. A temporary-only mutation deleting the hostname guard is caught:17 pass/1 failure, specifically `rejects one unsafe database field: host`. Production source was not mutated.
- Final DB runner and final image-consent/occupied-schema/catalog-guard changes are **unverified**. Automatic approval review timed out on the first attempt and failed on the permitted retry because its model was at capacity; neither command executed. No bypass or operational fallback was attempted.
- No full lint/type/build gate, Next network/routing acceptance or Journal constraint mutation probe was run in this slice. The existing Journal HTTP monolith and legacy integrations were not deleted under an unproven coverage claim.

Local verification logs are under `/tmp/research-test-contracts-2026-10-29/`; the original audit CSV and cleanup evidence remain historical records. No product code, operational database, provider/AI calls, scheduler, publication, commit or push changed in this slice. Earlier deletion cleanup remains intact.
