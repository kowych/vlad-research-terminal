# UX/UI-аудит Muklanovich Research после Journal A

**Завершение R2, 6 ноября:** A01 применён отдельной разрешённой правкой — публичная подпись только в new-create, старый доступ сохранён. [Закрытие и рабочий build](r2-completion-2026-11-06.md). L01 остаётся необязательным предложением.

**Обновление 6 ноября:** согласованный пакет F01–F07 и открытие миниатюр реализован и применён к localhost3000, build `aZ7EYsEq4voI7wrmFp2nS`. [Исправления и фактическая приёмка](ux-ui-fixes-2026-11-06.md). Находки ниже сохранены как исторический аудит; A01/L01 не реализовывались.

Дата проверки: **5 ноября 2026, Europe/Warsaw**. Рабочее приложение: [localhost:3000](http://localhost:3000). Аудит и рекомендации; реализация не начата.

## Вывод

**Journal A уже поддерживает основной рабочий путь:** владелец попадает в месячный обзор, находит идею, открывает её отдельно, записывает вход/сопровождение и возвращается в прежний поиск. Действия стоят перед длинным текстом, история убрана в Details, исходный риск и ручной R не смешиваются с вычисленной статистикой. Это следует сохранить.

**Сначала нужно исправить два P1 в существующих формах:**

1. После конфликта редакций закрытие и повторное открытие формы может заменить несохранённый текст сохранённой редакцией, одновременно сообщая «черновик восстановлен».
2. Ошибка времени показывается ниже видимой области прокручиваемой формы; фокус остаётся на Save, ошибочное поле не обозначено. Пользователь видит неудачное сохранение без понятного объяснения.

Следом — возврат фокуса после удаления/восстановления и контраст мелкого текста в dark. Навигация и тексты связанных страниц требуют небольшого согласования, а не нового дизайна приложения. Новые торговые сущности, автоматический результат, недельный Journal и полный редизайн Macro этому этапу не нужны.

P1 здесь означает существенный сбой ежедневной работы/потерю пользовательского ввода; P2 — воспроизводимое затруднение без подтверждённой потери сохранённых данных; P3 — улучшение композиции или текста. P0 в проверенных сценариях не установлен. Это не полный security-аудит или сертификат WCAG.

## Что именно проверено

### Источники и среда

Прочитаны AGENTS.md, актуальный checkpoint и документы: [спецификация A](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/r1-journal-a-spec.md), [R2-01 brief](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/r2-01-journal-a-brief.md), [R2-02 verification](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/r2-02-journal-a-verification.md), [deployment](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-production-2026-11-05.md), [критический review R2-01](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/r2-01-critical-review.md), [предыдущий UX-аудит](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/traders-care-ux-ui-audit-2026-10-31.md). Старые замечания не перенесены автоматически: ниже отдельно указано текущее воспроизведение.

Рабочий build **`00oHGmyWUML3hKdIoo0-5` подтверждён повторно**: HTTP 200 для его `_buildManifest.js`, SHA-256 совпадает с permanent runtime в `backups/journal-deployment-20261105/runtime`. Корневая `.next` не использовалась как доказательство активного build. [HTTP receipt](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/runtime-http.json).

Для разрешённых тестовых сохранений использован существующий preview **127.0.0.1:60211**, соединение через **55432**, БД `research_test`, роль `research_test_runner`, схема `market_http_a043b86d3558427ba7c32dbe3bd2c686`. Guard проверяет identity перед SQL, запрещает исходящие подключения вне preview/55432 и подменяет запуск translation/publication worker тестовой записью. Внутренний `inet_server_port() = 5432` в receipt — порт PostgreSQL внутри тестового экземпляра; внешний endpoint — 55432, не operational5432. Семь ключевых файлов Journal/Navbar в preview побайтно совпадают с deployed runtime. [Санитизированное подтверждение среды](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/environment.json), [guard](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/_support/preview-database.mjs), [worker stub](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/_support/journal-entry-preview.mjs).

### Покрытие текущим аудитом

| Среда / сочетание | Реально выполнено | Граница вывода |
|---|---|---|
| Production, owner, Brave, desktop EN/dark | `/` → Journal, November → поиск USDCAD → идея → возврат; Back/Forward; создание/редактирование идеи, вход, обновление, restore-dialog; изображения, история/Details | Только чтение и открытие форм. Save/Delete/Restore/Refresh/Publish не подтверждались. Отдельное окно закрыто, исходное окно владельца не изменялось |
| Production, guest, IAB | Journal desktop EN/light; 768×900 RU/light; October → AUD/JPY, сохранённый Daily у входа; viewer и идея на 320×700, light/dark; меню | Не owner mobile acceptance всех кнопок. Публичное чтение не заменяет проверку полного DTO/export |
| Preview test55432, 1440×900 EN/dark и RU/dark | Обзор, отдельная идея, форма закрытия | Подтверждение композиции и логики совпадающих файлов; не полной идентичности окружений/загрузки шрифтов |
| Preview test55432, 390×844 RU light/dark | Формы входа, correction, SL/TP, partial/full close; ошибка времени; delete/restore; конфликт двух вкладок; повторное открытие черновика | Реальные UI → API → test DB → перечитывание только синтетической записи. SL/TP-изменения открывались, отдельно не сохранялись |
| Preview test55432, 320×700 RU/light | Поиск без совпадений, сброс доступен, Tab/focus; затем финальное перечитывание на 390×844 | Проверка reflow, а не эквивалент физического телефона или browser zoom |
| Production, related pages | Daily mobile EN/RU light, раскрытие EUR/USD; Macro mobile RU/light, календарь/событие/архив; Home/About RU/light | Без Refresh, источников и новых AI/переводов. Макроглобус отображается; полный country workflow не пройден |

Файлы PNG из Brave имеют размер **2940×1844 физических пикселя**, а не объявленный CSS viewport. IAB-снимки имеют подтверждённые размеры viewport; full-page изображения длиннее viewport. [Размеры файлов](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/screenshots.json).

Не выполнены: полный восьмивариантный device/theme/language прогон, физическая iOS/Android-клавиатура, VoiceOver, настоящий browser zoom 200%, искусственно замедленный busy, настоящий отказ хранилища, upload новых изображений и публикация. Reflow 320px и `font-size:16px` в мобильных полях проверены, но не выдаются за эти отсутствующие проверки. 50+ pagination и guest/expired API, экспорт и долларовая граница имеют предыдущую независимую/деплойную проверку в документах выше; в этом аудите заново не создавались 50 записей и не выполнялась полная security-матрица.

### Что уже работает и не требует повторной переделки

- **Контекст:** production поиск `USDCAD` даёт нужную идею; отдельная идея получает фокус заголовка; возврат и Back/Forward сохраняют поиск. Месяц хранится в URL. В preview возврат к `q=Partial` также корректен. [Production search/return](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-search-return.png).
- **Композиция A:** обзор и отдельная идея читаются как разные уровни, действия видны до длинного текста; метаданные/исправления не занимают основной текст. Desktop body у проверенной идеи около 633px, 17px/31.45px; большой заголовок и ограничение строки не требуют механического приведения к каждому числу прототипа. [Desktop idea](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-idea-desktop-en-dark.jpg).
- **Смысл операций:** correction прямо отделён от датированного изменения плана; аккаунт и риск помечены приватными. При SL/TP форма выбирает конкретный вход. Частичное закрытие относится к исходному объёму, оставшиеся 50% предзаполняются корректно. [Correction](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-edit-entry-mobile-ru-light.jpg), [TP](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-targets-mobile-ru-light.jpg).
- **Ручной R:** у синтетического входа закрыты 50% без R и 50% с 0.600R; показаны 100% закрытия и 0% остатка, но общий результат честно остаётся «Не записано / недостаточно данных». Не следует автоматически превращать его в 0.600R. [Закрытый вход](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-fully-closed-ru-mobile.jpg).
- **Восстановление данных:** тестовый вход и два связанных закрытия удалены и восстановлены через UI, после reload сохранены. Удаление требует checkbox; начальный фокус на нём, а не на destructive confirm. Дефект фокуса после успеха описан отдельно. [Подтверждение удаления](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-delete-mobile-ru-light.jpg), [финальное чтение](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/final-test-reading.json).
- **Обычная отмена:** изменённый текст без конфликта сохраняется при Cancel → reopen. Escape у обычных форм возвращает фокус к инициатору. У списка паттернов первый Escape закрывает список, второй — редактор: это корректное вложенное взаимодействие. Сбой F01 относится к отдельному конфликтному сценарию.
- **Изображения/история:** production viewer переключает изображение стрелкой, Escape возвращает фокус к исходной миниатюре. На 320px загруженный viewer не создаёт горизонтальный overflow, его кнопки имеют высоту 44px. История и исходные сведения доступны отдельно. [Viewer 320px](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-image-viewer-320-ru-light.jpg), [production history](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-history-state.txt).
- **Состояния:** пустой поиск объясняет отсутствие совпадений и предлагает сброс. Daily различает старый снимок, последнюю попытку, incomplete и stale; ошибка источника не переименована в торговый Skip. Исторический AUD/JPY показывает сохранённый Daily со своими датами, без подстановки текущего. [Empty](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-empty-search-320-ru-light.jpg), [Daily](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-daily-mobile-en-light.jpg).

## Находки: функциональность

### F01 · P1 · Конфликтный черновик теряется при повторном открытии

**Экран/сценарий:** Edit idea, две owner-вкладки в test55432. Потерян несохранённый ввод, не подтверждена потеря сохранённой истории.

**Воспроизведение:**

1. Вкладка A: открыть Edit idea и ввести уникальный текст A.
2. Вкладка B: изменить ту же идею на текст B и сохранить.
3. A: Save → корректный 409/conflict; текст A остаётся в textarea, submit disabled.
4. A: «Загрузить актуальную редакцию» → текст A всё ещё на месте; checkbox сравнения не отмечен, submit disabled. Rebase **не подтверждать**.
5. Escape → повторно открыть Edit idea.
6. Textarea содержит **B вместо A**, notice сообщает «Несохранённый черновик восстановлен в этом просмотре». Submit снова enabled, поскольку локальное conflict-состояние было размонтировано. Это само по себе не доказывает обход серверной проверки версии.

Сценарий повторён: `Черновик A2 — конфликт и повторное открытие.` заменён на `Редакция B2 — сохранена другой вкладкой.`. Контроль без конкурентного сохранения: текст C после Cancel → reopen сохранился.

**Доказательство:** [до/после повторного открытия](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/conflict-reopen-metrics.json), [состояние открытого конфликта](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/conflict-metrics.json), [контроль обычной отмены](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/draft-reopen-metrics.json). Screenshot повторного открытия показывает неверное обещание восстановления; фактическую замену текста доказывает JSON, textarea находится ниже viewport.

**Компоненты/локализация:** [FormFrame](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.tsx:108), restore через imperatively assigned values в effect около 131, `IdeaForm` с `defaultValue={idea...}` около 199–202, хранилище `drafts` около 381, перечитывание при закрытом editor около 460, `loadLatest/acceptLatest` около 471. Проблема воспроизведена на совпадающем deployed source. Точный порядок React effects/обновления defaultValue не доказан отдельным instrumented trace; это направление ремонта, а не установленная до последней инструкции причина.

**Исправление:** сделать восстановленный локальный draft устойчивым к фоновому обновлению saved model и remount; сохранить его поля и старую базовую версию до явного reconciliation. Перенести необходимое conflict-состояние за пределы уничтожаемого FormFrame либо безопасно восстановить его. Не подменять текст latest-редакцией, не принимать новую baseVersion автоматически, не выключать серверный 409.

**Приёмка:** A → B save → A conflict → load latest → Escape/Cancel → reopen сохраняет точный текст A, images/удаления изображений и исходную базу; читатель показывает B. Следующий Save не может незаметно затереть B. Review/rebase остаётся явным. Контроль без конфликта и переключение RU/EN также сохраняют draft. Проверять на test55432, включая дополнительный async reread между закрытием и открытием.

## Находки: формы и обратная связь

### F02 · P1 · Ошибка существует, но пользователь её не видит

**Экран/сценарий:** Record close, RU/light, 390×844, синтетический вход. Время закрытия 1 ноября раньше идеи 5 ноября; цена/доля/заметка заполнены.

**Фактически:** отказ верный — «Сопровождение не может быть раньше идеи». После submit alert имеет `top=1192.76`, `bottom=1242.74` при высоте viewport 844; фокус остаётся на «Сохранить закрытие», полей с `aria-invalid` — 0. Footer виден, сообщение осталось ниже в другом scroll-контейнере. Та же общая раскладка прячет сообщение 409 и действия восстановления конфликта. Ввод не потерян, после исправления времени сохранение прошло.

**Доказательство:** [геометрия ошибки/фокус](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/time-error-metrics.json), [видимый экран после отказа](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-time-error-ru-mobile.jpg), [conflict geometry](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/conflict-metrics.json).

**Причина/компоненты:** [FormFrame save/catch](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.tsx:140), alert и conflict после `editorColumns/aside` около 158; [CSS formBody/formFooter](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.module.css:15). Общий server error выводится внизу, без перевода фокуса/прокрутки к нему и связи с датой.

**Исправление:** один доступный error summary в видимой части диалога, фокус на summary или первое неверное поле с прокруткой внутри formBody. Для известных field errors — сообщение рядом с полем, `aria-invalid`, `aria-describedby`. Для 409 — видимая панель конфликта с переходом к сравнению. Не менять временные ограничения и не очищать ввод.

Текст для данного случая: RU **«Время обновления раньше времени идеи. Укажите 5 ноября 2026, 20:57 или позже (Варшава).»** / EN **“The update is earlier than the idea. Choose 5 November 2026, 20:57 or later (Warsaw).”** Дату подставлять из самой идеи; это пример из fixture, не новая константа.

**Приёмка:** invalid time и 409 видны после первого submit на 390×844 и desktop, RU/EN; клавиатура приводит к ошибке/действию исправления; понятна связь с датой; ошибку нельзя скрыть sticky footer. После коррекции те же поля сохраняются один раз. В коде уже есть `submitting` ref и busy lock; сохранить их. Длительный busy/double-click на медленной сети в этом аудите отдельно не моделировался.

### A01 · P2 · Обычная публичная идея всё ещё предлагает лишний выбор приватности

**Сопоставление со спецификацией, не обнаруженная утечка:** New idea начинается с языка оригинала и select «Видимость: Публично / Только владелец». Выбранное A предполагает обычный публичный Journal с закрытыми денежными полями. Public установлен по умолчанию, прежняя приватность не нарушена; текущий production slice этот контрол сознательно сохранял.

**Воспроизведение/доказательство:** месячный обзор → New idea → instrument → dialog. [Production form](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-new-idea.png), [IdeaForm](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.tsx:197).

**Рекомендация:** при следующем согласованном доведении A заменить select **только для нового обычного контента** ясным уведомлением: RU **«Публичная запись. Суммы в USD видны только вам.»** / EN **“Public record. USD amounts are visible only to you.”** Прежние private-записи и редактирование их фактического доступа сохранить. Не менять flags существующих записей, API-защиту денежных полей, разрешения файлов или enqueue. Слова «публичная запись» не должны обещать мгновенный внешний upload: существующая индикация результата публикации остаётся отдельно.

**Приёмка:** новый обычный form не заставляет выбирать уже принятую политику; legacy private остаётся private; dollar fields отсутствуют в public server projection; file approval и публикация сохраняют прежний контракт. Это полезное продолжение A, а не зависимость ремонта F01/F02.

## Находки: layout и типографика

### F04 · P2 · Мелкие даты и подсказки недостаточно контрастны в dark

**Экраны:** Journal overview, идея и формы. Вторичные данные — даты, counts, labels и helper text — не декоративны: они нужны для выбора записи и правильного ввода.

**Фактически:** production историческая идея показывает даты **11px/19.8px, rgb(113,113,122)**; фон `#0a0a0a`, token `--muted:#71717a`. Расчёт контраста — **4.0965:1**. Это ниже 4.5:1 для обычного мелкого текста по [WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). В preview тот же token используют 12px метаданные/счётчики. Это повторно подтверждённая общая причина из старого аудита, не несколько отдельных дефектов каждого timestamp.

**Воспроизведение:** dark → открыть идею/обзор → прочитать дату и вспомогательную строку; проверить computed styles. [Production dark, 320px](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-historical-idea-320-ru-dark.jpg), [обзор desktop dark](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-overview-desktop-en-dark.jpg), [форма dark](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-close-mobile-ru-dark.jpg).

**Компоненты:** [global tokens](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/globals.css:3), [MonthlyJournal CSS](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.module.css:15), [OwnerMonthlyOverview CSS](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/OwnerMonthlyOverview.module.css:1).

**Исправление:** осветлить semantic secondary-text token в границах Journal; проверить его реальные подложки. Тонкие декоративные разделители могут остаться тонкими. Не обязательно менять глобальную палитру и весь Macro, чтобы починить Journal. Увеличение размеров — отдельно от исправления недостаточного контраста.

**Приёмка:** информативный мелкий текст не ниже 4.5:1 на background/surface в dark, light не регрессирует; выбранные/disabled/focus состояния проверены отдельно. 11px может оставаться вопросом удобства: успешный расчёт контраста сам по себе не делает такую дату хорошо читаемой.

### L01 · P3 · На mobile служебные поля опережают основное действие формы

**Наблюдение/оценка дизайна:** в Edit idea на 390px сначала идут большой header, восстановление draft, язык оригинала, visibility; мысль и обоснование ниже первого экрана. В close-form длинные пояснения и открытый блок изображений увеличивают путь от ввода к feedback. Footer остаётся доступен, горизонтального overflow не обнаружено. Это избыточная нагрузка, а не поломанная сетка.

**Доказательство:** [mobile edit](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-conflict-reopen-mobile-ru-light.jpg), [desktop two-column](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/preview-close-ru-dark-desktop.jpg).

**Рекомендация:** после F01/F02 проверить более компактный mobile header; язык и дополнительный preview свести в вторичный блок; screenshots при отсутствии выбранных файлов можно сворачивать, сохранив заметную кнопку добавления. Привязку к идее/входу, обязательные поля и пояснение ручного R оставить возле соответствующих значений. Не выносить workflow в новый wizard.

**Компоненты:** тот же FormFrame и editorial media rules в MonthlyJournal CSS. **Приёмка:** до главного поля требуется меньше прокрутки; выбранные/ошибочные изображения и доступность языка не спрятаны; перевод RU не ломает footer, не уменьшается touch target. Делать только если входит в согласованный объём; это не блокирует готовность основных исправлений.

## Находки: responsive и доступность

### F03 · P2 · После успешного delete/restore теряется место клавиатурного продолжения

**Экран/сценарий:** синтетический entry → delete с checkbox → confirm; Removed entries → restore → confirm.

**Фактически:** вход и два связанных события удаляются/восстанавливаются корректно, но после каждого успешного подтверждения `document.activeElement.tagName = BODY`. Пользователь клавиатуры лишается точки продолжения. Обычный Cancel restore-dialog в production возвращает фокус на Restore — проблема относится к успешному изменению списка, когда инициатор исчезает.

**Доказательство:** непосредственное DOM-наблюдение после двух разрешённых тестовых команд; состояние данных после reload — [final test reading](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/final-test-reading.json). Отдельный JSON фокуса этих двух команд не сохранялся; screenshot результата сам по себе не доказывает activeElement.

**Компонент/конкретная причина:** [modal effect](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.tsx:392). После исчезновения opener fallback ищет `h2` внутри идеи, но в отдельном A-представлении заголовок — `h1`. Для восстановленного entry нужен также понятный entry-specific target.

**Исправление:** после delete направлять фокус на сохранившийся заголовок входов/Removed entries с коротким статусом результата; после restore — на восстановленный entry либо его заголовок/первое безопасное действие. Общий fallback должен поддерживать `h1,h2`, подключённость и focusability. Cancel/Escape сохраняют обычный возврат к opener.

Тексты: RU **«Вход удалён. Его можно восстановить в разделе „Удалённые входы“.»**, **«Вход и связанные обновления восстановлены.»** / EN **“Entry removed. Restore it under ‘Removed entries’.”**, **“Entry and linked updates restored.”**

**Приёмка:** после обеих команд фокус не BODY, попадает на видимый логичный target, статус доступен screen reader; Tab продолжает работу рядом с изменённой записью. Проверить отдельную идею с `h1` и старый instrument/month screen с `h2`.

### F05 · P2 · Главная навигация не обозначает текущий раздел

**Экраны/влияние:** Journal → Daily → Macro → календарное событие. Desktop links одинаковы; при mobile/tablet menu пользователь заново определяет раздел по содержимому страницы. В сложном detail-пути шапка не помогает ориентации.

**Воспроизведение/доказательство:** открыть Journal на 768px и mobile menu на 320px; текущая ссылка не имеет `aria-current`, отсутствует активный стиль. То же следует из [Navbar](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/Navbar.tsx:10), где links не зависят от пути. [Tablet Journal](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-guest-journal-tablet-ru-light.jpg).

**Исправление:** общий active state и `aria-current="page"` для точного раздела, согласованное обозначение родительского раздела для вложенных страниц. Не перестраивать навигацию и не менять owner start. Вопрос, относить ли отдельный calendar detail визуально к Macro, решается локальным mapping существующего дерева; не нужен новый раздел меню.

**Приёмка:** Journal отмечен на `/journal` и его рабочих вложенных путях, Daily/Macro/About аналогично; guest Home не помечает случайный раздел. Состояние одинаково в desktop/mobile RU/EN light/dark, заметно без цвета как единственного признака. Меню закрывается при переходе — сейчас это уже работает.

**Touch targets:** Journal forms/viewer имеют проверенные 44px высоты. В общей шапке ENG/RU/theme около 28–35px по ширине и 31–33px по высоте — менее комфортно для пальца. Это полезное улучшение до 44×44 с сохранением 320px reflow, **не автоматическое нарушение WCAG AA**: [2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) использует минимум 24px с исключениями по расстоянию. Escape не закрывает обычный native details-menu; поскольку это блок в потоке, а не modal, отдельным обязательным дефектом это не объявлено.

## Находки: переводы и связанные страницы

### F06 · P2 · RU-календарь показывает внутренние английские статусы

**Экран/сценарий:** Macro → Экономический календарь → `Official Bank Rate`, occurrence `6aa922db-ca46-5e06-b201-6c5c9719b828`, RU.

**Фактически:** русские названия полей соседствуют с `Reviewed numeric result · Великобритания · percent`, `The reporting period has not been verified.`, `Отчётный период: unverified.`. Это генерируемые системные сообщения/единицы, а не оригинальный авторский текст. Термин «проверенный результат» также не должен обещать независимую верификацию самого источника: здесь речь о поддерживаемом контракте числового поля.

**Воспроизведение/доказательство:** выбрать RU → открыть указанную карточку через календарь; [полная карточка](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-calendar-detail-mobile-ru-light.jpg).

**Причина/компоненты:** [release page](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/calendar/[occurrenceId]/page.tsx:18) передаёт динамически собранную строку в I18nText; `comparison.reason` около 19 выводится напрямую; fallback `unverified` около 21 не локализован. Исправлять presentation mapping, а не сохранённые receipts или исходные названия событий.

| Сейчас | Предлагаемый RU | Предлагаемый EN |
|---|---|---|
| Reviewed numeric result · region · percent | Числовой результат поддерживается · Великобритания · % | Numeric result supported · United Kingdom · % |
| The reporting period has not been verified. | Отчётный период не подтверждён. | The reporting period has not been verified. |
| Reporting period: unverified | Отчётный период: не подтверждён | Reporting period: unverified |

**Приёмка:** эти ветки и schedule-only/отсутствующий результат локализованы на RU/EN, region/unit отображаются через явный mapping; числовые значения, даты, known-as-of и степень неопределённости не меняются. Длинный RU не даёт overflow на 390px. English event titles и тикеры остаются допустимыми.

Дополнительно: архив сообщает «Результаты доступны для отдельных публикаций США», хотя текущим UI просмотрен числовой результат GBP. Текст должен описывать фактическое ограниченное покрытие без неподтверждённого полного охвата: RU **«Архив сохранённых событий. Числовые результаты доступны для поддерживаемых публикаций; для остальных показано расписание.»** / EN **“Saved event archive. Numeric results are available for supported releases; other events show schedule information.”** Компонент: [calendar archive](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/calendar/page.tsx). Приёмка: текст согласован с существующим support registry, без расширения acquisition.

**Journal RU/EN:** основные действия, labels, обязательные ограничения, доли закрытия и manual R локализованы в проверенном срезе. `LONG/SHORT`, SL/TP, R, названия паттернов и английский авторский оригинал не объявлены переводческими дефектами. Разные форматы дат сами по себе не ошибка: у Journal указана Варшава/offset, у календаря есть предупреждение о непроверенном времени. Полного покрытия всех редких server errors этим выводом не обещается.

### F07 · P2 · Home описывает прежнюю модель содержимого

**Экран/сценарий:** guest `/`, RU. Заголовок блока `DESK STATUS` переведён **«СТАТУС СТРАНЫ»**. Ниже `Research 00`, `Daily 00`, `Positions 01 / Активные идеи`. При переходе в текущий Journal доступны шесть ноябрьских идей, в Daily — 17 инструментов.

**Проблема:** счётчики на самом деле относятся к другим сущностям: `researchPosts`, `dailyNotes`, статическому legacy-массиву `positions` из lib/content. **Не утверждается, что шесть идей должны быть шестью активными позициями:** соответствие lifecycle не установлено. Дефект в том, что интерфейс не объясняет старую область счётчика и выглядит как состояние действующего workspace. Последний элемент статического Positions содержит placeholder thesis, не является новым журналом.

**Воспроизведение/доказательство:** guest Home → прочитать Desk status → открыть Journal/Daily. [Home RU](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05/production-home-mobile-ru-light.jpg), [Home source](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/page.tsx:20), [legacy content](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/content.ts:22), [RU dictionary](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/i18n-ru.ts:576).

**Минимальная рекомендация:** убрать эти счётчики из главного сценария Home, заменить существующими ссылками с коротким назначением разделов; старый контент/Positions/архивы сохранить. Не строить новую статистическую подсистему ради трёх чисел. Если блок временно остаётся, назвать **«Разделы Research» / “Research sections”** и явно обозначить источник каждого счётчика; «Статус страны» исправить в любом случае.

**Приёмка:** guest Home не выдаёт legacy Positions за текущий Journal, owner `/` продолжает открывать Journal; содержимое/старые URL не удаляются. About допускает рассказ об авторе и развитии, но не используется вместо owner workspace. На просмотренном About блоки читаются и переносятся; обязательного редизайна не установлено.

## Что не является основанием для дополнительной разработки

- Сохранить выбранную редакционную A-композицию, месячный архив и отдельную идею; не возвращать плиточный dashboard ради количества блоков.
- Не исправлять старые R2-01 F1/F2 повторно: текущий production search/back/forward проверен, старые критические замечания закрыты. Date/cursor HTTP-матрица в этом аудите не повторялась.
- Не вычислять автоматический R, P&L, open/closed lifecycle из косвенных признаков. Сохранить исходный риск, исправления и точную привязку закрытий к входу.
- На синтетическом LONG ввод initial stop выше entry был сохранён. Это наблюдение **не классифицировано как дефект**: отдельного утверждённого требования к направлению stop не установлено; не добавлять торговые правила в UX-fix скрытно.
- Сохранить Macro с глобусом и раскрываемыми блоками. На mobile перед календарём есть прокрутка через глобус; это цена существующей композиции, не доказательство необходимости полного редизайна. Если календарь реально используется чаще, недорогая отдельная проверка — частота переходов/просьба найти событие; затем можно обсудить якорь, не перестройку Macro.
- Не объявлять enqueue/автоматический запрос публикации дефектом: способ внешней публикации ещё не выбран. Pending/incomplete в изолированном preview ожидаем при выключенных внешних workers и не доказывает production incident.
- Не обещать интеграцию public static-сайта со всеми owner-возможностями. Внешний опубликованный сайт/загрузка в данном аудите не проверялись.
- Не добавлять AI coach, голос, broker import, недели, cross-month working list, новые графики статистики или платные API ради этого отчёта.

## Рекомендуемое одно следующее задание исполнителю

**Название: «Journal A — сохранность черновика, видимая обратная связь и доступность существующих сценариев».** Ограничить одним согласованным пакетом, без новых моделей/инфраструктуры и без автоматического применения к production.

### Обязательный состав

1. **F01:** воспроизвести и исправить потерю конфликтного draft; сохранить старую baseVersion, серверный 409 и явный review/rebase. Отдельная browser regression закрытие/reopen после фонового reread. До изменения сначала зафиксировать failing case: прежняя проверка открытого конфликта этот переход не покрывает.
2. **F02:** общий видимый error/conflict feedback FormFrame, связь field errors с полями, фокус и прокрутка. Покрыть time error и 409; не расширять набор бизнес-валидаций.
3. **F03:** устойчивое восстановление фокуса после delete/restore для single-idea h1 и legacy h2. Сохранить безопасную начальную точку подтверждения и обычный Cancel/Escape.
4. **F04:** читаемый secondary text в Journal dark с измерением контраста; локальная область изменений предпочтительна глобальному palette rewrite.

### Полезные улучшения в том же пакете, если согласованы

- **F05:** active state/aria-current для существующей навигации; увеличить маленькие header controls без ломки 320px.
- **F06:** закрыть конкретные RU-ветки календаря и исправить описание покрытия; не менять сбор/историю/поддерживаемые события.
- **F07:** убрать legacy status-counters с guest Home и исправить перевод; сохранить данные и старые страницы.
- **A01:** убрать лишний privacy-select в новом обычном form только после явного включения этого доведения A в объём. Наследуемые private-исключения и file approval сохранить.
- **L01:** компактнее mobile form только после функциональных исправлений; не превращать в отдельный редизайн/wizard.

При ограниченном времени включить только четыре обязательных пункта. Полезные пункты не должны стать условием закрытия P1 и не должны скрытно увеличить scope.

### Последовательность, зависимости и проверка

1. **Сверить рабочие файлы с permanent runtime и WIP.** Не собирать production из всей грязной рабочей директории; deploy report отделяет более новые Daily-изменения от принятых Journal файлов. Ничего не применять/перезапускать в рамках подготовки.
2. **Ремонт FormFrame:** сначала F01, затем F02; оба затрагивают draft/error lifecycle. Не делать две независимые конкурирующие реализации этих состояний.
3. **Фокус и визуальная доступность:** F03/F04 после стабилизации формы. Затем только согласованные полезные пункты.
4. **Адресная приёмка на guarded test55432:** две вкладки, normal Cancel и conflict Cancel/reopen, review/rebase, invalid date → исправление → сохранение, повторный submit, delete/restore entry+linked updates. Восстановление изображений проверять на уже тестовых fixtures, без рабочих private-upload.
5. **Достаточная матрица:** 1440 desktop EN/dark, 390 mobile RU/light, один RU/dark contrast check, 768 intermediate, 320 reflow; keyboard Tab/Shift+Tab, Escape, focus return. Реальный 200% zoom и одна физическая мобильная клавиатура закрывают оставшиеся browser риски. Не повторять весь test/build после каждой мелкой правки; targeted tests/types и один законченный browser срез, дальнейшие проверки по реальному diff.
6. **Граница доступа:** guest HTML/DTO/export без USD/account identifiers, legacy private не раскрыты, чтение не запускает providers/AI/Refresh. Если затронут только form lifecycle, переиспользовать неизменившиеся доказательства projection, а не создавать бессмысленный новый security framework.
7. **Отчёт исполнителя:** отдельно source-ready, isolated-accepted и deployed. Production update требует следующего отдельного разрешения, не следует из согласования аудита или исправления source.

### Решения владельца

- **Не блокируют F01–F04:** публикация после Save либо отдельный Publish — по-прежнему открыто, существующее поведение сохраняется. Full Macro redesign, автоматическая статистика и cross-month workflow не нужны для этого пакета.
- **Для полезной части пакета:** подтвердить включение Home/nav/calendar copy и доведения нового public form. Это выбор объёма, а не повторный выбор A или новой торговой методологии.
- Для A01 сохраняются старые private-исключения; массовое изменение доступности и импорт/публикация истории не входят в предлагаемое задание. Если потребуется пересмотреть исключения, это отдельное решение владельца.

## Ограничения доказательств и недорогие следующие наблюдения

| Неизвестное | Как проверить без лишней инфраструктуры |
|---|---|
| Точный lifecycle, заменяющий draft после 409/reopen | Изолированный regression с уникальными A/B и async reread; логировать только синтетические form/baseVersion transitions, не данные владельца |
| Сохраняются ли screenshots/controlled fields в том же конфликтном переходе | Дополнить тот же regression существующими test images и pattern/account/date controls; текущий дефект доказан для текста |
| Zoom 200%, iOS keyboard/viewport после открытия клавиатуры | Одна отдельная тестовая сессия/устройство, 200% на своём профиле; проверить дату, decimal, видимость footer/error, не менять масштаб активного окна владельца |
| Долгий busy и настоящий storage error | Изолированная управляемая задержка/ошибка на существующей тестовой границе; проверить блок повторного submit, сохранность draft, доступный recovery |
| Понимает ли владелец закрытие как долю исходного объёма и вклад R | Короткое задание: записать 50% без R, потом остаток; попросить объяснить итог. Сейчас данные/пояснения корректны, новая торговая модель не требуется |
| Нужен ли быстрый доступ к календарю мимо глобуса | Наблюдение 2–3 реальных задач поиска события; сначала якорь/ссылка, только затем обсуждение композиции |

## Локальные доказательства и сохранность

Все screenshots и JSON хранятся локально в [каталоге аудита](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/research-ux-ui-audit-2026-11-05). Production owner screenshots могут содержать private-суммы и предназначены для локального просмотра; во внешние сервисы не загружались. Не следует включать весь этот каталог в будущую публичную публикацию без отдельного просмотра содержимого.

Изменялась через UI только собственная синтетическая идея **`c9bdabd8-3984-4c5c-87df-930652419e19`**, вход **`1f9e779b-da67-475a-bac6-39e09d35b9f5`** и их история в изолированном preview. После теста вход восстановлен, оба закрытия на месте, последняя сохранённая thought — `Редакция B2 — сохранена другой вкладкой.`. Несохранённый текст A не применялся поверх B. Новые файлы не загружались. Тестовая история сохранена, существующие fixtures не очищались.

Runtime-код, конфигурация и operational данные этим аудитом не изменялись. Не запускались Refresh, providers, AI, настоящие translation/upload/publication workers, restart или Git-мутации; полный test/build не выполнялся. Это не утверждение о глобально неподвижной рабочей БД: параллельные действия владельца/ранее запущенные процессы не исключались. Временные audit-вкладки закрыты, viewport override сброшен, исходная owner-сессия сохранена.

В проекте добавлены только этот отчёт, локальные доказательства и checkpoint со ссылкой. Реализация рекомендаций автоматически не начата.
