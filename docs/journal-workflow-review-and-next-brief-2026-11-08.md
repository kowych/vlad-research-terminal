# Journal: независимая проверка и одно следующее задание

Проверка: **8 ноября 2026, Europe/Warsaw**. Приложение: localhost:3000. Исследование и подготовка задания; исправления не реализованы, реальные observations не удалялись.

## Вердикт

**Предыдущий UI/navigation-пакет в основном соответствует согласованному объёму, но требует адресного исправления фокуса выбранной идеи.** Нет основания заново переделывать месячный обзор, создание, сохранение Cancellation level или торговую модель. Девять профильных offline/render проверок прошли; рабочий build подтверждён независимо.

**EN→RU автоматически не поддерживается фактической цепочкой.** Это подтверждённый существующий функциональный пробел, а не доказанная регрессия последнего UI-пакета: английский оригинал отбрасывается до enqueue. Сохранение ручного RU-перевода и выбор актуального перевода уже умеют работать в обратную сторону. Поэтому ремонт нужен в формировании/обработке задач, а не через перевод на открытии страницы или подмену sourceLanguage.

Новые пожелания — четыре видимых действия с настоящим полным удалением observation, увеличение одиночного изображения и правое выравнивание counts — ниже отделены от дефектов прежнего внедрения. Скрытие lifecycle-действий в More actions и соседство числа с названием соответствовали прежнему заданию; это **изменение требований**, а не ошибка исполнителя.

Приоритеты: **P1** — перевод и безопасный контракт удаления до его включения; **P2** — фокус/fallback-индикация, компоновка действий, одиночные изображения и counts. Полное удаление не включать до проверки миграции и всех зависимостей на test55432.

**Последующее уточнение владельца:** полностью убрать фильтры с главной Journal, месяцы переключать только Previous month / Next month; сохранить понравившиеся карточки Closed. Будущий P/L идеи — справа в строке инструмента/направления, без самого поля при отсутствии входов. Будущий месячный результат — в строке заголовка месяца. Эти новые требования N5/N6 заменяют прежнюю рекомендацию оставить Month/Instrument/Apply; это не дополнительные дефекты уже принятого интерфейса. Текущий build этим дополнением заново не проверялся.

## Основание и независимые доказательства

Прочитаны AGENTS.md, checkpoint, [основное исследование](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-research-2026-11-08.md), [разбор инструмента](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-idea-layout-research-2026-11-08.md), [отчёт исполнителя](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-verification-2026-11-08.md). Последний использован как набор проверяемых утверждений, его прежние PASS не посчитаны новыми тестами этого аудита.

| Проверка | Независимый результат и граница |
|---|---|
| Активная сборка | `_next/static/j-gCK4zDT6XmZMqwiJkL_/_buildManifest.js` отдаёт200 и побайтно совпадает с permanent runtime `backups/journal-workflow-20261108/runtime`. BUILD_ID совпадает. Все16 файлов slice и4 релевантных translation/model/AuthorContent файла checkout совпали с runtime. [Receipt](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/runtime-http.json) |
| Месячный обзор | Проверены source и реальный owner reader на принудительно read-only5432: eligible instruments выбранного месяца, group totals, прежняя bounded SQL-выборка. Начальный срез:6 идей, Observing5/Open0/Closed1. DOM/render тест подтверждает порядок, title-only/date-only и отсутствие удалённых блоков. Owner browser/session не использовались |
| Фильтры/старые URL | Targeted тесты нормализации q/observation/cursor, return URL, New idea href и safe next PASS. Apply не читает удалённые поля. Прежний API продолжает поддерживать старые параметры. Реальный owner Back/Forward фильтров заново не прокликивался |
| New idea | Source подтверждает прямой отдельный editor, пустой инструмент без явного filter, прежнюю команду/draft/request-key логику и отсутствие write при GET. Реальный guest `/journal/new` →307 в owner login; guest и cookie `mr_owner=invalid` для owner-list →403. Owner creation/Save в этом аудите не повторялись |
| Cancellation level | Реальные функции ideaFormInput/editIdea в targeted тесте: create=null; edit сохраняет1.05; явно выбранная новая base даёт1.04; прежний level есть в history. API/после-entry/409 DB-проверки исполнителя оставлены как предыдущая проверка, не выданы за новые записи аудитора |
| Страница инструмента | Рабочие selected EUR/JPY → instrument view → Back: один H1 инструмента, авторский H2, контекст URL сохранён; выявлен дефект фокуса F01. Исторический AUD/JPY October открывается, текущие Entry/Cancellation conditions находятся вне details |
| Responsive/viewer | Только собственная скрытая IAB-вкладка:1440×900 EN/RU и390×844 RU. scrollWidth равен viewport; viewer загружен, Escape закрыл его и вернул фокус к исходной миниатюре. Фокус selected heading проверен отдельно и не прошёл. Mobile/desktop фото измерены. Полная прежняя матрица и slow storage/zoom заново не повторялись |
| Переводы/DB | Прямое чтение существующих записей, revisions, cache tasks и schema/trigger definitions: `transaction_read_only=on`, без функций enqueue/processTranslation. Отдельное offline-воспроизведение target generation, ручного перевода и authorText |

