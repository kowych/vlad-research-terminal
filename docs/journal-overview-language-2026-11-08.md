# Journal overview: язык авторского текста — 8 ноября 2026

**Исправлено и применено к localhost:3000.** Работает build **`xrL8pOg0KXUoZp745I6Xy`**. R2 остаётся завершённым; это ограниченный follow-up.

## Изменение

Месячный owner-list раньше получал только исходные title/excerpt, без авторской revision и сохранённого перевода. Поэтому он не мог выбрать уже доступный внутри идеи текст на языке интерфейса.

Теперь ограниченная owner-проекция передаёт `idea.revision` и только сохранённые translation metadata + поля title/thought. Используется **авторская редакция**, а не aggregate/dashboard version. Thought ограничен320 символами; title — существующим лимитом авторского перевода10000. Не передаются полная thought, history, images, account/risk или произвольные поля translation. Предел50/курсор/месячный состав/даты/порядок и фильтрация прежние.

Заголовок и excerpt используют существующий **AuthorCopy → authorText**, как внутри идеи:

- EN: EN-оригинал либо сохранённый EN-перевод с совпадающей sourceRevision.
- RU: RU-оригинал либо сохранённый RU-перевод с совпадающей sourceRevision.
- Missing/stale/wrong-target/partial: сохраняется прежний fallback — оригинал с понятным уведомлением на языке интерфейса; устаревший перевод не выдаётся за актуальный.
- Original RU/EN продолжает показывать настоящий язык оригинала. `lang` авторского span соответствует выбранному тексту.

Двухстрочное ограничение применяется только к excerpt-span, поэтому сообщение о недоступном переводе остаётся видимым отдельно. Переключение locale выбирает текст локально из того же DTO; перевод/очередь/AI не запускаются. Guest/static DTO и исходные записи не менялись. Поиск сохранён по прежним исходным полям: расширение поиска по переводам этим заданием не вводилось.

Изменены4 runtime-файла: OwnerMonthlyOverview TSX/CSS module, Journal contracts (только list type), owner-overview server projection. Модель выбора текста и существующий AuthorContent не менялись.

## Профильная проверка

**8 tests PASS:**4 pure/render/cursor +4 guarded owner-overview integration. Scoped ESLint и production build с TypeScript PASS. Браузерный прогон не выполнялся: отображение проверено рендером настоящего общего AuthorCopy и реальной SQL/API-проекцией; layout/навигация не перестраивались.

Проверены смешанный список RU/EN-оригиналов, обе локали и повторные переключения, актуальный sourceRevision, stale/missing/partial/wrong-target, исходная языковая метка, localized fallback,320-symbol bound и отсутствие лишних/private translation fields. SQL/API тесты проходят только guarded55432; исходящие HTTP заменены отказом, fingerprints после GET неизменны. Профильные keyset/owner/guest/expired/no-write проверки сохранены.

Команды:

```sh
node --test tests/journal/overview-language.test.mjs tests/journal/overview-cursor.test.mjs
node scripts/test-db.mjs run node --test tests/journal/owner-overview.integration.mjs
```

На **реальных сохранённых данных** точный применённый owner-reader с read-only5432 сравнён с authorText полного detail-record:6 идей, title/thought для каждой локали совпадают. EN:2 original fields/10 translated; RU:10 original/2 missing. Сами авторские тексты в evidence не сохранялись. Это direct deployed-reader проверка, не impersonation owner HTTP и не браузерная приёмка. [Receipt](journal-overview-language-2026-11-08/saved-verification.json), [тесты](journal-overview-language-2026-11-08/db.log).

## Применение и сохранность

Исходный рабочий build `CXmrkEPQdZNhIPwYxSMxS`/permanent runtime проверен; task-before copies всех4 файлов совпали с ним. Новый coherent снимок подготовлен поверх него, посторонний root WIP не включён.

Текущий cwd: `backups/journal-list-language-20261108/runtime`. Прежний npm start, listener21163 при приёмке. Новый HTTP build manifest побайтно совпал с artifact,545 source/config hashes и4 package hashes совпали. Guest `/journal`200, owner-overview403 без owner-сессии, старый guest detail200. [Deployment](journal-overview-language-2026-11-08/deployment.json), [HTTP](journal-overview-language-2026-11-08/http.json).

До restart подтверждены рабочая `muklanovich_research`/5432 в read-only соединении и отсутствие активных jobs/workers/publication/translation. После —18 контрольных групп данных/сессий/history/изображений/AI/Refresh/cache и env SHA совпали. Никаких production Save, новых переводов, AI/providers/Refresh/upload, миграций или Git-операций. Внешний static site не обновлялся. Прежние user-data и WIP сохранены.

Для возврата: quiet-preflight → остановить только текущий3000 listener → npm start из `backups/journal-r2-complete-20261106/runtime` (полный старый build/source/worker сохранён). БД/сессии/env не откатывать. Runbook и приватные before/after/build receipts: `backups/journal-list-language-20261108/RECOVERY.md`. Корневой `.next` не является рабочим marker.

Ранее открытая вкладка может удерживать старый клиент до обычной перезагрузки; перед ней сохранить нужные in-view черновики. Новые переводы не генерировались — недоступный перевод остаётся недоступным с уведомлением. Следующий этап не начинался.
