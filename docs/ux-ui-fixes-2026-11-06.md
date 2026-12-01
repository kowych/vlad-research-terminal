# UX/UI F01–F07 и открытие изображений — 6 ноября 2026

**Реализовано, проверено изолированно и применено к localhost:3000.** Фактически работает build **`aZ7EYsEq4voI7wrmFp2nS`**, предыдущий — `00oHGmyWUML3hKdIoo0-5`. Основание: [аудит](research-ux-ui-audit-2026-11-05.md). Весь R2 этим пакетом не завершается.

## Изменения

| Пункт | Исправление | Доказательство |
| --- | --- | --- |
| F01 | Черновик хранит исходную `baseIdea`, `baseVersion`, локальные поля, список/удаления файлов, pending files и состояние конфликта/latest/error. Формы открываются на сохранённой базе черновика, а не на свежей reader-модели. Для вычисления команды также используется эта база: чужое добавление входа не должно ошибочно определять тип локального изменения. Загрузка B не принимает её как новую базу; только отдельное reviewed/rebase-действие меняет её. Убран общий `form.onClick` с отложенным снимком старого списка изображений. | Реальный409: A → B save → load latest → close → фоновой reread B → reopen. A и база4 остаются, B имеет версию5, Save disabled; после явного согласования A сохраняется, удалённый файл не возвращается. [До](ux-ui-fixes-2026-11-06/f01-before.json), [красная регрессия](ux-ui-fixes-2026-11-06/f01-red.log), [после](ux-ui-fixes-2026-11-06/f01-after.json), [БД](ux-ui-fixes-2026-11-06/persistence.json). |
| F02 | Общий focusable alert в начале **formBody**, фокус/прокрутка этого контейнера после отказа. Известные ошибки связаны с полем через aria-invalid/aria-describedby и «Перейти к полю». В409 есть доступная ссылка к фокусируемой conflict-панели. Дата ограничения вычисляется из реальной идеи/входа, включая Warsaw/DST; неизвестным ошибкам поле не угадывается. Ввод и busy/idempotence guards сохранены. | 390×844 RU: alert top239.98/bottom426.77, footer top715.81; activeRole=alert, at invalid=true и связан с summary. Переход фокусирует at. EN использует ту же фактическую дату. После исправления сохранено ровно одно закрытие. [UI receipt](ux-ui-fixes-2026-11-06/f02-viewer.json), [снимок](ux-ui-fixes-2026-11-06/visible-error-mobile.png). |
| F03 | После delete фокус на существующем h1/h2 идеи; после restore — на h4 восстановленного входа. Cancel продолжает возвращать к инициатору. Добавлены понятные статусы удаления/восстановления. | Фактически проверены H1 → H4 в отдельной идее и H2 → H4 в прежнем месячном URL. Вход и связанные закрытие/изображение восстановлены. [Focus](ux-ui-fixes-2026-11-06/f03-focus.json), [БД](ux-ui-fixes-2026-11-06/persistence.json). |
| F04 | Только Journal/его диалоги/обзор: secondary tokens #a1a1aa в dark, #52525b в light. Глобальная палитра Macro/Daily не менялась. | Измерены реальные цвета/подложки дат, labels, helpers и Daily-details в Journal: dark минимум **6.9128:1**, фон7.7249:1. Light остаётся #52525b на #fafaf9/#f4f4f5, без overflow. [Computed styles](ux-ui-fixes-2026-11-06/contrast.json). |
| Изображения | Сам img внутри отдельной native button открывает **существующий** ScreenshotViewer. Подпись стала текстом; Retry остаётся соседним элементом, Remove/consent — вне trigger. Вложенных кнопок нет. Те же Gallery/Screenshot обслуживают идеи, входы, updates/history и формы. Файлы, contain-пропорции, доступ и публикационные разрешения не менялись. | На test55432: img-click, Enter/Space, выбранное второе изображение, prev/next, scale1.3 и pan с изменением translate; Escape закрывает только viewer и возвращает фокус на thumbnail при сохранённой родительской форме. Новый тестовый PNG сохраняется в draft после Cancel/reopen. Remove/consent/Retry invalid-file не открывают viewer; button button=0. Дополнительная проверка uncheck consent → Escape → reopen сохранила checked=false без Save; дополнительной правки не потребовалось. На3000 выбранное изображение2 также подтверждено. [Viewer/черновик](ux-ui-fixes-2026-11-06/f02-viewer.json), [Retry](ux-ui-fixes-2026-11-06/retry.json), [production](ux-ui-fixes-2026-11-06/production-selected.json). |
| F05 | Общий pathname→section mapping, aria-current и подчёркивание выбранного раздела в desktop/mobile; calendar принадлежит Macro, Positions/archive — Journal. Точечное увеличение header controls:44px высота,38/44px ширина на узком экране, понятный focus. | Чистая регрессия exact/prefix/root/legacy routes; фактический320px scrollWidth320, текущий Journal указан в обеих версиях меню, рабочий календарь помечает Macro. Язык/тема владельца не менялись. |
| F06 | Static presentation labels для numeric support, отдельные region/unit, локализация comparison.reason, unverified period и ограниченного покрытия архива. Source contracts/results/receipts не переписывались. | Реальный сохранённый GBP Official Bank Rate: RU/EN HTTP200; «Числовой результат поддерживается · Великобритания · %», причина и период по-русски. На390px overflow=false. Значения/история/as-of сохранены. [HTTP](ux-ui-fixes-2026-11-06/http.json), [рабочий UI](ux-ui-fixes-2026-11-06/production-calendar.json). |
| F07 | Guest Home содержит «Разделы Research» с назначением и ссылками Journal/Daily/Macro/Research. Убраны только вводящие в заблуждение legacy-счётчики из этого блока; исправлен ошибочный перевод DESK STATUS. | Guest Home200, нет metric-счётчиков/«СТАТУС СТРАНЫ»; старые страницы/content сохранены. Owner redirect в Journal оставлен прежним. [HTTP](ux-ui-fixes-2026-11-06/http.json). |