Выполнено **9 PASS,0 FAIL**: `tests/journal/workflow.test.mjs`, `overview-board.test.mjs`, `overview-language.test.mjs`. Дополнительно offline EN/RU-воспроизведение ниже; это не новая большая тестовая suite. Полный test/build и DB integration suites с записями не запускались.

Рабочее приложение параллельно менялось: при позднем повторном read-only срезе стало Observing1/Open0/Closed5, появился ещё один EN-разбор; публикация перешла от published43 к последующим revision. Это разные согласованные срезы данных, **не дефект counts**. Приложение и фоновые процессы не замораживались, глобальная неизменность рабочей БД/бюджетов не заявляется. Аудитор не запускал Save/Publish/переводы; приёмочные числа нельзя переносить между срезами. [Поздний read-only receipt](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/read-only-records-later.json).

## Дефекты

### F01 · P2 · Фокус выбранной идеи потерян после новой композиции заголовков

**Воспроизведение:** открыть рабочую selected EUR/JPY с `idea=530750f0-0f15-4767-931e-5b54836382d7`; перейти по EUR/JPY к instrument/month; Back к выбранной идее. После загрузки focus остаётся BODY. То же подтверждено прямым открытием selected URL.

**Конкретная причина:** effect и modal fallback вызывают `article.querySelector('[data-idea-heading],h1,h2')`. Это список селекторов, а не приоритетный поиск: первым по DOM оказывается новый H1 пары без tabindex. Его `.focus()` не переводит фокус. Авторский H2 с `data-idea-heading` и tabindex=-1 расположен позже и не используется.

**Влияние:** клавиатурный пользователь не получает заявленную точку продолжения внутри выбранной идеи. Внешне URL/заголовки выглядят правильно, поэтому проверка только числа H1/H2 этот сбой не ловит.

**Доказательство:** [actual DOM/focus](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/selected-focus.json): firstSelectorMatch=H1 EUR/JPY, tabindex=null; authorHeading=H2, tabindex=-1; activeTag=BODY. [Source effect](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.tsx:485), тот же шаблон в fallback около483; header около613.

**Минимальное исправление:** искать `[data-idea-heading]` отдельно, затем только пригодный focus target как fallback. Общую строку селекторов не использовать как порядок предпочтения. Сохранить scroll restoration, reduced motion и фокус конкретного восстановленного entry.

**Приёмка:** direct selected URL, board→idea, selected→instrument→Back/Forward направляют focus в ожидаемый focusable heading; нет BODY и дублирующих прыжков. Cancel/Escape/delete-entry/restore-entry не теряют прежнюю точку продолжения. Проверка не ограничивается наличием нужного заголовка в DOM.

### F02 · P1 · Автоматическая EN→RU цепочка прекращается до enqueue

Это существующая неполнота общего механизма, не установленная регрессия последних16 UI-файлов. Подробная доказательная цепочка — в следующем разделе. Минимальный ремонт: явная языковая пара задачи, двунаправленные target/prompt/reuse/save; не перевод в render и не очистка оригиналов.

### F03 · P2 · Fallback авторского текста внутри идеи не объяснён

**Воспроизведение:** на той же EUR/JPY переключить интерфейс на RU. Labels и chronology переводятся, но английские title/thought и review остаются по-английски без заметного объяснения отсутствующего RU. В DOM это оригинальный EN fallback, не русская версия.

**Причина:** [AuthorCopy](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/AuthorContent.tsx:9) выводит notice только при heading/compact/note/pattern и не quiet. Заголовок идеи около613 не передаёт heading, thought/conditions не подходят под условие, assessment/review используют quiet. Monthly board уже использует heading и его synthetic fallback-тест проходит; это не доказательство покрытия detail.

**Доказательство:** [RU DOM](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/ru-english-original-dom.txt), [screenshot](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/ru-english-original-desktop.jpg). Точный момент появления этого UI-пробела не установлен; не называть его доказанной новой регрессией.

**Исправление:** одно понятное localized fallback-сообщение на авторскую запись/разбор при missing/stale/partial; не повторять под каждым ответом. Например: «Оригинал EN · русский перевод пока недоступен» / “EN original · Russian translation unavailable”; stale — «Перевод устарел · показан оригинал EN». Не обещать, что task уже выполняется, если её нет. Оригинал оставить читаемым.

**Приёмка:** original/current/stale/missing/wrong-target/partial различимы на board и detail/review/update; технические labels RU/EN не выдаются за перевод author content; GET и переключение языка не создают переводов.

## N2 / F02: подтверждённая причина EN→RU и решение

### Существующая запись и хронология

EUR/JPY `530750f0-0f15-4767-931e-5b54836382d7`:

1. Aggregate version1: create, `sourceLanguage=ru`, author revision1.
2. Version2: успешная auto-translation RU→EN для revision1.
3. Version3: edit, оригинал изменён на EN, author revision2; старая translation остаётся `targetLanguage=en, sourceRevision=1` как неприменимая к текущему источнику.
4. Позднейшие updates имеют свои переводы, но они не переводят текущий root EN. Review-save создал EN-разбор; русского перевода у него нет.

