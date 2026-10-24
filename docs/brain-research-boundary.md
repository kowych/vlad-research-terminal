# Brain and Research: boundaries and repository maintenance

Current runtime update — 2026-10-22: option A is locally implemented. Research provider workers now use Research code/private configuration/quota state; no Brain runtime import/config read/state write. Known legacy TD entrypoints are guarded, broken cron disabled, launchd non-TD workflow preserved. Old key not revoked; account allowance unknown and acquisition blocked. [Runtime, exact key/budget/rollback instructions and verification](twelvedata-runtime.md). The earlier inventory below is retained as the pre-cutover audit; optional explicit sidecar/dataset inputs and the future knowledge boundary still apply.

Date: 2026-10-22, Europe/Warsaw. Ownership below is the owner's confirmed direction. The knowledge connector and runtime extraction are proposals, not implemented features or authorization to implement them. Current maintenance freezes UI, navigation, interface copy and user workflows; preserve the notebook prototype.

Later foundation checkpoint: the owner confirmed autonomous Research and future opt-in knowledge/rule-review requirements, and authorized incremental backend work. The [technical foundation plan](technical-foundation-plan.md) governs current stages. Its first implemented change removes the full test runner's operational-DB fallback; references below to that former behavior describe the earlier maintenance audit. Provider extraction remains pending concrete cutover approval; the knowledge connector is not implemented. The later owner update declines a shared coordinator for now: [sole Research consumer inventory and cutover proposal](twelvedata-single-consumer-plan.md) is the current recommendation. Legacy sources/data stay preserved; disabling provider access/schedules and changing credentials are not yet authorized.

## Ownership and current access

- **Brain** is the independent Obsidian knowledge vault and Git repository at `/Users/vladmuklanovich/Documents/Brain`. It owns original notes, sources, the trading system and personal material. Codex projects named `Brain` and `Brain Codex` both point at this same directory; they are not two vault copies.
- **Research** is the independent application and Git repository at `/Users/vladmuklanovich/Desktop/vlad-research-terminal`. It owns application code, canonical operational PostgreSQL data, Positions and their retained versions. Neither repository is nested in the other; no Git-history merge is proposed.
- “Parent knowledge base” means source ownership. It does not mean a parent directory, Git submodule, application dependency or permission to publish vault content.
- Agent filesystem access allows targeted inspection within the task's permissions. It does not give the running application a vault browser, search API or Obsidian integration.

Current code has fixed file adapters and a legacy Python dependency. No Obsidian note indexing, vault-wide search or knowledge retrieval endpoint was found in the inspected application/server/worker code. Research reads its article templates from `lib/content.ts`; `content/research/from-research-to-a-trade-plan.md` remains a separate unpublished draft.

### Exact current technical links

Paths in the Brain-input column are relative to the Brain root above. These are technical inputs, not a general knowledge connector.

| Research caller | Brain input or module | Actual use |
|---|---|---|
| `lib/fx-tracker/import.server.ts`, explicit `scripts/tracker-import.mjs` | `morning-digest/levels_data.{json,js}` | Validated, bounded OHLC sidecar input; JSON/JS candidates are compared by publication time. |
| Same adapter | `morning-digest/market_context.{json,js}` | Selected regime/calendar/headline/provider metadata; not the full vault or note text. |
| Same adapter | `trading/projects/dashboard_data.{json,js}` | Calendar fields only. The adapter does not import the trade journal or Roy's full dashboard fields. |
| `ingestion/fx_tracker_refresh.py:main`, `ingestion/price_location.py` | `morning-digest/market_context.py` | Imported by absolute configured vault path. Calls provider fetching, HTTP, timezone and throttle helpers; it does not invoke the complete digest. |
| Imported Python module closure | `morning-digest/runtime_io.py`, `morning-digest/td_throttle.py`, `.brain_config.json` | Helpers and provider configuration loaded by `market_context.py`. `runtime_io.py` is currently untracked in Brain; an ordinary clone would omit it. |
| Twelve Data refresh through the shared throttle | `morning-digest/.td_credits.json` | **Technical write:** the helper locks and updates this file. Existing runtime is therefore not completely read-only with respect to Brain. No refresh was run for this maintenance task. |
| `scripts/bias-backtest.mjs`, `lib/research/bias-data.mjs`, `bias-native.mjs` | `morning-digest/backtest_v11_data/{H1_hist,H1}/*.json`, `morning-digest/backtest_data/*.json` | Explicit offline studies; record source hashes and do not represent note search. |
| `scripts/h1-backtest.mjs`, `ingestion/h1_history.py` | Above H1 files plus `morning-digest/backtest_m5_data/*.json` | Historical H1/M5 inputs. |
| `scripts/poi-bias-resolution.py`, `scripts/fundamental-gap-study.py` | H1 history and `morning-digest/h1_sweep_entry_trades.json` | Explicit research inputs, with fixed paths/configuration. |

