# Daily AI: единое расположение зон, RU и конкретные объяснения

Статус: согласованное направление, детализированное задание для билдера. Реализация/применение ещё не выполнены. Владелец согласился с тремя выводами [живого review](daily-ai-live-review-20261115.md). Никаких новых индикаторов, панелей или дополнительных AI-вызовов.

## Цель и исходный пример

Последний проверенный runtime `CBh8vV15qL3X8_XLJY2nV`; live run `8833d42b-e24f-4b2f-9dee-58bb3395ab8a`: 17 карточек, 14 сценариев, BTC/ETH interesting, одна исходная точка BTC, $0.375601. Перепроверить актуальность runtime/checkpoint перед работой; не разворачивать весь dirty checkout.

Замороженные данные: `backups/daily-ai-first-fib-fvg-live-review-20261115/saved-evidence.json`, `cards.json`, `offline-review.json`, `analyze.mjs`. Они остаются неизменными. Новые receipts/fixtures складывать отдельно; тесты, которые пишут в старые backups, запускать только с изолированным выводом.

## Этап 1. Одна семантика расположения в Daily AI

Сейчас S/R near≤1×meanTR14H4, FVG near≤0.25×meanTR14H4. BTC: S/R на1105 от close65351 имеет near, более близкий FVG на838.88 — far. Prompt сравнивает эти метки как одинаковые.

Решение: для **Daily AI** переиспользовать существующий порог S/R для всех диапазонов S/R, OB и FVG, через одну маленькую чистую функцию:

- distance = max(low−closedH4Close, closedH4Close−high, 0);
- inside: distance=0, обе границы включительно;
- near: 0<distance≤meanTR14H4;
- far: distance>meanTR14H4;
- без конечного close или без положительного конечного scale для внешней зоны — unknown; inside определяется без scale при известной цене.

Границы, кандидаты, сортировка, S/R-radius3TR, число POI, ID/source bindings и расчёты Fib/FVG не меняются. Не вводить новый масштаб, коэффициенты или поля. Legacy `price-location.ts` и его глобальный `POI_NEAR_ATR=0.25` не менять: это отдельный существующий потребитель. Одна семантика именно на пути Daily AI, не переписывание всех рыночных модулей.

Основные файлы: `lib/research/daily-ai-zones.ts`, `lib/research/daily-ai.ts`; если нужна маленькая общая pure-функция, поместить её рядом без нового слоя/engine. Новые метки сохраняются только в новых snapshots, не пересчитываются при чтении истории.

Приёмка: на frozen BTC оба диапазона near, FVG ближе по distance/TR; аналогично ETH/AUDUSD. EURUSD S/R1.080TR остаётся far, FVG0.634TR становится near. Проверить inside/точную1TR-границу/чутьдальше/неизвестный масштаб. Кандидаты/цены/IDs/source и Fib/untouched/Short-confluence outcomes до/после одинаковы; legacy threshold неизменен.

## Этап 2. Проверять смысл дат и ограниченные aliases

Источник ошибки: canonical() обрабатывает одиночные даты. `November 16–18` превращается в первый день+остаток, `16–18 ноября` — в остаток+последний день. Одинаковый интервал становится разными literals. GBP дополнительно теряется при корректном `GBP inflation`→`Инфляция Великобритании`.

Исправить bounded canonicalization в `lib/research/daily-ai-text-check.ts`:

- распознавать интервал до одиночных дат, одинаково для EN и RU; полные endpoints и общий явно указанный месяц/год;
- нормализовать только синтаксис даты и разделитель диапазона, сохраняя оба endpoint и порядок; не сортировать даты так, чтобы перестановка прошла;
- не удалять числа/даты из проверки и не угадывать отсутствующий год/месяц;
- одиночные даты, проценты, знаки, единицы, H4/D1, источники и ассоциации по-прежнему проверять;
- ограниченно признавать однозначные эквиваленты, реально встречающиеся в полях: например, GBP inflation ↔ инфляция Великобритании. Не заменять любое упоминание страны валютой, не приравнивать любой dollar к USD;
- неоднозначные/неподдержанные записи не считать подтверждённым совпадением. Не добавлять LLM verifier, отдельный переводчик или dependency.