Это подтверждено [сохранёнными revisions](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/translation-history.json), а не предположением по алфавиту. Старая EN translation одновременно относится к другой author revision и не тому требуемому target. Для запроса RU `authorText()` сначала отвергает неправильный target и возвращает missing; эта ветка корректна, хотя сохранённый объект также устарел.

На позднем срезе найдены **6 существующих EN author records без RU**, включая root EUR/JPY, два разбора и три обновления. У каждого `journalTargets(...).filter(recordId)` даёт0. Есть17 сохранённых Journal task keys; их статусы succeeded, английским актуальным record revisions новые EN→RU task не соответствуют. Проверка включает задачи без translated fields, а не только успешные строки. Task metadata по старому формату не содержит языковой пары — направление подтверждается кодом и исходными revisions.

### Запрос → очередь → сохранение → выбор

| Участок | Реальное поведение | Требуемый минимальный ремонт |
|---|---|---|
| Create/edit/review/followup | После commit API вызывает queueJournalTranslation для изменённой author record; review передаётся как recordId=review | Сохранить scoped enqueue только от успешной записи, не backfill всего aggregate |
| journalTargets/target | [text.ts:9](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/translation/text.ts:9) возвращает null при sourceLanguage != ru. Новые вопросы включены в поля root; review/update/custom pattern идут тем же фильтром | Поддержать source→opposite target для ru/en. Не менять sourceLanguage ради прохождения фильтра |
| Task identity | target/taskKey не содержат source/target language | Добавить языковую пару в task identity и проверку актуальности. Старые RU→EN задачи однозначно интерпретировать как legacy ru/en, не переиспользовать их для обратного направления |
| Prompt | Жёстко Russian→English; “Keep existing English text unchanged”; дополнительная инструкция о числах также English | Prompt по source/target; сохранить protected literals/глоссарий/смысл/отрицания. Для EN→RU не оставлять инструкцию сохранять весь English без перевода |
| Reuse/cache | Успешные поля ищутся по kind/id/recordId; ещё есть проверка старого `translation.targetLanguage==='en'` | Reuse только для той же языковой пары, record и точно неизменённого source field. Нельзя смешать RU и EN результаты одинакового ключа |
| Save | [editTranslation](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/journal/model.ts:244) уже выбирает target, противоположный source, проверяет sourceRevision и сохраняет translationHistory | Сохранить этот контракт. Worker должен передавать именно нужную пару и не применять ответ после изменения revision/языка или удаления aggregate |
| Projection/reader | `authorText()` выбирает requested language, source, target и revision; owner list содержит saved title translation, detail использует AuthorCopy | Не переводить на чтении. Исправить только отсутствующую fallback-индикацию F03; не менять оригинал на старую RU-редакцию |
| Publication preparation | Использует тот же journalTargets, поэтому не исправляет EN→RU сейчас | Не считать Publish обходным ремонтом. После исправления соблюдать прежние бюджет/разрешение, без неконтролируемого backfill |

**Offline-контроль:** английский synthetic original → autoTargets0; русский →1; ручной current RU перевод английского оригинала → translated; изменённая revision → stale; неверный target → missing; EN остаётся original. [Результат без API/DB writes](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/offline-translation.json).

**Не обнаружено:** ошибочного выбора уже имеющегося актуального RU перевода в разобранных реальных EN records — там его нет. Положительная ветка current RU подтверждена offline, а не реальным платным переводом. Реальные новые EN→RU output/стоимость/качество пока неизвестны: новых вызовов не было.

**Проверка ремонта:** fake transport на guarded55432 для EN create/edit, initial answers, note, custom pattern и review; RU→EN regression; sourceRevision/language change during worker; stale/missing/partial; прежние failed задачи без автоматического платного retry. Старые оригиналы/revisions остаются точными. Отдельный dry-run список existing EN records/revisions для возможного адресного backfill; реальные переводы этих записей требуют отдельного разрешения. Ремонт кода сам по себе не создаёт отсутствующий русский текст.

## Новое требование N1: четыре видимых действия и настоящее удаление

### Отображение по состояниям

Верхняя панель непосредственно показывает **Записать вход / Добавить обновление / Завершить наблюдение / Удалить наблюдение**. Компактная группа, общий размер и focus; одна основная кнопка, delete явно отличается как destructive. Эти действия не находятся в More actions.

| Состояние observation | Записать вход | Добавить обновление | Завершить наблюдение | Дополнительно |
|---|---|---|---|---|
| Наблюдаемая, включая legacy unmarked | Доступна при существующих guards | Доступно | Доступно; сохранить предупреждение о незаписанных закрытиях | Edit idea и delete видимы; прежнее Cancel before entry при нулевых entries можно оставить отдельным второстепенным действием с прежним смыслом |
| Завершённая | Видна, disabled с объяснением «Сначала возобновите наблюдение» | Доступно в рамках прежней модели; не запрещать необходимые updates открытых entries новым общим guard | Видна, disabled «Наблюдение завершено» | Видимая Resume observation; Add/Edit review в текущем completion-bound timeline; Edit idea и delete доступны |
| Отменённая до входа | Видна, disabled до явного Resume | Только reflection/note, как требует addFollowUp; запрещённые trading changes не предлагать | Видна, disabled; не создавать повторное completion | Resume/разбор/редактирование/delete доступны; после Resume прежний entryNotBefore сохраняется |

