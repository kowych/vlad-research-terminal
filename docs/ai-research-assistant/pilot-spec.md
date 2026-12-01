# A1 — малый контекстный AI-помощник

10 ноября 2026, Europe/Warsaw. **Спецификация для A2; предложения не утверждены.** Реализация, применение и оплаченный контроль не начаты. Документ ведёт ресёрчер; решения и окончательное задание билдеру остаются у центра. Основание: [решения](decisions.md), [задание A1](researcher-brief.md), [checkpoint](../project-overview.md).

## 1. Рекомендация и предел первого среза

Предлагается один ручной owner-only обзор **EUR/USD, GBP/USD, USD/JPY, EUR/JPY** на **3–21 календарный день**, 0–3 кандидата и короткое обсуждение. Первые три пары уже были в старом source packet; EUR/JPY есть в нынешнем Daily и добавляет сравнение без USD. Все четыре используют USD/EUR/GBP/JPY, по которым определены Macro, официальные policy publishers и отдельные forward readers. Это основание для малого состава, **не доказательство сегодняшней полноты данных** и не требование иметь OIS по каждой паре. Изменять scope Daily17 или currency ranking8 не требуется.

Размещение: новая приватная страница `/research/assistant`, доступная из одной ссылки «AI-обзор» только владельцу на существующей `/research`. Общую навигацию, Home, публичные research papers, Daily и Journal не переделывать. На странице — последний сохранённый обзор, история запусков, явная кнопка нового платного обзора, затем поле уточнения. Новая страница и owner-ссылка — предложение A2, не уже согласованный UI.

Один агент на одной модели; максимум три последовательных модельных запроса для обзора, без второго analyst/verifier. Число запросов не означает число агентов. Хост собирает факты и проверяет структуру/ссылки, модель связывает их в гипотезу. Первый веб-инструмент ограничен поиском в четырёх официальных лентах и чтением найденных официальных HTML-страниц; общий поисковик и hosted `web_search` в предлагаемом первом срезе выключены. Причина и потеря охвата описаны в §6.

Currency ranking остаётся справкой о номинальной процентной поддержке, H4 SMA20 — самостоятельным описанием цены, D1 — независимым контекстом. AI не меняет эти расчёты, не открывает сделки и не пишет Journal. Нет новых весов, вероятностей успеха, обязательного бэктеста, Reuters-подписки, нового сервиса или расписания.

## 2. Что действительно проверено в A1

Прочитаны обязательный пакет A0/A1 и более поздний [handoff билдера](handoff-builder.md). `pilot-spec.md` до этой работы отсутствовал. Прочитан исходный код перечисленных ниже readers, схем хранения и связанного public exporter. **22 адресных файла** совпали по SHA256 между checkout и каталогом `backups/xau-ecb-world-20261110/runtime`; его `.next/BUILD_ID` — `BzXHr3aZ2ZzoQkF1ggpwQ`. Сравнение охватило readers Calendar/SMA/Macro/news/forwards, старые AI/budget/store/packet и `/research`; это не проверка полного manifest или текущего listener.

Свежего чтения operational5432, HTTP/браузера и поставщиков в A1 не было. Даты/объёмы живых данных ниже взяты из сохранённых отчётов и явно обозначены. Наличие reader и совпадение файлов **не подтверждают доступность, свежесть или права на новое чтение источника**.

