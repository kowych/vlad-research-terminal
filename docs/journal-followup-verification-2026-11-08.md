# Journal follow-up: оба этапа применены — 2026-11-08

## Рабочий результат

localhost:3000 обслуживает **`r1lE8FFDSROjBJqG4Hbek`**, permanent runtime `backups/journal-followup-20261108/runtime`; cutover22:22:38UTC, listener48778/parent48747. HTTP build manifest совпал с новым файлом; новый Journal JS реально получен по HTTP.26 согласованных файлов наложены на предыдущий exact runtime;2600 остальных исходных файлов совпадают с предыдущим runtime, всего2626 manifest fingerprints. Root dirty tree не развёрнут целиком. [Deployment receipt](../backups/journal-followup-20261108/deployment.json).

## Этап1 — исправления и управление наблюдениями

- F01: явный приоритет `[data-idea-heading]`; фокус выбранной идеи —h2, восстановленного входа —h4. Прямой route использует тот же helper.
- F02/F03: RU→EN и EN→RU через существующие targets/tasks/worker/budget. Явные source/target, стабильный fingerprint независимо от JSONB-порядка, current revision identity при enqueue/response/apply; другая редакция/пара не reuse. Сохранена совместимость старых RU→EN task keys/failed-terminal статусов. Initial questions, custom pattern, updates, review входят в контракт. Одна честная localized missing/stale/partial notice на author record. GET/переключение языка не запускают перевод.
- Старый publication pipeline проверен дополнительно: найден и исправлен32-bit cast revision, несовместимый с существующими48-bit file-publication revisions. Отдельная прежняя integration suite теперь PASS, включая late response, terminal failure, immutable source, full snapshot, UTC budget, detached worker без настоящего HTTP. Старое ожидание reuse предыдущей редакции заменено на согласованный запрет reuse; это не ослабление проверки.
- Четыре прямых действия: Record entry/Add update/End observation/Delete observation. Completion guards/Resume/Edit/review и отмена до входа сохранены. Purge dialog показывает original title/instrument, all-month consequences/counts; safe initial focus, Escape/Cancel, version409/reload и typed exact confirmation. Public removal произойдёт через существующую публикацию после реального Delete.
- Полностью убраны фильтры overview; Prev/Next и bounded50 pagination сохранены, old API filters доступны прежним клиентам. Старые UI filter/q/observation сбрасывают несовместимый cursor/return. Counts справа на baseline; понравившаяся Closed-композиция сохранена. Single reader image+30% desktop/clamp mobile; multi-image сетка прежняя, editor grid не увеличивается.

## Exact purge и069

Владелец разрешил **только установку069**, ответ: «Разрешаю установить только миграцию069». Установлена после guarded-проверок и финального build, verified `muklanovich_research`/5432, рольresearch/schema public. SHA256 **`cb0e9196bd8abb5a0b72648aa782c7282fe8bbf842baa64489d8f3528976b303`**, утверждённый SQL не менялся. До DDL точные5 trigger definitions и10FK совпали с предварительным исследованием. [Approval и отрицательные проверки](journal-purge-069-approval.md), [installation receipt](../backups/journal-followup-20261108/migration-069.json).

Функция exact UUID удаляет owned memberships/entries/reviews/context/images/revisions/commands/current+archived translation payloads в одной транзакции. Existing publication advisory lock и parent→task locks предотвращают старый snapshot/translation resurrection. Неизвестная зависимость полностью откатывает транзакцию. Обычные immutable UPDATE/DELETE и чужой UUID запрещены; нет DISABLE TRIGGER/replication-role bypass/CASCADE. Бюджет, shared months/summaries/files/market history сохраняются. Capability после установки пуста; fixed search_path и revoke PUBLIC EXECUTE проверены. **Рабочих DELETE/реальных удалений0.**

Delete-only publication sticky при coalesced Save до завершения текущего request revision; AI-backfill пропускается. Guarded настоящий purge→worker→mock build/upload проверяет lock, superseded snapshot и upload failure без resurrection. Реального upload нет. Удаление в продукте необратимо; backups/старые внешние копии не стираются автоматически и глобальный purge не обещан.

## Этап2 — ручной expected RR и записанный R

Expected RR optional, положительное ручное число, отдельно от actualR; create/edit/save/read/history/public allowlist/export. Не вычисляется из stop/targets, исходные риск/Daily/manualR не меняются. Actual — существующие close contributions, без второго независимого итога. Добавлено исправление даты/R одного close event с сохранением предыдущей версии и guards; чисто числовая correction не запускает авторский перевод.

Closed P/L виден только при действующих входах, полном закрытии всех и известном R каждого вклада. Нет входов/missing/partial — поля нет, записанный0 остаётся0R. Месячный итог — уникальные текущие close events всех Journal ideas за Warsaw-месяц, независимо от memberships/group/page; remove/restore/purge/date/R correction учитываются. Известная неполная сумма явно подписана; нет известных вкладов — числа нет. SQLnumeric/decimal sum устраняют ложный почти-ноль. Текущие рабочие November6ideas: Observing1/Open0/Closed5; monthResult known0/missing0/resultRnull, поэтому искусственного0R нет.