### Что именно было воспроизведено до ремонта

До изменения runtime-кода сохранён реальный failing receipt: после409/load-latest/close/reopen **конфликт исчез и Submit снова включился**. В конкретном первом прогоне текст A и одно оставшееся изображение сохранились; отдельную потерю текста A→B из исходного аудита не выдаём за повторно воспроизведённую в этом прогоне. Новый контракт проверен целиком: A, удаление файла, старая база, конфликт и запрет implicit rebase сохраняются после фонового чтения B. Исправление не ограничено уведомлением.

![F02: сообщение видно, оно получает фокус и не скрыто footer](ux-ui-fixes-2026-11-06/visible-error-mobile.png)

## Проверки

**16 профильных тестов PASS**, scoped ESLint PASS. Два receipt-теста F01/F02 проверяют наблюдаемые результаты настоящего browser→API→guarded DB-прохода; для них нужны свежие UI receipts. Это не обещание отдельного headless browser runner в CI. Pure tests проверяют реальную дату/entry-bound/upper-bound/неизвестную ошибку, nav mapping и unit labels; прежние entry-management/navigation проверки сохранены.

```sh
JOURNAL_UX_RECEIPT=/tmp/research-uxfix-20261105/f01-after.json node --test \
 tests/journal/ux-feedback.test.mjs tests/journal/ux-draft-receipt.test.mjs \
 tests/journal/idea-navigation.test.mjs tests/journal/entry-management.test.mjs
```

TypeScript по рабочим исходникам с временным исключением архивных `backups`/`docs` PASS; полный TypeScript внутри финального **production-slice build PASS**. Обычный root tsc включает сохранённые backup-копии как исходники и получает ошибки их неполных относительных imports. Этот организационный дефект не скрыт: основной tsconfig и backup/WIP ради этого не переписывались. Рабочий build собирается из своего точного source-снимка, где чужие архивы не участвуют. [Логи](ux-ui-fixes-2026-11-06/unit-final.log).

Test DB: отдельная guarded `research_test`/55432, роль/instance/schema проверены до SQL. Синтетический preview53810; старые fixtures/audit60211 не изменялись. Изменялась только новая SL fixture и её append-only история: setup добавил test attachments/revision, B сохранялся другим HTTP owner-клиентом, затем явное rebase/save A, одно SL100% без R, два delete/restore для проверки h1/h2. Итог версия11 с непрерывными immutable revisions,2 исходных входа/1 close event, R=null, исходные риск/Daily/файлы сохранены,3 остальные идеи version1. Refresh/AI/budget events0. Test-only external-worker guard сохраняет существующий enqueue, но не запускает реальные translation/publication workers. Файлы через форму добавлялись **только в эту тестовую БД**, внешнего upload не было.

