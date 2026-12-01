# R2-01 — Journal A: реализация и изолированная приёмка

2026-11-02. **R2-01 реализован в source и проверен изолированно; весь R2 не завершён. Production не обновлялся.**

[Основное задание](r2-01-journal-a-brief.md), [выбранная спецификация](r1-journal-a-spec.md). Более позднее уточнение владельца имеет приоритет: существующий automatic enqueue после Save **сохранён**, способ внешней публикации этим срезом не выбирался.

## Сделано

- Owner-запрос `/` перенаправляется на `/journal` через существующую проверку сессии. Guest Home не перенаправляется, public static Home не меняется. Существующий `/owner?next=…` и return-to allowlist сохранены; прямые месячные/инструментальные/исторические маршруты не перехватываются.
- Owner получает новый месячный обзор в редакционной композиции A: месяц, предыдущий/следующий, инструмент/поиск, название и320 символов исходного текста, язык, реальные counts entries/follow-ups, «Новая идея». Авторские тексты не переводятся UI-словарём.
- Отдельный authenticated GET `/api/journal?view=owner-overview&month=…&filter=…&q=…&after=…`. Guest/истёкшая сессия получают403, а не урезанный owner-ответ. Прежний guest/static DTO и старые detail/summary GET сохранены.
- Server projection ограничена50 идеями; чтение51-й определяет наличие следующей страницы. Поиск по title/thought/инструменту и фильтр выполняются **до** ограничения. Отдельный total относится к выбранному месяцу и фильтрам. Литеральные `%`/`_` не превращаются в SQL wildcard. SQL параметризован.
- Состав определяется одновременно `journal_memberships`, точным month/instrument/owner и `Idea.months`. Поздний follow-up сам не переносит идею в следующий месяц. Полный архив, изображения/байты, risk/account, revisions/aggregate в новый DTO не попадают.
- Источник времени — существующий `position_dashboards.updated_at`: NOT NULL в schema, обновляется `journalCommand` через `clock_timestamp()`. Подпись **«Последнее сохранение»**, а не новая дата авторского анализа. Сортировка updated_at DESC, id DESC; оригинальная `at` остаётся отдельной датой. UI не подставляет время рендера при отсутствии даты.
- Курсор содержит watermark, точную микросекундную пару timestamp/UUID и scope месяца/фильтра/поиска. Неверный/чужой курсор даёт400 с возвратом на первую страницу; precision не теряется через JS Date.
- Конкретная идея открывается через прежний instrument/month URL и `#idea-<uuid>`; фокус получает её h2. Обзор передаёт безопасную контекстную ссылку `overview`; возврат, Back/Forward, ссылки на резюме, архив и повторную авторизацию сохраняют контекст. Старые ссылки без дополнительных параметров работают.
- Существующие формы входа/сопровождения переиспользованы. SummaryEditor и его команды/переводы сохранены в отдельном раскрываемом разделе резюме; при отсутствии068 прежний reader продолжает возвращать `summaryEditable=false`, фиктивного сохранения нет.
- CSS A изолирован в новом CSS module: монохромность, линии1px, radius0, читаемая ширина, light/dark,44px controls и видимый2px focus. Общий Navbar, globals, Macro и root110% не менялись. Страница идеи/формы не перестраивались.

## Фактические проверки

| Уровень | Результат |
| --- | --- |
| Pure/model/navigation/public snapshot |34/34: существующие Journal model, instrument/functional regressions, новый безопасный return-context и static/public allowlist |
| Новый guarded DB suite |3/3:50+9 с точными микросекундами и без дубликатов; фильтры до limit, literal search, scoped/malformed cursor, месячные memberships, canary $, owner/guest/expired, no read writes |
| Существующий Journal API |14/14 текущих API-регрессий: visibility, сохранение/revisions, public files, summary/переводы, guest и команды не сломаны |
| Настоящий Next HTTP3188 |Guest `/`200, owner `/`307→Journal; explicit next сохранён;50+7 из57, guest list403/старый guest DTO, empty/error, private-free SSR; DB fingerprint до/после одинаков |
| Изолированный UI |8 сочетаний1440×1000/390×844 ×RU/EN ×light/dark: найти→точная идея/H2 focus→открыть существующий entry dialog→update dialog→возврат с теми же month/filter/q |
| Дополнительный UI |320/768px без горизонтального overflow; клавиатурный outline2px, Enter, Back/Forward; UI-pagination50+7; пустой декабрь и invalid-cursor error; исходный длинный RU текст при EN-интерфейсе сохраняется |
| Summary/даты |Сохранённое отдельное резюме RU и связанная EN-редакция;15:12Warsaw из исходного14:12UTC; исходная мысль09:00Warsaw не переписана |
| Чтение/побочные действия |После UI: dashboards/commands/revisions/memberships, jobs, AI, cache, Macro runs, sessions равны baseline после логина. POST на сервере только тестовые логины; формы открывались без Save |
| TypeScript / ESLint |`tsc --noEmit --incremental false`, scoped ESLint source+новых тестов — PASS |
| Отдельный build |`next build --webpack` PASS, build `U6HsuP90kdor1SvV7tpG6`, `/tmp/research-r2-01-20261102/build`. Шрифты прочитаны из сохранённых локальных WOFF2 через test mock, без Google-запроса |

