# Второй живой обзор 15 ноября: новый prompt/location

## Вердикт

Содержательность заметно улучшилась: появились конкретные связи структуры, S/R, FVG и Fib0.5; причины watch стали предметными. Но RU-представление ещё нельзя считать принятым: **21 поле в16карточках скрыто checker**, преимущественно из-за формы записи/грамматики. Все17русских карточек и тезисов доступны; это не отказ всего анализа. Есть как минимум одна реальная потеря уточнения в переводе, поэтому автоматически раскрывать все rejects нельзя.

## Фактический запуск

- Runtime/build **2xvfR3qTE8ut55Wo75QqZ**, `backups/daily-ai-live-followup-20261115/runtime`.
- Run **8395253d-5241-4d18-a8b2-eb30154af63e**, 15Nov **18:32–18:35 Europe/Warsaw**, cutoff17:32:33.037Z.
- completed, 17cards, 14scenarios, BTC/ETH interesting, **единственная точка BTC** в raw и accepted. Card/scenario/comparison/highlight-normalization errors не записаны. Это не доказательство полной семантической безошибочности.
- Modelgpt-6.1-sol/medium, один сохранённый request/response. Body293943/524288bytes; input88199/output15672 (reasoning270 включены), cachewrite88196/30m, cachedread0. Actual **$0.377216**, unknowncalls0, holds0.
- Prior — завершённый предыдущий **день13Nov**, run291f854c…; сегодняшний первый8833… не используется как «вчера». Это соответствует существующему day-context контракту.
- Source refreshpartial: XAU D1 unavailable, calendar next-week404; macro/newscomplete. Сам AI завершён.
- Forex price facts всех14пар совпадают с первым сегодняшним8833…; Fib также совпадает без учёта нового knowledgeCutoff. Crypto получил дополнительную закрытую H4 до16:00Z:54H4/28D1. Поэтому сравнение двух ответов полезно, но не контролируемый эксперимент prompt-only: есть новые crypto данные и иные сохранённые контексты.

## Что стало лучше

1. **SMA отделена от pivot structure.** EURUSD теперь прямо различает downH4 и mixedD1, USDJPY — bullishSMA против downH4/D1. Последняя пара стала **Unclear/watch**, вместо прежнего Long/watch; конкретно объяснены пересекающиеся поддержка и сопротивление.
2. **FVG используется явно.** EURUSD/AUDUSD/NZDUSD получили FVG вторым POI; прежний run не выбирал ни одного. Основные14сценариев по-прежнему S/R; FVG не навязан всем карточкам. Daily-price-context cited15cards против10 прежде; наличие citation отдельно от доказательства полного анализа.
3. **Fib объясняется геометрически.** EURUSD: midpoint1.10447 внутри FVG1.10366–1.10468, но вне S/R1.10459–1.10556. AUDUSD:0.678755 чуть выше FVGhigh0.67875. NZDUSD:mid0.55331 внутриD1resistance, вне tinyFVG0.55273–0.55274. Поэтому watch и unknown-room caveat соответствуют согласованному точному правилу.
4. USDCHF/EURCHF/USDPLN объясняют midpoint внутри поддержки, одновременно сохраняя реальное противоположное препятствие. EURNZD прямо показывает, что midpoint1.995635 одновременно внутриD1поддержки и H4сопротивления — это конфликт, не автоматическое подтверждение Long.
5. **Выбор представителя честнее:** BTC/ETH имеют похожие resistance-return сценарии, преимущество BTC не доказано; модель именно так и пишет, без выдуманного преимущества ликвидности/RR.

Новые near/far корректны по одному1TRмасштабу: например, уEURUSD более близкийFVGnear и более дальнийSRfar. Legacy0.25 от этого не изменился.

## BTC: точка осталась, основной сценарий обновлён

Последний closedH4close **64748.3**, H4structuredown, D1mixed. Новой закрытой свечой подтверждена **новая H4 S/R resistance65351–66132.01**, stateunbroken, confirmed15Nov16:00Z. Основной сценарий — **Short/reaction при возврате к этой зоне**, отмена — закрытыйH4выше66132.01. Старая зона66456–66755.91 и её break-retest из первого сегодняшнего ответа не подставлены автоматически.

Untouched bearish H4 FVG **66189.88–66966.79** теперь **выше** новой основной зоны и не пересекает её. Новый downFib0.5 **65294.01** (A66132.01, developingB64456.01) ниже обеих зон. Модель описала именно это, без ложного tripleconfluence. Нижняя support **62006–64150.01** найдена, поэтому unknown-support exception не нужен. Поддержка ограничивает идею; это не автоматически заданная цель или RR.

ETH: новый reactionShort отH4resistance1823.69–1845.18; FVG1858.25–1894.46 выше, midpoint1819.805 ниже обоих, support1711.08–1769.28. Interesting без второй точки за похожее наблюдение. Ни новая свеча сама по себе, ни одна точка не доказывают будущую доходность.

## Forex и золото

