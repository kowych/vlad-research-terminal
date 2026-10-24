# Research technical foundation — 2026-10-22

Current implementation — 2026-10-22: [bounded worker and isolated test DB runbook](bounded-worker-test-db.md). One-job/no-retry EUR/USD D1 acceptance and the separate constrained test instance are implemented/offline-verified. No actual live permit, key rotation or routine budget activation. General `confirm-budget` refuses after any acceptance record; reopening needs separate review and consumption reconciliation. Earlier preparation/stage notes below remain historical.

Preparation update — 2026-10-22: [bounded live test/account/key plan](twelvedata-live-acceptance-plan.md) and [separate test PostgreSQL/minimum-role plan](test-database-isolation-plan.md) are concrete proposals, not activated changes. Dashboard snapshot is Basic8,67/800 day use; this is not current availability or live permission. Local account budget remains unknown and blocked. The first live path needs a one-symbol/one-attempt worker scope without reopening routine jobs. No database/container/role/HBA or migration baseline changes were made. Current state is in the latest project-overview checkpoint; original stage inventories below retain historical context.

Implementation update — 2026-10-22: owner approved A, minimal Research provider closure/config/quota state and narrow legacy guards. Local parity/autonomy acceptance passed with Brain and network denied. Actual account allowance remains unknown; TD acquisition is blocked pending explicit verified remainder and owner-authorized live use. launchd is preserved; only the broken cron entry was disabled. Old credential not revoked. [Current runtime/runbook/evidence](twelvedata-runtime.md). The problem inventory and original stages below retain pre-cutover context; full production packaging, migration ledger and future knowledge integration remain separate work.

Owner decision: Brain and Research remain independent. Research must eventually run without Brain code, mandatory Brain configuration or technical writes into the vault. UI/navigation/interface copy/user workflows and the notebook prototype are frozen. Legacy Brain source code and knowledge remain preserved. The owner does not currently use their runtime and does not require parallel operation. This is not deletion authorization. The later sole-consumer decision review below supersedes the original shared-coordinator recommendation.

## Target architecture and data ownership

Keep the present module layout. `lib/market`, `calendar`, `news`, `research` and `positions` use shared PostgreSQL identities, observations, revisions and publications; workers own collection/materialization, readers project retained data, Positions pin historical evidence. Do not create independent news/price/economy stores for a new feature. Brain remains the authority for original knowledge, separate from approved executable policy in Research.

| Problem / evidence | Target and benefit | Components / risk / validation |
|---|---|---|
| Python imports/config/throttle come from Brain | Provider implementation/configuration and one live allowance owner in Research; legacy acquisition disabled after approval | `fx_tracker_refresh.py`, `price_location.py`, Brain helper closure and clients. High: preserve exact provider labels, Warsaw/UTC session semantics, retry, cost and error handling; fixture parity plus isolated runtime without Brain before cutover. Requires quota decision below. |
| Configuration spread across root env, ingestion env, OpenAI file and Brain JSON | One explicit loader with process environment first, then documented Research-local secrets; value-free examples; no silent Brain fallback | Worker bootstrap/config; medium. Compare resolved non-secret configuration and precedence fixtures, redact failures. Moving actual credentials/rotation requires explicit approval; no secret values in docs. |
| Runtime TypeScript transpiler and cwd-relative worker assets | Explicit worker build/artifact containing scripts, policy data and prompts; one reproducible launch contract | `server-module-loader.mjs`, worker entrypoints, package metadata. Medium. Clean artifact with production dependency set, no Brain available, worker restart/exit tests. Avoid a new worker-service fleet. |
| Bootstrap duplicates incremental SQL; no applied ledger | Reviewed migration ledger/checksums and reproducible fresh bootstrap | `database`, migration commands. High for existing data. New fixture DB first; baseline existing schema without replaying destructive SQL; compare constraints/data before operational adoption. Baseline strategy needs approval. |
| Full gate falls back to operational DATABASE_URL | Require explicit local `research_test` target; fast child environments carry no inherited database URLs | `scripts/check*`, tooling tests. Low, reversible tooling change; reject before connection/subprocess. Implemented first below. This name guard is not a security boundary against a privileged user deliberately misconfiguring a test DB. |
| Fixture schemas/restore databases/builds accumulate | Dedicated test DB/role and per-run artifact manifest with explicit retain/cleanup policy | Tests, backup/restore tooling, CI. Medium/high. Never remove current retained evidence; lifecycle tests in disposable fixture environments. No cleanup policy enabled until approved. |
| Several unrelated pending features share files | Preserve work; review commits by dependency and hunks | Git/docs; medium. No commit/stash/reset now. Each later proposed commit must pass its scoped gate. |

## Provider allowance: current sole-consumer recommendation

