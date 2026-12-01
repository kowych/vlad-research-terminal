# R2-02 — Journal A: выбранная идея и формы

2026-11-04. **R2-01 F1/F2 закрыты. R2-02 реализован и принят изолированно; production не обновлён. Весь R2 не завершён.** [Краткое задание](r2-02-journal-a-brief.md).

## R2-01: закрытие замечаний

- **F1:** ключ формы — однозначный месячный URL вместо конкатенации month+filter+q. Один точечный браузерный сценарий в отдельном preview3188: EUR/USD + `Возврат` ↔ все инструменты + `eur-usdВозврат`, Back/Forward. URL, контролы и результаты совпадают. Сброс after сохранён. [Протокол](r2-02-images/f1-back-forward.json).
- **F2:** calendar round-trip отклоняет невозможный день/время в at/asOf до SQL. Проверка не переписывает исходный timestamp: шесть знаков микросекунд доходят до PostgreSQL без потери.11 невалидных примеров не вызывают SQL; допустимый29февраля и microsecond cursor проходят. Фактический HTTP3188 для обоих невозможных timestamp —400. Общий DB handler не менялся. [HTTP](r2-02-images/f2-http.json), [историческое ревью с отметкой закрытия](r2-01-critical-review.md).

Закрытие зафиксировано до начала R2-02; переход был прямо разрешён владельцем.

## R2-02: что изменилось

**Выбранная идея.** Новый переход обзора использует существующий `/journal?instrument=…&month=…&idea=<uuid>&overview=…#idea-<uuid>`. Представление показывает одну идею из разрешённого месячного набора. Новой сущности хранения или команды API нет. Старый URL инструмента/месяца продолжает показывать месячный набор, старый `#idea-<uuid>` открывает отдельный вид. Query имеет приоритет над hash. Неправильный, отсутствующий в данных либо чужой месяцу ID показывает unavailable, не другую идею. Использован существующий UUID-контракт без нового ограничения версии UUID.

**Рабочий путь.** Breadcrumb показывает инструмент/месяц. Возврат сохраняет исходные month/filter/q/after, а создание после подтверждённого Save открывает новую идею и фокусирует h1. Основные Record entry / Add update и Edit idea расположены перед длинной мыслью; панель действий закрепляется при прокрутке. История, языковые версии, технические привязки Daily и вторичные инструменты закрыты в Details. Существующее явное продолжение сохранено во вторичных инструментах; нового cross-month списка или автоматического membership нет.

**Формы A.** Существующий FormFrame и native dialog сохранены: главный поток полей +268px колонка языка/изображений на desktop; один столбец на mobile, тонкие линии, монохромные действия, читаемый текст и доступный focus. Изображения и их permissions остаются внутри того же form/validator. Final QA обнаружил перекрытие × портальным переключателем языка на mobile: язык получил отдельную строку, × и Save доступны без пересечения. Измерено390px: scrollWidth390, dialogHeight828, Save.bottom821 при viewport844; прямое закрытие × сработало. [Геометрия](r2-02-images/mobile-modal-fix.json).

**Поведение сохраняется.** Модель, repository, command API, fixed risk, ручной R, Daily-at-entry, entry edit/close/delete/restore, изображения и revisions не переписаны. Существующие visibility/enqueue/переводы/export сохранены, включая прежние controls и private-записи; R2-02 не реализует новую policy публикации. Возврат использует существующий unsaved-navigation guard; черновик в памяти не теряется молча. Он не обещает сохранность после reload или подтверждённого ухода с потерей черновика.

Изменены6 runtime-файлов: OwnerMonthlyOverview, owner-overview reader, новый `lib/journal/idea-navigation.ts`, MonthlyJournal TSX/CSS module и Journal i18n. Macro, Daily, общая шапка/стили и API не изменялись.

## Проверено

**43 профильных автоматических теста PASS:**21 pure/navigation/entry-management,3 guarded owner-overview,19 существующих API/entry-command проверок. Новые регрессии проверяют прежнюю коллизию, даты до SQL, leap day, микросекунды, выбранный/legacy ID, строгий месяц и безопасный return context. API покрывает сохранение, конфликты, owner/guest, private USD, изображения и удаление/восстановление связанных событий.

```sh
node --test tests/journal/idea-navigation.test.mjs tests/journal/overview-navigation.test.mjs tests/journal/overview-cursor.test.mjs tests/journal/functional-regressions.test.mjs tests/journal/entry-management.test.mjs
node scripts/test-db.mjs run node --test tests/journal/owner-overview.integration.mjs
node scripts/test-db.mjs run node --test tests/journal/api.integration.mjs tests/journal/entry-management.integration.mjs
node_modules/.bin/tsc --noEmit --incremental false
```

TypeScript, scoped ESLint и отдельный `next build --webpack` PASS. Финальный isolated build **`UhDzCfLR9QJ6kou-dRY4q`**. Первый итоговый build повторён только после найденного mobile-overlap; общий suite после каждой мелкой правки не запускался.

### Настоящий UI → API → test55432 → повторное чтение

На новых искусственных данных:

1. Desktop1440/RU/light: месячный поиск → одна идея/h1 focus, основные действия перед длинным текстом,12 исторических updates, закрытые revisions/Daily, исходный английский текст при RU UI.
2. Edit idea: неверная дата получила понятную ошибку, текст и PNG сохранились после закрытия/повторного открытия. Конкурирующий editor сохранил другую версию, первый получил409. После просмотра свежей базы и явного подтверждения согласования сохранён исходный черновик. Обе версии и исходный текст остались в истории.
3. Вход сохранён единожды при double-click; идея получила третий entry. Обновление сохранено отдельно для whole idea. Entry correction сохранила PNG и полный previous entry, исходные25USD, точный timestamp с миллисекундами и Daily остались прежними. Форма close открывается для выбранного entry; SL/TP/manual и ручной R не изменены. Delete/restore глубоко повторно не прокликивались: их API/model-регрессии прошли, callbacks и guard-правила сохранены.
4. Mobile390/EN/dark: создание новой строго ноябрьской идеи → её отдельный вид после Save → возврат к исходному EUR/USD + `SL example`. Back/Forward сохранили ID и контекст. Keyboard focus2px и отсутствие горизонтального overflow.
5. С несохранённым черновиком уход к месяцу показывает существующее предупреждение; Stay сохраняет текст/изображение, повторное открытие возвращает черновик. Подтверждённый Leave удалил только этот тестовый черновик; сохранённая идея не менялась.
6. Старый hash-only URL показал одну нужную идею и h1 focus. `idea=bad` показал unavailable и0 articles, без fallback.

Всего **6 успешных UI-сохранений**:2 редакции идеи,1 новый вход,1 update,1 correction входа,1 создание идеи. Неудачная версия409 не создала revision. Реальный существующий enqueue создал request revision6; внешний worker заблокирован тестовой границей. Refresh/AI/translation tasks —0.

Повторное чтение подтвердило3 entries/13 updates в основной идее, всю прежнюю историю, исходные image IDs/SHA и неизменность3 других идей. Owner и guest SSR без USD canary, guest owner-overview403; public DTO/export без risk/account/audit. Новые API/политики не вводились. После контрольного чтения fingerprints records/commands/revisions/cache не изменились. [Сверка БД/HTTP/export](r2-02-images/persistence.json), [основной UI-протокол](r2-02-images/ui-acceptance.json), [возврат](r2-02-images/return-history.json), [legacy](r2-02-images/legacy-hash.json).

### Изображения проверки

Искусственные данные, не private-записи владельца. Первый снимок — длинный исходный текст до тестовых редакций; последний mobile editor — после исправления строки языка.

![Отдельная идея A: desktop RU/light](r2-02-images/idea-ru-desktop-light.jpg)

![Финальный мобильный редактор: EN/dark](r2-02-images/edit-en-mobile-final.jpg)

## Изоляция и ограничения

- Review link: [изолированный Journal](http://127.0.0.1:60211/journal?month=2026-11). Только искусственные записи. `/owner`: тестовый пароль `Journal entry isolated fixture`; он не относится к production. Fixture и приватный test-env — `/tmp/research-journal-entry-r202-20261104/`; отчётные логи/отдельная build-копия — `/tmp/research-r2-02-20261104/`.
- Только guarded research_test/55432 с проверкой role/instance/schema. Рабочая5432 не открывалась. Старые immutable revisions не изменялись: тестовая оснастка сохраняет новые версии добавлением; защита БД отклонила попытку переписать fixture revision, после чего setup исправлен на append.
- Dev-preview один раз перезапущен после обнаружения неподхваченного клиентского среза; проверены его cwd/команда и отсутствие test jobs. Та же test-БД и сессии сохранены. Конечный клиентский bundle содержит актуальный guard/UUID-контракт, финальный mobile-layout проверен в браузере. Это не production restart.
- Исходники, preview-файлы и финальный build совпадают по SHA для всех6 runtime-файлов.16 защищённых файлов, включая AGENTS, env, рабочий marker, модель/repository/public/export/publication/translation/API ideas, неизменны. [Сохранность](r2-02-images/preservation.json). Прежний WIP и управление входами сохранены; Git-команды не выполнялись.
- Новые файлы через file-picker не загружались и внешняя публикация не выполнялась. Реальные PNG проверены как сохранённые fixture-вложения при Save/конфликте; backend upload/consent покрыт профильным существующим API suite. Не отправлялись реальные записи внешним сервисам.
- Список overview ограничен50. Отдельный вид переиспользует прежний instrument/month API: он читает месячный detail-набор, а UI выбирает одну идею. Новый bounded-by-ID API и переработка старого detail-reader не входили в этот срез.
- Восстановление черновиков ограничено текущим представлением. Full8-way UI matrix/zoom и рабочая owner-сессия не прокликивались; проверены два законченных сочетания плюс целевой mobile-overlap/close и F1. Runtime гостя проверен через HTTP/SSR/API и неизменную границу DTO; отдельная guest browser-сессия не повторялась.

**Рабочее приложение на localhost:3000 не обновлено.** Его marker остаётся `NxXe1vL4V-xbeOu5o21jq`. R2-01 F1/F2 закрыты; R2-02 source/offline/isolated-UI готов к отдельному согласованному применению с аудитом накопленного среза. Это не working-runtime acceptance, не завершение R2 и не запуск R2.3/публикации/следующего этапа.
