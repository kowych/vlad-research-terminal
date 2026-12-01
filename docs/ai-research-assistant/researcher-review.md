# AI Research Assistant — независимая проверка кандидата

11 ноября 2026, Europe/Warsaw. **Вердикт: сначала исправить.** Проверен точный **`JmxuvDHaCTY-fVpuC927d`**, не применённый к рабочему 3000. Размер исходного overview исправлен, но допустимые последующие контексты снова приводят к `critical-context-too-large`. Дополнительно подтверждены потеря существенных определений, нерелевантное сокращение вопроса, недоступные ECB refs и недостаточная читаемость источников.

Это повторная проверка отдельным decoder и другими входами, а не принятие PASS билдера за доказательство. **Ни приложение, ни кандидат не исправлялись.** Живого ответа Luna нет; её качество, понимание compact wire и фактическая стоимость не подтверждены. Автоматически переходить к применению или новому реальному прогону нельзя.

## Что проверено самостоятельно

- Заново прочитаны актуальные decisions/briefs/report/handoff. Проверены все **2652 source и 460 artifact SHA** кандидата, его BUILD_ID и разница с предыдущим A4 manifest: только новый projector, model-body и re-export reader; 2649 прочих источников exact. Production config/model/budget/зависимости не изменены. Test injection остаётся локальным аргументом server-функции, не HTTP/environment bypass: публичный command contract не принимает transport/packet/key. В 3 последних production файлах нет mock-ветки.
- [Отдельная offline-программа](../../backups/ai-assistant-review-20261111/offline-review.mjs) загрузила frozen 70 fact packet и **код кандидата**, самостоятельно восстановила value refs/tables/original refs. Сверены 70 IDs, значения/units/concepts/периоды, timestamps/status/readExtent, actual/baseline/comparison, исходные World/policy excerpts и forward changes. Для всех 8 price frames независимо пересчитано среднее последних 20 закрытых баров; оно совпадает с SMA20. H4/D1/expected closes, admission matrix и ближайшие известные High совпадают с архивом. Ниже перечислены исключения семантической полноты; совпадение IDs не означает, что весь смысл сохранён.
- Полный overview body **45463 UTF-8 bytes** воспроизведён. Размеры tool/question проверены на новых допустимых текстах и valid original, не только на builder fixture. Учтены instructions, schema, tools и escaping вложенного JSON. Байты не выдаются за tokens/cost.
- Выполнен один законченный UI-проход: Research→AI, empty→running→partial, вопрос/пересмотр/reload, 0 кандидатов, known-cost error, data-blocked, unknown-cost error, история/возврат, источники, guest→owner gate. Desktop 1280×720, mobile 390×844 и 320×780; RU/EN, dark/light, keyboard focus. UI/JS — из exact candidate `.next`; API proxy вызывает его же server handlers/service с injected fake model/network. Это не live проверка модели.
- [Privacy/HTTP probes](../../backups/ai-assistant-review-20261111/privacy-results.json): owner history/detail 200 private/no-store, guest API 403 без facts, guest page 307→owner, owner-link отсутствует на guest Research; wrong-origin POST 403; повтор request 200/duplicate без вызова; изменённый command 409; второй вопрос 409. Число mock invocations до/после probes **5→5**, auto-retry/fallback не обнаружены. Served build-manifest совпал с candidate bytes.
- [Read-only public-isolation check](../../backups/ai-assistant-review-20261111/public-isolation-results.json) в своей test schema: `createPublicSnapshot` не содержит assistant/root IDs или mock thesis; translation tasks 0, positions 0. Путь export/translation адресно прочитан; public builder/orchestration не запускались. Original facts snapshot, terminal и packet вопроса совпадают; replay/GET не переписывают original.