## Проверки и доказательства

- Финальный focused pure/render набор20 PASS: focus, pair/revision identity, record fallback, no-filter canonical routes, lifecycle/navigation, board true0/missing. [Лог](journal-followup-evidence-2026-11-08/profile.log).
- Финальные stage1+N6 guarded suites6 PASS. Exact purge/rollback/foreign UUID/late enqueue/running translator; обе пары через fake transport; RR/close correction/save-reread/history/private DTO;63ideas50+13, no/missing/zero/partial/multiple/removed/restored results; cross-month/no-membership closes, Warsaw DST/boundaries. [Лог](journal-followup-evidence-2026-11-08/guarded-final.log).
- Existing owner-overview+entry-management10 PASS; прежняя author translation suite1 PASS; delete-only publication suite1 PASS. Реальные HTTP/AI/upload подменены только на внешних границах. Логи в [evidence](journal-followup-evidence-2026-11-08).
- Один связанный own hidden IAB проход: owner login, board→exact idea focus; closeR3.2→2.8→month/card; expectedRR0 visible error→3.5; entry remove/restore focus; purge safe dialog/Escape/Cancel без удаления; pair→multi→Back; RU notices; EN1440dark/RU390dark/RU320light; no overflow, count-right,1/2/3 images, viewer selected image/Zoom/Escape/opener. Desktop single691.47px против прежней cell531.90px (+30%); mobile267.20px=container. [UI facts](journal-followup-evidence-2026-11-08/ui.json), [desktop](journal-followup-evidence-2026-11-08/overview-desktop.png), [mobile](journal-followup-evidence-2026-11-08/overview-mobile-ru.png).
- Ограничение браузерного прохода: последнюю New idea Cancel/месячный Back/Forward проверку отклонила автоматическая проверка безопасности браузера. Повтор/обход не выполнялись; эти финальные действия не заявлены как вновь проверенные в UI. Нормализация/возврат покрыты профильными регрессиями; создание до Cancel было открыто с month-only return. Активная вкладка владельца не использовалась.
- Standalone TypeScript PASS, scoped ESLint PASS, финальный production webpack build PASS. После UI найдено только серверное исправление bigint revision; оно проверено прежней translation integration suite, types/lint/final rebuild; лишний UI-аудит не повторён.
- Working HTTP: manifest и новый JS совпали; Journal historical URL+review200, Positions/Daily/Macro200, guest/expired owner-overview+purge-preview403, guest new307/login; guestDTO без USD/risk/account/history/corrections. Exact working owner reader выполнен forced read-only5432. [Smoke receipt](../backups/journal-followup-20261108/working-smoke.json).
- До/после cutover18 data/env/session fingerprints совпали; jobs/workers/publication/translation locks отсутствовали. Это ограниченный интервал применения, не утверждение неизменности данных за всю длительную работу: владелец ранее менял записи/публикацию параллельно.

## Что осталось и возврат

Реальных AI/provider/Refresh/upload0, production test Save/Delete0. Existing EN backfill только dry-run:6 targets, резерв **$0.042191**, доступно на snapshot$0.998708; это не списание и не разрешение на вызовы. Missing: EUR/JPY root+review; review/update0952729f…; update5ae0e3e0…; update54d29db6…. [Точные IDs/revisions/reserve](../backups/journal-followup-20261108/backfill-dry-run.json). Эти RU-переводы пока не созданы; чтение страницы/этот deploy их не создают. Budgets/model/caps не менялись.

Реальный Delete и последующее внешнее удаление не проверялись на пользовательских записях; это сознательное ограничение. Внешний сайт этим пакетом не публиковался. Старый полный runtime/build `j-gCK4zDT6XmZMqwiJkL_` сохранён. [Порядок возврата](../backups/journal-followup-20261108/RECOVERY.md): без active jobs остановить только подтверждённый новый listener, запустить прежний runtime существующим npm start; данные/env/сессии не откатывать.069 остаётся additive; старый UI не вызывает purge. Старый worker не умеет EN→RU — перед возвратом проверить queued tasks. Возврат runtime не восстанавливает будущую физически удалённую observation. Нет Git-мутаций, изменения Daily/Macro/бюджетов/статистики или следующего этапа.


## Follow-up completed — 9 November 2026

The exact six-record dry-run referenced above was executed once under separate explicit approval:6 currentRU translations,6calls, confirmed$0.000537 against fresh upper reserve$0.042191; no global backfill/retries. Manual R without mandatoryUSD is implemented and deployed separately. See [current acceptance](journal-manual-r-verification-2026-11-09.md); earlier dry-run/pending statements remain historical.
