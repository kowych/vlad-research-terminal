# Research-owned Twelve Data runtime — 2026-10-22

## Permanent runtime binding repaired —2026-11-09

Each permanent runtime must bind `var/providers/twelvedata` to the EXISTING canonical Research state at `/Users/vladmuklanovich/Desktop/vlad-research-terminal/var/providers/twelvedata`. The9November runtime omitted var during packaging, so the correct Python/script default ROOT found no state. Symlink binding is now present in previous R5 and current Home runtimes. Do not copy/reset/reinitialize a ledger or change limits to repair packaging. No env file changed. Exact local preflight passed under network deny with byte-identical credits.json and the same lock inode; no live Refresh. [Proof/runbook](daily-runtime-home-verification-2026-11-09.md).

## Current owner-only standing policy — 2026-10-27

The owner approved and the application now enforces800 credits per UTC-day,41 total per owner Refresh job and the unchanged8/rolling60s rate limit. The existing private `credits.json`/`credits.lock` store also holds `standingManual` daily/job charges; no coordinator, service or dependency was added. Daily UTC rollover no longer requires a new dated grant or an agent. The legacy `accountBudget` can remain null: inspect `status.manualAllowance` for the current **local** standing allowance. This is not a live provider-account balance and cannot count outside consumers of the same key.

Only the existing owner-created singleton can claim a job allowance. Every child/attempt shares its durable41-credit limit, including failed requests and midnight/restarts. Completing, failing or killing a job closes that job without refunding charged usage or disabling the standing permission. Day/job history, minute reservations and cooldown remain; status/page reads never reset or spend them. Terminal/expired-job recovery closes a stranded allowance before the next owner launch. Closed IDs cannot reopen credit. Preflight requires41 local daily credits to queue a new bounded pass; actual provider/freshness/budget checks remain authoritative throughout. AI remains$0.25/shared UTC-day.41 is not a guarantee that all inputs/providers will succeed.

Initial known local27 October use was0; activation27 October11:08:18 Europe/Warsaw made no provider/AI request or job. Working usage and source suitability are separate: enabling TD does not repair NZD or publish a current analysis. `confirm-budget` cannot overwrite/reset a standing policy. The earlier one-credit acceptance and one-use dated-grant sections below remain historical contracts, not permission to mix authorities. Keep the key server-only and all previous data/WIP intact.

Historical owner decision — 2026-10-22: superseded for the current owner-only standing mode. keep the existing server-side key. Revocation/replacement is not an activation condition; old copied/open-page credentials remain an accepted limitation. Fresh balance and separate explicit bounded live permission are still required. No live test is authorized.

Historical implementation — 2026-10-22: [bounded worker and isolated test DB runbook](bounded-worker-test-db.md). One-job/no-retry EUR/USD D1 acceptance and the separate constrained test instance are implemented/offline-verified. No actual live permit, key rotation or routine budget activation. General `confirm-budget` refuses after any acceptance record; reopening needs separate review and consumption reconciliation. Earlier preparation/stage notes below remain historical.

Option A is approved and locally implemented. The provider worker no longer imports Brain code/configuration or writes quota state there. **Whole-account exclusivity is not established:** the old credential is still valid, and already open/copied HTML pages are outside these local guards. No external provider acceptance, rotation, commit or push was performed.

## Runtime and ownership

`scripts/daily-worker.mjs` → `ingestion/fx_tracker_refresh.py` → Research `twelve_data.py` / `provider_config.py` / `provider_quota.py`. `price_location.py` uses the same credit-counted request for UTC D1/H4 ranges. Existing PostgreSQL identities, publications, history and Positions remain unchanged. Yahoo stays independent of the Twelve Data allowance. Cached reads do not need provider credentials or Brain.