**Среда UI:** `http://localhost:43491`, Next 43492, actual build **`JmxuvDHaCTY-fVpuC927d`**. До старта подтверждены `research_test` / `research_test_runner` / port 55432 / instance `f33d27bf-c343-4a6e-aca6-b52c0bdf29d3`, собственная схема **`market_http_2cfe708c174342d0aa9290052332429a`**. Использован существующий guarded initializer; fixture session/ledger/history только здесь. Фикстуры и evidence сохранены, а свой preview/Next/tab закрыты, viewport reset. Operational 5432 и рабочая owner-сессия не использовались; активной вкладкой владельца не управляли.

**Только по отчёту билдера:** его 17 scoped tests, lint/TypeScript/build PASS, исходный максимальный fixture 63070 и question 45516 bytes. Общий build/test suite в этой проверке не повторялся: проверялись существующие pins, новые воспроизведения и конкретный UI. Это не повторная сертификация всех прошлых A3/Journal проверок.

## Подтверждённые дефекты

### R1 · P1 — допустимый tool/question context снова не помещается

**Место:** [model body, строки 24–25](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-context-projection-20261111/runtime/lib/research/ai-context-pilot-model.server.ts:24), [wire interning](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-context-projection-20261111/runtime/lib/research/ai-context-pilot-projection.ts:113). [Воспроизведение/входы/результаты](../../backups/ai-assistant-review-20261111/offline-results.json). Из корня checkout: `node backups/ai-assistant-review-20261111/offline-review.mjs`; программа использует только сохранённый packet и injected transport, записывает свой результат в review evidence.

На том же real 70 fact packet выполнены 2 mock feed GET с 5 distinct items каждый и 4 HTML reads. Excerpts до 700/2000 символов, titles 150 символов (отдельно разрешённые 350), query в допустимом лимите, HTTP6/6. Тексты — обычные синтетические абзацы о policy/economy, без случайного бинарного шума и без многократной идентичной строки из 32 букв. Все URLs проходят существующий allowlist, unsafe/unsupported формы не используются.

| Вариант | После 2 feeds, bytes | Финал после 4 pages, bytes | Итог |
|---|---:|---:|---|
| EN, titles 150 |56607|**66107**|Ошибка, >64000|
| RU, titles 150 |63366|**79310**|Ошибка, >64000|
| RU, titles 350 |63869|**81456**|Ошибка, >64000|
| Question, schema-valid 3 card original **15659 bytes** |—|**50249**|Ошибка, >48000|

Точные tool bytes зависят от fetchedAt и степени повторов; эти значения зафиксированы в evidence. Более короткий question original 11056 bytes помещается с fallback: 46366 bytes. Следовательно, проблема не в неограниченном запросе или обязательном идеальном покрытии, а в несоответствии между разрешённым объёмом нормальных данных и фактическим wire budget. Большой builder original 24926 bytes проходит благодаря повторению одних и тех же фраз, а меньший, менее повторяющийся original — нет. Запас 930 bytes не является устойчивой границей.

**Expected:** принятые tool limits и разумный original позволяют завершить обзор/вопрос с существенным контекстом; exceptional oversize отличается от штатного допустимого среза. **Actual:** технический отказ до отправки текущего model round. Guard честный, исходники не мутируются, reserve текущего вызова не создаётся — это положительная защита. Но в production tool-путь к этой точке уже мог выполнить **два предыдущих оплаченных model requests и 6 HTTP reads**, а финальный обзор не будет получен. Question claim тоже может остаться failed до модельного ответа; автоматически повторять его нельзя.

**Минимальное исправление:** согласовать фактический объём model projection/каждого tool stage с 64/48 KB, убрать зависимость успеха от повторяемости абзацев. Предусмотреть детерминированный достаточный состав final/question и omission reasons, сохраняя essential/cited facts/contradictions/nearestHigh. Проверять план дальнейшего контекста до следующего оплачиваемого этапа. Добавить менее повторяющиеся EN/RU fixtures и этот valid original. Не лечить повышением guards, AI repair, сокращением всех World/policy/forwards или новыми денежными gates.