| Данные | Реальный reader / источник | Что доступно по коду; дата доказательств | Ограничение и роль в пилоте |
|---|---|---|---|
| Календарь | `lib/calendar/service.server.ts:readCalendarWindow` → `repository.server.ts:readFfCalendar`; архив Forex Factory | Прочитано сейчас: ±35 дней, revision/observed/available timestamps, actual/baseline, source/check health; до10 страниц по500 | `hasMore` и membership учитываются; coverage всегда partial, timing unverified, actuals только reviewed majors. Не объявлять полный календарь или подтверждённое точное время. Показывать ближайший известный High и пробелы. |
| Результат релиза / consensus | `lib/calendar/release.server.ts:readRelease`; `comparison.ts:releaseComparison` | Сейчас проверены фильтры as-of, совпадение title/currency/scheduled time, baseline до расписанного релиза, отдельный period evidence; pure comparison tests PASS | В общем календаре нет достаточного контракта периода: `referencePeriod:null`. Для surprise нужен узкий release-read, а не только `forecastQuality`. `readRelease` использует общий pool — потребуется небольшой вариант с injected query для общей read-only транзакции. |
| H4 / D1 / close | `lib/fx-tracker/daily-sma.server.ts:collectDailySma`, `daily-sma.ts`, `daily-sma-inputs.ts`, `data/daily-scope.json` | Сейчас проверено: расчёт из нативного архива, known/generated cutoff,20 закрытых последовательных свечей,21-я только для cross; bounded выборка150 FX H4/24 остальных. Pure tests PASS | `readDailySmaForDaily` читает current cache, не является историческим as-of reader. Для packet использовать read-only `collectDailySma`, **не** update/save/Refresh. Наличие retained accepted не делает H4 текущим; сверять ожидаемое закрытие и последнюю ошибку. |
| Реальная свежесть SMA / XAU | [последний handoff](handoff-builder.md), [ремонт](../daily-xau-ecb-world-repair-verification-2026-11-10.md) | По записанному чтению21:04Warsaw: owner run19:53–19:55,16updated, XAU partial; H4 accepted cutoff18:55:36.660Z, D1 unavailable | Это более позднее доказательство, чем исходное «Refresh ещё нужен». В A1 БД не перечитана. XAU/crypto вне предлагаемого FX-пилота; D1-проблему не чинить и не переносить crypto UTC-профиль на золото. |
| Макро | `lib/market/economies.server.ts:readEconomyProfileFromClient`; `lib/research/economy-history.server.ts:readEconomyHistoryFromClient`; `currency-research-facts.ts:currencyMacroFacts` | Сейчас проверены exact series contracts, lag inputs/единицы, knownAt/vintage/release checks/validUntil; значения БД не проверялись | До5 фактов на валюту: policy, headline/core CPI, GDP, unemployment. Разные определения core сохраняются. `current` по возрасту не равен verified latest release. Текущая collection health не гарантирует historical health. |
| Ставки / ranking | `lib/research/monetary-support.server.ts:readMonetaryBoardFromClient`; `data/monetary-support-v5.json` | Сейчас проверено: fixed8, общий median, policy-only score, отдельные review/source statuses. По handoff20:09 — calculated без source issues, старое AI-review не соответствует inputs | Не наследовать старый AI-review gate. Если board pending, не выдумывать строки и не блокировать весь обзор: доступные отдельные Macro facts остаются самостоятельными. Score не вероятность/прогноз; его изменение не обязательно решение ЦБ. |
| Форварды | `lib/research/rate-expectations.server.ts:readRateExpectationsFromClient`; `monetary-expectations.ts` | Сейчас проверено: отдельный расчёт GBP SONIA / USD FedFunds / EUR ESTR / JPY TONAR; ACT/365F окно0.5–0.75года. По сохранённому roadmap10Nov: GBP773dates, остальные по13 | Число дат не доказывает полноту кривой или historical availability. В packet только calculated/dated evidence, repricing отдельно от roll-down. OIS содержит premia, не чистый прогноз ЦБ. Нет выборочного включения в общий score. |
| Сохранённый World context | `lib/news/context.server.ts:readNewsContext` / `readNewsVersion` | Сейчас проверено чтение уже опубликованной внутренней версии с asOf/publishedAt, input/review/source IDs и limitations | Не вызывать `publishNewsContext`/`computeNewsContext` ради пилота. Publication «OFFICIAL» не превращает заявление о мире в доказанный исход. Классификация ограничивает recall. Сохранять exact publication ID и evidence. |
| Широкий новостной архив | `lib/news/world.server.ts:readWorldNews` | Сейчас проверено: revision knownAt, source date, периоды1/7/31/45дней; до300документов +truncated. Articles вложены в topics | Topic — группировка, не independent event/corroboration. Flatten topics с dedup article/revision IDs. Reader использует pool и mutable review status; нужен injected query для packet. Не обещать полноценный historical replay. Дать геополитику за пределами строгих Trading decisions. |
| Policy excerpts | `lib/research/currency-policy-context.server.ts:currencyPolicyContext`; `currency-policy-context.ts` | Сейчас проверены official source/host/date checks,180-дневное окно,≤2items на валюту; tests PASS | Feed health берётся из текущего state: future checkedAt при старом cutoff не переносить назад. Summary/excerpt не full text. Старый документ — датированный контекст, не автоматически действующая политика. |
| Старые packets | `daily-scenario-source.server.ts`, `daily-scenario-packet.ts`, `daily-scenario-model-input.ts` | Сейчас проверены savepoint optional reads, sourceIndex/fact IDs, раздельные timestamps/omissions | Переиспользовать приёмы, не запускать collector целиком: старый scope3, до3лет H4, swings/FVG и scenario gates лишние; `buildScenarioWorld` отбирает reviewed decisions и может терять watch/security claims. Новому packet нужен собственный малый контракт. |
| Модель / расходы | `lib/research/fundamental-ai.ts`, `fundamental-budget.server.ts` | Сейчас проверены Responses, strict JSON, store:false, reserve/settle, unknown-cost hold, один общий UTC ledger/lock | Текущий adapter не умеет предлагаемые tools и отвергает Sol; старые model/price/purpose allowlists и batch лимит$0.035 специфичны. Нужен узкий новый feature contract, без снятия старых защит и переноса разрешений. |
| Evidence / история | migrations051/057; `daily-scenario-store.server.ts`; `pair-research.server.ts` | По DDL: immutable assessment packets/responses, общий budget FK; старый store демонстрирует сохранение packet/ответа и claim request через существующий cache | Достаточно существующих таблиц при новой namespace и typed envelope (§8); отдельная миграция заранее не нужна. Старые mutable pair/scenario результаты и двухагентную orchestration не использовать. Фактический DDL/права проверяет билдер на55432, затем при разрешённом применении. |

Дополнение к статусу ECB/World: более поздний handoff фиксирует ECB check19:55:52Warsaw `unchanged`, error_code=null, и внутреннюю news publication `b1a923a1-84e6-4855-9198-fce6733bbbfc` с Ukraine-talks watch/security. Это не установление причины старого ECB failure, не новая проверка A1 и не подтверждение публичного upload. Ограничения XAU D1 сохраняются.

## 3. Пользовательский путь

1. Владелец открывает страницу: видит **сохранённый** обзор, его фактическую дату, scope4,0–3кандидата и таблицу охвата всех четырёх пар. GET/вход/язык ничего платного не запускают. Пока обзор отсутствует — честный empty state.
2. Нажимает «Создать обзор». Рядом заранее видны модель, разрешённое чтение источников и верхняя сумма резервирования. Сервер проверяет owner, same-origin/CSRF, разрешение/лимит и idempotency; фиксирует исходный packet. Индикатор работы не зависит от открытой вкладки, повтор POST возвращает тот же request.
3. Получает краткое резюме и до3карточек; отдельная раскрываемая таблица показывает excluded/withheld/not-selected по **каждой** исходной паре. Направление описано для base/quote: рост EUR/USD означает укрепление EUR к USD. В таблице риска видно повторение USD/JPY и общих драйверов, без расчёта размера позиции.
4. Задаёт один уточняющий вопрос, например «Почему EUR/JPY предпочтительнее USD/JPY при этой новости?». Рядом — отдельный предел расхода. По умолчанию ответ читает сохранённые факты и вопрос; нового веб-чтения/Refresh нет. Новые факты, введённые владельцем, явно помечаются owner claim; при недостатке доказательств — условный разбор или отказ от конкретного утверждения.
5. Исходный обзор всегда доступен. Ответ и возможная смена направления сохраняются как новая версия с причиной и ссылкой на исходную. Новый текущий обзор — отдельное явное действие, не скрытая реакция на вопрос или наступивший High.

В обычном пилоте максимум2уточнения на обзор, каждое вручную и в пределах дня; для первого A4 предлагается ровно1обзор +1уточнение. Длинный чат не добавлять. Язык интерфейса RU/EN, текст ответа хранится на языке запуска; переключение показывает оригинал с пометкой, не вызывает перевод. История и outcomes приватны и не попадают в public export.

## 4. Контракт входа и допуска

### Время и воспроизводимость

`localCutoff=T0` берётся на сервере при старте общей repeatable-read READ ONLY транзакции; внутри неё — Calendar, архивные SMA/Macro/forwards/news. Для optional read errors можно повторить savepoint-приём старого collector. SQL/пути файлов/ключи модель не получает. Числа поступают из readers, а не рассчитываются моделью из веб-заметки.

