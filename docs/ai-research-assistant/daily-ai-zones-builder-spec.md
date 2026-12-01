# Daily AI: простые зоны D1/H4 — готовый контракт v1

12 ноября 2026. **Подготовлено для реализации; приложение не изменялось.** Правила ниже — выбранные для первого среза инженерные соглашения, а не подтверждённая торговая эффективность. Билдер не выбирает другие определения/пороги и не добавляет настройки.

## 1. Результат для владельца и границы

- D1/H4: возможный разворот, зарождение движения, откат внутри старшего тренда. Горизонт3–5дней сохраняется.
- Price-only случай может быть приоритетным с честным пояснением.
- В раскрытой карточке: прежний жирный Long/Short/Unclear, короткий тезис **почему инструмент интересен**, затем числовая основная зона. AI details — сценарий, максимум одна дополнительная зона, риски, отмена и источники.
- H1/подтверждение входа и нанесение зон на внешний график — самостоятельно владельцем. Не собирать H1, не строить график, вход/SL/TP/лотность/торговые статусы.
- D1золота отложен: использовать только текущий пригодный H4, не ремонтировать и не подставлять legacyUTC D1. Остальные D1 сохраняются.
- Один manual Refresh → один AIrequest17инструментов. Luna low/Standard,18000output, общие бюджеты/idempotency/no-auto-retry остаются. Никаких новых money caps или провайдеров.

## 2. Что уже проверено центром

База — applied `72RoYY9gO7PigWvQNY7jt`, последний реальный completed run `6b726b9e-ea1a-4e92-bf1f-94466b1865c4`, cutoff `2026-11-12T15:46:40.725Z`. История прочитана operational5432 **read-only**, ограниченно и as-of этого cutoff; новых provider/AI/Refresh/DBwrites нет.

| Инструменты | История, доступная в ограниченном чтении | Используемое окно v1 |
|---|---|---|
|14FX|582–600H4;93–96полных D1 из существующего `fxDailyBars`|120H4/60D1|
|XAU|600H4; пригодный D1 отсутствует|120H4/0D1|
|BTC/ETH|76известныхH4, но только35в непрерывном последнем участке;25D1|35H4/25D1, limited|

Архив содержит больше данных, чем20–21bar в SMAframe. Backfill/новые HTTP для первого среза не нужны. Проверка непрерывности обязательна: простое количество строк вводит в заблуждение.

Подготовлена независимая **offline design reference**, не подключённая к приложению: [reference.mjs](../../backups/daily-ai-zones-design-20261112/reference.mjs), [13fixtures](../../backups/daily-ai-zones-design-20261112/fixtures.json), [preview на сохранённых данных](../../backups/daily-ai-zones-design-20261112/saved-data-preview.json), [история/непрерывность](../../backups/daily-ai-zones-design-20261112/history-quality.json). Reference описывает правила уже проверенных массивов, а не заменяет production readers, cutoff/session/conflict validation. Не импортировать её в runtime из backups.

## 3. История и качество: точные правила

