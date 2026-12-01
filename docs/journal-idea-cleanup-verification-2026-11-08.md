# Journal idea cleanup + восстановление публикации

**8 ноября 2026 · Применено к localhost:3000; внешний сайт обновлён.**

Основание: [утверждённый brief](journal-idea-cleanup-brief-2026-11-08.md), [исходная диагностика](journal-publication-diagnosis-2026-11-08.md). Это ограниченное продолжение R4-01, не новый этап roadmap.

## Результат интерфейса

- Шапка идеи: пара, авторский заголовок, одна исходная дата, компактный статус. «Наблюдение» / «Позиция открыта» / «Наблюдение завершено». При записанном остатке после завершения — «Наблюдение завершено · позиция открыта». Tooltip поясняет ручной учёт; брокерское состояние не запрашивается. Удалённые entries не считаются, R и исполнения не меняются.
- Сразу под шапкой — исходная мысль и её изображения. Direction/Original RU/EN, условия, редакции и дополнительные даты доступны в «Ещё»; основной поток не дублирует их. Совпадающие текущие/исторические изображения одной записи не повторяются через её историю; разные авторские вложения разных событий сохраняются.
- Единая хронология entries/follow-ups/complete/resume/review. События получаются из существующих immutable revisions и текущего aggregate; новая таблица/миграция/backfill не вводились. Поздняя правка review обновляет его текст, а позиция события остаётся на времени первого сохранения этого разбора. Последняя дата правки и предыдущие редакции — в «Ещё».
- После resume старый разбор остаётся связан с прежним completion; новые completion/review не подменяют старые события. Отмена до входа не дублируется вторым completion-блоком, её исходный follow-up сохраняется.
- Убраны верхний большой блок завершения/разбора, декоративный Analysis и generic-заголовки обычных заметок. Нет повторного Review recorded в странице идеи. Обычный Saved — одно невидимое live-announcement для доступности; ошибки/необычные исходы остаются видимыми. Формы, 409/черновики, закрытия/исправления/удаление/restore переиспользуются.
- Publication status владельца находится в «Ещё → Другие инструменты журнала», включая честный отказ. У гостя его нет. Automatic-after-save и механизм очереди не менялись.

В реальной сохранённой EUR/JPY `530750f0-0f15-4767-931e-5b54836382d7`: исходная мысль от2ноября → update4ноября → update6ноября → завершение8ноября16:14Warsaw → разбор8ноября16:29Warsaw. Исходные авторские тексты, язык, изображения и timestamps не исправлялись.

## Ремонт публикации

Причина `runtime/node_modules/next/dist/bin/next` устранена в `publicBuildRuntime()`: установленный CLI разрешается стандартным Node dependency lookup от package.json выбранного runtime. Shared установленный Next16.3.4 используется как dependency; **public-site source/config/assets и импортируемый Journal остаются внутри проверенного permanent runtime**, а не берутся из корневого dirty WIP.

Проверяются необходимые public-site файлы; очищенное окружение static build не получает DB/API credentials. Font mocks разрешены только изолированному тесту. Сам public-site, его зависимости через родительский node_modules и остальные стадии реально прошли static build/TypeScript/export/privacy/artifact validation/upload.

Cloudflare Pages project `muklanovich-research`, существующий cached Wrangler4.154.0/OAuth с Pages write подтверждён read-only. Конфигурация проекта, scopes, версии зависимостей и бюджеты не расширялись. Руководство [Wrangler](/Users/vladmuklanovich/.codex/skills/wrangler/SKILL.md) прочитано локально; неизменный deploy command сверён с [официальным Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/). Существующий upload adapter/locks сохранён.

## Проверки

| Проверка | Доказательство |
|---|---|
| Pure regressions |10 PASS: чистые статусы no-entry/partial/remaining/removed/unknown R, EUR/JPY порядок, first-review timestamp при edit, resume/recomplete, одинаковые даты, public activity allowlist/private exclusion, locale/DST; воспроизведено отсутствие runtime/node_modules и parent dependency resolution |
| Guarded DB/API | R4 четыре сценария PASS; новая chronology integration PASS после исправления дат fixture; publication queue integration и export integration PASS. Save/409/idempotency/поздние события/история/visibility/consent проверяются только55432. Queue-тест использует fake build/upload/translation, без внешней публикации |
| Shared UI/public regressions |17 PASS в финальном scoped наборе: cleanup/runtime-path, author-language render и public artifact/snapshot. Существующий выбор EN/RU в месячном списке не изменён |
| Настоящий offline static build | Read-only public snapshot из working5432 → exact runtime/public-site → реальный Next build/export с локальными font mocks и запрещённой сетью. EUR/JPY completion/review присутствуют. Не выдаётся за live upload |
| Связанный UI | Собственный скрытый IAB, guarded preview51665: поиск → выбранная идея → ровно одна header-date и4 события → More/Other tools с видимым failed-publication → исходный image viewer/Escape/opener focus → edit review/Save → повторное чтение без перемещения review-time → RU mobile390/light и EN desktop1280/dark → возврат к прежнему q. Active Brave не использовался; overflow нет; созданный preview после приёмки остановлен, fixtures/evidence сохранены |
| Types/lint/build | Scoped ESLint, standalone tsc exact runtime и финальный owner production build PASS. Root backup tree не включался в отдельную проверку типов; рабочая сборка не перезаписывалась до cutover |
| Working runtime | Новый HTTP manifest побайтно совпал, guest API отдаёт точную EUR/JPY хронологию и не отдаёт risk/accountId/recordHistory; guest/expired publication403, Journal/historical selected URL/Positions200. Production Save не использовался |