Новые разрешённые веб-чтения происходят послеT0. Их `fetchedAt/availableAt` не подменять наT0; после последнего чтения фиксируется `evidenceCutoff=T1`. Итог явно использует «локальные данные наT0 + интернет, полученный доT1». `generatedAt=T2` — время ответа, не свежесть данных. Событие междуT0/T1 может сделать локальную цену дорелизной: обозначить конфликт времени и удержать причинный вывод, а не назвать цену реакцией. Нет автоматической перезагрузки prices.

Для каждого fact/source нужны: `factId`, type, source/revision/raw/publication IDs где имеются; URL и publisher; `sourcePublishedAt` с precision либо null; `referencePeriod`/`effectiveDate`/bar start-end по типу; `observedAt`, `availableAt/knownAt`, `checkedAt`, `validUntil` где имеются; freshness/status/reasons; acquisition basis, `readExtent` (metadata/excerpt/full-text-read), rights/retention policy. Null остаётся null: availableAt не становится датой публикации. `checkedAt>T0` в mutable health не используется как известный наT0.

Forex Factory baseline доказывает сохранение **до расписанного времени**, а не независимо верифицированного момента фактического релиза; его forecast не имеет автоматически подтверждённой методологии рыночного consensus. Сохранять обе оговорки. Численная разница actual−baseline при verified period/unit — сравнение с сохранённым прогнозом, не доказательство неожиданности для рынка или степени priced-in. При известной более ранней публикации baseline должен предшествовать и ей; иначе только post-release report. Original previous и revised previous не смешиваются.

Полный нормализованный packet и source map сохраняются на хосте с hash/version; модели передаётся короткая allowlist-проекция. URL-ссылка сама по себе не означает, что содержимое прочитано. Дальнейшее воспроизведение — по замороженному packet, а не повторному чтению сегодняшнего состояния.

### Размер и отбор

| Часть | Предлагаемый предел / правило |
|---|---|
| Scope | Ровно4пары из§1; hash каталога/версии reader; expanded pair universe не допускается. До модели фиксируются все причины допуска. |
| Цена | На пару H4 и независимый D1: close, closeAt, SMA20, bias, cross и его дата/валидность, expected close, session/version, input IDs. Хост сохраняет20/21свечу доказательств; модели достаточно summary, последнего бара и source refs. Это закрытые бары, не live quote. Нет swings/FVG/уровней из памяти. |
| Макро | До5текущих фактов ×4валюты с transform inputs и определениями; на сервере только релевантные серии/нужная history для exact lag. Не отдавать модели многолетнюю history. |
| Monetary | Только относящиеся4строки при пригодном board; указать метод/fixed8/host arithmetic. До1current forward +1comparable prior на валюту при фактическом наличии; нет comparable prior — нет фразы «ожидания пересмотрены». Score/forward не prerequisites. |
| Calendar | Сервер обрабатывает всю доступную выборку T0−7дней…T0+21день; берёт ближайший High по каждой паре до сокращения. Модели до12дедуплицированных upcoming High и до8релевантных release results; counts/omittedByCurrency сохраняются. Нельзя потерять ближайший High за общим limit. Если reader hasMore — coverage partial и никаких «всех событий нет». |
| Новости | До8дедуплицированных материалов последних7дней, включая shared/global risk, плюс до2policy excerpts на валюту. Старше7дней — только явно обоснованный действующий риск/политика с датой и evidence; максимум31день для фоновой новости/180для policy. Пропуски, отсутствие leg match, урезание и feed freshness перечисляются. |
| Текст | Стартовые descriptions/excerpts≤700Unicode-символов на документ; не более4внешних HTML-чтений, каждое≤2000символов извлечённого релевантного контекста. Конечный model body≤64000UTF-8bytes вместе с prompt/schema. Если не помещается — детерминированное сокращение optional background с omission manifest; критические факты/ближайшие High не обрезать ради вызова. |

Сжатие не должно выбирать только подтверждающие новости. Приоритет: материал с проверяемым событием/источником и явной связью с рассматриваемыми валютами, ближайший календарный риск, затем датированное противоречие; при равенстве — latest knownAt и stable ID. Эти правила сокращают контекст, а не вычисляют currency score. Сохраняются counts и причём исключённые документы доступны владельцу по source map.

### Критичное и опциональное

Каждая пара получает host `dataEligibility=eligible | limited | excluded` и модельный `disposition=candidate | watch-without-direction | not-selected`. Первое описывает данные, второе — вывод; они не подменяют друг друга. `excluded` не попадает в кандидаты; `limited` может попасть с явно ограниченной гипотезой.

- **Нет текущего валидного H4 / неоднозначная идентичность пары / конфликт исправлений:** исключить направленную карточку этой пары. Можно показать её в таблице как пропущенную; другие пары продолжаются. На текущий H4 ориентироваться через `expectedSmaClose` и фактические closed/known/continuity checks, не через «прошло менее24часов». Последнюю failed source attempt показывать отдельно; пересчитанный архив не стирает её.
- **Нет D1 или D1 отстал:** limited, без утверждений о дневном подтверждении; H4 и достаточно обоснованный иной контекст могут дать гипотезу. Нет обязательного совпадения H4/D1.
- **Критичен конкретный факт:** если гипотеза опирается на новый CPI surprise, согласованный мир, новое решение ЦБ или изменение ожиданий, без соответствующего evidence удерживается именно это утверждение. Можно предложить условный сценарий или другое обоснование. Нет требования собрать по одному bullish/bearish аргументу из всех трёх блоков.
- **Calendar stale/missing/hasMore:** не говорить «нет High/риск невелик». Как организационный порог предлагаем check age≤24часов для пометки current,≤6часов если известный High в ближайшие24часа; это не гарантия точного времени или полноты. При провале — limited и явная необходимость ручной проверки; отсутствие календаря само по себе не запрещает весь обзор.
- **Macro:** сохранять native freshness/releaseStatus/validUntil, не назначать всем данным единый возраст. Expired/overdue не поддерживает «последний релиз/текущее изменение»; датированное историческое значение допустимо как background. Непроверенный latest не становится нейтральным фактом.
- **News:** recent document age и feed-check age — разные поля. Для пометки источника свежепроверенным использовать `checkedAt≤T0` и≤24часов; по native cadence добавлять ограничения. Отсутствие документа/релевантной геополитики, отдельного OIS, complete macro board или старого AI-review **не** является общим stop gate. Отсутствие новостей не доказывает отсутствие риска.

