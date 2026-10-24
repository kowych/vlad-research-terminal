# Twelve Data: activation preparation and bounded live acceptance

Owner correction — 2026-10-22: the existing key is retained. Regeneration/revocation is not required for activation. Uncontrolled old copies remain a known limitation; no factual sole-consumer claim. The current activation steps below and bounded runbook supersede earlier key-rotation proposals.

Implementation update — 2026-10-22: the owner approved and the bounded worker/separate test instance are now implemented and offline-verified. [Current commands, exact verification limits, activation steps and rollback](bounded-worker-test-db.md). The preparation/specification below is retained as historical context; its “not implemented” statements describe that earlier stage. Actual Twelve Data acquisition remains blocked, with no live permit or rotation. Working PostgreSQL and migration baseline remain unchanged.

Prepared 2026-10-22. **No live request or activation is authorized or performed by this plan.** The local provider extraction is accepted. UI remains frozen. [Implemented runtime and rollback](twelvedata-runtime.md) · [Preparation evidence](../reports/activation-preparation-2026-10-22/manifest.json).

## Account facts and remaining unknowns

The owner supplied this Dashboard text in this chat on 2026-10-22; the Dashboard observation time was not supplied:

| Item | Evidence / interpretation |
|---|---|
| Current plan | Basic 8, owner-provided Dashboard text. |
| API credits used | 67 / 800. Arithmetic remainder at that snapshot: 733. This is not a reservation or live balance verification. |
| Minutely average / maximum | 6 / 8 and 8 / 8. Neither establishes the current minute's remaining allowance. |
| WebSocket | 0 / 8 credits, 0 / 1 connections. No WebSocket test is proposed. |
| Current Research ledger | `accountBudget=null`; all three migrated minute timestamps are retained. Acquisition remains blocked before HTTP. |
| Old credential | Revocation/replacement not confirmed. Current local guards cannot invalidate already loaded/copied pages. |