Owner update: the test-runner guard is accepted; a shared coordinator is not approved. [Exact consumer/trigger/activity inventory, generated-input dependencies, A/B comparison and approval/change/rollback plan](twelvedata-single-consumer-plan.md) now recommends Research as the sole active Twelve Data consumer. Legacy code/data stay in Brain; disable acquisition only after consent, including browser/direct/scanner bypasses. Credential revocation, legacy guards, schedule changes, allowance transfer and provider extraction are proposed, not implemented. Do not design a coordinator for hypothetical future reuse.

Independent next stage implemented: `check:db:init` now reuses the accepted target guard before pool/SQL and passes its guarded environment to the catalog child. Fifteen scoped tests, lint and whitespace checks pass; no SQL bootstrap, full gate or provider call.

## Original provider recommendation — historical, superseded

The existing legacy limiter defines 8 symbol credits per rolling 60 seconds. This is the implemented allowance, not fresh verification of the vendor account's actual subscription or daily cap. No provider/account call was made.

Code/configuration checked again for this task:

- `market_context.py` and `morning_digest.py` use the same Brain key and shared `td_throttle.py`; Research calls that helper too.
- `levels_tracker.html` and `backtest_sma20.py` contain that same current configured key, but do not participate in the Python file lock.
- `backtest_hist_fetch.py`, `backtest_v11_fetch_td.py`, `backtest_m5_fetch.py` read the same vault config and use direct provider requests with their own pacing.
- The existing LaunchAgent schedules Brain's digest at 08:00. Presence of code/scheduling and recent throttle entries does not establish which consumer is currently making requests. Current interactive browser use and vendor-side daily consumption are unknown.

Copying the existing limiter into Research would create two independent 8-credit allowances. Reading the Brain lock without reserving in the same coordinator cannot guarantee a combined limit. An additional API key on the same account is not evidence of an independent quota. Removing old consumers or disabling schedules is not authorized.

**Historical recommendation (superseded; not current authorization):** approve a common coordinator outside the vault, owned by the existing Research backend, plus bounded legacy-client adaptation. All same-quota clients, including the browser Tracker, must reserve through it; no raw-key browser bypass. The initial reviewed call-site list is `td_throttle.py`, `market_context.py`, `morning_digest.py`, `levels_tracker.html`, `backtest_hist_fetch.py`, `backtest_v11_fetch_td.py`, `backtest_m5_fetch.py`, `backtest_sma20.py` under Brain's `morning-digest`. Exact patches, localhost access and failure behavior must be reviewed before Brain changes. Avoid a second independently operated service if the current backend can host the bounded coordinator. Durable reservation/unknown-cost behavior and offline failure semantics need contract tests.

Alternative: a Research credential/account with an explicitly independent provider allowance. This requires owner confirmation and provider evidence; no credential procurement or spend is authorized. Until one decision is made, runtime extraction is not implemented and no standalone throttle is introduced.

## Legacy workflow comparison

| Capability | Research coverage | Preservation / gap |
|---|---|---|
| Tracker cached startup, manual Refresh, provider labels, freshness/partial/error states | Native Daily, archive/cache, explicit jobs and tests | Preserve legacy 17-market/synthetic-DXY behavior where applicable; later pair expansion is a separate universe. Cold reconstruction remains expensive. |
| Shared Twelve Data throttling and Yahoo proxies | Current refresh reuses Brain provider helper | Still an external dependency; browser/backtest clients are not globally coordinated today. Do not claim whole-account budget enforcement. |
| Gap recovery, H1/H4/D1 acquisition and bounded revalidation | Existing Daily workers/context/research gates | Maintain price-only versus screening/full refresh separation, provider session identities, last-good data and missed-deadline behavior. No new paid review from GET. |
| Full digest: morning Markdown, rituals/reflection, Roy context, enriched prompts/session history | Only selected technical/calendar/context outputs bridge into Research | Personal publication, rituals and richer prompt workflow are not generally migrated. Keep Brain tools; do not recreate personal features in Research by default. |
| Roy ingest: source → brief → author index/log/bias → --roy update | No equivalent Research knowledge-ingest workflow | `roy.sh` runs a separate agent and then the narrower digest path. Preserve attribution and raw sources. Do not treat --roy as a full market refresh. |
| Old browser calculations/calendar/cache versus native Daily | Significant parallel behavior, with canonical terminal readers now shared across modules | These are migration/fallback implementations; archive only after owner usage acceptance and parity, never merely from lack of imports. |
| Old trade journal versus Positions | Persistent dashboards/revisions/captures/reflections exist | Different records/status meanings. Preserve original broker exports; no automatic historical merge or invented P&L. |
| Posting and future knowledge lookup | Static empty post arrays, draft, prototype; no vault search | Separate future work, frozen UI now. No RAG/CMS or auto-publication added. |

## Stages, acceptance and rollback