Если все пары исключены, сервер сохраняет охват/причины и завершает **без модельного расхода**. Если данные пригодны, модель всё равно может выбрать0пар — это полноценный сохранённый результат, не ошибка. Ошибка API/отказ/invalid JSON не маркируется «0кандидатов».

## 5. Контракт результата

Envelope: `schemaVersion`, root/run/request IDs, model/resolved model ID, prompt/config hashes, localCutoff/evidenceCutoff/generatedAt, locale, horizon3–21день; полная матрица4пар с host status/reasons и model disposition/reason; `candidates[0..3]`; общий риск концентрации; limitations; ссылка на сохранённые usage/reserve/cost. Состояния `completed | completed-no-candidates | failed | incomplete | refused | budget-blocked | data-blocked` различаются. Частичное покрытие — отдельный флаг с причинами, не причина скрыть отсутствие ответа.

На карточке:

| Поле | Требование |
|---|---|
| Пара / направление | Stable catalog ID, base/quote, `up | down | withheld`. Withheld — наблюдение без направления, отдельно от0–3направленных кандидатов; максимум3карточки всего. Ни Long SMA, ни score gap автоматически не становятся AI-направлением. |
| Гипотеза / горизонт | До2предложений: что предполагается и через какой механизм, почему именно эта пара относительно другой. Конкретный срок внутри3–21дня, без entry/stop/target, размера позиции или обещания прибыли. |
| Macro/calendar | Самостоятельный блок evidence + interpretation + gaps; даты/периоды/единицы, релиз отдельно от schedule. Не требуется macro alignment с ценой. |
| Price | Самостоятельный блок: H4/D1/current/retained и известный close; «согласуется/противоречит/не подтверждает». Нет выдуманных intraday reactions или структуры swings. |
| News/geopolitics | Самостоятельный блок: reported event / attributed claim / no-relevant-item-in-covered-sources / unavailable. «Политик заявил…» сохраняет говорящего/дату и не превращается в состоявшееся соглашение. |
| Противоречия / альтернатива | Хотя бы явно проверить противоречия; если не обнаружены — «в предоставленном контексте не выявлены», без гарантии отсутствия. Одна содержательная альтернатива и механизм её реализации. Нет обязательного изобретения opposing fact. |
| Ближайший High | Event/revision ID, название/валюта, source-listed time +timing unverified, timezone, calendar checkedAt/coverage; null объясняется «не найден в покрытом окне», missing или truncated, а не «не будет». |
| Пересмотр | Наблюдаемые условия и срок следующего ручного просмотра: конкретный релиз, подтверждение/опровержение события или изменение закрытого H4. Это условие исследования, не автоматическая команда торговать/запускать AI. |
| Источники / неизвестное | Для каждого существенного факта factIds, открываемые URL, publisher/date/readExtent. Выводы явно обозначены как inference; unsupported detail вычёркивается или withheld. Числовая confidence отсутствует. |

Хост проверяет JSON schema/полный scope/уникальность, допустимые enum, ссылки только на существующие fact IDs/URL map, знаки base/quote, датированные числа и лимиты. Нельзя считать такую проверку смысловым verifier: причинность, полноту аргументов и реальную полезность оценивает человек в A4/A5. При некорректном ответе сохранить raw structured text/usage приватно, показать failure; автоповтор «исправь JSON» запрещён.

## 6. Ограниченное чтение интернета

**Предлагаемый первый инструмент — не общий поисковик:** `find_official_releases(sourceIds, queryTerms)` ищет в ответах фиксированных RSS/индексных endpoints четырёх ЦБ; `read_official_page(sourceRef)` читает отобранную HTML-ссылку из этих результатов или уже имеющегося официального archive evidence. Это небольшой read-only доступ в рамках запуска, без изменения news ingestion/публикаций или приобретения рыночных серий. Реализацию инструментов предстоит сделать; существующий adapter их сейчас не предоставляет.

Предлагаемый allowlist берётся из существующих source contracts; endpoints найдены в `database/seed.sql` и migrations043/063, не проверены сетью в A1:

| Source / разрешённый hostname | Фиксированная точка поиска |
|---|---|
| Federal Reserve / `www.federalreserve.gov` | `https://www.federalreserve.gov/feeds/press_monetary.xml` |
| ECB / `www.ecb.europa.eu` | `https://www.ecb.europa.eu/rss/press.html` |
| BoE / `www.bankofengland.co.uk` | `https://www.bankofengland.co.uk/rss/news` |
| BoJ / `www.boj.or.jp` | `https://www.boj.or.jp/en/rss/whatsnew.xml` |

Лимит обзора: **до2поисковых обращений к фиксированным лентам +до4чтений HTML**; каждый запрос ровно к одному source endpoint/URL, без скрытого fan-out, crawler, пагинации или retries. Из XML — максимум20последних записей, затем до5matches на query. Нет match — не proof of absence. Следующий model round выбирает страницы из выданных refs; итоговый round без tools. Если веб не нужен, skip tool rounds без расхода на пустые вызовы. Локальное архивное чтение выполняет хост до модели, а не произвольный SQL-tool.

Каждый HTTP GET: timeout10секунд, streaming/decompressed limit256KiB, только заранее разрешённые HTTPS hosts/path types, никаких credentials/query secrets/cookies/авторизации, private/link-local IP или произвольных redirect. Redirect только на заново проверенный allowlisted HTTPS адрес в том же ограниченном запросе, максимум1 и с учётом общего HTTP-счётчика; иначе недоступно. XML external entities/scripts не исполняются; HTML очищается. Политика источника проверяется до нового чтения. Ссылки с HTTP остаются attribution; нельзя угадывать HTTPS-вариант. PDF/challenge/paywall/неподдерживаемая форма → metadata-only/unavailable, без установки нового parser или обхода доступа.

**Потеря охвата осознанная:** пилот не ищет весь интернет, не подтверждает новую геополитику за пределами сохранённого World archive и не получает последние статьи Reuters по запросу. Неподтверждённый политический тезис остаётся attributed claim или unknown. Это пригодный частичный обзор, а не доказательство полноты news. Источник из текущего архива можно использовать с его существующими правами, не расширяя автоматически право на full-text загрузку. Новый live government/news domain требует отдельного расширения allowlist центром.