Первоначальный setup был остановлен guard на неверном порядке аргументов image link и повторном filename; оснастка исправлена идемпотентно. Защиты не обходились, исходные revisions не редактировались. Во время проверки найден неподхваченный старый клиент preview: перезапущен только собственный тестовый процесс с сохранёнными DB/sessions, новым bundle и исходными локальными Geist-шрифтами. Приёмка проведена в свежей фоновой вкладке после подтверждения новых thumbnail buttons/aria-current; старые кэшированные результаты не зачтены как проверка ремонта.

Один связанный завершённый изолированный проход покрывает конфликт, исправленное сохранение, error/retry, вложенный viewer, удаление/restore, dark/light и320/390px. Полный восьмивариантный прогон и все формы по отдельности не повторялись. Browser был только в собственных IAB-вкладках; активный Brave владельца не трогали. Вкладки закрыты, viewport сброшен.

## Применение и сохранность

Применён **15-файловый пакет** поверх **предыдущего working runtime**, а не весь dirty checkout. Пять Daily/collector runtime-изменений и test-runner WIP по-прежнему исключены. Модель, repository, API commands, manual R, месячные memberships, visibility, enqueue/translation/export policy и Macro composition не менялись.

Текущий cwd:

`/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ux-ui-deployment-20261106/runtime`

Существующий запуск `npm start -- --hostname 127.0.0.1 --port 3000`. Listener на приёмке943, parent908. Новый build **`aZ7EYsEq4voI7wrmFp2nS`** подтверждён HTTP-manifest и совпадением compiled файла;545 source/config/runtime hashes и15 package hashes совпали до/после build/restart. Старый permanent runtime не изменён; схема/зависимости/расписания/env не менялись. Build без внешней сети, БД read-only; оригинальные локальные шрифты повторно использованы без Google-запроса. Система deployment не добавлялась.

Перед cutover проверены рабочая `muklanovich_research`/5432, read-only соединение и отсутствие jobs/workers/publication lock/текущих translation tasks. Активные задачи не останавливались. После restart и production smoke counts/digests18 контрольных групп, включая owner sessions, records/revisions/images/links, cache, AI/Refresh/history, и3 env SHA совпали с preflight. Это проверка перечисленных групп, не заявление о глобально неподвижной БД за всё время работы.

Production smoke — **только чтение/навигация/открытие изображений**: guest historical Journal, image2/Escape/focus, Home, новый active nav, RU/EN сохранённого календарного события, Macro/Daily HTTP и guest403/private field exclusion. Owner-сессии не создавались и не заменялись; owner-start использует прежний неизменённый auth/redirect. Production Save/Delete/Restore/Refresh/Publish не нажимались, тестовых рабочих записей нет. Не выполнялись реальные providers/AI/translations/upload, миграции или Git-операции. Внешний static site не обновлялся; будущий пользовательский Save сохраняет существующий enqueue.

### Возврат

Сохранён полный предыдущий **coherent** runtime с его `.next` и worker-source:

`/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/journal-deployment-20261105/runtime`

Предыдущий build **`00oHGmyWUML3hKdIoo0-5`**. Проверить отсутствие задач → остановить только текущий проверенный3000 listener → запустить тот же npm start из предыдущего runtime → проверить старый HTTP-manifest и доступ. БД, изображения, историю и сессии не откатывать. **Корневой старый `.next` не использовать как предыдущий Journal build.** Инструкция, env-копии, manifests, before/after receipts, build/runtime logs и deployment.json сохранены в приватном `backups/ux-ui-deployment-20261106/` (mode700). Сохранённые runtime-каталоги нужны для работы/возврата, не удалять при очистке backups.

## Ограничения

- Черновик сохраняется в текущем просмотре, не обещается восстановление после полного reload/закрытия страницы. Перед рабочим restart пользовательский несохранённый ввод в браузере не перечитывался и не удалялся.
- Полный VoiceOver/физическая mobile-клавиатура/200% zoom/полная матрица языков, тем и всех форм не повторялись. Busy/idempotence/model contracts переиспользованы; ошибка хранилища специально не моделировалась.
- Рабочие owner-модификации намеренно проверены только на guarded55432. На3000 выполнен ограниченный read-only smoke. Новая политика public/private и публикации не вводилась; опубликованные внешние копии этот deploy не меняет.

F01–F07 и thumbnail-trigger закрыты в указанной проверенной области. A01/private-select и L01/дальнейшая перестройка формы не включены. Следующий этап автоматически не начат.
