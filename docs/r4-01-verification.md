# R4-01 — реализация, приёмка и применение

**8 ноября 2026 · R4-01 завершён и применён к localhost:3000.** Основание — целиком утверждённый владельцем [путь R4](r4-user-flow.md). Следующие этапы не начаты.

## Что реализовано

- Явные «Завершить наблюдение» / «Возобновить наблюдение», независимо от исполнения входов. Можно завершить без входа, без разбора и при незаписанных closes. UI показывает по конкретным входам записанную и недостающую долю; брокерский статус не угадывается.
- Завершение не меняет entries, close/SL/TP, risk/R, исходный тезис, исторический Daily или месяцы. Новому входу нужно возобновление; уже существующие записи можно исправлять и дополнять execution-follow-ups позже без автоматического Continue.
- Старый `cancel` остаётся в истории. Resume явно снимает текущий запрет; новый вход не может предшествовать этому возобновлению после отмены. Повторная отмена также не может быть датирована раньше возобновления. Прежние ограничения entry correction/delete/restore сохранены.
- Три поля review: ожидал / произошло / изменю. Обязательно только «Что произошло» при сохранении разбора. Свой оригинальный язык, независимая author revision, актуальные saved translations и история предыдущих текстов/переводов.
- `completionId` связывает review с конкретным завершением. После resume/recomplete прежний текст показывается как «Разбор предыдущего завершения», новый период — без разбора. Взять прежний текст в черновик можно отдельной кнопкой; сохранить надо явно.
- «Завершить и добавить разбор» — последовательность: complete коммитится, затем открывается review. Закрытие формы/ошибка review не отменяет завершение; форма прямо это объясняет.
- Один серверный месячный фильтр: все / не отмечено или возобновлено / завершённые / завершённые без текущего разбора. SQL применяет его до LIMIT 50, включает в total и cursor scope. URL/return сохраняют фильтр, месяц, инструмент и q; смена условий убирает after.

## Хранение и границы

Два optional-поля в прежнем `Idea` JSONB: observation/review. Без миграций/новой таблицы. Серверные команды complete/resume/review-save используют прежние optimistic versions, request keys, receipts и immutable `position_revisions`. В observation сохраняется нижняя граница допустимого нового входа после cancel/resume; её выставляет сервер. UI-history завершений/возобновлений читается из существующих revisions (до 50 последних на идею), не записывается отдельным lifecycle-массивом. Более старая история в БД не удаляется.

Late lifecycle/review не меняют `Idea.at`, originMonth, months и memberships. Обычные новые entries/обычные notes по-прежнему подчиняются существующим правилам месяца; разрешение поздних execution-follow-ups относится к уже существующему входу, не создаёт membership и не вводит cross-month список.

Legacy без поля завершения и без cancel: «Завершение не отмечено». Legacy с явным cancel: отмена с оригинальными ID/датой, без backfill при чтении. Текст notes/reflection и полные closes не преобразуются в review/completion. Старые private-записи остаются private.

Новые публичные поля включены через allowlists `publicIdea` и static `exportIdea`; USD/account/private diagnostics не выдаются гостю. Static export по-прежнему не публикует сырой архив revisions. Текст review переводится прежним механизмом по отдельной цели `review`; lifecycle не запускает backfill/перевод оригинальной идеи. Чтение ничего не переводит. Automatic-after-save enqueue сохранён, фактическая публикация отлична от сохранения.

Суммы USD внутри свободного текста/пикселей существующий structured allowlist не редактирует автоматически; в review есть публичная подпись. OCR/новая публикационная политика не добавлены. Изображения и их consent не изменялись.

## Проверки и доказательства

| Уровень | Фактический результат |
|---|---|
| R4 pure | 4 PASS: legacy/no inference; cancel/resume/time guard; partial/full/unknown R; review versions/translation/public allowlist; URL/filter context |
| R4 guarded DB/API | 4 PASS в свежей схеме test55432: complete/review/resume/recomplete → reread, 409, request-key repeat, late closes, no-entry/cancel/legacy, delete/restore, 61 равнодатная идея → 50+7 unreviewed, old review другой completion, invalid scoped filter/cursor, owner/guest/expired, old private exclusion, RU review translation target и manual translation. Translation worker для RU явно stubbed |
| Существующие профильные проверки | 34 PASS в выбранном pure/UX наборе, 2 browser-harness теста SKIP в CLI; прежние entry/overview DB 9 PASS; translation integration PASS; scoped public snapshot suite PASS. Не заявляется запуск всего repository suite |
| Изолированный UI | Один связанный проход по точному срезу в собственном скрытом IAB, без Brave/активной вкладки: поиск SL example → complete с 2 незаписанными closes → review → Cancel → завершение остаётся → review A → конкурентный HTTP save B → реальный409/фокус ошибки → Load latest → закрыть/открыть → A/base2 сохранены → сравнить B/base3 → явный rebase → save A как review revision2 → resume → Record entry доступен → complete снова → текущего review нет, прежний текст доступен → фильтр unreviewed и возврат к q |
| Адаптация | EN desktop1280 и RU mobile390, light/dark, закрытые Details, focus ошибки/заголовка/поля, клавиатурное открытие идеи. DOM scrollWidth=viewport для390/1280; отдельный повтор всего приложения/устройств не выполнялся |
| Реальное UI-сохранение | `tests/journal/r4-http-acceptance.mjs` повторно читает guarded DB: version6, 2 complete/1 resume/2 review-save, A текущий текст, B предыдущая редакция, review относится к прежнему completion; оба entry/risk/Daily/месяцы прежние, Refresh/AI/translation counts0 |
| Статика/типы | scoped ESLint PASS; standalone tsc в exact runtime PASS; финальный `next build --webpack` с TypeScript PASS. Начальный root tsc сканировал сохранённые backup build type-stubs и завершился их существующими path-errors; рабочий tsconfig и backups ради проверки не менялись |