### R2 · P2 — question fallback удаляет факты, о которых прямо спрашивает владелец

**Место:** [pilotQuestionPacket, строки 140–149](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-context-projection-20261111/runtime/lib/research/ai-context-pilot-projection.ts:140). Функция не принимает question, а сохраняет original citations/price/High и удаляет прочие macro/releases/calendar независимо от нового вопроса.

**Repro:** на valid 3 card original 11056 bytes задать: «Почему не учтён рост GDP Великобритании? Сравни GDP и безработицу с исходной гипотезой». Body 46366 bytes, 42 facts, 28 omissions. В packet достоверно присутствуют, но в вопрос **не переданы**:

- `fact-28945260c5b7c5b5ab3d6bdb`: GBP GDP **0.5 percent q/q**, 1 April–30 June 2026;
- `fact-4280ea550099a5ea2ab86e2c`: GBP unemployment **4.7 percent of labour force**, 1 June–31 August 2026.

[Точные значения/периоды и inQuestion:false](../../backups/ai-assistant-review-20261111/offline-results.json), поле `shorterQuestion`. Речь не о приобретении новых данных: они уже находятся в frozen context и доступны в source panel владельца. Их omission записи содержат IDs/type, но не позволяют модели восстановить значения.

**Последствие:** assistant не может содержательно обсудить заданные факторы по имеющимся данным; возможен честный, но ложный для системы ответ «данных нет». Более того, UI вопроса показывает весь saved 70 fact packet и прежние omissions, а не фактически использованный 42 fact context. Явный wire omission manifest не равен видимой владельцу прозрачности.

**Минимальное исправление:** question projection должна учитывать предмет вопроса, сохраняя requested факты вместе со всеми original citations/critical facts. Нецитированность в прошлом ответе не означает нерелевантность новому вопросу. Показывать различие «использовано при ответе / осталось только в архиве». Историю и original не переписывать; если необходимый контекст не помещается, отказ должен быть адресным и до оплаты.

### R3 · P2 — allowlist удаляет существенные определения и окно форварда

**Место:** [macro projection, строки 44–48](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-context-projection-20261111/runtime/lib/research/ai-context-pilot-projection.ts:44), [reference→forward, строки 50–58](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-context-projection-20261111/runtime/lib/research/ai-context-pilot-projection.ts:50). [Semantic evidence](../../backups/ai-assistant-review-20261111/semantic-gaps.json).

**Конкретные потери на реальном packet:**

1. GBP headline/core CPI содержат `definition.nativeUnit="percent y/y, NSA"`, но их transform=`native`, поэтому model input не получает ни nativeUnit, ни transformInputs. Остаётся `percent y/y`; отсутствие сезонной корректировки пропало. Это определение показателя, не служебный ID. Аналогично не все geography/composition/seasonal qualifiers сохранены у других macro facts; не требуется возвращать весь native definition object.
2. У всех 4 policy-reference `data.expectation` содержит **startYears 0.5/endYears 0.75**. Новый projector заменяет expectation ссылкой `forwardFact`, но matching forward fact/semantics не содержат этого окна. Значение forwardPercent, benchmark и repricing сохранены, **tenor утрачен**. MethodVersion без переданного определения не даёт модели право восстановить окно из памяти. Для обзора на дни–недели это особенно важно:6–9 месячный forward нельзя читать как ожидание на ближайшие дни.

**Минимальное исправление:** явный короткий контракт существенных definitions — native unit/adjustment/geography/composition/growth basis там, где они меняют интерпретацию; forward start/end/day-count из существующего расчётного контракта. Сохранить их один раз, без дублирования evidence IDs/кривых и без изменения формул/рейтинга. После добавления повторить R1 bounds.

### R4 · P2 — оба сохранённых ECB policy ref отклоняются чтением

