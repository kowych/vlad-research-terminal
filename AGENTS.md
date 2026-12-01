<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Соразмерные проверки и использование браузера

### 1. Выбирай минимальную достаточную проверку

Перед проверкой определи, какой конкретный дефект она может обнаружить. Используй профильный тест, проверку типов, HTTP/API или анализ кода, если этого достаточно.

Не запускай весь набор тестов и полный build после каждой небольшой правки. Повторяй проверки после новых изменений только в затронутой области, если нет признаков более широкой регрессии.

### 2. Браузер используй по необходимости

Браузерная проверка оправдана, когда нужно проверить то, что нельзя достаточно надёжно подтвердить иначе: реальную компоновку, responsive, focus, навигацию, сложное взаимодействие или браузерный баг.

Изменение текста, небольшой локальный стиль, серверная логика или уже покрытый тестами сценарий не требуют автоматического прокликивания всего приложения.

Проверяй законченный срез. Не открывай браузер после каждой промежуточной правки.

### 3. Не мешай браузеру владельца

Для оправданной проверки используй отдельную тестовую вкладку, профиль или изолированный preview, предпочтительно без перехвата фокуса.

Не управляй активной вкладкой владельца, не меняй её размер, язык, фильтры и режим окна. Если проверка требует вмешательства именно в текущую сессию владельца — сначала согласуй это.

Наличие браузерного инструмента само по себе не является основанием его использовать.

### 4. Не создавай побочных действий

Не нажимай в рабочем приложении Save, Delete, Refresh, Publish и другие изменяющие данные или запускающие внешние действия кнопки ради проверки без соответствующего разрешения.

Такие сценарии проверяй на изолированных тестовых данных.

### 5. Отчитывайся точно

Кратко укажи, что проверил и почему этого достаточно. Если браузерная проверка существенна, но не выполнена, обозначь конкретное ограничение.

Не скрывай отсутствие важной проверки и не добавляй проверки только ради количества.


## Living project memory

Read `docs/project-overview.md` before starting project work. Vlad has designated it as the primary project memory and working document: current implementation, verified outcomes, decisions, future ideas, open questions and next steps. Update relevant sections and the checkpoint after each meaningful task. Distinguish confirmed decisions, implemented facts and proposals; do not mark work complete without its required verification. Keep detailed migration history in `docs/fx-tracker-migration.md`. Preserve unrelated edits and existing historical records.

## Project boundaries and maintenance scope — 2026-10-22

Brain is an independent Obsidian knowledge vault; Research is an independent application. “Parent knowledge base” describes source ownership, not a parent directory, merged repository or launch dependency. Read `docs/brain-research-boundary.md` for verified current links and the proposed source/version contract. Filesystem access by an agent is not an implemented knowledge integration.

The owner authorized staged backend/configuration/launch/migration/test-infrastructure improvements; use `docs/technical-foundation-plan.md`. UI, pages, navigation, interface copy and user workflows remain frozen. Preserve the notebook prototype and existing unfinished work. The owner approved option A and only the narrow listed Brain provider guards/non-TD workflow preservation, broken-cron disablement and state/config transfer; no vault reorganization. That local cutover is implemented; use `docs/twelvedata-runtime.md`. No shared coordinator is approved. Preserve Brain sources/data and existing dirty work. launchd stays unchanged with non-TD digest flow. The old key is not revoked: do not claim factual account exclusivity. Owner supplied a Basic8 /67-of-800 usage snapshot, not a live spending grant; local Twelve Data account budget remains null and acquisition blocked. Use `docs/bounded-worker-test-db.md`: the bounded real-worker scope is implemented/offline-verified; no actual live permit has been issued. Never use general budget confirmation for the one-credit test. The owner explicitly keeps the existing key; regeneration/revocation is not an activation condition. Uncontrolled copied/open-page use remains a known limitation, so do not claim whole-account exclusivity. Fresh balance and explicit dated one-credit live permission remain required. Separate test PostgreSQL/volume/role and direct-entrypoint guards are implemented and locally verified. Working PostgreSQL/data, old databases/schemas and migration baseline remain protected; CI has not run. The remaining local HTTP acceptance is complete in an owned preview with verified test DB identity; use `docs/technical-stage-closure-2026-10-22.md`. Working preview3000 uses operational5432 and must not receive fixture writes. Existing background news/context activity prevents a global unchanged-DB claim; Positions/history are preserved. Technical work is closed: assess the existing notebook only; no new refactor or UI implementation without further authorization. See the current runbook and manifest. Migration baselining, major refactors and knowledge-connector implementation also require review. Do not create concurrent independent throttles for the same provider allowance. No paid AI calls, external collection or new schedules in this task.

Preserve Positions, original sources, historical data, datasets, backups and evidence reports. Do not hide useful unfinished work with broad ignore rules. Git commits, pushes, resets, clean, stash, history rewrites, branch deletion and remote changes require separate authorization. The owner's explicit narrow starter-asset cleanup authorization does not authorize data or evidence deletion.


## Approved production journal slice — 2026-10-23

The owner's later explicit approval supersedes the earlier UI/production freeze only for the minimal persisted journal described in `docs/journal-persistence-plan-2026-10-23.md`. Source and additive067 are implemented and verified in the dedicated test instance; **working067 still requires separate final approval**. Use `docs/journal-persistence-verification-2026-10-23.md` and the latest overview checkpoint. Keep the existing prototype flow/design; no unrelated UI/refactor, Brain/provider/AI call, legacy-data import/publication, dependency install, baseline adjustment, old database/schema deletion, commit or push. Both account types use private USD risk; public output is server-allowlisted R, including revisions/files. Preserve fixed original risk/parameters and exact image/history/known-time Daily links. No guessed money/R, lots/units, fill engine or statistics. Keep legacy journal-kind exclusions even during rollback; never run an unpatched Positions reader against a DB containing journal rows. All old dirty work remains protected. Do not begin another technical stage automatically.


## Working journal activated — 2026-10-24

Owner separately approved working067 and private smoke. It is applied and persistence is active on the verified `muklanovich_research`/5432; see `docs/journal-activation-2026-10-24.md` and latest overview. This supersedes the earlier working067-pending sentence only. Do not rerun067/bootstrap/baseline or start new work automatically. Preserve the retained private maintenance smoke, all existing records, backups and guarded reader exclusions. No old unpatched Positions reader may be started against journal data; use the activation evidence checker before any proposed rollback. R remains manual, not calculated statistics. No provider/AI/Brain/config/schedule/credential/commit/push or unrelated feature work is authorized by this completed stage.