1. T0 — существующий DBcutoff packet. Сохранённое завершение Refresh/jobId и guards остаются. Все ревизии должны быть известны не позжеT0: `available_at <= T0 AND generated_at <= T0`, с микросекундной проверкой в SQL.
2. Один bounded read native archive: максимум600distinctH4starts и60nativeD1starts на source series. Для выбранных starts сохранять все известные ревизии; выбирать/отклонять конфликты существующим `smaRevisions`, а не `DISTINCT ON` с произвольной последней строкой.
3. Валидировать OHLC, закрытость **на момент получения**, источник/session/grid и cutoff по действующим FX/crypto правилам. Для crypto использовать его UTC24x7, не forex/weekend helper. Не превращать forming snapshot в closed из-за прошедшего времени.
4. FXD1 строить существующим `fxDailyBars` из nativeH4 со всеми6подтверждёнными интервалами нужной Sydney07research-session. Не использовать старый nativeUTC D1 как замену.
5. На каждом TF взять последний непрерывный участок, заканчивающийся тем же текущим закрытием, что соответствующий `snapshot.price[TF]`. Пропуски/конфликт/непроверенная сессия обрывают участок. Из него оставить последние120H4/60D1. Праздничные/выходные границы — действующий session clock, не фиксированный24hдляFX.
6. Если нынешний hostframe unavailable или конец истории не совпадает с его текущим закрытием, zones этогоTF недоступны. Не использовать старую accepted-frame под новой датой. XAUD1 всегда исключён из этого среза.
7. Для расчёта зон требуется минимум20непрерывных закрытых bars соответствующегоTF.20–119H4/20–59D1 → limited с фактическим числом и датами; меньше20 → zones этогоTF unavailable. ДругойTF/инструменты продолжают работать. Отсутствие D1 не блокирует H4.
8. Сохранить выбранную историю/ревизии в immutable facts stage текущего AIrun. Модель не получает эти массивы. Эти правила не меняют SMA20/old collectors/существующую FXsession.

## 4. Определения экстремума, структуры и масштаба

**Pivot:** одна свеча слева и одна справа. Highстрого выше обоих соседей → swing-high; lowстрого ниже обоих → swing-low. Равенства не подходят. Последняя свеча не подтверждена справа и pivotнеобразует. Pivotстановится известен только после закрытия правого соседа и доступности всех3bars.

**Структура TF:** взять последние2подтверждённых highs и2lows. HH+HLстрого → up; LH+LLстрого → down; прочее → mixed; недостаточно extrema → unknown. Это локальное определение структуры окна, не глобальная истина и не подмена предыдущего SMA bias.

**Пробой структуры:** текущая закрытая свеча пересекает close последнюю уже подтверждённую вершину/впадину: `previousClose <= swingHigh && close > swingHigh`, симметрично вниз. Pivot должен быть подтверждён **до начала** пробойной свечи. Тень за уровнем не считается. Модели достаточно последних таких событий за5закрытых bars каждогоTF.

**Масштаб:** существующая простая формула среднего TrueRange14: для14закрытых bars среднее `max(high-low, abs(high-previousClose), abs(low-previousClose))`. Требуется15свечей. В данных назвать `meanTR14`, не выдавать за WilderRMA. Ноль/нехватка → null. Никаких новых ATRнастроек/индикаторов в UI. Для OBмасштаб считается по14барам **перед** импульсом, без самого импульса.

## 5. Поддержка/сопротивление: границы и состояние

Это единственное правило ширины S/R вv1:

- pivot-low → support **[low, min(open,close)]**;
- pivot-high → resistance **[max(open,close), high]**.

Берём зону от тени до ближайшего края тела. Если low==highграницы зоны, пропустить; не дорисовывать ширину через pip/процент. Не объединять extrema в кластеры, не требовать заданное количество касаний.

После подтверждения pivot просмотреть последующие закрытые bars **этогоTF**:

- До первого пробоя state=`unbroken`. Касание/тень не удаляют S/R.
- Closeстрого ниже нижней границы support или выше верхней resistance → первый пробой. Меняем effective role support↔resistance, state=`broken-awaiting-retest`, записываем brokenAt.
- Пробойная свеча сама не считается ретестом. Начиная со следующей: диапазон бара пересёк зону, а close остался за ней на стороне пробоя → `retest-observed`, записываем первый retestedAt. Для бывшей resistance требуется close>high, для бывшей support close<low.
- После первого пробоя close обратно **за дальнюю противоположную границу** отменяет кандидата. Внутризонное закрытие само по себе не отменяет. Повторно переворачивать одну зону не нужно.
- Все состояния относятся к закрытым D1/H4 на T0. Не утверждать «сейчас на рынке идёт ретест», если он лишь возможен; H1подтверждение не проверяется.

## 6. Базовый OB: включить этот простой вариант

Reference показала, что этот вариант помещается в тот же проход по свечам без отдельного engine. Не добавлять альтернативные OB-методики.