Проверки: **все11 исходных EN/RU пар из offline-review должны пройти без редактирования raw строк**. Замена реального диапазона16–18 на16–19/17–18, месяца/явного года, обращённые endpoints и неверный GBP→EUR должны отклоняться. Прежние изменения чисел, знака, pp/bp, timeframe, направления/валютной пары и смысла ограничения должны по-прежнему обнаруживаться. Не требовать от bounded checker доказательства полной семантической эквивалентности.

### Текущий оплаченный ответ

Вернуть только11 ложно скрытых RU risk-полей run8833… из **того же raw response** после нового checker, отдельной сохраняемой идемпотентной correction по существующему audit/store пути. Никакого повторного анализа/перевода и полной переприёмки run по новым market rules.

Не менять EN, направления, disposition, highlights, сценарии/POI, snapshot/prior, исходные reject/raw, стоимость$0.375601, ledger, timestamps исходного завершения и известность данных. Коррекция run-specific, с исходным hash и причинами. GET/reload ничего не исправляет и не пишет сам. Повторная операция не создаёт вторую коррекцию. При появлении более нового run не подменять selected/latest старой записью и не расширять исправление на другие обзоры автоматически. На55432 сначала доказать точный разрешённый diff. Обширная новая система corrections не нужна.

## Этап 3. Конкретность в существующих полях

Не менять schema, 17 инструментов, один общий EN/RU запрос, Sol medium, source contract и focus0–5/noautofill. Никаких новых обязательных полей, scores, отдельных вызовов по карточке или regex-врат качества текста.

Причина шаблонности — в том числе абсолютное `Do NOT independently repeat those facts` в нынешнем prompt. Заменить конфликтующие абзацы, а не дописать противоположную инструкцию в конец. Числовые границы/состояние/ожидание/отмену продолжает выводить приложение; модель вправе объяснять **тип, timeframe, роль и отношение подтверждённых данных**, чтобы предложение имело смысл.

Ниже точный английский текст для замены соответствующих editorial/scenario абзацев. Остальные admission/freshness/source/Short/confluence/prior/event правила сохранить. Подставить без hardcoded BTC/EURUSD примеров в runtime prompt.

> Use existing text fields for concise decision explanations, not a reasoning transcript. Thesis names the concrete setup and why it deserves attention or remains on watch, with the decisive limitation. Reasons connect supplied observations to the conditional scenario. Name the relevant zone type and timeframe or actual opposing evidence instead of saying only “nearby evidence”, “a primary reference” or “prices above/below average”. SMA bias alone is not a scenario and must not be described as pivot structure. Missing information is uncertainty, not contrary evidence. Null scenarios are valid: identify the specific unresolved conflict or missing input.

> The application prints exact zone boundaries, saved interaction state, wait condition and cancellation. Do not duplicate numeric zone boundaries, raw IDs or redefine cancellation in prose. You may name supplied structure, zone role/type/timeframe and geometrically supported relationships to explain the scenario. When supplied Fib0.5 or an untouched H4 FVG materially supports or limits the chosen setup, explain that relationship briefly in reasons or scenarioNote. Distinguish simple overlap from the host-confirmed triple-confluence exception. Never invent a missing relationship, force a Fib/FVG mention in every card, or treat price derivatives as independent confirmations. Choose the exact own-source scenario zoneId/kind/available closed timeframe. Reaction uses support for up or resistance for down; FVG allows reaction only. Break-retest means a future closed break and retest or a saved role flip awaiting retest. Waiting for return/break/retest is eligible; H1 confirmation and entry remain manual. Reconsider addresses the broader hypothesis, not a second cancellation rule.

> For highlights, give a concrete reason why the selected case is useful now, rather than merely naming a directional bias. If a related case is omitted as a duplicate, identify the shared conditional setup. Claim comparative superiority only when supplied facts distinguish the cases. If the evidence offers no decisive advantage, say that one representative was selected; do not invent an edge in liquidity, RR, institutional activity or future performance. Do not add comparisons to every card, force diversification or fill the highlight quota.

