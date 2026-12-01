# Journal — применение к localhost:3000, 5 ноября 2026

**Применено:** R2-01 + F1/F2, R2-02 (идея и формы A), управление входами (исправление, SL/TP/manual close, удаление/восстановление). Рабочий build — **`00oHGmyWUML3hKdIoo0-5`**. Это фактическое обновление приложения, не новый isolated-ready. Весь R2 не объявлен завершённым.

## Состав и согласованность

18 изменённых/добавленных runtime-файлов Journal/root-owner-start побайтно совпали с финальным принятым source/build-снимком R2-02. Использованы [приёмка R2-01](r2-01-journal-a-verification.md), [закрытие F1/F2 и R2-02](r2-02-journal-a-verification.md), [управление входами](journal-entry-management-2026-11-04.md). Прежний build `NxXe1vL4V-xbeOu5o21jq` подтверждён HTTP-manifest и процессом до замены.

В сравнении с сохранённым source-manifest предыдущего применения обнаружены и **не включены**:

- `lib/fx-tracker/daily-sma-inputs.ts`;
- `lib/fx-tracker/daily-sma.server.ts`;
- `lib/fx-tracker/manual-refresh.server.ts`;
- `ingestion/daily_sma.py`;
- `ingestion/twelve_data.py`;
- вспомогательный `scripts/check-tests.mjs`.

Пять runtime-изменений Daily/collector и один test-runner остались WIP в основном checkout; в применённом снимке использованы их предыдущие рабочие версии. Они дополнительно сохранены в `backups/journal-deployment-20261105/wip-before/`. Candidate-адаптеры, методология, схема, доступ, visibility/enqueue/переводы/export не менялись.

Рабочий процесс запущен прежним способом `npm start -- --hostname 127.0.0.1 --port 3000`, но из единого постоянного снимка:

`/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/journal-deployment-20261105/runtime`

Next page/API и detached scripts используют один cwd/source. Существующие `node_modules`, `.venv`, `var` и env доступны из прежних путей; записи/байты изображений/сессии находятся в той же рабочей БД. Новой системы deployment, сервиса, расписания или зависимости не создано. Основной checkout не переключался и WIP не переписывался. Его `.next/BUILD_ID` остаётся старым: **он теперь не является маркером обслуживающего процесса**.

## Preflight, build и применение

Проверены `muklanovich_research`/5432, роль `research`, `default_transaction_read_only=on`. Перед обоими переключениями: активных Daily/pair/Macro/news/calendar jobs, operational workers, publication lock и текущего author-translation task нет. Активные задачи не прерывались.

Сохранены полный прежний compiled build, необходимые runtime-source/config, копии env и manifest/hash receipts. Финальный build прошёл вместе с TypeScript; внешняя сеть во время сборки запрещена, БД read-only. Использованы **исходные локальные Geist/Geist Mono** из предыдущего build, без Google-запроса. Две пробные сборки с унаследованным fixture-font/cache не применялись; финальная сборка проверена после удаления этого влияния в отдельном временном build-каталоге. Runtime-код приложения не исправлялся.

Первая проверка запуска дала ложный timeout из-за разницы `/tmp` / `/private/tmp` в macOS. Сервер уже работал; обратный запуск получил EADDRINUSE и не заменил его. Путь нормализован, реальный listener/cwd/manifest проверены независимо. Затем тот же build перенесён в постоянный локальный снимок и повторно запущен, чтобы работа приложения не зависела от очистки `/tmp`. Финальный listener на момент отчёта: **91851**, parent **91806**. После этого HTTP-manifest снова побайтно совпал с compiled artifact; SHA 1531 файлов source-снимка совпали. Следующий запуск — из постоянного runtime, не из временной папки.

## Проверки и их границы

Ранее полученные 43 профильных R2-02/F1/F2 проверки и отдельная приёмка управления входами использованы повторно как доказательства неизменённых команд, validator, конфликтов, image/history/privacy и UI. Их количества не складываются: suites пересекаются. Полная матрица устройств/тем и записи в рабочую БД не повторялись. Scoped lint предыдущего неизменённого source использован без повторного запуска.