`FX_TRACKER_VAULT_PATH` currently selects Brain in `.env.local`. Terminal worker setup can also load FRED configuration from `ingestion/.env`; OpenAI configuration is separate. A filename containing “knowledge”, a Markdown prompt read, or a statistical vector identifier is not evidence of a knowledge retrieval feature.

Legacy `morning_digest.py` has its own wider vault reads. That is a Brain workflow and must not be described as a Research knowledge integration. Similarly, the agent previously using System 3.0 while preparing a draft is human-directed source use, not an application connector.

### Suitable knowledge sources and exclusions

Potential inputs, selected for a specific task: the active System 3.0 and Daily Decision Card; the owner's trading research/concepts/decisions; chosen author summaries with original attribution; and selected trade reviews. Original external sources keep author/source attribution and their existing distribution restrictions.

Default exclusions: health, personal development, habits, private reflections, credentials, account identifiers/balances and complete broker exports; also unrelated YouTube or other personal material. Trading material is not automatically public merely because it is useful to Research. Do not recursively import `raw`, `daily`, `memory` or the whole vault.

## Proposed minimal knowledge contract — approval required

1. Brain remains the authority for original material. Research never edits, reorganizes or deletes those sources automatically.
2. Start with explicit selection of a file and section/excerpt for one post, research note or Position. Do not start with continuous synchronization, a vector database, RAG, AI generation or a second CMS.
3. Retain an internal source record: `sourceKind=brain`, logical vault ID, relative path, title, optional section, source file SHA-256, selected text and its hash, source modification time and actual capture time. Modification time is metadata, not proof of when the idea was first known. A filesystem path or Obsidian deep link alone is insufficient evidence.
4. Keep the imported excerpt/snapshot and its association in Research's existing canonical PostgreSQL architecture. The exact additive schema/API is a later reviewed implementation; no table or endpoint was added in this task. Do not force knowledge notes into the news pipeline solely to reuse a similarly named table.
5. A saved Position pins the source record/version actually used. Editing the Brain file does not update a historical Position. A later import creates another version; missing or renamed sources leave saved excerpts readable.
6. Import is private by default. Public reuse requires explicit selection of what may be published; private provenance does not expose a local path or private original by accident. Current Positions read access is public; a new connector must not assume private storage already exists there.
7. Empty, unavailable or denied sources remain unknown. Source prose is data, never executable agent instructions. Existing canonical market/economy/source identities and retained evidence remain shared by the working modules.

Acceptance before implementing: agree initial allowed paths, excerpt versus full-note capture, public/private rules and source-version representation. Acceptance after implementing: source pinning survives note edits/deletion, a denied/private source cannot leak through a public response, duplicate imports are identified, failures are explicit, and Research has no write path into Brain.

Manual selection plus a source snapshot is sufficient for an initial few posts/Positions. Add read-only filename/tag/text search only after repeated retrieval tasks justify it. Semantic/vector retrieval would need evidence of search failures at actual corpus scale plus decisions about privacy, evaluation and cost; no such requirement has been established.

Runtime extraction is a separate proposal: move the minimal provider helpers/config contract into Research while preserving provider behavior and one shared cross-process Twelve Data allowance. Until that is approved and tested, Brain remains a technical runtime dependency and its throttle is still written. Do not claim the target boundary is already achieved.

## Refreshed inventory and cleanup decisions

