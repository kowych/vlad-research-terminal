# Dedicated test PostgreSQL and constrained test role

Implementation update — 2026-10-22: the owner approved and the bounded worker/separate test instance are now implemented and offline-verified. [Current commands, exact verification limits, activation steps and rollback](bounded-worker-test-db.md). The preparation/specification below is retained as historical context; its “not implemented” statements describe that earlier stage. Actual Twelve Data acquisition remains blocked, with no live permit or rotation. Working PostgreSQL and migration baseline remain unchanged.

Prepared 2026-10-22. **Design only: no database/container/role/HBA/CI configuration changed, no bootstrap or migration baseline activated.** [Foundation stages](technical-foundation-plan.md) · [Static entrypoint inventory](../reports/activation-preparation-2026-10-22/database-test-entrypoints.json).

## Decision and current evidence

Recommend a separate PostgreSQL16 test instance, a new independent volume and a dedicated non-superuser runner. Keep the operational server, volume and credentials unchanged. An extra database/role in the operational cluster would require operational ACL/HBA changes to establish a comparable boundary; a name/URL guard alone cannot provide that boundary.

Verified source facts:

- `scripts/check-environment.mjs` already requires an explicit local `research_test` or `research_test_<suffix>` URL, rejects known query redirects and sets guarded child URLs. `scripts/check-db-init.mjs` uses it and refuses existing public tables before schema/seed/catalog bootstrap. These are accidental-target protections, not RBAC or a server identity check.
- Static scan found35 DB test entrypoint files,31 creating fixture schemas and25 with schema DDL. Seventeen load root env; four explicitly fall back from TEST/CALENDAR_TEST URLs to `DATABASE_URL`: fundamental-audit, news-refresh, price-location and world-news integration scripts. Direct invocation can bypass the runner. `tests/fx-tracker/cache.integration.sql` is an additional SQL-only path outside that constructor-based count. Dynamic/manual paths remain possible.
- Existing tests create schemas, tables, indexes, functions and triggers, copy `public` templates, and alter/drop their own fixture objects. Python/Node workers must receive the same guarded DSN/search path. A DML-only runner would fail this suite.
- `database/schema.sql:5` requests `pgcrypto`. No static test match required role/database creation, `SET ROLE`, session replication bypass, server file reads or `COPY PROGRAM`; absence of a match is not proof about all dynamic paths.
- `docker-compose.yml` currently initializes the operational database on5432. `.github/workflows/check.yml` initializes its separate CI PostgreSQL service with `POSTGRES_USER=research` and then uses that same identity for tests. The official image creates its initial POSTGRES_USER with superuser privileges; therefore the declared CI setup does not enforce a constrained test role. This is a configuration finding, not a fresh SQL inspection of current local role attributes. [Image initialization contract](https://raw.githubusercontent.com/docker-library/docs/master/postgres/README.md).

No current PostgreSQL role attributes, network reachability, port availability or proposed grants were tested against a running server during preparation.

## Proposed deployment boundary

| Item | Concrete target |
|---|---|
| New opt-in definition | `compose.test.yml`, separate Compose project `research-tests`; not an edit to the working PostgreSQL service. |
| Server | PostgreSQL16 compatible with current schema; initially existing image family `postgres:16-alpine`, pin an approved digest during implementation. No dependency/image installation now. |
| Host listener | `127.0.0.1:55432:5432`, after checking port availability. Local tests expect host port55432; CI expects the isolated service port declared there. |
| Storage | New `research-tests_pgdata` volume. Never mount `macro_postgres_data`, backups, Brain or production data; no restore of real Positions/private publications. |
| Database | `research_test`, fresh seeded fixtures only. No migration ledger baseline on the operational database. |
| Identities | Local bootstrap admin; `research_test_owner NOLOGIN`; `research_test_runner LOGIN` for all tests and test-child workers. Distinct credentials from the working cluster; admin credentials never passed to test processes. |
| Secrets | Research-local ignored test configuration with0600 permissions or a private credential file; non-secret committed example only. Do not reuse the production role/password or print connection URLs. |
| Network | Isolated service network plus explicit loopback port; no production service/network attachment. No Docker socket, host filesystem or operational credentials mounted into the test service. This is a DB isolation boundary, not a sandbox against malicious test code running on the host. |

No new general database service framework, pool proxy or per-test PostgreSQL instance is required. Keep per-test unique fixture schemas within this one isolated server.

## Minimum practical privileges for the present suite

| Identity / object | Allow | Deny / limit |
|---|---|---|
| Test runner role | LOGIN; CONNECT, CREATE, TEMPORARY on **only** `research_test`; USAGE/CREATE on its fixture `public` schema; ownership of tables/functions/types/triggers created by bootstrap and test-owned schemas | NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOREPLICATION, NOBYPASSRLS, NOINHERIT; no membership in owner/admin/predefined privileged roles. No rights on operational objects. |
| `research_test_owner` | NOLOGIN owner of test DB and protected identity schema/table | No runner membership or `SET ROLE` path. |
| `public` schema | Owned by the NOLOGIN owner; runner can create/use fixture objects | Revoke PUBLIC grants on this test instance only. The runner cannot replace the protected identity schema. |
| Bootstrap admin | Create test roles/database and identity; configure this new server's HBA | Local provisioning only. Do not use its DSN in the quality gate or pass it to children. |

Database CREATE is needed for `CREATE SCHEMA`; the resulting schema is owned by the runner. Ownership permits fixture ALTER/DROP without superuser. `pgcrypto` is a trusted extension installable by a database-CREATE user; it does not justify elevating the runner. The runner can consequently install trusted extensions in this disposable database, an accepted consequence of the current DDL suite. [CREATE SCHEMA](https://www.postgresql.org/docs/16/sql-createschema.html), [pgcrypto](https://www.postgresql.org/docs/16/pgcrypto.html), [role attributes](https://www.postgresql.org/docs/16/sql-createrole.html).

`NOBYPASSRLS` does not make a table owner subject to its own RLS by itself. The runner deliberately owns fixture objects; do not describe this as a least-privilege operational application role. No real private data is copied here.

Draft provisioning SQL contract — **not executed; must target only the new isolated instance**. Password assignment uses a hidden local prompt/private provisioning input, never a literal below. Provision the cluster roles/database outside a transaction, then connect explicitly to the new database for schema grants:

```sql
CREATE ROLE research_test_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS;
CREATE ROLE research_test_runner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOINHERIT NOREPLICATION NOBYPASSRLS;
CREATE DATABASE research_test OWNER research_test_owner TEMPLATE template0;
REVOKE ALL ON DATABASE research_test FROM PUBLIC;
-- These are databases of the NEW test instance only.
REVOKE CONNECT, TEMPORARY ON DATABASE postgres FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE template1 FROM PUBLIC;
GRANT CONNECT, CREATE, TEMPORARY ON DATABASE research_test TO research_test_runner;
```

After an admin connects to the newly created `research_test`:

```sql
ALTER SCHEMA public OWNER TO research_test_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO research_test_runner;
CREATE SCHEMA test_identity AUTHORIZATION research_test_owner;
CREATE TABLE test_identity.instance (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  instance_id uuid NOT NULL,
  purpose text NOT NULL CHECK (purpose = 'research-tests')
);
ALTER TABLE test_identity.instance OWNER TO research_test_owner;
REVOKE ALL ON SCHEMA test_identity FROM PUBLIC;
REVOKE ALL ON test_identity.instance FROM PUBLIC;
GRANT USAGE ON SCHEMA test_identity TO research_test_runner;
GRANT SELECT ON test_identity.instance TO research_test_runner;
```

Provisioning inserts one independently generated UUID, saved in local test-only configuration. The runner must not insert/update/drop the identity. Match the fully qualified table, its owner, the expected UUID and actual role flags before any fixture mutation. A user-set custom GUC or a `_test` name is not a protected server marker.

Revoke the default PUBLIC connection grants on other connectable databases of the new test instance too; do not assume an omitted explicit GRANT removes inherited PUBLIC access.

New-instance HBA must allow SCRAM authentication only for `research_test` + runner on the test TCP path, deny other database/role combinations there, and keep the bootstrap admin local to the container. Apply explicit first-match ordering and deny unintended Unix-socket paths too. Docker port forwarding means HBA sees a bridge address, not necessarily127.0.0.1: combine a loopback host binding with exact database/role matching, not a false loopback-only HBA assumption. Initial image provisioning and health checks need their own reviewed local path before the final HBA is applied. Do not modify the working server's HBA. [Authentication rule order](https://www.postgresql.org/docs/16/auth-pg-hba-conf.html).

## Make every test entrypoint use this boundary

1. Extend the accepted environment guard with explicit allowed test role, endpoint/port and test identity. Keep current name/redirect validation. Accept local55432 and the declared isolated CI service endpoint, never arbitrary5432 solely because the name matches.
2. Add reusable Node/Python connection preflights. Require `TEST_DATABASE_URL` **before loading application root env or opening a pool**. Direct entrypoints may no longer fall back to `DATABASE_URL`. Do not inherit working `.env.local` secrets; pass an explicit test configuration to app/worker children. Configure dependencies before importing code that eagerly creates a pool.
3. Before any bootstrap/DDL/DML, verify `current_database`, `current_user`/session identity, non-superuser flags, no role memberships, and the protected instance marker/owner. Failure reports only a safe category, never a DSN/error containing credentials. No role escalation or fallback on failure. Do not trust a configurable client marker alone.
4. Clear inherited libpq overrides (`PGHOST`, `PGHOSTADDR`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGPASSFILE`, `PGOPTIONS`, `PGSERVICE`, `PGSERVICEFILE`) and operational DB URLs. Supply only test credentials; allow internally generated fixture `search_path` options **after** base-target validation. Child processes get the exact guarded test URL, AUTO_DATA_REFRESH_ENABLED=0 and offline provider configuration. Dedicated-instance DB-level privileges remain the final boundary if an entrypoint bypasses the helper.
5. Apply to all35 inventoried files, the SQL-only fixture launcher, `check-db-init`, lifecycle fixtures, manual `prices-http.mjs`, and scripts spawned inside tests. Review dynamic connection/import paths as part of the change; the static count is a starting inventory, not proof of completeness.
6. Bootstrap fresh schema/seed/catalog as the constrained runner. Identity schema is excluded from the “empty public tables” condition. Preserve the bootstrap refusal for an already initialized public schema. No migration baseline needed for this acceptance.
7. Change CI in a separate provisioning step: initial service admin creates constrained role/identity; subsequent bootstrap and `npm run check` receive runner credentials only. An initial POSTGRES_USER admin is not the test-role. No working database secret or Docker admin input reaches test children.

Fixtures retain UUID-scoped schema names and record run/schema/build ownership in a manifest. Existing databases, test schemas, restores, backups and reports are not cleaned up by this stage. Future cleanup/failed-run retention requires its own concrete policy and approval.

## Acceptance and rollout

| Step | Required checks | Rollback |
|---|---|---|
| Review implementation package | Owner approves new service/volume/port and the role/grant contract. Prepare guarded compose/provisioning/test helpers; no operational SQL. | Retain design; no runtime change. |
| Provision new instance only | Verify no working mounts/network/credentials; inspect actual role attributes; verify TCP/socket HBA; protected marker readable but not writable/replaceable; runner cannot create role/database, SET ROLE admin, use server-file/program facilities or access other test-server DBs. | Stop only the new service; retain its volume/evidence. No `down -v` or data deletion. |
| Run positive fixture checks | Runner can bootstrap schema/seed/catalog, create/use/alter/drop its own temporary fixture schema/objects, run child workers/triggers and use trusted pgcrypto. It cannot mutate protected identity. | Stop test runs, preserve failed artifacts. No privilege widening to make a failing test pass. |
| Verify target denial | Missing/wrong role/port/database/marker, hostile URL query or inherited env fails before mutation. Use controlled alternative DBs inside the new instance for negative server tests; never probe/write the working DB. A non-network fixture proves working-target URL rejection. | Restore only new tooling hunks; never restore operational fallback. |
| Full local/CI gate | All direct-entrypoint preflights and children accepted; fixture collisions/restarts handled; external transports disabled. Run full gate only on the new isolated target. Report unsupported privileges individually. | Keep prior app artifact; stop new tests and retain all data. CI/tooling changes can be reverted without touching the operational DB. |

This stage does not prove migration replay/baseline correctness, production least privilege or resistance to malicious code with host/Docker administration access. It makes accidental integration-test writes materially safer without changing the working PostgreSQL instance. Existing guard tests passed in the prior stage; the proposed role/HBA design has **not** been runtime-tested yet.