1. Закрытая свечаj осуществила пробой структуры по§4.
2. Она направлена в сторону пробоя, и `abs(close-open) >= meanTR14(перед j)`.
3. Среди j−1,j−2,j−3 найти **самую позднюю противоположную** свечу: bearish перед bullishbreak, bullish перед bearishbreak. Doji не противоположная. Нет такой свечи/масштаба → нетOB.
4. Диапазон OB — полный **[low,high] исходной свечи, с тенями**. Подтверждение OB — закрытие пробойнойj, не дата исходной свечи.
5. BullishOB role=support, bearishOB role=resistance. Последующий close нижеlow для bullish/вышеhigh для bearish отменяет OB. Послеj любое пересечение закрытой свечой помечает tested, но не удаляет автоматически. Нет пересечения → fresh. Ровно касание границы считается пересечением.
6. Не приписывать этому институциональные сделки/потоки. Это простой свечной кандидат по согласованному правилу, не факт наличия ордеров.

Никаких FVG/liquidity sweep/mitigation/breaker/volume-фильтров/ML. Если production integration требует дополнительных методов детекции, их не добавлять: точный блокер описать, S/Rсрез завершить; не заменять правило другим незаметно.

## 7. Отбор кандидатов без рейтинга

- Reference price P — последнее текущее закрытиеH4 из того же snapshot; цена и её timestamp должны совпадать. Не livequote.
- Для зоны `distance=max(low-P,P-high,0)`, нормировать на текущий H4meanTR14.
- distance0 → inside; `0<distance<=1×meanTR14H4` → near; больше → far. Это описательная близость, не вход/перекупленность/вероятность.
- В модель передавать лишь зоны внутри или не дальше3×H4meanTR14. При nullмасштабе — только inside. Не называть3TRгарантией достижения за5дней.
- Разделить по **effective role**. На каждой стороне сортировать: distanceTRвозрастание → D1передH4 при равенстве → OBпередS/R при равенстве → более новое confirmedAt → idлексикографически.
- На каждой стороне взять **только первый** кандидат. Итого0–2кандидата: ближайшая подходящая support и ближайшая resistance, без заполнения пустых мест. Это одновременно ограничивает объём и избавляет от десятка похожих зон.
- Противоположные роли могут пересекаться: их не склеивать и не объявлять согласованными. Агент должен обозначить конфликт, если он существенен.
- ID: `zone-`+первые24hex SHA256 от JSON `[version,instrumentId,timeframe,session,kind,originStart,low,high]`. Числа без округления. Изменение роли/касания не меняет ID; revisionграниц меняет. Проверять отсутствие коллизий в конкретном snapshot.

## 8. Хранение, sources и размер запроса

Никаких новых таблиц. Использовать текущий immutable facts stage и packet/snapshot.

- Добавить Daily-only reader истории и чистый `daily-ai-zones.ts`. Новые факты/зоны присоединять **после** базовой Dailyprojection; не расширять старый four-pairpilot или активировать legacy scenario engine.
- На инструмент сохранять один derived fact `daily-zone-context`: ruleVersion, инструмент/session, реальные границы использованного окна, structures, кандидаты и происхождение: origin/confirmation/break/retest barIDs+inputIDs. Полная история — в facts stage, не в запросе. derived.availableAt=maxдоступности участвующих исходных bars; время расчёта записывать отдельно, не выдаваяT0за время загрузки.
- В `snapshot.sources` добавить обычный source descriptor этогоfact. В `snapshot.instruments[id]` добавить компактный zoneContext: version, H4/D1structure/count/from, recentBreaks, meanTR14H4. Конец окна уже есть в price[TF].closedAt.
- Для новыхv1snapshots `levels` — только0–2rangeкандидата: id,kind,timeframe,low,high,effective role,state,confirmedAt,опциональныеbrokenAt/retestedAt,location,factId. Не передавать rawbars/compositebarID списки. В packet факт/история содержат полный provenance.
- Исторические snapshots с pointlevels не менять. Новый renderer понимает оба вида; новый request не подмешивает SMAточки в выбор зон. Сам SMA остаётся в pricecontext.
- Сохранить весь macro/news/calendar контекст, исходные единицы, NSA, периоды и definitions. Сжимать по вопросу, обрезать факты или возвращать customcodec запрещено.