Все14FX — watch: ShortEURUSD/GBPUSD/AUDUSD/NZDUSD/EURJPY/AUDNZD/AUDJPY; LongUSDCHF/USDCAD/EURCHF/EURNZD/USDPLN; UnclearUSDJPY/EURCAD.

- GBPUSD: retestedH4resistance против близкой поддержки и D1bullishOB, H4mixed/D1down. Препятствие названо конкретно.
- USDCHF/EURCHF: D1role-flip support против testedD1bearishOB; позитивныйH4 не выдан за согласованный D1тренд.
- USDCAD: новыйH4roleflip внутри D1resistance; обе структуры mixed.
- EURJPY: brokenD1support/retest против unbrokenH4support с ценой внутри неё.
- EURNZD: D1supportreaction против близкогоH4resistance; обе структуры up не снимают локальное препятствие.
- AUDNZD: цена одновременно в H4support и role-flippedresistance; midpoint в пересечении конфликт не разрешает, основной сценарийnull.
- AUDJPY: H4supportbroken/resistance, но соответствующаяD1supportunbroken; не смешаны break разныхTF и неизвестное пространство ниже.
- XAU: ограниченныйH4Short/watch, pivotstructuremixed, closeвH4support, первичнаяresistancefar; D1не выдуман.

Экономического объяснения сверх конкретного rate-context в отдельных местах и календарных рисков немного. Новый ответ прежде всего улучшил технические сценарии; самостоятельная фундаментальная/новостная причинность не установлена.

## RU: повторяемая проблема проверки представления

В saved result21unavailablefield/16cards, но все17thesis доступны. `displayDailyEntry` из фактического runtime подтверждает17RUcards; уBTCscenarioNote отдаётся «Перевод этого поля недоступен».

Подтверждённые минимальные воспроизведения тем же checker:

| EN | RU | Ложная причина |
|---|---|---|
| The midpoint is0.5 | Середина равна0,5 | Считается изменением числа |
| The down-0.5 midpoint | Середина движения вниз0.5 | Дефис после down токенизируется как отрицательный знак |
| The support complex | Комплекс поддержек | Поддержек не распознаётся regexpдляподдержк… |
| D1support…H4upwardstructure | поддержекD1…восходящейструктуреH4 | Перестановка естественного порядка слов меняет извлечённуюTF/direction ассоциацию |
| NZD inflation expectations | Инфляционные ожидания Новой Зеландии | Country topic считается утратой NZDcurrency |

Десятичная запятая и дефис дают многочисленные реальные rejects Fib-полей; уUSDJPY та же проблема у+2.9834pp/+2,9834п.п. и0.5–0.75/0,5–0,75. Новый date-range fix сам по себе эти другие формы не решает. Проверка ближайшего предшествующегоTF/числа также ненадёжна при изменении порядка слов. Это проблемы boundedchecker, а не отсутствие ответа у провайдера.

**Не все rejects автоматически ложные:** в EURUSD reasons.0 английское `role-flipped S/R resistance` переведено как «сменившая роль зонаS/R», без явного «сопротивление». Значения0.5 сохранены, но конкретная роль выражена менее точно. Для этого поля checker одновременно имеет ложные numeric-предикаты и обоснованный повод проверить потерю роли. Исходный перевод не исправлять молча.

Рекомендуемый следующий срез: системно исправить нормализацию числового представления/отделение дефиса от знака и доказуемые literal-association false positives, сохранив отказы при настоящей смене значения/роли/TF. Не строить новый LLM-verifier и не заставлять владельца снова платить для диагностики. Отдельно принять решение по небольшому действительно неполному переводу. В этом исследовании ничего не исправлено и коррекция не записана.

## Проверка и evidence

[Read-only capture](../../backups/daily-ai-editorial-live-review-20261115/read.mjs), [точный saved input/output/state](../../backups/daily-ai-editorial-live-review-20261115/saved-evidence.json), [карточки](../../backups/daily-ai-editorial-live-review-20261115/cards.json), [pure offline review](../../backups/daily-ai-editorial-live-review-20261115/analyze.mjs), [результаты/все21rawRUпары](../../backups/daily-ai-editorial-live-review-20261115/offline-review.json).

На сохранённом срезе25Fibmidpoints арифметически точны;16FVG прошли трёхсвечную геометрию и отсутствие известного subsequenttouch. Это не полный внешний аудит рынка/полноты истории. Отношения, приведённые выше, проверены по реальным границам; внутренние рассуждения модели не выводились изcitation.

DBcapture — REPEATABLE READ READONLY сrollback; далее только локальные файлы/purefunctions. РабочиеDB/runtime/код/raw/history/ledger не менялись, AI/provider/Refresh/translation/publication/paidcalls/Gitmutations0. Browser не использовался; полноценная вёрстка не проверялась, effectiveRU проверен reader/displayfunction. Тесты продукта/build не запускались ради read-only content review.

Поправка к таблице предыдущего review: support EURNZD1.99014–1.99644 была **D1**, неH4; это подтверждено исходным8833snapshot. УказаниеH4 в моей предыдущей таблице было ошибкой описания; исходные packets/модельные результаты не менялись.