Всего51 профильный автоматический test, плюс настоящий HTTP и браузерные сценарии. Браузерная приёмка выполнена на **настоящих изменённых Next route/API/components**, не на R1 HTML-макете. Test data полностью синтетические. Проверки сохранения/конфликтов покрыты существующим изолированным API suite; из UI здесь только открытие существующих форм, без изменения публикационных очередей.

[UI-протокол8 сочетаний](r2-01-images/browser-checks.json), [пагинация/пустое/error/keyboard](r2-01-images/browser-extra.json).

| Desktop / RU / light | Mobile / RU / light |
| --- | --- |
| ![Desktop](r2-01-images/desktop-ru-light.jpg) | ![Mobile](r2-01-images/mobile-ru-light.jpg) |

## Изоляция, сохранение и готовность

Операционная5432 **не открывалась**. Fixtures/SQL — только guarded `research_test`/55432 с проверкой instance/role/identity. Изолированный Next3188 и build используют один подготовленный source-срез; сравнение12 изменённых runtime-файлов root/preview/build совпало. Сервер дополнительно ограничен существующим database preload и OS-профилем: outbound только localhost3188/55432; Brain/provider state запрещены. Нет реальных provider/AI/Refresh/переводов/upload. Новая инфраструктура/зависимости/миграции не добавлялись; helper preview — профильная тестовая оснастка.

Сохранены копии затрагиваемого WIP до правок, начальный git status и SHA receipts. Protected hashes совпали для рабочего `.next/BUILD_ID`,3 env-файлов, model/public/export, write API, Navbar/Macro/globals. Working marker остаётся `NxXe1vL4V-xbeOu5o21jq`. Новый build находится в отдельной папке; production restart/deployment/commit/push/reset/clean/stash не выполнялись. Whole-working-DB неизменность не заявляется: она в этом срезе не читалась; тестовые fingerprints относятся только к55432.

Ручной просмотр: [изолированный Journal](http://127.0.0.1:3188/journal?month=2026-11&filter=eur-usd&q=%D0%92%D0%BE%D0%B7%D0%B2%D1%80%D0%B0%D1%82). В проверенной browser-вкладке сохранена **только тестовая** owner-сессия. Для другого браузера `/owner`: демонстрационный пароль `Journal R2 isolated fixture` (только эти синтетические данные, не production). Если preview остановлен, профильный helper: `R2_PREVIEW_WORK=/tmp/research-r2-review-new node scripts/test-db.mjs run node tests/journal/overview-preview.mjs` — создаёт новую синтетическую схему, требует свободного3188 и ещё не использованной временной папки; не направлять на3000/5432. Параметры текущего fixture сохранены приватно в `/tmp/research-r2-01-20261102/preview.json`; там нет production env/credentials.

Временные доказательства: `/tmp/research-r2-01-20261102/`: before copies, protected/source receipts, unit/API/type/lint/build logs, HTTP и post-UI fingerprints, DB trace. Снимки и компактные UI-результаты сохранены в docs.

## Ограничения

- **Рабочий localhost:3000 не обновлён.** Подготовленный R2-01 готов к отдельному разрешённому применению с аудитом накопленного WIP и рабочей приёмкой. Наличие успешного изолированного build не является разрешением разворачивать весь dirty checkout.
- Курсор — keyset с watermark, не долговременный transaction snapshot всей истории. Последующие вставки/изменения видны после возврата на первую страницу; уже изменённые после watermark записи исключаются из текущего чтения. Стабильность порядка непоменявшихся записей проверена; новые индексы/схема не вводились.
- Target public-content policy не внедрялась заново. Существующие private/history/image consent, переводы, enqueue, worker и static export сохранены. Dollar risk остаётся закрыт в public-границе; raw owner aggregate в SSR не передаётся.
- Полная страница идеи/формы A, недели, cross-month, lifecycle/статистика, общий Header/Macro и следующий R2-срез не реализовывались. R2 в целом остаётся незавершённым; следующий этап автоматически не начинается.