**Фиксированное устранение точных повторов для model projection:**

1. В relativeRates.forwards.window/quoteWindow заменить calculation на `calculationFactId` соответствующей валюты **только если** объект точно совпадает с calculation в уже переданном `currencies[currency].expectations[factId].window`. Полный calculation остаётся там, окноstart/end остаётся в паре. Несовпадение → копию сохранить, ничего не угадывать.
2. Только точные постоянные предупреждения, перечисленные в `check-design.mjs`, перенести по одному разу в snapshot.limitations: общие policy/reference/OIS caveats. Переменные причины конкретной пары оставить. Никакого удаления «похожего» текста.
3. В Dailymodelprojection объявить обычный объект `snapshot.sourceDefaults={acquisition:'saved-reader',rights:'existing-source-metadata'}`. В sources удалить только поля, которые **точно** равны этим defaults. Иные значения сохранить. Полное восстановление `{...sourceDefaults,...source}` должно побайтово по значениям совпасть с исходнымdescriptor каждого прежнегоfact. Это общие значения метаданных в обычном JSON, не кодирование/alias/позиционные массивы. Числа, тексты фактов, даты, определения, publisher/url/readExtent не удалять.
4. Полный hostsnapshot/история сохраняются. В invocation audit записывается **точный отправленный** обычный JSON; modelprojection отличать от полного host evidence. Не менять sharedpilotprojection глобально.

На настоящем сохранённом входе итоговый prototype: **260398 →238740UTF-8bytes** с33кандидатами/17инструментами и **полным точным promptdelta §9**. Дополнительный size-onlystress с17новыми priorzonefacts (по2зоны максимум, без удаления старых priorfacts) — **251753bytes ≤262144**. Этот стресс синтетический, не историческийinput и не новый ответ модели. [Измерение](../../backups/daily-ai-zones-design-20261112/request-sizing.json), [точный design body](../../backups/daily-ai-zones-design-20261112/proposed-model-body.json). Первые варианты дизайна с4кандидатами/без устранения повторов не помещались и **не являются принятой спецификацией**. Это проверка дизайна, не production-compatible факт уже запущенного нового кода; финальные metadata/schema могут изменить размер, их билдер обязан измерить заново. Лимит/модель не повышать, скрытую adaptiveобрезку не добавлять.

## 9. Ответ модели и точная инструкция

Новых обязательных top-level/cardfields не вводить. Использовать direction/disposition/thesis/reasons/reconsider/poi и прежнийchange. Дляv1`poi`0–2элемента существующего формата `{levelId,explanation}`, id только из диапазонов этого **инструмента**. Общийenum не заменяет per-instrument host validation. ПервоеPOI — основная зона, второе — дополнительная; ноль допустим.

Сохранить source-IDenum/direction-dispositionvariants и per-card/per-comparison isolation. Ключевой zonefact должен входить в factIds при выбранном zoneID; исходный currentH4ref остаётся обязательным для направления. Неверные ссылки/числа не чинить догадками.

К текущей инструкции добавить **один** блок ниже; прежнее maxPOIчисло вschema заменить на2. Не вставлять полный этот документ или fixtures в prompt:

```text
Use supplied daily-ai-zones-v1 ranges only for POI. Pick zero to two zone IDs from this instrument; the first is primary. Explain in the thesis why this instrument merits attention now, using one conditional bounce or break-and-retest scenario. H1 confirmation belongs to the owner. Use the supplied structures and actual history scope; SMA alone does not determine the proposed direction. Price-only priority is allowed with its limitation. Explain a possible reversal as a conditional case against a known prevailing structure; call a pullback a correction against the known D1 trend with a scenario for its resumption; call an early move only when a supplied closed structure break supports that description. With unknown D1 structure use a local H4 description, not a global trend claim. Do not call pending breakouts/retests already observed. In reconsider state which future closed D1/H4 observation beyond the relevant zone boundary would invalidate the scenario. Do not invent numeric zones, entries, stops, targets or guaranteed moves. Do not treat overlapping opposing zones, multiple timeframes, or related USD exposures as independent confirmations.
```

Reference sizing использует именно этот полный блок, добавленный к savedcurrentinstructions. Билдер измеряет окончательный productionrequest заново; смысловых дополнений и второго дублирующегоzoneprompt не добавляет.

Техническая сторона считает факты, AIвыбирает сценарий/приоритет. Не заставлять ровно3highlights и не вводить score. Price-onlyhighlight должен объяснять конкретную пригодную зону/наблюдение; далёкий кандидат не становится срочным сигналом. Macro/newsпо-прежнему могут поддержать/оспорить вывод, без их обязательного наличия.

## 10. UI и история

В существующем раскрытии карточки:

1. Bold Long/Short/Unclear — ожидаемое направление условного сценария, без принуждения совпадать с H4SMA.
2. Существующий thesis, желательно1–2коротких предложения в прежних500chars.
3. При наличии primaryPOI одна строка **«Зона: low–high · H4/D1 · Поддержка/Сопротивление/Ордерблок»** со ссылкой на тот же runfact. Для flippedS/R labelпоeffective role; прежнийkind не должен вводить владельца в заблуждение.
4. В AI details — primaryexplanation, optional2ndrange, условия пересмотра, источник/период истории и существующие macro/news/change/limitations. Технические фильтры/настройки пользователю не показывать.

В новых snapshots при пустомpoi: «Обоснованная зона не выбрана / No supported zone selected». Не подставлять вместо неё SMA и не создавать пустую ценовую строку. Старые исторические pointPOIотображаются как раньше. Нет нового глобального блока/таблицы/графика/плюсов; dots/filter/ExpandAll/guestprivacy прежние.

Числа отображать с достаточной точностью: без группировки, до8decimal; если разные bounds визуально сливаются, использовать до15significantdigits. В JSON/вычислениях не округлять. Cutoffиtimezone сохранённые, не reloadtime.

Previous-day сохраняется прежний: последний доступный предыдущий день, не последний сегодняшнийrun. Для новой зоны её фактические границы/TF/метод/состояние должны сохраниться в nextprior посредством выбранного zonefact; не терять всё из-за старого whitelist fact.data.

Точное расширение prior: при наличии выбранныхPOI зарезервировать1из6factIDs для соответствующегоzonefact, остальные5 — первые прежниеfactIDs без дубляzonefact. Без выбранных зон прежний порядок/6refs неизменен. Fullhostprior сохраняет исходныйzonefact и0–2выбранныезоны. В **modelprojection** для этого новогоfacttype использовать `id,type,publisher,url,sourcePublishedAt,availableAt,observedAt,referencePeriod,status,data`; data содержит version,pair,structuresH4/D1 и выбранныеzones сkind,timeframe,low,high,role,state. ТехническиеzoneIDs/sourcebarIDs/historyhash/runtime-rights поля остаются в полномhostevidence; никаких semanticчисел/условий/дат из выбранного представления не подменять. Старыеfacttypes и числовойbasis не менять. Это точное представление, проверенное дополнительнымstress в sizingreference.

При отсутствии zonefact в старомprior — нет сфабрикованного zonecomparison. Не вводить отдельную историю/новую таблицу/семантическийdiff-engine.

## 11. Приёмка: точные ожидания

**Pure rules:** перенести13designfixtures как независимые expected cases. Они проверяют wick/bodyS/R, равенства, правое подтверждение, closebreak/позднийretеst/failedflip, bullish/bearishOBсполными тенями, слабыйимпульс/noopposite/wick-onlybreak, недостаточноеокно. Добавить productionпроверки cutoff/revisions/session/gaps, выбора≤2/вывода≤2/стабильностиID. Зоны не появляются задним числом до confirmation/availableAt.