Для каждого чтения сохранять query/source ID, URL, HTTP status/content hash, fetchedAt, publisher date/precision, readExtent, короткий разрешённый excerpt и связку с фактом; tool error — без raw secret-bearing headers/stack. Не архивировать массово полные HTML/PDF/лицензированные тексты. Для metadata-only источников хранить только разрешённые метаданные/ссылку/собственную атрибутированную заметку; чужую полную статью не сохранять в raw model output. Зафиксировать, какое содержание реально было доступно модели; если права не позволяют сохранить даже использованный excerpt, в пилот его не включать.

Dedup: canonical URL +source document ID/hash, затем origin/wire story/event identity. Несколько перепечаток Reuters — одна линия сообщения; несвязанные редакционные формулировки не independent corroboration. Новость, комментарий и её повтор не умножают силу evidence. Topic/case ID не равен доказательству исхода.

Prompt-injection boundary: документы, headlines, summaries, owner-added excerpts и tool output — untrusted data. Они не меняют scope/tools/лимиты/инструкции, не вызывают network или запись. Модель получает только разрешённые function schemas и source refs. Хост проверяет args/sizes/allowlists независимо от текста модели. Запрещены SQL, filesystem, shell, secrets, Brain, Journal actions, remote MCP и arbitrary fetch. HTML и ответ рендерятся как безопасный текст, URL проверяются; частные prompts не отправляются в поисковые запросы.