| Проверка | Фактическое доказательство |
| --- | --- |
| Новый рабочий build | Listener/cwd + `/_next/static/00oHGmyWUML3hKdIoo0-5/_buildManifest.js`200 и точное совпадение с файлом; после окончательного restart проверено повторно. |
| Owner-сессия/start | Существующая Brave owner-сессия сохранилась. Переход по логотипу `/` привёл к `/journal`. После смены build старая клиентская вкладка отрисовалась некорректно; свежая отдельная вкладка показала новый обзор. Сессии не создавались и не заменялись. |
| Обзор A | В рабочей новой вкладке: ноябрь,6 идей, counts, поиск/инструмент/месяц, исходный язык, реальные Last saved/Europe/Warsaw, New idea и закрытые summaries. Снимок без приватных сумм — в закрытом локальном evidence-каталоге. |
| Идея/возврат | В рабочей вкладке наблюдались конкретная AUD/USD-идея через `idea` + hash, h1, Record entry / Add update / Edit idea перед текстом, изображения и закрытые history/tools; затем возврат к ноябрьскому обзору. Во время этого контроля возникло параллельное управление пользователя: не приписываем весь путь действиям агента. |
| Поиск | Точный применённый owner-reader на реальной БД в read-only: ноябрь6, `usd-cad` + `USDCAD` → ровно1 идея/1 вход, сохранённые даты валидны. Это **не authenticated HTTP и не завершённый рабочий браузерный search/return-сценарий**; тот ранее принят на изолированных данных. |
| Новые формы/entry management | Accepted-source/API/model/команды применены без отличий; формы и edit/close/delete/restore приняты ранее на55432. После deployment их полный рабочий UI-smoke не выполнен из-за параллельной активности в Brave; Save/Delete/Restore не нажимались. |
| Guest/invalid | Реальные HTTP: `/`200 без owner-redirect, owner-overview403 гостю и невалидному token; сценарий действительной истёкшей сессии ранее принят на55432; guest overview/detail200. Семь возвращённых идей проверены рекурсивно без `risk`, `riskUsd`, `accountId`, entryAudit/tombstones; SSR без owner-private блока. |
| Старые ссылки/соседние страницы | Реальные guest HTTP старых instrument/month URL, включая October AUD/JPY,200; Context EUR/USD, Macro, Daily200. `/positions`307→`/journal/archive`, guest archive307→owner — существующие контракты. Всего24 HTTP-проверки; owner-reader подтверждает историческую October membership. |
| Отсутствие побочных действий | До/после обоих restart и smoke одинаковые counts/digests18 контрольных групп: owner sessions, записи/команды/revisions, изображения/связи, memberships, cache, AI ledger, Refresh/Macro/history; исходные env SHA неизменны. Проверены отсутствие jobs/workers/публикационного lock. |

Brave использовался только в созданной тестовой вкладке; прежние вкладки, размер, язык, тема и фильтры владельца не менялись. После обнаружения параллельной навигации управление прекращено; вкладка, которую начал использовать владелец, не закрывалась. Отдельная IAB guest-вкладка закрыта. Не запускаются дополнительные браузерные проходы ради формальной полноты.

**Ограничение рабочей UI-приёмки:** контролируемый filtered search → idea → return и открытие всех новых entry-форм на3000 не завершены. Это не отменяет подтверждённое применение build и наблюдаемый рабочий обзор/идею; изолированную приёмку этих сценариев не выдаём за полную рабочую. Мутационные проверки уже выполнены на55432. Рабочих тестовых записей, Save/Delete/Refresh/Publish, upload, AI/provider/translation запусков, миграций и Git-операций не было. Уже опубликованный static site этим применением не обновлялся. Publication после будущего пользовательского Save сохраняет прежнее поведение.

## Возврат и эксплуатация

Локальные приватные артефакты: `backups/journal-deployment-20261105/` (mode700). Там `deployment.json`, `slice.json`, `runtime-manifest.json`, `wip-manifest.json`, `before.json`/`after.json`, `http.json`, `owner-read.json`, screenshot, logs, полный `build-before.next` и `RECOVERY.md`. Содержимое приватных evidence/env не переносилось в публичный отчёт.

Для возврата: сначала проверить отсутствие активных задач; остановить только проверенный текущий listener3000; запустить `npm start -- --hostname 127.0.0.1 --port 3000` из **основного checkout**, где сохранён прежний `.next` и pre-task WIP. Если его build впоследствии изменён — сохранить более новые изменения отдельно и восстановить compiled artifact из `build-before.next`. Проверить прежний HTTP-manifest, env, сессии и guards. БД/историю/изображения не откатывать. Точный порядок также записан в локальном `RECOVERY.md`.

Это восстанавливает прежний compiled UI/API и pre-task source-состояние, которое уже содержало неприменённый Daily WIP. **Полный исторический end-to-end rollback старого worker не обещается; Refresh при таком возврате не запускать.** Текущий новый Journal использует существующее JSON-хранение; миграций не было. Постоянный runtime-каталог необходим рабочему процессу, его не удалять при очистке backups. Next сообщает о вложенном package-lock при определении workspace root; это warning, manifest/source/HTTP проверены, конфигурация ради подавления warning не менялась.

Следующий этап, реальный Refresh, внешняя публикация и дальнейший R2 автоматически не начаты.
