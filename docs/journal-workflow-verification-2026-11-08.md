# Journal workflow: приёмка и применение — 2026-11-08

Основание: [основной документ](journal-workflow-research-2026-11-08.md), затем [инструментальная композиция](journal-idea-layout-research-2026-11-08.md). LONG/SHORT сохранены. Это UI/navigation-пакет, не новая торговая модель.

## Реализация

### 1. Общий месячный owner-обзор

- Порядок DOM/desktop/mobile — **Observing → Open → Closed**. Предыдущая классификация записанных остатков/завершения и серверные totals не менялись.
- Только Month и Instrument слева, Apply справа. Все три control16px/48px, одинаковый box model. Native Month открывается по всей поверхности через feature-detected showPicker с try/catch; ввод с клавиатуры и нативный fallback сохранены, overlay нет.
- Instrument: All instruments + полная eligible-выборка месяца из существующего DTO до filter/LIMIT. Появление асинхронных options не теряет выбранное значение; чужой месяцу фильтр нормализуется с reset cursor.
- Поиск/observation-select/summary и их скрытое действие удалены из нового UI. Legacy q/observation нормализуются в URL с удалением несовместимого after; UI не отправляет String(null). API старых клиентов продолжает принимать прежние параметры.
- EN `Trading journal`, RU `Торговый журнал`, без принудительного uppercase. Число наследует типографику заголовка секции. Без excerpt и времени на карточках; savedAt остаётся точным, дата — Warsaw день/месяц/год. Заголовок выбирает существующий актуальный сохранённый перевод; fallback-объяснение остаётся.
- Истинный0 — только заголовок и линия. Для записей вне текущей страницы — один статус в pagination. Общая50-пагинация/cursor/asOf сохранены; весь архив не загружается. Видимые totals-пояснения удалены, данные total не удалялись.

### 2. Создание и редактор

`New idea → /journal/new → полный редактор → выбор инструмента → Save → конкретная сохранённая идея`. Без промежуточного picker/произвольной пары/создания записи до Save. Явный instrument filter может предзаполнить выбор; иначе он пуст. Старые owner instrument/new=1 и new=1 без инструмента адресно redirect с тем же контекстом; обычные исторические URL не переадресуются. Guest направляется в прежний login с безопасным next, private SSR не появляется.

FormFrame/IdeaForm, drafts, изображения, error/conflict и request keys переиспользованы. Общий saveJournalCommand используется page editor и прежним aggregate editor: confirmed success снимает request key, ambiguous failure/409 его сохраняют. Новая страница не имеет dialog height/portal/sticky-footer ограничений. Dirty Cancel/Back использует существующую защиту; чистый Cancel возвращает точный month/filter/page.

Язык — Russian/English; Idea Date & Time без суффикса Warsaw в label, короткая DST-подсказка сохранена. Два optional — inline в той же подписи. Убраны Public record, длинный file-publication helper и статический Original text/images helper. Image consent checkbox/hash/server guards неизменны. FX-пары в option не повторяются; отличающийся name и alias search сохранены.

Cancellation level удалён только из редактора. Новый create получает null; edit берёт значение из явно согласованной базовой Idea, включая выбранную latest base после409. Старый level, history и dated idea-level остаются, входные SL/TP/risk/Daily/R не меняются. Старые private visibility сохраняются; новые обычные идеи public как прежде.

### 3. Инструмент и идея

Один1100px контейнер/левая ось, последовательный ритм header/actions/thought/questions/conditions/chronology. Отдельная идея: инструментh1 32px/600, авторскийh2 26px/500; multi-idea — один общий заголовок инструмента, без повторного большого названия у каждой идеи. Авторский заголовок помечен data-idea-heading; focus/scroll остаются внутри выбранной идеи, восстановленный вход сохраняет собственный focus target.

Вопросы исходной оценки/review —14.5px/600, ответы17.5px/1.65. Актуальные Entry conditions/Cancellation conditions открыты в потоке, две колонки desktop/одна mobile; текущий idea-level подписан. Компактные Record entry/Add update/More actions; complete/cancel/resume внутри native details-menu с Escape/opener focus. Edit idea возле заголовка. History and details после хронологии — редакции, язык, переводы/редкие tools. Общая completion/review рамка/собственные даты, entry edit/close/delete/restore и viewer сохранены.

В связанном UI выявлен и исправлен старый случай: Next pushState мог удалить query idea, но hook оставлял прежний historical hash и отдельный режим. Hash теперь перечитывается после search-parameter navigation и по нативным hashchange/popstate. Selected→instrument реально проверен повторно: одинh1 пары и один авторскийh2, появляется New idea.

## Проверки