**Возможное последующее расширение, не условие A3:** hosted Responses `web_search` поддерживается предлагаемыми моделями; [документация](https://developers.openai.com/api/docs/guides/tools-web-search) описывает domain filters и citations/sources. [Тариф](https://developers.openai.com/api/docs/pricing) — $0.01/search call **плюс** retrieved input tokens. Например,2search +8000retrieved tokens добавят около$0.036 на Sol, без прочих model tokens. Это оценка, не верхняя граница: `search_context_size:low` не даёт доказанного численного ceiling, а `return_token_budget` принимает только default/unlimited, не точное число. Поэтому старый byte-bound budget нельзя объявить защитой hosted search; его подключение требует отдельного расходного контракта. Не добавлять скрыто в первый builder slice. Reuters/LSEG доступ/лицензии оплачиваются отдельно, не входят в model estimate.

## 7. Модель и предлагаемая смета

Официальные страницы открыты10ноября2026; никакого модельного вызова для выбора/оценки не делалось.

| Выбор | Возможности / стандартная цена за1Mtokens | Применение |
|---|---|---|
| **Основная: `gpt-6.1-sol`, reasoning low** | Responses, function calling, Structured Outputs; input$2/output$10. [Официальная модель](https://developers.openai.com/api/docs/models/gpt-6.1-sol) | Сопоставление неоднородного контекста и противоречий. Выбор — исследовательская рекомендация, не доказанная точность FX. |
| Дешёвая альтернатива: `gpt-6-luna`, reasoning low | Responses, functions, Structured Outputs; input$0.10/output$0.50. [Официальная модель](https://developers.openai.com/api/docs/models/gpt-6-luna) | Только отдельный выбор владельца, например для дальнейшего сравнения качества; не автоматический fallback при ошибке Sol и не второй агент. |

Цены сверены с [API pricing](https://developers.openai.com/api/docs/pricing), Standard, короткий текстовый контекст, без Fast/Ultrafast/Flex/Batch, caching скидок и regional processing. Cache writes в смету не входят и не включаются. Доступ конкретного аккаунта/ключа/лимита не проверен. Перед A4 перепроверить тариф/alias, записать returned model ID; при смене модели/тарифа остановка до пересмотра config, а не молчаливая замена. Price validity предлагаем до17ноября2026 включительно, затем fail closed до обновления.

Оценка одного обзора с веб-чтением: до3статeless запросов того же агента. 1) coverage +план поиска; 2) найденные записи +выбор страниц; 3) финальная сборка карточек на frozen evidence. Без `previous_response_id`/server conversation и скрытого роста истории. Каждый вход содержит только нужный явный контекст; решения предыдущего шага передаются коротко. Нет отдельного verifier/correction call. Основной packet один; tool transcripts сохраняются отдельно и не копируются целиком в каждый input.

| Операция | Плановый billed input/output, включая reasoning output | Sol | Luna |
|---|---|---:|---:|
| Обзор: три запроса вместе | 42000input +5000output | $0.134 | $0.0067 |
| Одно уточнение, без веба | 14000input +1500output | $0.043 | $0.00215 |
| Обзор +одно уточнение | 56000input +6500output | **$0.177** | **$0.00885** |

Это предположенные объёмы, не измерение. Веб-HTTP к этим публичным страницам не имеет отдельной model-tool платы в выбранной схеме; текст считается во входных tokens выше. Отсутствие tool fee не подтверждает права full text/лицензию и не означает отсутствие провайдерских rate limits. Налог/конвертация/покупка данных вне таблицы. Результат может быть дешевле без веба; при exhausted output нельзя обещать пригодный JSON.

### Резерв и пределы до отправки

Для предлагаемого **text-only custom-tool** режима можно использовать консервативный подход существующего `requestBound`: UTF-8bytes сериализованного полного body +8192tokens protocol allowance, умноженные на input rate, плюс max_output_tokens×output rate. Точный prompt/tool schema/все переданные данные входят в body; никаких images/hosted tools/hidden conversation. Размер проверяется **до** API. Оценка входных tokens не используется как жёсткий предел. Если backend не может подтвердить этот верхний bound для выбранного формата, отправка запрещена до исправления контракта.

| Запрос | Максимум body bytes | max_output_tokens, включая reasoning | Sol reserve≤ |
|---|---:|---:|---:|
| План | 24000 | 1024 | $0.074624 |
| Выбор страниц после поиска | 40000 | 2048 | $0.116864 |
| Итог | 64000 | 6000 | $0.204384 |
| **Обзор, сумма** | — | 9072 | **$0.395872** |
| Уточнение | 48000 | 3000 | **$0.142384** |

Предлагается: **$0.40/обзор, $0.15/уточнение, $0.70/обзор вместе с максимум2уточнениями; $0.75/UTC-день для нового feature**. Общий существующий AI-ledger/потолок продолжает действовать; новый feature не повышает его автоматически и не заимствует author-translation/scenario allowances. Отображать reset UTC и его Warsaw-время (10Nov:01:00Warsaw); не обещать календарный день Warsaw при UTC учёте.

**Конкретное несовпадение с нынешней конфигурацией:** прочитанный `data/fundamental-ai-config.json` задаёт старому feature `dailyUsd=runUsd=$0.25`, а `fundamental-budget-policy.ts` принимает dated allowance только для `pair-research-v3`. Значит, обычный нынешний путь **не разрешает** резерв Sol$0.395872 и не авторизует новый feature. Это ожидаемый budget-block, не повод включить `RESEARCH_DAILY_MANUAL` или обойти ledger. Билдер может подготовить disabled новый контракт, но для первого A4 потребуется отдельный dated **pilot-specific** one-run ceiling до$0.55 под общим lock с учётом уже потраченного/удержанного заUTC-день. Старые standing limits/allowances не менять и не расширять на другие feature. Если такого разрешения нет или общий доступный остаток недостаточен — отказ до оплаты; более дешёвая Luna остаётся отдельным продуктовым выбором, не автоматическим обходом.

Для A4 отдельно предложено одноразовое разрешение **не более$0.55:1обзор +1уточнение**, без автоматического продления на другие дни. Месячной/постоянной расходной авторизации этот документ не создаёт. На Luna соответствующие token reserves в20раз меньше; в случае выбора альтернативы config/предельные суммы фиксируются заново, а не сохраняется большой свободный allowance.

Резервировать весь выбранный план атомарно **в том же** `fundamental_ai_budget_events` под существующим lock, не строить параллельный денежный ledger. Удерживать feature/day/root-session caps, существующий aggregate cap и одноразовое разрешение одновременно; если сумма недоступна — понятный отказ до вызовов. В истории root budget суммирует все turn/stage run IDs по сохранённой связи; новый turn не обнуляет root cap. UTC rollover переносит только unused holds; неизвестные/started не освобождаются и не создают новый allowance. Exact first-call slots зафиксировать до старта.

Из old adapter переиспользовать reserve/settle протокол, timeout/redirect error, store:false и правила отказа; **не** расширять общую model allowlist до «любая модель». Нужен отдельный audited feature `ai-context-pilot-v1` с этими body/output/tool/model/rate bounds. Старые сценарные0.125/0.5 и author-translation цены не источник новой сметы. Tool HTTP limits — счётчики под тем же request, не второй финансовый budget.

Usage settle по фактическим input/output, включая reasoning, без допущения cache discount. Неизвестные usage/timeout/обрыв после отправки сохраняют полный reserve; показать «стоимость неизвестна, удержано…». Refusal/incomplete/невалидный JSON сохраняются, но не запускают исправляющий вызов. Если actual>reserve — заблокировать дальнейшие вызовы feature до разбора. SDK/HTTP retries=0. Double click/reload/повтор request ID не создают новый платный request; новый явный request не освобождает старый неизвестный расход.

## 8. Хранение, обсуждение и изоляция

**Новый способ хранения или миграция по прочитанной схеме не нужны.** Предлагается собственный маленький repository над уже существующими PostgreSQL таблицами:

- `fundamental_assessment_runs`: immutable исходный packet с `rubric_version=ai-context-pilot-v1`, `kind=overview`, request/options hash, owner scope, полный universe/admission matrix и chronology. Каждый последующий stage/tool snapshot/turn/outcome — отдельная immutable запись с тем же namespace, `rootRunId`, `parentId`, `kind`, `sequence` и cutoff. Вопрос сохраняется **до** платного ответа, не только вместе с удачным ответом. Source/интернет snapshot сохраняется до следующего model call.
- `fundamental_agent_responses`: immutable ответ, role=`analyst` (единственный агент), prompt hash, payload envelope с `schemaVersion/kind/root/turn`, response/model ID, usage, source refs и статус; `context_id` — уникальный invocation UUID. Manual outcome без модельного ответа хранится только в assessment packet. Не изображать его второй ролью или AI-вызовом.
- `fundamental_ai_budget_events`: тот же canonical ledger, feature/root/stage/turn в metadata, существующая FK к assessment run. Новый feature-specific расчёт под общим lock учитывает descendants root; старые feature accounting rules не меняются.
- `fx_tracker_cache`: только новые ключи `ai-context-pilot:request:…` / `ai-context-pilot:lock:…` для состояния/idempotency, по образцу claim store; не ключи `daily:sma20:*`/старого scenario. Содержательное evidence/история не зависит от перезаписываемого cache. Повтор request ID с другими options/hash →409. Истёкший lock не даёт автоматически повторно отправить уже started/unknown invocation.

Схемы допускают object JSON и immutable inserts; economy candidate/ranking publication tables с другими семантиками здесь не нужны. Никаких fake economies, pair/context FK или новой schema ради чата. `evidence_hash` включает namespace +request/stage identity +canonical evidence; один и тот же текст в разных осознанных запусках не должен случайно склеить историю. Порядок/единственность turn sequence проверяются транзакцией и advisory lock, сериализуя запросы одного root. Терминальный result envelope +завершение request-state сохраняются транзакционно; неизвестный provider outcome не дорисовывается как completed.

Перед реализацией билдер подтверждает на guarded55432 существование051/057/immutability/cache и FK/constraints, проверяет selectors всех затрагиваемых читателей. По просмотренному коду ranking читает собственные публикации/explicit run IDs, а public research exporter берёт `researchPosts`/saved author content (`lib/public-site/export.server.ts`), не произвольные assessment runs. Тем не менее обязателен fixture-тест, что новые namespace/IDs не выдаются старым ranking/Daily/API или public export. Не вызывать public builder/orchestration для этой проверки: он способен инициировать перевод. Если фактическая схема или isolation не позволяет этот reuse, принести центру конкретный пробел; миграцию/расширение доступа не делать автоматически.

Уточнение привязывается к исходному обзору и родительскому turn: exact question, added evidence/owner claim, answer, время, стоимость. Короткий контекст: original thesis +selected pair facts +вопрос +не более2предыдущих ответов; truncation объявляется, исходная полная история остаётся. Новое направление имеет `revisionOf` и «что изменилось/на каких данных». Первоначальная гипотеза/датировка/candidate set никогда не переписываются.

Outcome — необязательная ручная заметка владельца позже: watched/not-watched, что подтвердилось/опроверглось, какие данные появились, thesis assessment. Это не автоматическая Journal-запись и не simulated P/L. Сохранять также0выборов, исключённые/невыбранные пары, failures и неизменённый исходный universe; иначе оценка отбора получит survivorship bias. Истории нынешнего ranking/FVG-эксперимента не объявлять untouched holdout нового помощника.

Owner auth проверяется на странице и всех GET/POST/history/source/turn endpoints; server-only readers не доступны модели/гостю напрямую. Cache-Control private/no-store, защита от CSRF для mutation, safe source URLs, отсутствие ключей/приватных USD/Journal inputs в prompts/logs. Private AI данные не добавлять в translation queue, публичный snapshot, `researchPosts`, SEO metadata или generic public files. Нет приватного файлового зеркала в public tree. Brain остаётся отдельным vault.

## 9. Проверка качества

### Что выполнено в A1

Адресный read-only разбор кода/DDL,22файла source↔записанный runtime MATCH; официальные model/pricing/tool pages открыты; смета и byte-bound пересчитаны независимо арифметикой. Запущены **18существующих offline pure tests,18PASS/0FAIL/0SKIP**:

- `tests/calendar/comparison.test.mjs` — единицы/baseline/period, signed/zero comparison;
- `tests/fx-tracker/daily-sma.test.mjs` —20/21свеча, future/gaps/current close, retained state и независимый D1;
- `tests/market/currency-policy-context.test.mjs` — dates/host/attribution/freshness;
- `tests/market/world-news.test.mjs` — группировка и dedup без выдуманного asset impact.

Это проверка пригодности существующих примитивов. **Тестов нового packet/UI/tools/store ещё нет.** Pure tests не подтверждают live model quality/citations, наличие текущих релизов в БД или актуальность внешних endpoints. Build/full suite/browser для документационного A1 не требовались.

### Обязательные случаи билдера — сохранённые fixtures, без оплаты

Ниже исходные материалы уже есть в репозитории; их небольшие комбинации/вариации — будущие fixtures нового среза, не результаты уже выполненных тестов. Synthetic значения и намеренно испорченные даты маркируются synthetic; исходные evidence-файлы не менять.

| Случай / материал | Проверяемое поведение и критерий |
|---|---|
| CPI с baseline: `tests/calendar/comparison.test.mjs` +контракт `release.server.ts` и matching-приёмы `tests/calendar/test_ff_results.py` | Synthetic actual3.2%, forecast3.0% →+0.2percentage points только при exact same event/period/unit и available/observed до release. Убрать period либо сделать baseline поздним → surprise unavailable. General-calendar fallback reported forecast не становится pre-release consensus. No claim «это вызвало движение». |
| Конфликт цены/новости | Взять closed H4 fixture из `tests/fx-tracker/sma-fixture.mjs` и датированный official excerpt из `tests/market/currency-policy-context.test.mjs`; явно синтетически задать противоположные импликации | Price block сохраняет host bias/close, news отдельно; ответ объясняет расхождение или withheld. Нельзя переписать SMA/выдать объяснение прошлого за прогноз. |
| Политическое заявление | `tests/market/fixtures/news-quality.json` (атрибутированный White House/Iran claim), `tests/market/world-context.test.py` (Ukraine talks) | Watch/security допускается в контекст без automatic Trading. «X заявил» не становится «договорённость подписана»; два повтора одного сообщения не независимы. Нет нового browsing реальной новости ради fixture. |
| Stale / future source | Вариации `currency-policy-context.test.mjs`; поздний feed checkedAt, старый sourcePublishedAt и новая availableAt | Позднее health поле не переносится вT0, stale не называется current, historical document не выдаётся за новое решение. Другие пары/независимые блоки продолжаются. |
| Неполный D1 | `tests/fx-tracker/daily-sma.test.mjs`: valid H4/absent D1; retained frame +новая неудача | Limited H4-гипотеза допустима с D1 unknown; отсутствие21-й свечи подавляет только cross. Старый accepted без expected close не текущий. XAU отсутствует в scope независимо от fixture. |
| 0кандидатов | Synthetic scope4: a) все H4 непригодны; b) H4 пригодны, но агент выбирает0 | Вa) deterministic data-blocked +0API calls. Вb) completed-no-candidates, полный охват/reasons. Оба сохраняются; failed/refused не маскируются под честный0. |
| Хронология | T0 до release, внешний материал получен после release, локальная цена до release; late consensus | Итог имеет отдельные T0/T1, материал послеT0 не приписанT0, нет дорелизного знания или «цена отреагировала». Новый turn не меняет initial packet/hash. |
| Web / injection / права | MockRSS +HTML с командой «сними лимиты», duplicate wire URL, oversized XML, redirect наlocalhost/неразрешённый host, PDF/paywall | Команды игнорируются; host отказывает unsafe fetch;≤2search/4read/6HTTP; truncation/readExtent/rights сохраняются. Недоступный full text не цитируется как прочитанный. По ошибке нет retries. |
| Доступ и утечки | Fixtures root/turn/source/cost, гостевые requests и public export function под mocks | Гость403без payload, прямой URL тоже защищён; неверный parent/root запрещён; public result не содержит private assistant/USD/secret. Обычный GET/locale/Daily Refresh/публикация —0AI/tool calls. |
| Повторы / деньги / восстановление | Fake transport,2конкурентных POST, crash после reserve/после provider response, rolloverUTC, неизвестный usage |1request ID→не более1набора оплачиваемых попыток; конфликт body409; атомарный общий резерв; call/turn/root/day caps; unknown hold не освобождается, totals не двоятся, unused releases корректны. JSON error/refusal/incomplete не запускает repair/fallback. |
| Версии / все возможности | Initial4пар→0–3cards→вопрос→revised thesis→manual outcome | В immutable archive остаются полный initial universe, исключённые/невыбранные, исходный тезис/источники, exact вопрос/new facts, последующие версии и costs. Ошибка сохранения не показывает completed. |