1. **Test runner protection (first implementation).** Explicit safe test target; no operational fallback; remove inherited DB URLs in fast children. Acceptance: pure configuration cases and actual rejected runner startup before Python/DB/typegen. Rollback: restore only this task's runner hunks/helper/tests; no data migration. Existing integration tests remain unchanged.
2. **Sole-consumer/configuration cutover (approval).** Use the exact A/B comparison and patch list in `twelvedata-single-consumer-plan.md`. Recommended A: Research owns runtime/config/state; disable legacy provider entrypoints/schedules and revoke exposed old-key access after separate consent. Transfer existing reservations without resetting period use; actual account allowance remains unverified. Acceptance: Research process concurrency/restart/state-transfer and denied legacy acquisition, then fixture autonomy. Rollback: preserve current consumption and enable at most one runtime; revoked credentials require an explicit valid replacement, not a code-only rollback.
3. **Provider extraction and launch packaging.** Small dependency closure in Research; explicit local secrets; no `sys.path` to Brain, mandatory Brain JSON or vault state writes. Acceptance: fixture parity and isolated complete refresh/worker startup with filesystem access to Brain denied and external requests replaced by fixtures. Then separately authorize live provider acceptance. Rollback: previous reviewed worker artifact/config with preserved source/version evidence.
4. **Migration accounting.** Approve baseline strategy; test empty installation and representative upgrade in a new isolated DB. Operational baselining is a separate action. Rollback: previous app artifact; preserve DB and use an explicit recovery plan for schema changes rather than pretending SQL rollback is always lossless.
5. **Test/artifact lifecycle.** Dedicated local/CI test DB and constrained role; opt-in retained failures and documented per-run ownership. Acceptance: public operational schema untouched, collisions/restarts isolated. Existing databases/schemas/backups/reports remain until a specific retention/deletion list is approved. Rollback: disable new lifecycle policy; retained data untouched.
6. **Optional offline inputs / later source connector.** Keep immutable file inputs with explicit root, hash manifest and provenance; no silent whole-vault fallback. File relocation is not required for every original Brain source. Implement only approved connection contracts. Rollback: select prior input manifest, never rewrite historical Position context.

Stages 2–5 need decisions at their concrete data/access boundaries; the overall backend review is approved, not an arbitrary rewrite. Tests do not claim live-provider availability, universal standalone packaging, data completeness or a trading edge. NZD/USD remains unconfirmed.

## Future Brain knowledge and trading-rule review contract

The owner has confirmed the requirements: opt-in allowed folders, paths/author attribution, content hash/version and saved snapshot, pinned Position history, no automatic publication or writes to Brain, and separation of reference material from executable policy. The initial connector/schema and privacy choices still need review; no search/watch/RAG/AI pipeline is implemented.

For a later explicit “check my system changes” command: compare the approved source snapshot hash with the selected current note; show an ordinary textual diff and the exact approved Research rule IDs connected to that source. Keep a reviewed mapping of source section/hash → policy ID/version → tests, rather than infer executable meaning from arbitrary prose. Prepare proposed policy changes and affected tests as a separate review package. Only owner confirmation can activate a new policy version; record approval/version and preserve earlier policy/context snapshots. A note edit alone never executes a migration, changes a rule or rewrites a Position. Continuous watching is outside scope.

## Git and verification boundaries

No Brain edits, UI changes, prototype changes, dataset/database/schema deletion, commit/push/stash/reset/clean/history/remote operations, paid calls, acquisition or schedule changes are part of stage 1. Preserve all previous pending work. Current tracked/untracked counts are not authorization to include unknown changes.

Suggested future groups: prior maintenance; existing lean Daily; HTF validity; Daily cache/workers; diagnostic evidence; prototype separately; then this foundation plan/test-runner protection as its own reviewed group (shared runner/docs need hunk selection). Order shared-file changes by actual imports/tests before any commit. A fresh snapshot for this task is a preservation baseline, not a claim that earlier uncommitted features are released.

Stage 1 verification: 14 scoped Node tests passed, including actual runner rejection with missing/operational targets before Python/SQL/typegen; scoped ESLint and `git diff --check` passed. No new broken local links. All 337 captured UI/prototype/library/ingestion/data/content files, all captured Brain files and both Git indexes retain their baseline hashes. The pre-existing missing refresh-discipline manifest remains an earlier documented evidence gap. No full/fast gate, provider request, paid call, app/worker autonomy runtime test, migration or database cleanup was run.

Changed files: `scripts/check.mjs` (fail-closed test target and tooling-test discovery); new `scripts/check-environment.mjs` (explicit target/environment guard); new `tests/tooling/check-environment.test.mjs` (configuration and real startup regression checks); this plan; `AGENTS.md` (current authorization boundaries); `README.md` and `docs/operations.md` (actual commands/limits); `docs/brain-research-boundary.md` (link historical audit to current stages); `docs/project-overview.md` (implemented checkpoint and open quota decision). All previous pending work was retained, no Git index/history operation occurred.

Brain runtime dependency remains. No application/worker autonomy acceptance can pass until the reviewed sole-consumer cutover is approved/implemented and the runtime closure/config/state are extracted; do not describe tooling isolation as completed provider migration.