**Saved data:** воспроизвести frozen run6b726 вход; ожидаемые полные числовые зоны и структура есть в preview/reference. Пример из frozenGBP/USD:120H4/60D1, обаstructure down; H4прошлаяsupport **1.32672–1.32825** сталаresistance послеclosebreak12Nov04UTC, состояние awaitingretest. Это пример детектора на сохранённом срезе, не новый AI-ответ/текущий торговый сигнал. XAUобязательноH4-only; crypto35H4/25D1limited.

**Pipeline onguarded55432/mocks:** существующийmanualdata→rawhistory/zonefacts→modelbody/schema→stubmodel→accept/save→API/renderer→prior. Неверный zoneID/чужойinstrument/cutoff/futuredata отвергается по действующей изоляции; ошибкаодногоконтекста зон не останавливает остальные17/старыеpricefacts. Неверныеzones не становятся fakeUnclear/tradingcall.

**Regression:** пять saved paidresponses11–12Nov (четыре прежних+успешный6b726), ихrawsnapshot/history/ledger unchanged. Старый pointPOIrenderer/первыйдень/пустыезоны/однаfailedcard/одноfailedcomparison остаются честными. Старыеpaidruns не пересчитывать с новыми зонами и не исправлять заново.

**Sizing:** полныйготовыйbody по всем пятиfrozeninputs, с предыдущимднём иRUEN/2zonesperinstrument, отдельно следующийprior сновымиzonefacts. Учитывать `$defs`, sourceIDs и новыйprompt. Все исходные macro/newsфакты и semantics послеexactdedup должны быть восстановимо представлены. Еслиновыйscope не помещается, не выпускать featureснеработающимобычнымRefresh: сократить повторяющееся представление по§8, а не факты/историю/лимит. Дедупlication equalityи сохранность canonicaldefinitions проверить.

**UI:** rendererRUEN для range/legacy/empty/unavailable, правильные refs/даты/precision. Один короткий ownedisolatedUIpass desktop/mobile для новой строки и длинных цен, без ownerвкладки/реальногоRefresh; не перепроверять все страницы браузером.

**Side effects:** GET/expand/reload/locale0AI; sameRefresh0повторныхcalls;0реальныхprovider/AIвызовов во всех проверках. Полныйpreviousruntime,pointdata/sourcehistory/sessions/ledger/publicprivacyнеизменны. Проверять scopedlint/types/composition; packagingbuild один для законченного кандидата. Рабочая5432безfixtures.

## 12. Готовое поручение билдеру

Реализуй этот контракт как один небольшой Daily-onlyslice, сохраняя чужойWIP. Рекомендуемые границы файлов: новый pure`lib/research/daily-ai-zones.ts`, новыйread-only`daily-ai-zones.server.ts`; существующие Dailyraw/snapshot/request/accept/prior/renderer и точечные source-label/composition pins. Старыйscenarioengine не включать, providercollectors иSMAформулу не менять. Имена внутренних функций/расположение локальных helpers — техническое решение, торговые правила/цифры/UX — именно этот документ.

Сначала докажи расчёт/совместимость и итоговыйbodyнаfrozenданных. Затем единыйзаконченныйcandidate, scopedпроверки, полныйpreviousruntime/recovery и узкое применение кlocalhost3000. Проверить фактическийbuild/readAPI/приватность/старуюисторию, обновитьimplementation-report/checkpoint. НовыйживойRefresh выполняет владелец, не билдер. Никаких новых платных запусков/провайдеров/бюджетов/Gitдействий/миграций.

Статус этого документа: **контракт и offlineпрототипготовы; productionimplementation/application/livequality не выполнены**.13fixtures и preview подтверждают определённость расчёта, не полезность будущих рекомендацийLuna. Автор не отправлял поручение в другой чат.