**Место:** [officialUrl](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-context-projection-20261111/runtime/lib/research/ai-context-pilot-web.server.ts:12), построение refs внутри `officialTools`. Это существующий дефект пилота, не новый delta projector; он входит в проверяемый candidate.

Два реальных ECB facts `fact-04b3f968a537b11925bbddef` и `fact-e1d933812905f91baa1879be` имеют HTTPS URLs с path **`//press/...`**. Exact host правильный. `officialUrl` возвращает `unapproved-official-path`, factory не регистрирует ref, `read_official_page({sourceRef:id})` даёт `official-ref-invalid-or-exhausted` **до transport**, HTTP0. [URL/receipts](../../backups/ai-assistant-review-20261111/ecb-source-refs.json).

**Последствие:** два предоставленных модели policy facts нельзя дочитать штатным tool. Это не доказательство недоступности ECB или отказа его сервера — сети вообще не было. PDF/HTTP BoJ ссылки отдельно намеренно metadata-only и не считаются этим дефектом.

**Минимальное исправление:** адресно согласовать нормализацию известных ECB paths с allowlist либо выдавать поддерживаемый эквивалентный source ref из подтверждённого source contract. Исходный URL/архив не менять; exact-host/HTTPS/query/redirect/SSRF guards не ослаблять. Offline regression на обе реальные ссылки, без live GET.

### R5 · P2 UX — источник нельзя быстро сопоставить с парой или релизом

**Место:** [card citations](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-context-projection-20261111/runtime/components/AiResearchAssistant.tsx:23), [source rows](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-context-projection-20261111/runtime/components/AiResearchAssistant.tsx:27).

**Repro в exact UI:** открыть Sources у первого сохранённого обзора.8 price rows показывают UUID/publisher/type/status и Available, **без названия пары, closeAt и SMA/close summary**.8 release rows не показывают event title: он лежит в `data.schedule.title`, а renderer ищет только `data.title`/`data.concept`. У карточки **0 citation links**: publisher/date — обычные spans, нельзя перейти к соответствующему факту. Сравнивать приходится вручную по 70 записям, часто раскрывая raw bars/JSON. [AX evidence](review-evidence-20261111/sources-state.txt), [screenshot](review-evidence-20261111/sources-desktop.jpg).

Это не утечка: raw evidence защищено owner access. Это реальная UX-проблема проверки фактов. Для price дата в card citation — availableAt, не дата закрытия бара; её роль не подписана. Уверенный вывод в карточке нельзя быстро сопоставить с базовыми данными.

**Минимальное исправление:** type-specific source label (pair+TF / currency+release title / macro concept+period), различать observation/close/publication/availability и показывать краткое значение/unit; citation→точный saved fact. Полное raw evidence оставить дополнительным раскрытием. Не менять общую навигацию/дизайн и не добавлять новые источники.

## UX/UI: что работает и что не объявляется доказанным

**Положительно проверено:** owner-link Research→AI найден; понятны приватность/scope 4/0–3 гипотезы; кнопка отключена во время run; H1 получает focus после submit, Tab→question button имеет видимый outline. Три аналитических блока читаются в 3 desktop/1 mobile колонку. При 390/320 px нет page-level horizontal overflow; таблица имеет собственный горизонтальный контейнер. RU/EN labels и темы работают, оригинальный язык ответа маркируется без автоматического перевода.

Empty/running/partial/0/error/data-blocked/unknown-cost различимы. У 0 нет карточек и есть ясное сообщение, data-blocked явно сообщает об отсутствии вызова модели. Known spend и unknown call/hold показаны отдельно; при synthetic unknown показаны $0 known и отдельный held amount, не фиктивная нулевая стоимость. История позволяет вернуться к первому обзору и его вопросу; после reload original/revision сохранены отдельно, повторная форма вопроса исчезает. Сценарии выполнялись только один раз каждый; 5 overview +1 question дали 5 mock invocations (data-blocked пропустил модель), 5 fixture budget reservations/responses, 0 реальных AI/web.