Наблюдение может быть completed при оставшихся recorded entries: board Open и состояние observation — независимые факты. Не менять классификацию, не закрывать entries автоматически. «Удалить наблюдение» не является новым названием для Cancel before entry, End observation, снятия membership или приватности.

### Единица удаления

Выбранный **Idea aggregate по UUID** целиком, во всех memberships/месяцах, вместе с его entries, removedEntries, updates/close records, completion/resume/reviews/translation histories и исправлениями. Не один completion-event и не текущая колонка. Это намеренное физическое удаление из действующего хранилища, не tombstone/скрытие.

Предыдущее обратимое снятие membership у «Test test» не является реализацией этого требования. Реальные записи и тот backup в данном аудите не удалялись.

### Подтверждение и HTTP-контракт

- Перед подтверждением показать инструмент/название, факт удаления **из всех месяцев**, состав зависимостей и необратимость через обычный интерфейс. Числа показывать только из проверенного preview/актуального aggregate; не выдумывать количество DB revisions из текущего UI.
- Текст: «Удалить наблюдение „…“? Будут удалены его входы, обновления, разборы, изображения и история во всех месяцах. Восстановления в приложении не будет. Опубликованная копия будет снята отдельно после успешного обновления сайта; прежние копии и backups могут сохраниться».
- Требовать явное подтверждение, например ввод названия; начальный focus на безопасном действии/описании, Escape/Cancel ничего не меняют. Не прятать ошибку/409. Busy блокирует повторный submit.
- Небольшой отдельный owner DELETE route, например `/api/journal/ideas/[id]`, с прежними requireJournalWrite/origin/no-store, UUID и expected aggregate version. Не менять journalDelta так, чтобы удаление имитировалось обычным edit.
- Сервер заново проверяет owner_key, kind=journal-idea-v1, version и подтверждаемую идентичность. Под row lock: изменённая version →409 без частичного удаления. Только точно выбранный UUID. Guest/invalid session/origin →403.
- Retry уже удалённого ресурса должен быть безопасным и не пересоздавать его. Возможен идемпотентный204 при уже отсутствующем own resource после авторизации; повтор не создаёт новый publication request. Не требуется сохранять копию удалённого содержимого в новой «истории удаления».
- После успешного commit вернуть deletedId/состояние publication request, очистить client draft/cache этой идеи и вернуться в безопасный прежний обзор. Старый after может стать невалидным после удаления — перейти на первую страницу с сохранением month/filter. Чужие drafts/записи не очищать.

### Подтверждённые DB-зависимости

[Фактические FK и trigger definitions](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/deletion-schema.json) прочитаны из working PostgreSQL read-only. Родительские FK не имеют ON DELETE CASCADE. Ни один DELETE в этом аудите не выполнялся.

| Хранилище | Действие для одного UUID | Что нельзя затронуть |
|---|---|---|
| position_dashboards.content | Удалить выбранный aggregate после dependents | Другие Journal/legacy Positions; не удалять по instrument_slug или title |
| position_revisions | Удалить все revisions выбранного aggregate, включая embedded history/reviews/переводы | Другие revisions. Сейчас journal_revision_immutable запрещает delete |
| position_commands | Удалить команды с dashboard_id | Общий журнал чужих команд/бюджетов не удалять |
| journal_memberships | Удалить все связи этого dashboard, не только выбранного месяца | journal_months и их авторские summaries — общие; сохранить даже при отсутствии оставшихся идей |
| journal_entry_contexts | Удалить только ссылки/payload выбранных entries | Общие instrument_context_versions и рыночная история. Сейчас immutable trigger запрещает delete |
| journal_image_links | Удалить связи выбранного dashboard | Чужие links/общие файлы |
| position_attachments | Удалить принадлежащие этому dashboard attachment rows/bytes после проверки ссылок | Не удалять по sha256 глобально: одинаковый файл может использоваться другими идеями/публикациями |
| position_context_snapshots, position_follow_ups | Удалить target-owned rows, если существуют | Общие контексты/старые Positions |
| fx_tracker_cache translation tasks | Удалить только задачи `kind=journal,target.id=UUID`, включая translated fields | Shared monthly budget ledger, publication state, tasks других записей |
| market_input_revisions | Удалить только архивированные task-payloads той же Journal-идеи | Архив содержит author source/translated text, поэтому одной очистки cache недостаточно. Immutable evidence trigger блокирует обычный delete; нельзя чистить market:* / poi:* / бюджетный archive |

В read-only диагностике найдены архивные translation task payloads по9 Journal ids; для EUR/JPY было12 версий таких payloads. Это реальные копии author text в активной БД, а не только потенциальные backups. Shared translation ledger содержит model/purpose/usage metadata, не author source text по просмотренному коду budget reserve/settle; его нельзя удалять ради одного observation.

**Нужна узкая additive migration.** Защиты неизменяемости должны сохранить обычный запрет update/delete; разрешить лишь owner-authorized complete purge конкретного UUID внутри одной транзакции. Практичный вариант: отдельная DB purge function + transaction-local exact-id capability, проверяемая guard только для DELETE связанных с этим UUID Journal rows и его task-archive rows. Это механизм ограничения внутреннего purge, а не замена HTTP-авторизации. Если function SECURITY DEFINER — фиксированный search_path и закрытый PUBLIC EXECUTE. Не вводить новую службу/роль без необходимости.