For Basic, the provider documents 800 daily credits resetting at 00:00 UTC; minute allowance resets at the start of each minute. Research retains its more conservative rolling 60-second limiter. A replacement key does not establish a new account allowance. On 22 October the next daily boundary is `2026-10-23T00:00:00Z` (02:00 Warsaw); do not reuse this deadline or the 733 snapshot on another day. [Provider credit rules](https://support.twelvedata.com/en/articles/5615854-credits).

Dashboard usage can be delayed. `/api_usage` costs one credit; it is not a free preflight. Capture `api-credits-used` / `api-credits-left` from the approved market request instead; these headers do not certify the remaining daily balance. [Usage and headers](https://support.twelvedata.com/en/articles/5713553-control-over-api-usage).

## Owner account actions

1. Sign in at [Twelve Data](https://twelvedata.com/login). On the Dashboard, record the non-secret plan/usage text and UTC observation time. `Current plan → View` in the supplied account links to [Manage plan](https://twelvedata.com/account/manage-plan). Checking the plan does not require upgrading or issuing a sample API request.
2. Keep the existing key already stored in the private server-side file. Do not send it in chat; no revocation/regeneration or repeated storage is needed.
3. Provide a current non-secret remaining balance/UTC observation time and explicit permission for **one credit total, one attempt**, with at most5 minutes expiry before the daily reset. A balance snapshot alone is not that permission. Other requests and normal acquisition require separate authorization.

Do not put the historical733 remainder into the actual ledger. Old copies/open pages can spend outside Research, even while local legacy acquisition is blocked. This is a known accepted limitation, not a request to replace the key. Use only the [current one-job CLI](bounded-worker-test-db.md#owner-activation-actions).

## Store the replacement locally, without echo or activation

**Optional secret maintenance only; skip for this activation.** The owner retains the existing credential. This hidden-input procedure remains available if a later change is explicitly requested.

Existing destination: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/var/providers/twelvedata/api-key`; parent mode0700, file mode0600, ignored by Git. This is a local plaintext server secret protected by filesystem permissions, not an encrypted secret manager. Never place it in `NEXT_PUBLIC_*`, `next.config.env`, browser assets, fixtures, logs, a shell argument or chat.

`provider_config.py` gives `TWELVEDATA_API_KEY` precedence over this file, including an explicitly empty override. The inspected fresh `macro-worker-env.mjs` environment has neither TD key nor state-directory override, and none is declared in the five inspected Research env files. This does not inspect the environment of an already running server; the acceptance worker must repeat the value-free check in its own launch environment. Refuse conflicting overrides rather than silently selecting an old key.

Owner-only command, **not run during preparation**. Paste the code into a local interactive Terminal, then enter the key at the hidden prompts. The code contains no key, makes no HTTP request, refuses an unavailable hidden terminal, and does not change the quota file. Do not run it in a recorded terminal session.

```sh
cd /Users/vladmuklanovich/Desktop/vlad-research-terminal
.venv/bin/python -B - <<'PY'
import getpass, os, stat, tempfile, warnings
from pathlib import Path

directory = Path('/Users/vladmuklanovich/Desktop/vlad-research-terminal/var/providers/twelvedata')
target = directory / 'api-key'
for path, expected in ((directory, 0o700), (target, 0o600)):
    info = path.lstat()
    if path.is_symlink() or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != expected:
        raise SystemExit('Unsafe local secret path or permissions; no change made.')
if not directory.is_dir() or not target.is_file():
    raise SystemExit('Expected the existing private local secret file; no change made.')
with open('/dev/tty', 'r+') as terminal:
    if not terminal.isatty():
        raise SystemExit('An interactive hidden terminal is required.')
    with warnings.catch_warnings():
        warnings.simplefilter('error', getpass.GetPassWarning)
        value = getpass.getpass('New Twelve Data key (hidden): ', stream=terminal)
        repeated = getpass.getpass('Repeat key (hidden): ', stream=terminal)
if not value or value != repeated or not value.isascii() or any(c.isspace() or ord(c) < 33 or ord(c) == 127 for c in value):
    raise SystemExit('Empty, mismatching or invalid input; no change made.')
temporary = None
try:
    with tempfile.NamedTemporaryFile(mode='w', dir=directory, prefix='.api-key-', delete=False) as output:
        temporary = output.name
        os.fchmod(output.fileno(), 0o600)
        output.write(value + '\n')
        output.flush()
        os.fsync(output.fileno())
    os.replace(temporary, target)
    temporary = None
    descriptor = os.open(directory, os.O_RDONLY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)
finally:
    if temporary is not None:
        os.unlink(temporary)
print('Key stored locally. Acquisition remains blocked; quota state unchanged.')
PY
```

Only subsequent Python workers read the new file; no UI or Next restart is required for those workers. A read-only preflight reports configuration **presence/source and permissions**, never values or secret hashes. After storage, check ignore status and scan nonignored/browser artifacts using an in-memory comparison without printing matching text. Do not inspect the secret using `cat`, screenshots or a diff. Old private rollback snapshots/Brain history still contain the old key; revocation makes those copies unusable without rewriting history.

## Minimal request and exact cost ceiling

| Stage | Request / scope | Cost and decision |
|---|---|---|
| Initial acceptance | `GET /time_series`, `symbol=EUR/USD`, `interval=1day`, `outputsize=60`, existing Warsaw request parameter; one HTTP attempt, timeout30s | **1 API credit maximum planned**. This is the only initial live request. |
| Conditional native H4 path | Same endpoint and symbol, `interval=4h`, `timezone=UTC`; one existing `price_location.fetch_page` window, at most5000 rows and no pagination | +1 credit only after initial success, a demonstrated need, and explicit additional permission. Store through the existing normalizer/archive contract; never publish a truncated cache as complete. |
| Usage endpoint / other symbols / H1 / native D1 / batch / full refresh | Not part of initial acceptance | No request. Review necessity/cost first; shared adapter coverage already has offline fixtures. |

`/time_series` costs one credit per symbol; `outputsize=1` is not cheaper than60. Sixty bars preserve the existing Tracker contract instead of replacing its cache with one bar. Cost is credit consumption within Basic, not an assumed per-request currency charge. EUR/USD entitlement is checked by the one approved request; a403 stops rather than upgrading/subscribing. [Endpoint, authentication, size and error contract](https://twelvedata.com/docs).

## Narrow code preparation required before issuing the request

These changes are **specified, not implemented in this documentation-only stage**. Do not run the current refresh flags as a smoke test. `--prices-only` still covers all17 provider-backed markets; its TD subset is11 symbols. `request_td` can currently attempt three HTTP calls on429, and ordinary `confirm-budget` enables normal queued/automatic workers as well.

| File | Required bounded change / offline acceptance |
|---|---|
| `scripts/daily-worker.mjs`, `ingestion/fx_tracker_refresh.py` | Add one explicit acceptance flag on the real Node→Python worker path, restricted to EUR/USD D1 and the existing advisory lock87203941/job lifecycle. Total is1 instrument. No Yahoo, synthetic DXY computation, H1, POI, calendar/news, backfill or paid-research follow-up. Use `fetch_td` → `valid_bars` → `save_record`, not a separate curl/client. Validate response metadata before normalization; refuse malformed/undersized data instead of publishing a partial success. |
| `ingestion/provider_quota.py` | Keep `accountBudget=null` for ordinary workers. Add a single short-lived acceptance permit to the **same locked ledger**, bound to job UUID, symbol, endpoint/interval and one attempt. Atomically consume it and append one minute reservation before HTTP; consumed/expired permits cannot replay, even after a restart. Require explicit owner ceiling and dated remaining-balance evidence; never synthesize a full daily remainder. Old worker code also remains denied because its normal budget is null. No alternate state directory, second limiter or coordinator. Preserve existing timestamps/initialization. Retain the consumed charge for later budget reconciliation; no refund after an uncertain failure. |
| `ingestion/twelve_data.py` | Acceptance context sets attempts=1 and rejects redirects before a follow-up HTTP request. Authenticate in the documented `Authorization: apikey …` header so the URL carries no key. Capture only allowlisted numeric credit headers/status/time, not raw headers/body/error/Request objects. Use the same adapter and30s timeout. Normal retry parity must remain covered. |
| `tests/providers/*`, `tests/fx-tracker/worker.test.py` | Fixtures for the actual acceptance launch, one call/save, no unrelated collectors, concurrent ordinary-job denial, replay/crash/expiry/state-write failure, HTTP and JSON429 with no retry, timeout,401/403/5xx, malformed data/metadata, redaction and missing headers. No live error injection. |

The permit is one local record in the existing limiter, not general quota infrastructure. Do not use the current general `confirm-budget` command for this first check. The one-credit approval is not authorization to reopen routine acquisition.

## Execution after explicit permission

1. Recheck local key source, ledger integrity, expiry, exact endpoint cost and no conflicting job; take value-free before IDs/hashes for the target cache/archive and minute/account state. Record the owner ceiling and balance observation time. Retain all historical rows. After old-key revocation and the last known acquisition, allow at least61 quiet seconds; if activity/clock/state is uncertain, stop.
2. Finish and pass the bounded-worker fixtures above before the live run. Deny Brain filesystem reads/writes in the actual worker process tree, including symlink targets, using the same OS denial pattern as the existing autonomy test. The live profile must allow Research/venv, local PostgreSQL, DNS/TLS and the one provider request, while Python transport restricts host/path and forbids redirects. Test that profile offline first; network-denied fixture success is not proof of live access.
3. Create exactly one ordinary refresh job with the acceptance scope and its one-use permit; launch through `scripts/daily-worker.mjs` with the new flag. Capture only non-secret evidence. Do not open a full-refresh UI path or clear caches. If anything requires a second provider request, stop and report it.
4. Verify the checks below, report the used ceiling and leave normal acquisition blocked. Consider the optional H4 path only if the first result leaves a specific live contract untested and the owner approves its extra credit.

| Required check | Success evidence / stop condition |
|---|---|
| Receipt and persistence | EUR/USD +1day metadata matches; finite valid OHLC, ordered unique date labels and sufficient closed-bar warmup; original provider labels retained. Existing `market:EUR/USD` cache and trigger-managed `market_input_revisions`/`market_bar_revisions` evidence store match the normalized response; job ends succeeded. Record exact retained revision IDs/fingerprints and prior versions rather than infer persistence from a job message. Wrong/empty/invalid/undersized data stops without replacing last-good cache. |
| Labels and time | Provider exactly `Twelve Data daily OHLC`, catalog instrument/series IDs unchanged, real acquisition/check/import times distinct from bar labels. Preserve provider D1 dates; the requested Warsaw timezone does **not** prove a Warsaw/UTC/broker D1 session. Never re-date retained analysis or history. |
| Quota | One durable symbol reservation and consumed permit; no reset of previous budget/history. Observe numeric provider headers if available; `api-credits-used` can reflect cumulative minute use, so interpret against the documented limit rather than assume it is this call's delta. Unexpected values or missing/ambiguous headers stop further requests and leave provider-side accounting unverified. Local one-attempt accounting remains auditable. |
| Independence | Real worker ran with Brain access denied; denied-read probe confirms enforcement. No Brain imports/config reads/quota writes; evidence names the exact process/sandbox boundary. Existing legacy guards remain. |
| Failure / boundedness | Any HTTP/JSON error,429,timeout,redirect,malformed response, quota/state/DB failure stops this scope. One charge remains reserved if sending was uncertain. No automatic retry, rerun, fallback provider or replay. A second attempted call fails before HTTP. Simulated error cases are fixture-verified; no deliberate bad-key/429 live request. |

## Stop and rollback

Do not start without permission, revocation confirmation, a locally stored key, dated sufficient balance and passing bounded-worker fixtures. A changed account plan/cost also requires review. The old key staying active prevents a factual sole-consumer claim.

On failure, expire the acceptance scope under the same lock; keep the consumed charge, current ledger and job/evidence history. Do not refund or restore a pre-call `credits.json`. Leave normal acquisition blocked. Preserve successful data already archived; no SQL rollback that erases evidence. If a cache pointer is demonstrably bad, propose a versioned last-good recovery separately. Revert only new acceptance code hunks after comparing current dirty files. Do not restore a revoked key or reenable legacy acquisition. No operational migration baseline, UI change, commit or push is needed.