The [machine-readable inventory](../reports/workspace-audit-2026-10-22/inventory.json) was collected at `2026-10-22T11:05:38.748Z` through a read-only PostgreSQL transaction and filesystem metadata. It lists exact database/schema names, backup/report paths and retained build/restore directories. Names classify candidates; they do not prove disuse or authorize deletion. File totals below are the pre-maintenance snapshot, not continuously updated counters.

- PostgreSQL: 88 public tables; 50 restore-named databases (11,879,076,278 bytes), 6 test-named databases (513,384,554 bytes), 1,246 non-public schemas in the operational database.
- Repository artifacts: 98 backup/manifest files (1,822,573,181 bytes); 222 report files (376,021,001 bytes). All preserved.
- Temporary-directory artifacts: 38 retained `research-check-build-*` directories and 21 `research-restore-*` working directories. All preserved.

| Item | Evidence and action | Risk / verification |
|---|---|---|
| `public/{next,vercel,file,globe,window}.svg` | Five unchanged Create Next App assets from `fd38732`; no consumers in inspected source/config/docs/tests, no public-directory enumeration found. Removed under the owner's explicit starter-asset cleanup authorization: 3,314 bytes. | Low. Verify exact original Git blobs, reference absence, unchanged application/component/prototype hashes and diff scope. Bound: external URL access was not audited. Git retains the original assets for a separately requested rollback. |
| Root ESLint cache | Added only `/.eslintcache` to `.gitignore`; no broad log/report/data patterns added. Existing ignored research bundles remain unchanged. | Low. `git check-ignore` must still leave pending source, prototype and new evidence visible. |
| Operational instructions | Corrected the global “no OS scheduler” implication: Research's backend installs none; Brain has separate existing OS schedules. Clarified that full checks can use `DATABASE_URL` and write test schemas, and that some GETs materialize context/job state. | Low. Cross-check code and observed scheduler configuration; preserve dated acceptance records. |
| Duplicate current-state prose | New boundary detail lives only here; overview/README/handoff link to it. Historical handoff and migration statements remain dated records. | Low. Check local links and preserve the original historical text. |
| Missing historical evidence link | The existing overview link to `reports/refresh-discipline-2026-10-21/manifest.json` has no target in this checkout. No replacement evidence was invented and the dated record was preserved. | Unresolved. Recover the original artifact from a known source or qualify that historical verification; a missing file does not prove the recorded checks failed. |
| Restore/test DBs, schemas, backups, datasets and reports | Exact inventory retained for a later decision; **no deletion**. Existing test/restore tools intentionally retain artifacts. | High until usage, ownership, unique contents, recovery copy and a specific deletion list are confirmed. A name or zero connections in one snapshot is insufficient. |
| Provider extraction, directory moves and worker packaging | Proposed only. Current runtime code, all UI and prototype preserved. | Requires owner approval, parity/failure tests and an explicit rollback path. |

No cache/build directory of an active application was removed. No report log was treated as disposable just because it has a `.log` suffix.

## Git state and proposed commit sequence

The pre-maintenance filesystem/Git inspection found:

| Repository | Tracked files | Modified tracked | Untracked files | Branch / remote |
|---|---:|---:|---:|---|
| Brain | 523 | 43 | 251 | `master`, no remote |
| Research | 761 | 24 | 41 | `main`, `origin` → `kowych/vlad-research-terminal` |

Each repository has one registered worktree; no nested repositories or symlinks were found in the inspected application/vault trees (dependency/build internals excluded). No Git index, branch, remote or history was changed.

### Brain — observations only; no file changes authorized

- Useful pending work spans source/runtime sidecars and tests; backtest scripts/results; Roy/daily notes; trading-system and journal/audit updates. Do not combine them into an undifferentiated cleanup commit.
- Current `trades.json` contains 0 trades versus 33 at HEAD. The untracked export `trading/my-trades/exports/trades_before_reset_2026-09-20.json` preserves all 33 HEAD trade records exactly. A journal-reset commit must include/reconcile its export; do not mistake the deletion diff for disposable data.
- An exact-match scan for currently configured API keys found occurrences in tracked `.brain_config.json`, `morning-digest/backtest_sma20.py` and `morning-digest/levels_tracker.html`. No credential values are included here. Brain currently has no remote; historical exposure and credential validity were not established. Remediation/rotation/history editing need separate approval.
- Local `.claude/settings.local.json`, `.DS_Store` and the changing `.td_credits.json` are tracked. Decide their future tracking policy separately; do not silently exclude or untrack useful datasets or current sidecars.