Запрещены `DISABLE TRIGGER`, `session_replication_role=replica`, общий boolean обход защиты или широкая cascade на таблицы Positions/market archive. Нельзя просто переписать старую067. Migration должна отдельно пройти guarded55432 и негативные проверки: обычные UPDATE/DELETE immutable evidence по-прежнему отклоняются, другой UUID даже в purge-транзакции не разрешён. При неожиданной ссылке из общей сущности — rollback/отказ с диагностикой, а не расширение удаления.

### Конкуренция, перевод и публичная копия

1. Существующий translation worker может уже читать source в памяти. После удаления он не должен восстановить aggregate/task/архив/байты или потратить новый запрос из поздно поставленной задачи. Одних несогласованных проверок current до/после недостаточно: между ними есть race. Минимальный вариант — блокировка target task rows перед purge, отказ busy при реально running переводе и повторная проверка существования/version родителя под lock в enqueue перед вставкой поздней задачи. Worker claim должен согласовываться с этим порядком; stale running диагностируется без автоматического платного retry. Проверки current target, task existence и version/record language перед вызовом и apply сохраняются. Уже отправленный внешний запрос нельзя честно объявлять отменённым/возмещённым; внешний provider-retention данным API не стирается. Если выбран другой способ синхронизации, доказать те же race-инварианты тестами, без новой очереди/службы.
2. Удаление и `requestPublication` — одна DB-транзакция. Иначе crash оставит публичную копию без запроса на снятие. Публикационная ошибка после commit **не восстанавливает** удалённый aggregate; UI честно показывает «локально удалено / обновление сайта не завершено».
3. Использовать существующий publication advisory lock/ревизию для защиты от upload старого snapshot. Рекомендуемый порядок: publication lock → row lock → version/dependency checks → purge → increment request → commit. Если публикация занята, безопасный busy/retry до удаления, без зависшего долгого HTTP и без захвата lock в обратном порядке. Проверить lock ordering с worker; не создавать новый coordinator.
4. Текущий static builder **перед export вызывает preparePublishedTranslations**, что может инициировать AI/backfill других записей. Удаление не должно неявно оплачивать перевод всего сайта. Нужен узкий deletion-publication режим существующей цепочки: export из уже сохранённых оригиналов/переводов, исключение удалённого UUID, без AI. Учесть одновременные обычные Save requests и не терять новую request revision. Не добавлять вторую очередь/сервис.
5. После успешной публикации проверять текущий alias/snapshot/route/media references. Общий hash-файл остаётся, если нужен другой записи. Удаление целой старой deployment ради одного файла не должно затронуть другие идеи.

**Предел гарантии:** физическое удаление из live DB и снятие из текущего public artifact после его успешной публикации. Старые immutable deployment URLs, ранее скачанные snapshots/images, браузерные/прокси-копии и существующие DB/runtime/локальные backups могут содержать прежние данные. Их инвентаризация/очистка — отдельная операция по политике хранения и разрешениям; не стирать backups/другие deployment автоматически и не обещать глобальное исчезновение. Сам delete handler не должен создавать новую полную резервную копию удаляемого контента под видом audit log.

## Новое требование N3: одиночный screenshot примерно на30% шире

**Замер, не предположение:** на working EUR/JPY,1440px viewport:

- Основная gallery:1100px, gap13.2px, две figures по543.40px.
- В каждом из двух updates одна figure, но gallery1039.81px всё равно делится на две колонки: одиночная figure **513.30px**, image511.30px. Второе место пустует.
- На390px: одиночная figure142.47px внутри gallery293.73px; горизонтального overflow нет, но используется только половина доступной ширины.

[Desktop measurements](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/gallery-desktop.json), [mobile](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/mobile-geometry.json). Источник — общий `.gallery{grid-template-columns:repeat(2,minmax(0,1fr))}` в [MonthlyJournal CSS](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.module.css:17).

**Точечное решение:** класс singleGallery только когда **в конкретной записи images.length===1**, а не один файл во всей идее или только один успешно загрузившийся thumbnail. Для desktop целевая ширина `min(C,1.3×(C−gap)/2)`. В измеренном update получается около **667.30px** вместо513.30px; в1100px контейнере —706.42px. Не делать все одиночные изображения сразу1100px, это уже около2×, не +30%.

Сохранить нынешний aspect-ratio/object-fit contain, исходные bytes/URL и viewer; проверить responsive image sizing, чтобы браузер не выбирал слишком маленький ресурс для увеличенного thumbnail. На mobile допустимо использовать всю доступную ширину записи, ограниченную её контейнером, без overflow. Несколько изображений остаются прежней сеткой. Изображения в histories и разных entries/updates считаются по их собственному record; новый draft upload layout не менять без необходимости.

**Приёмка:**0/1/2/3 изображения;1 в root/entry/update/history; +30%±небольшое округление desktop при достаточном месте, clamp к доступной ширине;390/320 без overflow, пропорции/качество/Retry/Viewer/Escape/focus прежние. Один failed image не переводит исходную gallery из2 файлов в single layout.

## Новое требование N4: count справа

