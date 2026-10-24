# Bounded provider worker and isolated test database

Implemented 2026-10-22. No live Twelve Data request, credential rotation, actual budget confirmation, operational SQL mutation, UI change, commit or push. [Change/verification manifest](../reports/bounded-worker-test-db-2026-10-22/manifest.json).

## One job, one provider request

The actual `scripts/daily-worker.mjs JOB --td-acceptance` → `ingestion/fx_tracker_refresh.py` path supports only EUR/USD, D1,60 candles. It calls the existing adapter/normalizer/cache/archive, with one HTTP attempt,30s timeout, no redirect, retry, Yahoo, H1/POI, calendar/news, backfill or paid follow-up. Extra/conflicting flags are rejected. The exact request parameters are checked before HTTP against the one-credit `/time_series` contract; other symbols/intervals/sizes/options stop before HTTP. [Endpoint weight](https://twelvedata.com/docs).

`provider_quota.py` uses the existing stable file lock and atomic durable ledger. An explicit `authorize-acceptance` command creates a permit for a canonical job UUID, expiring in at most5 minutes and before the UTC day boundary. It requires a fresh (at most5 minutes old) positive remaining-balance observation, explicit live authorization. These inputs record owner assertions; they do not query/verify the account themselves. None was supplied to the actual ledger during this task.

The request atomically marks the permit consumed and appends one minute reservation **before HTTP**. Failure, timeout, ambiguous sending or a process crash does not refund it. A consumed job can never be reauthorized/replayed; a distinct new job needs a new explicit grant. Parallel processes share that one claim. An occupied minute window stops without sleeping/retrying. Existing timestamps/initialization are retained according to the rolling limiter's normal expiry, not reset.

Normal account budget remains null; ordinary jobs cannot use acceptance permits. Once acceptance records exist, both ordinary acquisition and general `confirm-budget` refuse until a separately reviewed reopening reconciles recorded consumption. There is no automatic daily/key/startup reset, second throttle, shared coordinator or extra service.

Authentication now uses a server-only Authorization header, not a credential-bearing URL. The bounded transport rejects redirects and uses no environment HTTP proxy. It records only status, numeric credit headers and times. It expects Basic8 credit evidence1 used/7 left after a quiet minute; missing/unexpected evidence stops further work. These headers do not certify a daily remainder. HTTP/JSON errors and malformed metadata/data cannot replace last-good cache. Full60 unique valid positive D1 bars are required. Keep provider date labels distinct from acquisition/check/import time; a Warsaw request parameter does not prove a Warsaw D1 session.

The existing advisory lock and queued/running job transitions apply. A losing bounded launcher does not mark the winning job failed. Python reports a bounded failure with nonzero exit status; the launcher sets its exit status before asynchronous fallback work. Unexpected bounded launcher crashes are reconciled by existing abandoned-job handling, without spending another permit.

## Owner activation actions

1. Keep the existing server-side key in `var/providers/twelvedata/api-key` (0600, directory0700). The owner explicitly chose to retain it; no regeneration, revocation or new secret input is required. Check for conflicting environment overrides without printing values.
2. Supply a current non-secret remaining balance and UTC observation time, and explicitly allow **one live request, total ceiling1 credit**, with an expiry of at most5 minutes before UTC day reset. The old67/800 Dashboard snapshot is not current allowance or permission.
3. Leave61 quiet seconds after the last known acquisition; no ordinary refresh. Open/copied legacy pages can still spend the retained credential outside local controls. This accepted limitation prevents a factual whole-account exclusivity claim; a quiet local minute cannot certify remote inactivity or reset account allowance.

After that permission, create one queued job in the existing Research jobs table and issue its short permit. The exact operator CLI is below, **not executed now**; replace non-secret placeholders, and never use general `confirm-budget` for this test:

```sh
cd /Users/vladmuklanovich/Desktop/vlad-research-terminal
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -B ingestion/provider_quota.py authorize-acceptance \
  --job-id JOB_UUID --account-remaining VERIFIED_REMAINDER \
  --observed-at 'OBSERVATION_WITH_UTC_OFFSET' --valid-until 'DEADLINE_WITH_UTC_OFFSET' \
  --live-authorized
node scripts/daily-worker.mjs JOB_UUID --td-acceptance
```

The job must already be queued; its UUID must match. A missing/terminal job does no HTTP. Stop after this single scope and inspect the exact cache/archive/job/permit evidence. Further tests or routine activation need separate permission. Whole-account exclusivity remains unconfirmed because old credential copies remain outside local control. Key replacement is not requested or required.

## Dedicated test PostgreSQL

`compose.test.yml` is a separate Compose project/container, `research-tests` / `research-tests-postgres`, bound only to127.0.0.1:55432. Its new volume is `research-tests_test_pgdata`. The operational compose/container/volume and port5432 were not modified/restarted. No Brain or operational-data/backup mount exists on the test service. Actual local image is PostgreSQL16.15 on aarch64; image digest is in the manifest. CI uses the same PostgreSQL16 image family and setup path; CI itself was not run/pushed.

Private local configuration: `var/test-db/`,0700 directory, four0600 files (`client.json`, admin password, runner password, instance UUID). This path is narrowly Git-ignored. Container entrypoint copies runner/identity secrets into private tmpfs readable by PostgreSQL; values are not CLI arguments or committed configuration. Never rerun `configure` to repair an existing volume: it refuses existing files. `up` checks the volume's instance-ownership label and refuses unknown/mismatching volumes. No deletion/reset command is provided.

- `research_test_owner`: NOLOGIN owner of the DB/public schema/protected identity.
- `research_test_runner`: LOGIN, NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOREPLICATION, NOBYPASSRLS, NOINHERIT and no role memberships. CONNECT/CREATE/TEMP on only the test DB, USAGE/CREATE on fixture public schema; bootstrap/test objects are runner-owned. DDL and trusted pgcrypto work without superuser. Table-owner RLS behavior is not claimed as production least privilege.
- HBA allows SCRAM only for test DB + runner over TCP; other DBs and the provisioning admin are denied there. Admin is container-local. PUBLIC connection privileges on other connectable databases were revoked **only inside this new instance**.
- Protected owner-owned `test_identity.instance` is readable, not writable/replaceable, by the runner. Tests verify its UUID/purpose/owner plus actual role/session flags and no memberships before mutation.

Already configured/started/bootstrapped. Normal use:

```sh
node scripts/test-db.mjs up
node scripts/test-db.mjs run npm run check
# Example direct entrypoint under the exact same guard:
node scripts/test-db.mjs run node tests/positions/integration.mjs
```

`configure` and `check:db:init` are only for a new, explicitly reviewed empty instance. A repeated bootstrap here was tested and refused without overwriting public tables. Migration baselining is not activated.

35 DB-capable test files import a guard first, including the indirect CPI reader. The earlier inventory's provider `sitecustomize.py` is a deliberate SQL mock, not an independent DB test. Node/Python guards reject operational fallback, wrong host/port/role/marker and unsafe connection options; libpq overrides and inherited provider keys are removed. Verified generated fixture search paths are retained for worker children. Test workers skip application env loading. Optional Python SQL cases still skip without an explicit test target; an attempted connection then refuses. SQL-only acceptance has its own role/owner/protected-marker preflight before mutation and ON_ERROR_STOP for direct psql. The runner pins one connection and supplies the expected instance UUID as a session setting; the setting alone is not identity proof. A bare direct SQL invocation refuses without that verified expectation.

`tests/market/prices-http.mjs` now owns an isolated preview lifecycle; arbitrary `MARKET_TEST_ORIGIN` is still refused before HTTP. It copies source without env/private state, selects a new fixture schema on the verified test instance, verifies the server-side PostgreSQL role/instance/search path, disables collectors/keys, and uses offline fonts. Local HTTP parity/consumer checks and their evidence are described in [the closure checkpoint](technical-stage-closure-2026-10-22.md). Other original test schemas/databases/restores/reports remain; new fixture schemas/failure artifacts are retained.

## Verification and precise limits

Passed:8 bounded contracts (including HTTP/JSON error, timeout, expiry, replay, wrong job/scope, write failure, crash, redirects and two-process contention);5 autonomy tests exercise8 actual Node→Python scenarios with Brain/network OS-denied; real bounded worker → isolated PostgreSQL cache/archive test proves60 bars, labels/timestamps, immutable source revision, replay/other-job refusal and exactly one request for two parallel launches. All provider transports are fixtures.

The main gate passed487 Node and246 Python tests, SQL/integration suites and24 Tracker process checks on the dedicated runner. Its OS sandbox denied Brain, external egress and operational5432. That single invocation stopped at Google Fonts in production build. The build then passed separately in a new artifact with only public Google font hosts allowed; no UI source edit or provider call. Targeted tests/lint were repeated for subsequent bounded-concurrency/fixture-guard refinements; do not call the first network-denied command an exit0 full gate. CI was edited but not executed. Original provisioning hit newline trimming in secret/UUID input; fixed SQL and completed only the new instance's partial initialization without deleting/resetting its volume. Fresh Research schema bootstrap then succeeded under the constrained role.

Rollback: stop test runs; retain new service/volume/configuration/evidence. Stop only `research-tests-postgres` if necessary; never `down -v`, drop old databases or touch working PostgreSQL. Revert only this task's code/config hunks against the manifest's before/after hashes, preserving prior dirty changes. Do not restore operational test fallbacks. Provider rollback must retain current consumed permits/reservations; never restore an old ledger, refund uncertain attempts, restore a revoked key or enable Brain acquisition. UI, Positions/history and source data remain unchanged. NZD/USD remains unconfirmed.