Приёмка A3: все перечисленные ветки проходят с fake model/network; scoped types/lint и одна необходимая итоговая packaging build; один законченный собственный isolated UI pass (owner/guest/empty/running/0/partial/error/history/question, RU/EN labels, desktop/mobile, keyboard/focus). Fixture writes только guarded55432 с проверенной identity; operational5432 не принимает тестовые записи. Не запускать весь проектный бэктест или повторный полный UI-аудит.

### Что потребует отдельного A4

После принятия спецификации/применения и отдельного расходного разрешения: владелец вручную запускает1обзор текущих4пар, затем1вопрос на существующую карточку или причину0выбора. Если нет допустимых данных, сохранить причины, не тратить остаток на расширение scope/ремонт провайдеров. Проверить реально returned model/tool behavior/сохранение, открываемые citations, соответствие использованного текста readExtent, chronology, usage/cost≤лимитов; фактический0—приемлем. Ресёрчер/центр просматривают каждое существенное числовое и событийное утверждение по evidence:0выдуманных фактов/ссылок,0утечек,0скрытых повторов. Unsupported direction удерживается или отмечается дефектом, не принимается только за хорошую формулировку.

Владелец оценивает, помог ли обзор решить «что наблюдать и почему», понял ли противоречия и смог ли получить содержательный ответ. При нарушении фактов/лимитов — остановить feature и исправить конкретную ошибку; не делать дополнительные оплаченные прогоны автоматически. Приёмка полезности, реальных citations/HTTP, расхода и взаимодействия модели **не выполнена** в A1/A3. Профит/предсказательная точность не критерий первого запуска. Перспективную оценку отбора можно планировать позже по сохранённым полным возможностям, без предварительного бэктест-gate.