Сейчас прежнее упрощение явно задаёт `.groupTitle{justify-content:flex-start;gap:8px}` и span наследует font. Это соответствует прошлому требованию «тот же шрифт», но новое расположение другое.

**Решение:** full-width header row, title слева, число у правого края своей колонки; одна baseline, одинаковый font/size/weight/line-height. Достаточно локально вернуть space-between либо дать count margin-inline-start:auto; count не переносится. Учесть padding колонки, а не край всего board. На mobile каждая секция повторяет то же правило. RU длиннее EN; min-width0/title и устойчивый count проверяются на320px.

Не менять SQL, классификацию, total/page counts и порядок Observing→Open→Closed. Заголовок доступно читается вместе с числом; не скрывать число от screen reader ради визуального выравнивания.

## Новое требование N5: главная Journal без фильтров

**Актуальное решение владельца:** убрать весь блок Month / Instrument / Apply filters. Месяц меняется только существующими Previous month / Next month. Dropdown, month picker, скрытый раскрываемый блок фильтров и Apply не оставлять ни на desktop, ни на mobile. Новая кнопка выбора месяца не нужна.

- Сохранить месячный board Observing→Open→Closed, порядок карточек, даты, pagination и New idea. Удалить только controls и их оставшиеся отступы; не переделывать понравившиеся карточки Closed.
- Canonical owner overview: `/journal?month=YYYY-MM`, при необходимости `&after=...` для страницы того же месяца. `filter`, `q`, `observation` не должны незаметно действовать на главном экране. При входе со старой фильтрованной ссылкой удалить эти параметры и несовместимый after; нормализация не должна кратковременно показывать отфильтрованные данные как весь месяц.
- Prev/Next month меняют month и начинают с первой страницы, без переноса старого cursor. Next page/First page — отдельная пагинация карточек внутри месяца, она сохраняется. Это не второй способ выбора месяца.
- Нормализовать также encoded overview return, Back/Forward, Cancel из New idea и возврат после удаления. Не возвращать пользователя в скрытый instrument-filter. API старых клиентов и обычные URL страницы инструмента/выбранной идеи не ломать; убрать `filter` именно из главного UI workflow, а не из всей системы.
- New idea из главного обзора получает только month/безопасный return, без instrument prefill. Выбор инструмента остаётся внутри редактора с полным каталогом. Явное создание из инструментального контекста может сохранять его инструмент; это не фильтр главной страницы.
- Существующий список data.instruments и старый API filter допустимо оставить для совместимости. Не удалять каталог, записи или проверки доступа только потому, что select больше не виден.

**Приёмка:** нет полей фильтра/Apply в DOM и tab order; desktop/mobile без пустого filter-space. Старые filter/q/observation/after → полный выбранный месяц с корректными counts; обычный pagination cursor того же scope остаётся рабочим. Prev/Next, прямой месяц, New idea/Cancel, selected idea/return и Back/Forward согласованы. Чтение не создаёт записей/переводов/публикации. Не повторять уже ненужный тест showPicker как обязательный UI-критерий этого нового среза.

## N6: будущие результаты идеи и месяца в R

Владелец подтвердил, что **нынешняя композиция Closed нравится**. Сохранить тонкие линии, отступы, заголовок идеи, дату и Entries/Updates. Ранее запрошенное N4 выравнивание числа секции справа остаётся локальным изменением, а не основанием переделывать карточки. [Новый визуальный референс владельца](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08/closed-owner-reference.png).

### Как это должно выглядеть

```
Trading journal                                    [ New idea + ]
November 2026                              Recorded P/L +4.2R
← Previous month                                    Next month →

Closed                                                         5
────────────────────────────────────────────────────────────────
USD/CAD  LONG                                          P/L +3.2R
USDCAD — looking for a zone bounce.
8 Nov 2026
Entries: 1 · Updates: 2
```

Значения — только иллюстрация. На screenshot у всех пяти карточек Entries0: **у них не должно появиться P/L**, включая label, прочерк,0R или пустой зарезервированный слот. При сужении экрана meta-строка переносится аккуратно, без наложения на title и без horizontal overflow; не ужимать текст в нечитаемую строку любой ценой. Месячный показатель стоит в той же header-row, что месяц, с правой стороны; на mobile разрешён осмысленный перенос.

### Источники данных: ожидаемый RR отдельно от полученного R

1. **Плановый RR** — необязательное вручную введённое значение при записи входа, например3 для1:3. Оно доступно в форме/деталях позиции. На карточке Closed базовый показатель по примеру владельца — фактический P/L, не обещанный результат. Не выводить план под названием Profit/Loss и не вычислять его из SL/TP без отдельного решения. Не заполнять старые входы догадками. Это новое поле будущего среза; сейчас его в модели нет.
2. **Фактический результат** — signed R, записанный владельцем. В текущем коде уже есть close.change.resultR: вклад конкретного закрытия в исходный1R данного входа. Переиспользовать эту базу и хранить фактический результат в одном месте. Не добавлять второе независимое итоговое поле, которое затем суммируется с теми же close events.
3. Для простого полного закрытия пользователь вводит полученный R один раз; для частичных — каждый вклад относится к первоначальному объёму входа. Итог entry получается суммой этих записанных вкладов. Expected RR не участвует в сумме фактического результата.
4. Предлагаемая единица результата идеи/месяца — **сумма вручную записанных R по входам**, как запросил владелец. Это сумма R отдельных сделок, не денежный P/L, не процент доходности счёта и не пересчёт через приватные USD. Разные риски входов не требуют автоматически вводить денежное взвешивание; его владелец не просил.