**Необязательная малая доработка, не основание вердикта:** RU history содержит raw `completed/failed/data-blocked`; error выводится техническим кодом; T0/T1/T2 и ISO timestamps требуют расшифровки. Достаточны короткие понятные подписи/локализация без redesign. Не называю английские синтетические model paragraphs дефектом RU-модели: текст в harness задан тестом, не Luna.

Примеры evidence: [empty desktop](review-evidence-20261111/empty-desktop.jpg), [mobile light](review-evidence-20261111/mobile-light.jpg), [keyboard focus](review-evidence-20261111/question-focus.jpg), [zero](review-evidence-20261111/zero-mobile.jpg), [known-cost error](review-evidence-20261111/error-mobile.jpg), [data-blocked](review-evidence-20261111/data-blocked-mobile.jpg), [unknown cost](review-evidence-20261111/unknown-cost-mobile.jpg), [guest gate](review-evidence-20261111/guest-owner-gate.jpg).

## Чистота, сохранность и ограничения вывода

1. Сама компактная схема имеет описанный в prompt порядок восстановления: valueRefs/точная конкатенация→typed columns/constants→source/text refs. Отдельный decoder восстановил проверяемые поля без substring loss; refs однозначны. **Понятность реальной Luna таким доказательством не установлена.** Её нельзя заключать из того, что тестовая программа умеет декодировать формат. После локальных исправлений это остаётся частью отдельно разрешённого живого контроля.
2. Frozen archive SHA256 **`f00fe9d8dc966b6f2610758912c705c1f978943c324e2fce6ff0269d96f98410`** и три других сохранённых export/diagnostic SHA неизменны. Восстановление original не мутирует archive. Operational history заново не читалась: гарантия здесь — immutable saved evidence/код/fixture parity и отсутствие нашего подключения к operational 5432, а не глобальное состояние рабочей БД.
3. После UI 2652 candidate source/460 artifact pins всё ещё exact; 3 production checkout файла совпадают с candidate. Рабочий 3000 listener 10465 не останавливался/не переключался. Preview 43491/43492 остановлены, свой tab закрыт, viewport reset. [Финальная сохранность](../../backups/ai-assistant-review-20261111/final-preservation.json). Новая fixture-схема сохранена для воспроизведения; чужие test schemas не менялись.
4. Privacy probes подтверждают конкретные owner/guest/CSRF/replay ветки, safe rendering и отсутствие private assistant в тестовом public snapshot/translation. Не выполнялся общий security audit, реальная публикация, платёж/реальный provider call, полный Journal audit или проверка всего аккаунта.
5. Новые результаты этой проверки — документы/evidence/собственный test harness. Production/model/config/budgets/keys/trading logic, packet hashes и рабочее применение не менялись. Ни успешного live обзора, ни прибыльности, ни качества/citations/tool behavior Luna не заявляется.

## Минимальное задание билдеру для согласования центром

**Цель:** устранить R1–R5 в малом существующем пилоте до применения, сохранив Luna low/4 пары/ручной обзор+1 вопрос и исходную историю.

**Изменения:** сначала устойчивый overview/tool/question projection на приведённых входах; затем requested-fact selection/прозрачность вопроса и восстановление существенных metadata definitions/forward tenor; адресно ECB refs; type-specific читаемые source labels/citation navigation. Не писать новый ranking, news collector или многоагентную платформу.

**Границы:** это brief к будущему разрешённому исправлению, не разрешение реализации здесь. Не повышать guards/денежные limits, не запускать реальные AI/web/provider/Refresh, не переписывать архив/историю, не применять текущий или следующий кандидат автоматически.

**Проверка:** независимые scripts/evidence этого review +targeted regressions с менее повторяющимися EN/RU и question GDP/unemployment; полный wire-body 64/48 KB, сохранённые critical/requested/cited facts и ограничения; offline ECB refs; один короткий isolated source/question UX recheck. После исправления — exact новый candidate/manifest/recovery и отдельное решение о применении. Реальный модельный прогон остаётся отдельным действием.

