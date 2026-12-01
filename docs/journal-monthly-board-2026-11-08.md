# Monthly Journal: Open → Observing → Closed — 2026-11-08

**Применено к localhost:3000.** Build `QCbEzXxh0uAImnaNGKRxB`, permanent runtime `backups/journal-board-20261108/runtime`, listener36939/parent36908 при приёмке. Только7 согласованных файлов поверх ранее проверенного questions runtime. Предыдущий полный build `qzbdgEFDHKUHgUqyMVGoL` сохранён; [возврат](../backups/journal-board-20261108/RECOVERY.md). Старый runtime можно вернуть без преобразования/отката данных. Внешняя публикация не запускалась, публичный сайт остаётся на revision41.

## Поведение

Owner-месячный обзор показывает три раздела строго в порядке Open → Observing → Closed. Desktop — три равные колонки с тонкими вертикальными границами; до760px — сверху вниз с горизонтальными разделителями. Стиль A, без drag-and-drop. RU: «Открытые позиции», «Наблюдение», «Завершённые».

- Open: есть положительный остаток хотя бы одного активного entry по существующим записанным процентам close. Завершение наблюдения этот приоритет не меняет.
- Observing: остатков нет, наблюдение не завершено. Полное закрытие входов не завершает наблюдение; старые записи без completion здесь, если нет остатков.
- Closed: остатков нет, наблюдение завершено или отменено. Явный resume имеет приоритет над старым cancel. Removed entries/связанные архивные события исключены; торговые данные не переписываются.

Это read-only распределение, не новая lifecycle-модель. SQL соответствует существующим `execution()`/`observation()`, включая шестизначную точность оставшегося процента. Никаких auto-close, денежных результатов, R или торговых выводов.

На карточке только инструмент, LONG/SHORT, заголовок/краткая авторская мысль, фактическое savedAt, Entries/Updates. Убраны отдельные Original RU/EN и completion/review-подписи. Выбор текста остался через AuthorCopy/current sourceRevision; существующее объяснение отсутствующего перевода сохраняется только при таком отказе. Авторские данные/история не удаляются. Дата `8 Nov 2026, 16:29`, без Last saved/Europe/Warsaw; используется Warsaw/DST, RU — локализованный короткий месяц, без добавочного «г.».

## Пагинация и доступ

Сохранена общая страница максимум50 идей, порядок updated_at DESC/id DESC и микросекундный cursor/asOf. Фильтрация месяца/membership, инструмента, поиска и существующего observation/review выполняется до пагинации. Group totals считают весь отфильтрованный результат при том же watermark, независимо от текущих50 карточек. Сумма трёх counts равна total. Если у раздела есть идеи на других страницах, показывается «На этой странице нет идей этого раздела», а не ложный нулевой счётчик. Переход Next page продолжает общую выборку; весь архив не загружается в браузер.

Один SQL-вызов на страницу, ограниченный list DTO; нет дополнительных клиентских запросов по каждому entry/идее и загрузки private execution payload. Развёрнутый Journal/summary и старые ссылки остаются прежними. Месяц/filter/q/after/observation сохраняются в overview return URL; изменение фильтра сбрасывает cursor. Guest/static DTO и доступ старых private идей не расширены.

## Проверки

| Проверка | Доказательство |
|---|---|
| Guarded55432 |5 PASS: прежний bounded reader/HTTP privacy/language + новая выборка64 идей. Partial/full/no close, completed+remaining, deleted entry, cancellation/resume, несколько entries, округление минимального остатка. SQL-группа сверяется с существующими execution/observation, не с копией тестового алгоритма |
| Пагинация/фильтры |50+14 записей с одинаковым updated_at, без дублей/пропусков, стабильные totals на обеих страницах; filter/search и completed до LIMIT, empty counts0. Отдельно проверен один SQL-вызов. GET не меняет fingerprint команд/revisions/memberships/cache/session |
| Pure/render |3 PASS: фактический Board SSR, порядок/единственность карточек, разрешённое содержимое, EN/RU/current translation, context URL, empty/other-page states, компактная Warsaw date + летнее/осеннее DST |
| Прежние регрессии |6 PASS: F1 form-key/return, F2 невозможные даты/leap day/точные microseconds, смешанный language fallback |
| Один связанный preview | Собственная скрытая IAB-вкладка, guarded preview55171: EN1280/dark, три колонки,57 total/50 displayed/19 в каждой группе; filter+q → translated конкретная идея → возврат с теми же параметрами; RU390/light, одна вертикальная колонка Open→Observing→Closed, scrollWidth=390. Скриншоты сохранены. Никаких Save/Delete/Refresh/Publish и активной вкладки владельца |
| Types/lint/build | Standalone runtime tsc, scoped ESLint и финальный production build PASS. После исправления доступного имени счётчика пересобран окончательный срез и повторены только board-render/затронутый lint; DB-сценарии не менялись |
| Working acceptance | Новый build manifest и compiled board chunk побайтно совпали с runtime. Read-only owner projection реальных6 идей: Open0/Observing5/Closed1, сверена с исходными entry/follow-up. Guest/expired publication403; guest API без USD/risk/accountId/history; выбранная историческая идея, Journal/Positions200 |

Тесты: [SQL/API](../tests/journal/owner-overview.integration.mjs), [board/render/date](../tests/journal/overview-board.test.mjs), [preview](../tests/journal/overview-board-preview.mjs). Логи `/tmp/journal-board-{db,regressions,ui-unit,lint,lint-final}.log`; types/build, screenshots и deployment evidence — `backups/journal-board-20261108`. Preview после приёмки остановлен, fixtures сохранены.

## Сохранность и ограничения

До cutover проверены рабочие `muklanovich_research`/5432 read-only, отсутствие активных jobs/workers/publication/translation. До/после все18 контрольных групп данных/cache/истории/изображений/сессий и env SHA совпали. Нет production Save, миграций, новых зависимостей, AI/provider/Refresh/upload/переводов/Git-операций. Repair публикации и два поля исходной оценки из предыдущего среза сохранены. Остальной root WIP/Daily/collector не развёрнут.

Проверка owner UI выполнена только в guarded preview, рабочую owner-сессию не перехватывали; рабочая owner-проекция проверена тем же reader read-only. Реальные production записи не создавались для получения примера Open. Гостевой общий instrument-summary обзор и внешний static сайт этим owner-пакетом не перестроены. Полный браузерный аудит не проводился. Следующий этап не начат.

[Deployment](../backups/journal-board-20261108/deployment.json), [working board proof](../backups/journal-board-20261108/board-runtime-smoke.json), [before](../backups/journal-board-20261108/before.json), [after](../backups/journal-board-20261108/after.json).