### Результат идеи на карточке Closed

- Условие наличия поля: есть хотя бы один действующий зарегистрированный entry и подтверждённый полный фактический результат. Исторически удалённый entry не участвует в итоге; восстановление возвращает его вклад один раз.
- Итог идеи — сумма итогов её действующих entries за всю историю этой идеи. Для итогового P/L все участвующие входы должны быть полностью закрыты и иметь известные R-вклады. Если вход есть, но результат не записан/неполон, итоговое число не показывать как0 или как полный P/L. Внутри записи можно сохранить существующее «результат не записан»; новая карточка-предупреждение не нужна.
- Ноль показывать как0R только когда результат явно записан и известные вклады дали0. Плюс для положительного, минус для отрицательного. Рекомендация по подписи — `P/L +3.2R`, `P/L −1R`; R — единица фактического результата, RR — название планового соотношения.
- Closed observation без entries остаётся без P/L. Completion/Cancel/Resume не создают торговый результат. Для первого будущего среза достаточно Closed; новые P/L-состояния в Open/Observing автоматически не добавлять.

### Результат месяца

**Предлагаемое правило:** сумма известных вручную записанных `resultR` закрытий с датой события внутри выбранного календарного месяца **Europe/Warsaw**, по действующим зарегистрированным entries. Результат относится к месяцу его фактического закрытия, а не к дате создания идеи, последнего edit, completion/review или добавления membership.

- Считать по уникальным close-event/entry ids, не через размножающий join memberships. Перенос одной идеи в два месяца не удваивает результат.
- Итог месяца не равен сумме видимых Closed-карточек: карточка содержит lifetime-result идеи, месяц — закрытия именно этого месяца. Entry из октября, закрытый в ноябре, даёт результат ноября. Частичное закрытие даёт только свой записанный вклад; не включать плановый RR, оставшийся объём или незаписанную прибыль.
- Для полноты берётся весь month scope, не текущие50 карточек и не только группа Closed. У завершённого observation могут оставаться entries, а у продолжаемого — уже быть реализованные закрытия. Классификацию board ради суммы не менять.
- Неизвестный R не становится0. Если есть известные результаты и пропуски, показывать именно `Recorded P/L` / «Записанный результат» с короткой пометкой неполноты, не обещать полный результат месяца. Если нет ни одного известного R-вклада — числового P/L нет. Если все реальные вклады известны и дали0 — показать0R.
- Редактирование R/date закрытия меняет соответствующий месяц; remove/restore entry или полный purge observation убирает/возвращает ровно его вклады. Повторный запрос/translation save/review не добавляют результат повторно.

Показатель использует bounded server aggregate для месяца, без загрузки всего архива в браузер и без N+1. Owner-list DTO сейчас не отдаёт результат идеи/месяца: projection и nullable/completeness-состояния понадобятся в будущем срезе. Финансовая сумма USD не попадает в list/public projection. Публичность R сохраняет прежнюю политику Journal; новые приватные суммы для этого не нужны.

### Границы будущего этапа и проверка

N6 — предусмотренный **следующий этап этого же плана**, после отдельного согласования модели ручного ввода и правил выше. Не запускать его скрытно вместе с F01–F03/удалением и не рисовать пустые показатели заранее. Для реализации не нужна новая статистическая система или AI: достаточно ручных полей/существующих close records, аккуратной server projection и двух небольших UI-полей.

Acceptance на test55432:0 entries;1 entry с expected RR без actual; положительный/отрицательный/явный0R; частичные закрытия; missing R; несколько entries; удалённый/восстановленный entry; observation closed без trade; одна идея в двух месяцах; октябрьский entry/ноябрьский close; граница месяца/DST Warsaw; исправление даты/R; полный purge; >50 идей. На карточке нет ложного P/L, месячный итог не зависит от pagination и не считает один event дважды. Понравившаяся Closed-композиция сохраняется.

## Одно готовое задание воркеру