---

<a id="reacceptance-kxd8"></a>

## Повторная приёмка R1–R5 — kxD8evqxBkY3tmbgrjnMt — 11 ноября 2026

Проверен **точный новый кандидат**, `backups/ai-assistant-r1-r5-final-20261111/runtime`: 2653 source / 460 artifact pins, BUILD_ID и served build-manifest совпали. Delta относительно A4 — заявленные 9 файлов; формулы и данные методов расчёта не входят в delta. Первый review выше сохранён дословно; его inputs/evidence и отклонённый Jmx не изменены. Это адресная повторная приёмка, без нового build, старого test suite и полного аудита Research.

| Finding | Статус | Независимое evidence |
|---|---|---|
| **R1** | **Не закрыт** | Прежние EN/RU tool-входы, original 15659 bytes и поочерёдное цитирование каждой из четырёх страниц проходят: [полные размеры/состав](../../backups/ai-assistant-reacceptance-20261111/offline-results.json). Oversize preflight останавливается до следующей оплаты: [service-check](../../backups/ai-assistant-reacceptance-20261111/service-preflight.json). Но при **двух цитированных страницах одного ЦБ** planner удаляет excerpt обязательной страницы и разрешает отправку: [отдельный regression с body/original/context](../../backups/ai-assistant-reacceptance-20261111/cited-required-gap.json). Это потеря essential content, не претензия к малому запасу байтов. |
| **R2** | **Закрыт** | Вопрос из первого review сохраняет GBP GDP **0.5 percent q/q, Apr–Jun 2026** и unemployment **4.7 percent of labour force, Jun–Aug 2026**; без указанной валюты сохраняются все 8 подходящих macro facts. [Независимый decoder/результаты](../../backups/ai-assistant-reacceptance-20261111/offline-results.json). Реальный mock wire, invocation snapshot, terminal context и UI совпали: вопрос **43/70 supplied, 27 archive-only**; [receipt-check](../../backups/ai-assistant-reacceptance-20261111/receipt-results.json), [UI matrix](../../backups/ai-assistant-reacceptance-20261111/ui-context.json). Оставшийся дефект обязательного page excerpt учтён в R1, а не объявлен вторым дефектом GDP-селекции. |
| **R3** | **Закрыт** | Сверены все присутствующие nativeUnit/adjustment/geography/composition/growth/basket/indexBaseYear с frozen definitions, включая GBP CPI **NSA**. У всех четырёх forwards восстановлены **0.5–0.75 year** и точные version-matched ACT/365F/input/output/interpolation semantics. Forward values/changes совпали; формулы не менялись. [Semantic checks и windows](../../backups/ai-assistant-reacceptance-20261111/offline-results.json), программа `offline.mjs`. R1 измерен уже с этими qualifiers. |
| **R4** | **Закрыт** | Обе реальные ECB ссылки дошли до mock transport с `/press/`, вернули official-page; frozen `//press/` URLs не переписаны. Пройдены 10 отрицательных URL-вариантов, private-IP predicate и private/cross-host/non-HTTPS redirect checks. Exact host/TLS/DNS pinning код не ослаблен; live GET не выполнялся. [Original→sent refs и negatives](../../backups/ai-assistant-reacceptance-20261111/offline-results.json). |
| **R5** | **Закрыт** | Short exact-build UI: citation открывает Sources, фокусирует нужный fact и **нужную original/question version**, outline 2px. Все **101** citation targets разрешаются в той же версии, duplicate IDs нет. Pair/TF/close/SMA и release labels присутствуют; роли publication/close/archive/check разделены. Used/archive-only совпали с wire, GDP показан «по предмету вопроса». RU mobile 390/320, EN desktop 1280, keyboard, question/revision/history/reload; overflow не обнаружен. [Targets](../../backups/ai-assistant-reacceptance-20261111/ui-targets.json), [версии](../../backups/ai-assistant-reacceptance-20261111/ui-versions.json), [GDP после reload на 320px](reacceptance-evidence-20261111/question-gdp-320-reload.png). |