| Область | Доказательство |
|---|---|
| Профильные pure/render |28 уникальных сценариев: URL normalization/без скрытых фильтров, exact return/create href, old API href, microsecond cursor/leap dates, hidden level/new null, deduplicated picker, общий request key/failure/409, compact date/section order/no excerpt/empty states, R4/manual outcome/public projection, saved author language. Один прежний R4 expected URL обновлён под согласованное удаление q/observation; его4 теста повторно PASS |
| Guarded DB/API |13 PASS: owner overview64 идей/50+14/no duplicates/full eligible/filter scope/access/no GET writes; market assessment/versions/current translation/public allowlists; новая регрессия edit level→409→явная новая base→edit после entry; entry close/correction/delete/restore/history/privacy. Ни одной рабочей fixture-записи |
| Реальный isolated HTTP | Старыеnew=1 owner redirects, новая страница200, guest new307/login, guest/expired owner API403, прежние q/observation API, full-month instrument options. Повторное чтение UI Save и A/B conflict: agreed level1.04, новая идеяnull, A сохранён, B/history/старый1.05/удалённое изображение в истории сохранены. GET fingerprints data/commands/revisions/months/cache/jobs/AI точны |
| Связанный browser | Собственная скрытая IAB, preview56892 на guarded55432. Legacy q/observation/after→canonical обзор; одинаковые16px/48px; New idea page/пустой инструмент→BTC keyboard→dirty Cancel/Stay→Save→конкретная идея. EUR/JPY viewer/Escape; draftA+remove image→другая сессияB→409/focused feedback→load B→close/reopen сохраняет A/base/removal→explicit reconcile→Save. Multi-idea/focus/hash fix, RU/month filter→new prefill→Cancel/точный возврат. Native Month click открыл picker, Escape закрыл. 1440/768/390/320 проверены адресно, overflow нет; dark secondary #a1a1aa на #0a0a —7.72:1 |
| Types/lint/build | Standalone tsc exact runtime, scoped ESLint и окончательный production build PASS. Первоначально tsc без generated Next types требовал typegen; после генерации types PASS. Найденный duplicate dictionary key удалён. После hash-fix пересобран окончательный срез. Broad root WIP/type tree не разворачивался |

Первый pure fixture ожидал history без реального изменения текста; fixture исправлен на настоящую коррекцию. Два старых browser-CLI harness SKIP не считались PASS; F01/F02 реально выполнены в связанном IAB. Preview-only long-text fixture с ошибочным JS multiplication исправлен на repeat; working data не касался. Guard helper сначала отказался из-за проверки внутреннего Docker5432 вместо55432 endpoint; до записи отказал, затем использованы URL55432 +research_test/schema/instance_id. Это не доступ к operational5432.

Логи `/tmp/journal-workflow-{unit-final,profile-final,r4-final,db,lint-final,typegen}.log`; источник первичного failure и исправленные результаты сохранены. Тесты [workflow](../tests/journal/workflow.test.mjs), [guarded level](../tests/journal/market-assessment.integration.mjs), [HTTP](../tests/journal/workflow-http-acceptance.mjs), [preview](../tests/journal/workflow-preview.mjs). Снимки — `backups/journal-workflow-20261108/{overview-desktop,idea-desktop,idea-mobile-ru}.png`.

## Working runtime и сохранность

Работает **`j-gCK4zDT6XmZMqwiJkL_`**, permanent runtime `backups/journal-workflow-20261108/runtime`, listener41463/parent41432 при cutover2026-11-08 20:16:51UTC.16 согласованных source files поверх полного прежнего board runtime;2621 fingerprints retained runtime files, source drift guards. Корневой Daily/collector и посторонний WIP не развёрнуты. Publication dependency repair сохранён, env и owner sessions не заменялись.

После cutover HTTP manifest и compiled workflow bundle побайтно совпали с новой сборкой. /journal200, историческая выбранная EUR/JPY200, guest /journal/new307 в login, guest/expired owner-overview API403; guest DTO не содержит USD/risk/accountId/history. Реальная read-only owner projection ноября6 идей: Observing5/Open0/Closed1, сверена с ручным execution. Production Save/Refresh/Publish не использовались.

Перед заменой verified muklanovich_research/5432 read-only, active jobs/workers/publication/translation отсутствовали; после замены все18 fingerprints данных/cache/истории/файлов/месяцев/сессий и env совпали. Бюджеты и publication receipts также прежние, новых архивных input receipts нет. Собственный preview56892 после приёмки остановлен, fixtures/evidence сохранены.

[Deployment](../backups/journal-workflow-20261108/deployment.json), [working owner projection](../backups/journal-workflow-20261108/working-owner-projection.json), [working HTTP](../backups/journal-workflow-20261108/workflow-runtime-smoke.json), [до](../backups/journal-workflow-20261108/before.json), [после](../backups/journal-workflow-20261108/after.json), [возврат](../backups/journal-workflow-20261108/RECOVERY.md).

## Ограничения

Owner UI проверен в guarded preview, рабочая owner-сессия не перехватывалась; live owner projection проверена тем же reader read-only. Native Month реально проверен в IAB; поведение всех Safari/Firefox не заявляется, feature detection/fallback остаются. Это адресная responsive-проверка, не полный браузерный аудит. Реальный AI/переводы/Refresh/providers/upload не запускались, публикационная политика и бюджеты неизменны. Публичный сайт не republish: остаётся отдельной revision41, новый frontend попадёт в следующую разрешённую штатную публикацию. Git-операций/миграций/новых dependencies нет. Следующий этап не начат.