- Configuration precedence: explicit `TWELVEDATA_API_KEY` environment value (including an explicitly empty value that disables it), otherwise the private `api-key` file in the state directory. Node-launched workers retain existing Research `@next/env` loading; direct Python commands receive process environment. No Brain fallback.
- Default absolute directory is anchored to the installed Research root, not cwd: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/var/providers/twelvedata`. Optional `TWELVEDATA_STATE_DIR` must be absolute and common to all Research workers. No implicit fallback to a different directory.
- `api-key` is a server-only local file, mode0600; its directory is0700. The existing key was copied there without rotation. No `.env.local` change or Next restart was needed. Never place the value under `NEXT_PUBLIC_*`, `next.config.env`, `public/`, browser HTML, documentation, fixtures or command-line arguments.
- `credits.lock` is stable across atomic replacements of `credits.json`. All worker processes reserve through it. State failures/corruption fail closed. No second service, Redis, database migration or Brain coordinator was added.
- Initial minute policy remains8 symbol credits/rolling60s. Each HTTP attempt—including retries—reserves before sending; timeout/failure does not refund an uncertain cost. HTTP429 retries are bounded at2 with61s waits. No response body or credential-bearing URL is included in provider exceptions. Price labels, Warsaw versus UTC requests, ordering, float conversion and existing last-good/error behavior remain.

`FX_TRACKER_VAULT_PATH` now belongs only to the explicit legacy sidecar importer, not provider startup. Optional offline studies still require their explicitly supplied retained datasets. Keeping their original Brain inputs is compatible with an autonomous application; those commands are not startup dependencies. The complete production worker packaging/TypeScript-loader review remains separate work.

## Historical account uncertainty and safe state — 2026-10-22

`credits.json.accountBudget` is currently **null**, meaning unknown, not zero use or a fully available allowance. Twelve Data acquisition refuses before HTTP while this is unknown/expired/exhausted. Yahoo and non-Twelve-Data workflows are not treated as spending this allowance. Failed/partial jobs retain last-good data; no fake fresh quote is published.

After the owner obtains a verified **remaining** account credit bound and its real period deadline, one explicit local confirmation can enable at most that remainder. Each Research symbol attempt decrements it under the same file lock. It expires at the supplied deadline; startup, a date change or a new API key never replenishes it. There is no automatic daily reset or assumption that a second key has separate quota. Unknown clients with the still-valid old key can invalidate that estimate; confirm exclusivity/remainder before enabling live collection. This is a conservative local ceiling, not proof of provider-side whole-account usage.

The old minute file was imported once under its lock: all3 original timestamps were retained, with source SHA256 and initialization metadata. A61s quiet-window hold was added for unlogged/in-flight uncertainty. The original Brain file remains byte-identical. Repeating initialization refuses to overwrite the current ledger. The minute file cannot reconstruct historical day/account usage, so no day counter was initialized to zero. [Value-free cutover and verification evidence](../reports/provider-runtime-2026-10-22/manifest.json).

Inspect locally without HTTP:

```sh
cd /Users/vladmuklanovich/Desktop/vlad-research-terminal
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -B ingestion/provider_quota.py status
```

Do not run `initialize` on this installation again. For a genuinely new installation, explicit initialization is required and still leaves the account allowance unknown. An old imported ledger must never be replaced with an empty file to fix an error.

## Legacy protection and retained launchd workflow

`legacy_provider_guard.py` denies known Twelve Data network paths before HTTP/reservation. It covers context `fetch_td`/TD URLs, all three digest price helpers and TD URL access, the three chunk downloaders, SMA cache misses, and scanner `--update`. Cached SMA reads, calculations and scanner non-update code remain. No environment switch silently reenables parallel acquisition. Existing source code stays in place; original dirty source bytes are in a private rollback snapshot.

Current `levels_tracker.html` has no embedded key. Direct TD fetch rejects; normal Refresh retains existing TD candles/timestamps and checks Yahoo/calendar/news. It does not save a mixed cache with a new global timestamp. Already loaded/copied pages are unaffected until the old credential is revoked. `backtest_sma20.py` also has its inline credential removed; the original tracked Brain config/history was preserved, not rewritten or untracked.

The launchd agent `com.brain.morning-digest` and its08:00 daily schedule were **not changed**. Its preserved source flow:

1. Calendar, FRED actual enrichment, Roy block, ritual/meditation, day/session guidance, daily Markdown and dashboard publication continue without TD acquisition. `--roy` remains a distinct narrower flow; `roy.sh` is unchanged.
2. The context subprocess still obtains Yahoo fallback data, calendar, RSS and FRED macro data and prints its non-TD briefing to the existing log. Missing TD/DXY components are unavailable, not substituted. No scheduled command was executed during this task.
3. TD candle analysis, fresh FX/gold/crypto/DXY context and browser market sidecar publication stop. The existing `levels_data`, `market_context` and context-history artifacts remain untouched, retaining their dates. This avoids republishing missing/old FX as fresh. Non-TD context is currently printed, not merged into a misleading globally fresh mixed browser artifact.

The user-approved broken weekday08:30 cron entry, pointing to absent `/Users/vladmuklanovich/Documents/Brain/morning_digest.py`, was commented out after saving its exact definition. No replacement schedule was installed. The pre-existing launchd exit78 was not repaired or attributed to a specific cause; fixtures validate the retained code flow, not a successful08:00 operating-system execution.

## Owner steps before live Twelve Data use

Current preparation is in [the bounded live-acceptance plan](twelvedata-live-acceptance-plan.md). Owner supplied Basic8 and67/800 usage, an unreserved snapshot; local `accountBudget` remains null. Do not use ordinary refresh or general `confirm-budget` for a one-request check: they can enable other jobs. The one-use real-worker scope is implemented/offline-verified; current activation uses the retained key, fresh non-secret balance and separate explicit live permission. No live permission has been given.

The following general activation command is retained for a **later separately authorized reopening of routine acquisition**, after acceptance. It is not the initial one-credit test procedure.

These are instructions, **not actions already performed or permission to issue external requests**.

1. Review the provider account's actual allowance, remaining credits and UTC reset/period boundary; account for any other clients. Do not infer them from the old minute file or from a new key.
2. Keep the existing key in the private server-only `var/providers/twelvedata/api-key`; no replacement or revocation is required. Uncontrolled old copies remain a known limitation; do not claim whole-account exclusivity.
3. Follow only the current [bounded activation actions](bounded-worker-test-db.md#owner-activation-actions): fresh balance/time, explicit one-credit grant and a single short-lived job permit. The general command below is historical and must not be used for this acceptance.
4. Only with a verified conservative remainder and real deadline, run the following with the placeholders replaced. This **replaces the confirmed remainder**, so repeating it with a plan's full cap would erase accounting; never automate this command. Its arguments are non-secret allowance values, not the API key.

```sh
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -B ingestion/provider_quota.py confirm-budget \
  --remaining VERIFIED_REMAINING_CREDITS \
  --valid-until 'VERIFIED_PERIOD_END_WITH_UTC_OFFSET'