Тесты: [pure](../tests/journal/r4.test.mjs), [DB/API](../tests/journal/r4.integration.mjs), [guarded preview](../tests/journal/r4-preview.mjs), [конкурентное сохранение B](../tests/journal/r4-http-conflict.mjs), [UI reread](../tests/journal/r4-http-acceptance.mjs). Локальные логи: `/tmp/r4-profile.log`, `/tmp/r4-unit.log`, `/tmp/r4-db-base.log`, `/tmp/r4-db-final.log`, `/tmp/r4-integration.log`, `/tmp/r4-lint.log`, `/tmp/r4-final-profile.log`. Последний integration-прогон переводов использует подменённые внешние transport/worker; реальных платных вызовов нет.

Guarded preview после приёмки остановлен; fixture-схема и локальные evidence сохранены. Активная вкладка владельца не использовалась.

UI evidence: `/tmp/research-journal-entry-r4-20261108/r4-ui-receipt.json`, `conflict-b.json`, `server.log`, `database-trace.jsonl`, `mobile-light.png`, `mobile-dark-final.png`. В preview внешний worker блокируется: его interrupted/failed publication status ожидаем и не выдаётся за успешную внешнюю публикацию. Два legacy browser-harness SKIP не называются PASS; соответствующий F01/409 проверен вручную в связанном R4-проходе, отдельная mobile error-layout матрица F02 заново не выполнялась.

## Рабочее применение

**Работающий build: `YFaCIS6-5RdDpeuM8I0hz`**, cwd `backups/r4-01-20261108/runtime`, listener26812/parent26781 при приёмке. HTTP `/_next/static/<build>/_buildManifest.js` побайтно совпал со сборкой. [Journal](http://localhost:3000/journal).

Срез построен **поверх предыдущего coherent permanent runtime**, не root dirty tree. Все 16 затронутых исходных baseline-файлов совпали с предыдущим runtime до изменения. Применены только R4-изменения; проверены 453 runtime source hashes. Посторонний Daily/collector WIP не развёрнут. Страница, API, scripts и translation/publication worker imports используют один runtime. Root `.next` не является рабочей сборкой.

До restart: подтверждены `muklanovich_research`/5432, read-only connection, ноль активных jobs/workers/publication/translation. Сохранены 18 контрольных data/cache групп и env hashes. После применения **все совпали**, включая sessions, Journal, Positions, attachments, commands/revisions/memberships, Daily/AI/Refresh, env. Никаких production test writes, Git-операций, Refresh/providers/AI/переводов/upload.

Рабочая приёмка: 6 HTTP-проверок (Journal200, новые owner-filter API403 гостю, guest DTO200 без risk/account/recordHistory, старый месячный URL200, Positions200), expired cookie403, точный production owner-reader read-only на6 идеях. Counts/state/detail совпали; all6/completed0/unreviewed0 — прежние записи не размечались автоматически. Аутентифицированная owner HTTP/UI-сессия в production не создавалась/не имитировалась; owner UI сохранения проверены только на guarded preview, идентичность применённых source/build подтверждена отдельно.

Артефакты: [deployment](../backups/r4-01-20261108/deployment.json), [рабочее чтение](../backups/r4-01-20261108/working-verification.json), [slice/hashes](../backups/r4-01-20261108/slice.json), `backups/r4-01-20261108/{before,after}.json`, `types.log`, `build.log`.

## Возврат и ограничения

[Порядок возврата](../backups/r4-01-20261108/RECOVERY.md). Предыдущий полный runtime/build `xrL8pOg0KXUoZp745I6Xy` сохранён в `backups/journal-list-language-20261108/runtime`, включая build/scripts/env. Возврат только без конфликтующих jobs; заменить лишь проверенный listener, поднять прежний `npm start`, не откатывать БД/сессии/файлы.

После реальных R4-сохранений старый runtime не отображает новые поля и не знает новых guards: его нельзя считать полноценным редактором этих идей. Для таких записей сохранять R4 runtime для writes; runtime rollback не является semantic rollback пользовательской истории. Новых R4-записей в рабочей БД при этой приёмке не создано.

Реальный перевод/внешняя публикация R4 и фактические авторские разборы владельца не запускались ради теста. Статистика, недели, cross-month, Daily/Macro и следующий этап не включены. R4-01 принят; дополнительные функции и расширение этапов требуют отдельного задания.