```text
Цель
Довести deployed Journal build j-gCK4zDT6XmZMqwiJkL_ адресным пакетом:
исправить F01/F02/F03 из docs/journal-workflow-review-and-next-brief-2026-11-08.md
и реализовать новые N1/N3/N4/N5. Это один пакет с этапами и отдельной изолированной
приёмкой опасного удаления; новые продуктовые функции вне списка не нужны.

Изменения
P1. Исправить существующий auto-translation source→opposite target для RU/EN:
targets, language-aware task identity/prompt/reuse/currentness/save. Сохранить
оригиналы/revisions/бюджеты, old RU→EN compatibility; initial answers, updates,
custom pattern/review проверять тем же механизмом. Не переводить при GET/render.
Существующие EN records: только dry-run список для возможного адресного backfill.

P1. Ввести настоящий owner hard delete выбранного Idea UUID во всех месяцах,
не complete/cancel/unlink/private. До включения UI — транзакционный repo/API
контракт, bounded exact-id purge migration для immutable revisions/context/
task-archive, version409, origin/session guards и безопасный retry. Удалять лишь
target-owned DB/content/files/tasks; сохранять общие months/summaries, market
contexts, чужие идеи и shared budget. Подробные зависимости и запреты в N1.
Существующий publication lock/request переиспользовать; delete-only публикация
из сохранённого контента, без запуска AI. Не обещать удаления backups/старых копий.

P2. Четыре действия видны непосредственно: Record entry, Add update,
End observation, Delete observation. У completed/cancelled — явные disabled
состояния и доступный Resume; note/trading guards, Edit и completion-bound review
сохраняются. Delete — понятный подтверждающий dialog, safe initial focus,
Escape/Cancel без writes, busy/ошибка/409 видимы; убрать только точный UUID.

P2. F01: явный приоритет data-idea-heading при focus, не общий selector list,
который выбирает нефокусируемый H1 пары. F03: одна честная localized missing/stale/
partial notice на author record, а не под каждым ответом.
P2. N3: single-image gallery около+30% desktop с clamp/прежними ratio и viewer;
multi-image grid прежняя, mobile ограничен экраном. N4: title слева/count справа
в своей колонке, одна baseline/типографика во всех секциях/mobile.
P2. N5: главная Journal полностью без Month/Instrument/Apply; месяцы только
Prev/Next. Нормализовать старые filter/q/observation и несовместимый cursor,
overview return/New idea/Cancel/Back; сохранить page pagination и old API.
Сохранить понравившуюся композицию Closed.

Будущий этап N6 этого же плана: ручной expected RR отдельно от actual R,
actual использует существующие close-event вклады без второго источника истины;
Closed card P/L справа в строке инструмента только при entries и полном результате.
Без entries — никакого поля. Month header — сумма записанных R закрытий за
Warsaw-месяц, без дублей memberships/пагинации и без превращения missing в0.
Подробный контракт/completeness/граничные случаи в N6. До отдельного запуска
этого этапа не расширять модель и не показывать placeholders будущих результатов.

Границы
Начать с AGENTS.md/checkpoint/точного permanent runtime и WIP audit. Не разворачивать
всю рабочую директорию и не менять Daily/Macro/торговую модель/LONG-SHORT/manual R.
Не запускать реальные API/AI/переводы/upload/Refresh/Publish/restart или Git-мутации.
Working5432 только read-only; все сценарии Save/Delete/migration — guarded55432
с проверкой endpoint/database/role/schema/instance. Не отключать triggers глобально,
не использовать replication-role bypass, не удалять реальные records/backups.
Publication и translation transport/worker launch в тестах только stub/mock.
Production migration/deploy/publication требуют отдельного разрешения после отчёта.

Проверка
Прежние9 pure/render PASS — baseline. Сохранить guards, адресно обновить только
устаревшие ожидания фильтров/URL под N5 и добавить регрессии по diff.
F01: direct idea, board→idea, selected→instrument→Back/Forward, modal/restore focus.
F02/F03: EN→RU/RU→EN queue→fake response→save→reread→board/detail; missing/stale/
partial/wrong target; new revision/language/delete race; no enqueue on reads.
Delete55432: no-entry, active+removed entries/contexts/close events, complete/review/
resume, multi-month, current+old images, shared SHA/общая month с другой идеей,
tasks+archived task payloads. Удалён target и все его owned dependents, чужие
fingerprints точны. Negative auth/origin/version/cancel/forced failure rollback;
ordinary immutable UPDATE/DELETE и чужой UUID остаются запрещены; retry безопасен.
Mock publication failure не откатывает local purge; old worker не воскресит record,
старый snapshot не upload после commit; deletion не расходует translation budget.
N3:0/1/2/3 images desktop/mobile, widths/quality/viewer/no overflow.
N4: EN/RU и320/390/desktop count-right/baseline без изменения totals.
N5: отсутствие filter controls в DOM/tab order; old filtered URL/return/cursor
не оставляет скрытых ограничений; month arrows/reset, pagination, New idea/Cancel.
N6, когда этап отдельно запущен: manual expected/actual, no-entry/missing/0R,
partial/multiple entries, remove/restore/purge, cross-month/DST и >50 записей;
точная сумма уникальных recorded close events, без USD leak и изменения Closed.
Один законченный browser срез; профильные types/lint по diff. Не повторять полные
test/build и всю матрицу после каждой малой правки. Итоговый отчёт: что исправлено,
изолированные доказательства/ограничения, отдельные source-ready/accepted/deployed.
```

## Завершение и оставшиеся границы

Реальных переводов и удалений в этом исследовании не было. Owner browser не трогался: только новая скрытая IAB-вкладка, после проверки закрыта, viewport override сброшен. Read-only5432 не использовалась для fixtures. Непроверенные заново owner Save/Cancel/409/new-page и весь device/theme matrix явно отделены от предыдущего отчёта; остановленный preview не перезапускался.

Все доказательства локальны: [каталог review](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-2026-11-08). В JSON сохранены ids/languages/statuses и ограниченные заголовки, не DB credentials или private USD. Код/runtime/config/данные аудитом не исправлялись. Реализация, working migration, deployment, внешний backfill и обновление публичной копии автоматически не начаты.