Сократить/слить прежние повторяющиеся editorial требования при вставке; не наращивать несколько наборов правил. Reasons/contradictions/risks/reconsider имеют прежние лимиты. Не делать пустой macro/news поводом выдумывать причинность. Не требовать от модели выгружать внутреннюю цепочку рассуждений. Принцип короткой прямой инструкции согласуется с [официальным guidance](https://developers.openai.com/api/docs/guides/reasoning-best-practices).

### Образцы для offline приёмки, НЕ ответы модели

**BTC scenarioNote EN:** “The broken H4 support lies inside an untouched bearish H4 FVG, giving the rebound a concrete resistance area to test. Nearby lower support and short history limit the continuation case.”

**RU:** «Пробитая H4-поддержка находится внутри нетронутого медвежьего H4 FVG: есть конкретная область сопротивления для проверки отскока. Близкая поддержка ниже и короткая история ограничивают сценарий продолжения».

Это верно по frozen геометрии, но не означает, что модель уже написала такой текст или что сценарий прибыльный. Не добавлять ложный «Fib подтверждает»: BTC mid64764.525 вне верхних зон.

**EURUSD EN:** “The H4 decline leaves a return-to-resistance scenario, but lower support is unknown. The supplied midpoint lies inside the bearish FVG and below the resistance, so the full exception is not established.”

**RU:** «Снижение H4 оставляет сценарий возврата к сопротивлению, но поддержка ниже неизвестна. Переданная середина находится внутри медвежьего FVG и ниже сопротивления, поэтому полное сочетание для исключения не подтверждено».

**BTC/ETH выбор:** если нет доказанного различия, допустимо честно написать, что BTC выбран одним представителем сходного сценария, а не объявлять его объективно лучшим. Не закреплять BTC в prompt/highlights программно.

Контрпримеры: «цена ниже SMA, продажи могут продолжиться» без конкретной особенности; «FVG и Fib независимо подтверждают падение»; «BTC ликвиднее/даёт лучшее RR», когда этого нет во входе; «свободное пространство вниз», когда поддержки не найдено. Новые тексты не создавать для сохранённого live run — только fixture/редакционный receipt и будущие запросы.

## Этап 4. Проверка и применение без платного прогона

1. Pure regressions на реальные расстояния и11реальных переводов + отрицательные варианты. Не переписывать исходные backups.
2. Guarded55432 mocked flow:17sharedENRU, sources/scenarios/POI/prior/focus, сохранение/reload/dedupe; один simulated send и0реальных вызовов. Отдельно exact language-only correction и её идемпотентность/неподмена newerselected/неизменныйledger.
3. Редакторские примеры через validator/renderer RUEN; конкретность проверить вручную по указанным фактам, без paid grader и новых словарных veto. Это проверка совместимости, не доказательство качества новой модели.
4. Полный serialized request с новым prompt на реальном frozen входе и стрессовом prior ≤524288, response/schema limits прежние. Измерить bytes; стоимость/экономию и live effect не обещать.
5. Профильные tests, types/lint; один candidate build при упаковке. Не запускать широкие старые тесты, перезаписывающие evidence; known baseline failures перечислить отдельно, если затронуты. UI-редизайна нет, достаточно адресного renderer/API RUEN; browser только для конкретного неразрешённого дефекта и в изолированной вкладке.
6. Сохранить предыдущий полный runtime и recovery; применить только проверенный delta, не весь WIP. Перед заменой проверить отсутствие активного Refresh/AI job; не убивать его. Если состояние изменилось — сверить base и совместимость, не откатывать чужую работу.
7. Применить строго scoped RU correction, readonly smoke manifest/страницы/private owner read/guest403/reload. Никаких Refresh/AI/translation/provider/publication вызовов; credentials не выводить и активной вкладкой владельца не управлять.

Платный контроль и следующий Refresh делает владелец. Текущие17карточек не получают новый текст/новые точки задним числом. Новое расположение и prompt действуют на следующий анализ; RU исправление текущего run видно после reload. Если текущий срез нельзя безопасно применить, оставить проверенный кандидат с конкретной причиной, не маскировать это под applied.

## Границы и отчёт

Никаких изменений Fib-якорей, developingB, точного0.5, untouched/первого касания/coverage, Short exception, симметричногоLongveto, квоты точек, H1-входов, цен/SL/TP/риска, D1-acquisition, модели/effort/лимитов/budgets/reservation/guard/источников/расписаний. Без новых migrations/dependencies, общей архитектурной уборки, Journal/public/Brain изменений, commit/push/reset/stash.

Обновить implementation-report и checkpoint: production delta, before/after метки,11RU полей и неизменные оригиналы, итоговый English prompt/diff/SHA/composition, bytes, проверки и их ограничения, runtime/recovery/correction ID. Явно отделить PASS mocks/редакторские примеры от ещё не проверенного живого ответа.