**Вердикт: сначала исправить. R2–R5 закрыты; размерная часть R1 исправлена, но R1 в целом не закрыт из-за удаления обязательного cited/requested excerpt.** Необязательная полировка статусов/ISO-дат из первого review не является новым блокером.

### Что теперь проходит в R1

Входы text/original взяты из программы **первого независимого review**, не из удобного нового builder fixture. Сохранён original 15659 UTF-8 bytes; разрешённый вариант с двумя page citations отличается только добавленными точными refs и занимает 15787 bytes. Воспроизведение из корня checkout:

```sh
node backups/ai-assistant-reacceptance-20261111/offline.mjs
node backups/ai-assistant-reacceptance-20261111/cited-regression.mjs
```

Оба используют только архив и injected mock transports. Не запускать прежний `offline-review.mjs` поверх исторического evidence. Программы нового review записывают результаты только в свою новую папку.

| Input первого review | Next после 2 feeds | Final preflight после 2 feeds | Final после 4 pages |
|---|---:|---:|---:|
| EN, titles 150 | 55471 | 54688 | 63493 |
| RU, titles 150 | 62260 | 61477 | 63286 |
| RU, titles 350 | 62600 | 61817 | 63613 |

Базовый overview: **44432 / 64000**, все 70 facts. Question: **47981 / 48000**; ambiguous GDP/unemployment: **47793**; follow-up после tools без новых page citations: **47936**. Одиночное цитирование **каждой** из четырёх mock CB pages проверено отдельно для всех трёх вариантов: **47056–47978**, с полным excerpt именно цитированной страницы и разрешимым sourceRef. Весь immutable original, его contradictions/alternative/refs восстановлены отдельным decoder. Значения могут немного меняться при другом fetchedAt: planner измеряет каждый фактический body. Все числа включают инструкции, schema/tools, UTF-8 и вложенное JSON escaping; это не tokens и не стоимость.

Preflight самостоятельно проверен на двух уровнях. `pilotCall` с заведомо большим essential original: `question-essential-context-too-large`, **0 reserve / beforeSend / audit / transport**. В service на своей guarded55432 схеме: initial essential oversize — **0 reserve / 0 model / 0 official**; искусственно oversized context после tool batch — уже совершённые **1 mock reserve/model + 1 mock official**, затем отказ **без следующей reservation/model/fetch**. То есть механизм честного отказа существует; проблема ниже в том, что planner не применяет его к потере обязательного excerpt.

### Остаток R1 · P2 — удаляется текст цитированной и прямо запрошенной страницы

**Repro:** тот же frozen packet + прежний RU titles150/700-char feeds/2000-char pages, 2 mock feed GET и 4 mock page GET. В schema-valid независимом original добавить первые две page citations в `news.factIds` и `factIds` первой карточки. Длина original **15787 bytes**, никаких увеличенных лимитов/случайного шума/неограниченного ввода. Задать прежний GDP/unemployment вопрос либо прямо упомянуть ID второй страницы.

**Actual:** body соответственно **47367** или **47402 bytes**, planner возвращает успех. У второй страницы **`fact-5893ea6c15c9c335cc7d7847`** остаются ID/title/dates/sourceRef, но её **полный архивный excerpt 2000 символов отсутствует**. В explicit-page вопросе она также находится в `requestedFactIds`. Первая страница того же publisher сохранена целиком. В `archivedFields` второй страницы записано:

> Wire budget: additional page excerpt only in archive; one full excerpt per publisher retained.