Тесты: [presentation](../tests/journal/idea-cleanup.test.mjs), [history DB](../tests/journal/idea-cleanup.integration.mjs), [runtime dependency regression](../tests/public-site/runtime-path.test.mjs), [queue](../tests/public-site/publication.integration.mjs), [preview](../tests/journal/idea-cleanup-preview.mjs). Логи: `/tmp/journal-cleanup-{unit,db,db-targeted,profile-final,lint-final}.log`; UI evidence `/tmp/research-journal-entry-cleanup-20261108/{ui.json,mobile-clean.png,server.log}`. Fixtures — синтетические; первоначальные ошибки обязательных cache-fixture колонок исправлены в preview setup, рабочей БД они не касались.

## Working build и сохранность

**Работает build `h2ijzsxq6jN9P8kLJtbHd`**, runtime `backups/journal-cleanup-20261108/runtime`, listener31108/parent31076 при приёмке. Применены11 согласованных файлов поверх прежнего coherent R4 runtime,493 source/asset hashes подтверждены. Root WIP/Daily/collector не развёрнут. Страница, API, static builder и workers используют один срез.

До restart отсутствовали активные jobs/workers/publication/translation, working DB подтверждена `muklanovich_research`/5432 через read-only соединение. **После restart до публикации все18 контрольных групп/env/session fingerprints совпали.** После разрешённого upload Journal/Positions/author revisions/images/memberships/env/sessions и AI/translation budgets также точны; изменились только разрешённые publication receipts.

В финальной сверке отдельно классифицированы **7 новых `market_input_revisions`**:1 `public:request` и6 `public:publication`, provider Research, transport static-publication, `series_slug=null`,0 OHLC bars. Это существующий archive-триггер для cache updates, а не сбор рынка. Их число точно равно input-count delta; свечи прежние. После подстановки исходных двух publication payloads полный cache digest совпал с before — нет скрытых прочих cache/AI/budget изменений. Никакие записи ради «совпадения» не удалялись.

## Один реальный проход публикации

Без тестового Save вызван существующий `requestPublication(...,'journal-runtime-repair')`, затем **один** существующий `public-site-build.mjs --pending` из нового runtime. Exclusive guard-файл запрещает повторный запуск контрольного скрипта. Failed39 не сброшен и не превращён в бесконечный retry; создан новый request40 через обычную очередь.

- Предыдущее опубликованное: revision31 /5ноября19:49UTC. Исторический failed39 и его MODULE_NOT_FOUND log сохранены в прежнем runtime и before-evidence.
- **Published revision40**,8ноября2026 **16:09:49.759UTC /17:09:49Warsaw**.
- Artifact version `2026-11-08T16-09-22-154Z-a7477bed`,310 файлов; один upload (245 новых,64 уже имеющихся, плюс headers).
- [Основной сайт: EUR/JPY](https://muklanovich-research.pages.dev/journal/?instrument=eur-jpy&month=2026-11&idea=530750f0-0f15-4767-931e-5b54836382d7), [конкретный deployment](https://19f4e896.muklanovich-research.pages.dev).
- Обе внешние точки возвращают `/snapshot.json`200 с **тем же SHA256** `6e2fcb96f0b24e0a8a6c57164ead444a39303e35a19e466015040f03012a8edd`, что локальный activated artifact. Совпадает и byte hash нового chronology JS bundle. Проверка не ограничена worker status.
- Реальный внешний браузер отрисовал selected EUR/JPY:1 дата в шапке,2 follow-ups → completion → review, все3 авторских раздела,4 загруженных изображения,0 publication panels у гостя. Статический HTML до hydration — оболочка, поэтому selected-query content проверен snapshot/bundle и реальной отрисовкой, а не поиском CSS-класса в сыром HTML.
- Переводы уже были актуальны, targets0. Реальных AI/переводов/рыночных providers/Refresh не запускалось; соответствующие бюджеты/ledgers не изменились. Существующий automatic-after-save остаётся действующим.

Артефакты: [deployment](../backups/journal-cleanup-20261108/deployment.json), [working smoke](../backups/journal-cleanup-20261108/working-smoke.json), [внешние SHA-проверки](../backups/journal-cleanup-20261108/external-verification.json), [сохранность](../backups/journal-cleanup-20261108/preservation.json), [input delta](../backups/journal-cleanup-20261108/input-delta.json). Подробный live log, before/after publication, controlled-run guard, env/data fingerprints, types/build и original error evidence находятся в `backups/journal-cleanup-20261108`. Secrets не выводились.

[Скриншот реальной опубликованной страницы](../backups/journal-cleanup-20261108/published-eur-jpy.png).

## Возврат и ограничения

[Runbook](../backups/journal-cleanup-20261108/RECOVERY.md). Прежний полный runtime/build `YFaCIS6-5RdDpeuM8I0hz` сохранён в `backups/r4-01-20261108/runtime`, вместе с исходной диагностикой failed39. Возврат listener только без активных задач; DB/env/sessions/history не откатывать. Старый runtime вернёт прежний UI **и прежнюю ошибку будущей публикации**. Уже опубликованный revision40 от runtime rollback не исчезает; Cloudflare deployment — отдельный объект, не переписывать его старым local artifact без отдельного решения.

Авторские тексты/опечатки, модель сделки, риск/ручной R, месяцы, Daily/Macro и visibility/image consent не менялись. Полный браузерный аудит, исчерпывающая device/theme матрица и production writes не выполнялись; использован соразмерный связанный preview + внешний read-only smoke. Git-мутаций, новых зависимостей/расписаний/инфраструктуры нет. Следующий этап не начат.