```

5. Inspect `status`, then separately authorize one bounded live refresh. No paid model review is needed. A verified ceiling must cover every symbol/retry planned; an expired or too-small remainder refuses rather than overspends. Ordinary manual/automatic Research refresh can attempt TD once a valid budget is confirmed, so do not confirm it before external acquisition is authorized.

## Offline verification and its limits

The following checks passed without external HTTP or operational SQL mutation:

- 17 provider/config/quota tests: frozen pre-extraction TD/Yahoo reference parity, single/multiple batches, partial/malformed data, timezone/DST, UTC windows, bounded HTTP/JSON429 retries, redaction, unknown/exhausted/expired remainder, atomic-state failure, transfer/idempotence, restart and two-process concurrency.
- 3 autonomy tests exercise6 real Node→Python subprocess scenarios: prices, H1, POI and Daily success, failure without cache replacement, unknown-budget denial. macOS sandbox denied both Brain filesystem access and all network access; HTTP and PostgreSQL were explicit fixtures. A separate denied-read probe confirmed the OS restriction. The artifact contains no Brain code/config/sidecars.
- 5 targeted legacy tests: direct helpers/fetchers/scanner refuse before HTTP, SMA cached input/calculations remain, full digest retains non-TD publication, context still calls Yahoo/calendar/news/macro without republishing FX.
- 15 existing worker tests and11 price-location tests, including the new exact UTC adapter contract.17 Node tooling tests include both runner/bootstrap guards and HTML cached/non-TD behavior; current modified HTML was also tested explicitly rather than relying only on its frozen fixture.
- 14 existing Brain runtime/sidecar/Roy contracts, with the parent test transport offline and wrapper executables stubbed. Expected simulated sidecar-failure messages are not actual publication failures. Existing legacy ResourceWarnings concern unclosed fixture config reads, not new provider I/O.
- Scoped ESLint, Python syntax checks, whitespace checks, key-placement/ignore checks and preservation hashes. No full gate, production build, operational SQL suite or live provider acceptance is claimed. Future test runs use Research-owned fixtures; legacy source checks require an explicit path, not a mandatory Brain checkout.

Reproduce core Research checks:

```sh
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -B tests/providers/provider.test.py
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -B tests/providers/autonomy.test.py
node --test tests/tooling/*.test.mjs
```

On macOS, `PROVIDER_TEST_OS_SANDBOX=1` enables the OS-denied variant of the autonomy test. Elsewhere the fixture audit hook still denies Brain/network. To verify the actual legacy checkout explicitly:

```sh
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -B tests/providers/legacy-guards.test.py \
  /Users/vladmuklanovich/Documents/Brain/morning-digest
LEGACY_TRACKER_TEST_SOURCE=/Users/vladmuklanovich/Documents/Brain/morning-digest/levels_tracker.html \
  node --test tests/tooling/legacy-html.test.mjs
```

## Exact rollback, preserving budget and unfinished work

Private original sources/configuration and crontab definitions are at `/Users/vladmuklanovich/Desktop/vlad-research-terminal/var/providers/twelvedata/cutover-2026-10-22/`, ignored by Git and excluded from lint. `changes.json` records exact before/after hashes; the public evidence manifest lists every changed file and reason without secrets. Some originals were already uncommitted: restore these captured bytes/hunks, **not HEAD**. Never use reset/clean/stash or overwrite later unrelated edits.

1. Quiesce acquisition before restoring any live client; retain the **current** Research `credits.json`, its confirmed remainder and any in-flight uncertainty. Leave existing Positions/PostgreSQL/history/datasets untouched. Merely restoring code does not restore a safe allowance.
2. For code rollback, compare the current hashes with the recorded post-change hashes and restore only this task's files/hunks from the private snapshot. If a hash has changed, merge deliberately. Newly added files can remain unused until removal is separately reviewed. `.env.local`, Brain config, datasets and launchd were not edited and need no restoration.
3. Do not restore active Brain acquisition alongside a live independent Research limiter. Returning ownership to legacy requires a new explicit decision, fresh period-remaining verification and transfer of the current unexpired minute reservations (or a full quiet minute plus grace). Waiting a minute does not reset day/account use. Never replace the live Research ledger with the pre-cutover snapshot. A future revoked key cannot be restored by reverting code.
4. To reverse only the cron change, first compare the current crontab to `crontab.after`; if other entries changed, merge only this entry. Exact restoration, only when intended:

```sh
crontab - < /Users/vladmuklanovich/Desktop/vlad-research-terminal/var/providers/twelvedata/cutover-2026-10-22/crontab.before
```

This restores the old broken definition; it does not repair its missing target. launchd requires no rollback because it was preserved. No external fetch should be used as a rollback check without separate authorization.