Omission объявлен — скрытого усечения здесь нет. Однако один источник не заменяет аргументы другого, даже у того же ЦБ. Модель получает исходную гипотезу/цитату без текста обязательного доказательства и без возможности дочитать его в question, где tools выключены. По текущему контракту cited/requested content обязателен; при невозможности вместить его нужен отказ, а не перевод текста в необязательное.

**Причина:** [model planner, строка 41](/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/ai-assistant-r1-r5-final-20261111/runtime/lib/research/ai-context-pilot-model.server.ts:41) удаляет `excerpt` у дополнительных страниц publisher без проверки `required/requested/original citations`. Проверка в строке 44 защищает только наличие **ID**, не необходимых полей. Отдельный mock `pilotCall` на обоих inputs подтвердил **1 reservation / 1 model send** с таким body, вместо fail-before-reserve. Реальной оплаты/модельного вызова не было. См. `results[].mockExecution`, `pageChecks`, `context.archivedFields` и полный body в [cited-required-gap.json](../../backups/ai-assistant-reacceptance-20261111/cited-required-gap.json).

Дополнительная проверка четырёх page citations воспроизводит то же в EN: **46601 bytes**, три cited excerpts удалены. RU titles350 с двумя страницами, напротив, честно отказывается как `question-essential-context-too-large`; сам такой адресный отказ не дефект. Требование не состоит в том, чтобы любой original непременно поместился.

**Минимальное исправление для билдера:** защитить content cited/requested facts при field-level omission, а не только их IDs; redundant feed excerpt можно убирать при действительно сохранённом page excerpt. Если после отбора optional полного обязательного контекста всё ещё слишком много — `question-essential-context-too-large` **до reserve/send**, без повышения лимита или нового платного обхода. Regression: этот RU original с двумя cited pages и вопросом по второй; retained excerpts exact **либо** честный preflight rejection с 0 новых reservation/transport. EN four-cited case — ещё одна адресная проверка того же условия. Приложение в этой приёмке не исправлялось.

### Изоляция, сохранность и пределы повторной приёмки

UI preview **43891 → Next43892**, exact build `kxD8evqxBkY3tmbgrjnMt`. До записи fixtures проверены `research_test` / `research_test_runner` / **55432**, instance `f33d27bf-c343-4a6e-aca6-b52c0bdf29d3`, своя схема `market_http_9355fbe0d25148948ed284acbe877fc5`. Внешняя сеть закрыта OS-профилем; official/model transports поддельные. UI original/question сделали ровно **2 fake calls**; GET/reload/locale/replay не добавили вызовов (**2→2**). Новые receipts закрыты owner access: guest403 без facts, повтор того же question200/duplicate с тем же context, второй question409. Historical records без context не получают выдуманных receipts: optional state contract/UI ветка адресно прочитаны. Общий прежний privacy/public/translation audit заново не запускался.

UI-метки **43/70 и 27 archive-only** сравнивались по каждому fact ID с реально переданным body и сохранённым invocation snapshot, не только с расчётом planner. Original и question packet совпали с frozen archive; перезаписи original не было. Две дополнительные intentional-failure service fixtures — проверка preflight, не UI-дефекты. Mock paragraphs/ответы не являются качеством Luna, а fake spend не является реальным расходом.

[Сохранность после проверки](../../backups/ai-assistant-reacceptance-20261111/preservation.json): candidate/Jmx pins exact; прежние 22 review files и 4 frozen exports проверены по SHA; первоначальный review сохранён как неизменный префикс этого документа. Рабочий listener3000 остался **10465**; operational5432 не подключался. Свои preview/Next/вкладка закрыты, viewport reset; собственная fixture-схема оставлена для evidence. Без применения, рабочего restart, AI/web/provider/Refresh/publication/бюджетных/Git изменений. Builder suite/build PASS остаются сведениями из его отчёта, не повторными результатами этого review. Живое понимание wire/качество/стоимость Luna по-прежнему не подтверждены.