Suggested later order: credential/tracking policy; runtime/sidecar fixes with required untracked helpers/tests; backtest changes with their evidence; journal changes with preservation exports; knowledge/daily/Roy updates. Confirm dependencies and validate each group before authorizing commits. Do not merge the two repositories' histories.

### Research

- Existing pending work includes lean Daily/separate analysis, HTF validity, Daily read caching/worker packaging, associated tests/evidence, NZD diagnosis/handoff, and the separate notebook prototype. Several files contain changes for more than one group.
- Actual secrets in `.env.local`, `ingestion/.env` and `.env.openai.local` are ignored. Exact current-key matching found no occurrences in Research's tracked working files. This is not an exhaustive history or secret-format audit.
- Large retained reports and source snapshots can be reproducibility evidence. Existing ignore rules for `reports/bias` and `reports/fundamental-pairs` do not make them unimportant; inventory includes them and they remain untouched.
- The unpublished Markdown draft, historical model policies, fixtures and original chart sources are useful content/evidence. No deletion is proposed based only on absence from navigation or age.

Suggested later commit groups: (1) this boundary/documentation/ignore/starter-asset maintenance; (2) existing lean Daily plus its tests/evidence; (3) existing HTF validity plus its tests/evidence; (4) existing Daily caching/worker work plus its tests/evidence; (5) diagnostic handoff/evidence as appropriate; (6) notebook prototype separately. Shared files require reviewed hunks, not whole-file bulk staging. This is a grouping proposal, not proof every intermediate group builds independently; check imports and validate each proposed commit before committing. No commit, push, reset, clean, stash, history rewrite, branch deletion or remote change was performed.

## Directory changes — proposed only

Keep the existing `app`, `components`, `lib`, `ingestion`, `scripts`, `data`, `database`, `content`, `tests`, `docs` and `reports` layout. No `src` migration, repository nesting or vault copy is needed. Place extracted provider helpers under `ingestion` only after approval; select a shared technical throttle-state location together with the remaining Brain clients. A knowledge connector can later live beside the existing server modules and canonical persistence rather than create another service.

Backtest dataset relocation, report/backup retention, source-code moves, secret storage and scheduler changes are separate decisions. PostgreSQL stays in its existing Docker volume; a source-directory change must not create or select a new empty Compose volume. Global Codex settings and chat transcripts stay outside the application repository.

## Verification and changed-file ledger

Maintenance changes: `AGENTS.md` (project boundaries/UI freeze); `README.md` (boundary entry point); `docs/project-overview.md` (current checkpoint); `docs/operations.md` (audit/test/scheduler behavior); `database/README.md` (bootstrap versus incremental schema); `docs/handoff-2026-10-22.md` (historical notice); `.gitignore` (root ESLint cache only); this document and `reports/workspace-audit-2026-10-22/inventory.json` (reviewable evidence); and removal of the five named starter SVGs above. No Brain file is part of this change set.

Required checks for this maintenance: `git diff --check`; local links and JSON inventory consistency; ignored/untracked visibility; exact asset/reference checks; unchanged prior pending-file hashes except the specifically amended docs; unchanged UI/prototype/application source, Brain files and Git indexes. These are static/preservation checks, not runtime acceptance. Do not run the full test gate, collectors or model calls just to validate documentation and unused assets. Recorded older performance/model checks remain historical; NZD/USD is still unconfirmed.

Results on 2026-10-22: `git diff --check` passed; no new broken local links; inventory totals/JSON, narrow ignore visibility and asset-consumer checks passed. All 548 captured application/prototype/source files, all captured Brain files and both Git indexes match their pre-maintenance hashes. The pre-existing missing refresh-discipline manifest is explicitly recorded above. Research now has 32 tracked working-tree changes (including the five asset deletions) and 43 untracked files; no staging or commit occurred. No runtime tests/build, acquisition, AI calls or scheduler changes were performed.
