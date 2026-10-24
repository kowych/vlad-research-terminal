# Technical stage closure — 2026-10-22

Local bounded-worker/test-database work is complete. No live Twelve Data acceptance, actual permit, general budget activation, UI change, commit or push. No further refactor starts automatically. [Evidence and every changed file](../reports/technical-stage-closure-2026-10-22/manifest.json).

## Retained credential and activation

The owner explicitly keeps the existing server-side key. Removed the mandatory revocation assertion from both quota authorization and CLI/fixtures; no new acknowledgment flag replaces it. The actual key, environment files and quota ledger were not changed. `accountBudget` remains null, no actual acceptance permit exists, and all original three minute timestamps remain intact.

Known accepted limitation: old copied/open-page credentials can spend outside local controls. Research cannot establish factual account exclusivity or certify unused daily/minute allowance. No request to rotate/revoke the key is outstanding. Activation needs only a fresh non-secret balance/time and separate explicit permission for one EUR/USD D1/60-row attempt, ceiling1 credit, deadline≤5 minutes before UTC reset. Job binding, irreversible pre-HTTP claim, no retries and ordinary-job denial remain. [Exact operator actions/CLI](bounded-worker-test-db.md#owner-activation-actions).

## Preview identity and fixture HTTP

Working preview PID71811/port3000 runs from the Research root. A single inspected pure-read `/api/market/prices` GET returned200; `lsof` showed that PID connecting to localhost5432, while PostgreSQL reported its market-archive SELECT in `muklanovich_research`. No fixtures, test POSTs or configuration changes were sent there; identity inspection used read-only SQL and never printed credentials.

`tests/market/prices-http.mjs` now launches its own copied-source Next development preview on127.0.0.1:3117, with no env/private-state copy. It uses only `research_test` on55432 and a new UUID schema. The test-only preload verifies actual connection target, protected instance, constrained runner and exact schema before application SQL. Local font fixtures avoid even font acquisition. Collectors/keys/owner writes are disabled. Arbitrary `MARKET_TEST_ORIGIN`, including3000, is refused before HTTP.

Final acceptance ran under a tested macOS allowlist permitting only55432/3117. Independent probes confirm EPERM for5432,3000 and external TEST-NET connection; Brain and actual provider-state reads are denied. An initial wildcard-loopback profile did not enforce the intended port exclusions; the deny probe caught this. It was replaced by the exact allowlist and HTTP acceptance rerun successfully. Earlier fixture passes are not presented as proof of that OS port boundary.

HTTP passed:17 market fixtures plus synthetic DXY; Daily/archive quote/date/reference parity; four concurrent compact/no-store responses; Positions HTML and GB Macro; no additional context versions from quote consumers; all seven refresh POST scopes403 and zero refresh jobs. Daily's own materialized context is written only in the fixture schema. The owned preview was stopped; working preview/container remained running unchanged. Test schemas/artifacts are retained.

## Operational preservation: precise limit

Working instance start time remains06:50:45.39605967UTC and original volume `vlad-research-terminal_macro_postgres_data` remains attached. Read-only snapshots cover all88 public tables and sequences. Positions, revisions, attachments, captures, provider records and sequences stayed unchanged.

**Do not claim the entire working DB stayed byte-identical throughout this session.** Between14:53 and14:59UTC,16 news/ingestion/context tables changed. Existing working configuration enables the local data loop (`FX_TRACKER_REFRESH_ENABLED=1`, auto refresh default); retained news ingestion completed14:57:35UTC and context publication followed14:57:55UTC. This timing is consistent with the existing news loop and working readers; attribution of every write to an individual process is not proven. No audit/fixture process requested working SQL mutation. The final isolated test had OS-denied5432 in addition to target/role/schema checks. Between the intermediate snapshot and final strict HTTP completion, all88 table fingerprints and sequences stayed identical. Full before/intermediate/final comparisons and limitations are in the preservation evidence; there is no rollback of legitimate background publications.

## Checks and rollback

Passed30 provider/config/quota/autonomy tests,50 test-runner/direct-entrypoint guard tests, real Node→Python→test PostgreSQL bounded persistence/replay/parallel fixture, isolated HTTP acceptance, scoped ESLint/syntax and diff checks. All TD transports used fixtures. A unittest discovery attempt found zero tests because dotted file names require direct execution; the three files were then executed directly and all30 passed. Full gate/build/CI were not rerun for this narrow closure.

Rollback only this stage's exact hunks using manifest before/after hashes; preserve all earlier dirty work. Retain current key/quota and all data/fixture schemas. Do not reset the ledger, re-enable legacy acquisition, restart working services or use an arbitrary preview for tests. The retained-key owner decision remains authoritative. UI/prototype/source history, Brain and both Git HEADs/indexes are preserved. NZD/USD remains unconfirmed.

Next product work is assessment only: [existing notebook and minimum implementation](notebook-prototype-assessment-2026-10-22.md). Implementation/public visibility/navigation changes need a separate owner decision.