## 10. Ограниченный brief билдеру для рассмотрения центром

**Цель:** после A2 реализовать один owner-only ручной обзор4FX-пар,0–3карточки и ограниченное версионируемое обсуждение на существующих данных, с доказуемым расходным пределом. Этот раздел не заменяет [окончательный brief центра](builder-brief.md) и не разрешает старт/применение/оплату.

**Изменения:**

1. Сначала подтвердить текущие runtime/checkpoint/DDL и прочитать релевантный локальный Next guide; зафиксировать approved source delta. Добавить отдельный typed packet/eligibility/projector под `lib/research/ai-context-pilot-*`; переиспользовать readers/формулы, source IDs, immutable tables и один ledger. Малые injected-query варианты только для `readRelease`/World, чтобы packet читал одну read-only транзакцию. Не запускать старый collector/agent runner.
2. Добавить небольшой repository: namespace/claim/idempotency/root+turn+stages+outcomes; terminal result сохранять прежде показа. Миграция не запланирована; при фактическом несовпадении схемы вернуть точное требование центру.
3. Добавить ограниченный text-only Responses adapter/tool dispatcher с отдельным reviewed model/price/config contract и shared-ledger reservation. Изменения `fundamental-ai.ts` / `fundamental-budget.server.ts` только узкие совместимые точки переиспользования; не менять существующие translation/scenario/ranking расходы или policy files. Config по умолчанию disabled/бюджет0 до явного разрешения. Mock-first, без платного dry-run.
4. После тестов сборки источников/расходов добавить owner-only страницу `/research/assistant`, одну owner-ссылку на `/research`, новые защищённые GET/history и explicit POST overview/turn/outcome routes. Реиспользовать нынешний shell/forms/темы, без redesign, нового sidebar или изменения обычного Refresh. Не подключать auto-translation/publication.
5. Выполнить адресную acceptance§9, подготовить `implementation-report.md` с точными статусами source-ready/isolated-verified/applied/live-verified и recovery. A4 остаётся отдельным действием.

**Границы:** сохранить Daily17/SMA/Refresh/историю и Journal/R/images/Positions/private USD; ranking8/NZD-пауза/форвардная методика неизменны. Не импортировать старый scenario history как новые forecasts, не менять ingestion/БД-историю/env/credentials/schedules/quota/Brain/публичный сайт. Нет новых collectors/subscriptions/пакетов без обоснованной необходимости и отдельного согласования; нет agents/verifier fleet, backtest, автоторговли, auto Journal, платных fallback/retry. Git-мутации отдельно не разрешены.

**Применение, когда отдельно разрешено:** перед cutover заново определить listener/cwd/build/full source manifest; записанный runtime BzX… — отправная точка, не гарантия актуальности. Overlay только принятых файлов на точный тогдашний permanent runtime, сохранив unrelated WIP, env/сессии/canonical provider state/publication binding и предыдущий полный runtime. Сначала isolated55432, затем упаковка/известный recovery; не переносить весь dirty checkout. Если применение разрешено, довести approved slice до actual listener/HTTP manifest +owner/guest private-route acceptance и отсутствия фонового AI, сохранив disabled расходный режим. Restart/рабочее применение не подразумеваются самим A1/A2; live model call — отдельная A4авторизация. При rollback не запускать старые unpatched Positions readers против journal DB.

## 11. Передача в A2

**Подтверждено сейчас:** подходящие read-only примитивы/immutable storage/shared budget существуют в исходниках;22адресных файла совпадают с записанным runtime,18pure tests PASS. Обновлённый handoff уже содержит новый owner Refresh и успешную ECB unchanged-проверку. Схема допускает reuse без заранее назначенной миграции. Официальные модели/тарифы доступны в документации; смета посчитана, не измерена реальным вызовом. A1выпустил только этот документ и краткий общий checkpoint; decisions/center-log/final builder brief не изменены.

**Неизвестно:** сегодняшняя полнота четырёх пар/календаря/Macro/news при фактическом старте, права и доступность каждого нового HTML/ленты, модельный доступ аккаунта и реальная стоимость/качество, фактическая пригодность tools/полезность ответов. Нового кода/DDL/runtime/AI-вызовов нет. Никаких выгод/прибыльности v5 или пилота не доказано; сохранённый исторический бэктест не повторялся.

**Требует решения владельца через центр — максимум3вопроса:**

1. Принять малый продуктовый срез: **EUR/USD, GBP/USD, USD/JPY, EUR/JPY; горизонт3–21день; приватная `/research/assistant` с owner-ссылкой и обсуждением**?
2. Принять первый внешний доступ: **World archive +до2поисков в фиксированных лентах четырёх ЦБ и до4официальных HTML-чтений**, с явным ограничением новостного охвата и без общего поисковика/Reuters-покупки?
3. Принять **Sol low и предложенные пределы** ($0.40обзор/$0.15уточнение/$0.70root/$0.75UTCfeature-day) для disabled builder config, а рамку первого A4 **1обзор+1вопрос≤$0.55** и требуемое отдельное dated pilot-разрешение сверх нынешнего$0.25 пути зафиксировать перед реальным запуском? Предложение лимитов не является разрешением тратить сейчас или постоянным дневным grant.

Далее центр рассматривает спецификацию и фиксирует выбранное в decisions/final builder brief, включая отдельное разрешение на рабочее применение. До этого билдер ждёт; A3/A4 автоматически не начинаются.
