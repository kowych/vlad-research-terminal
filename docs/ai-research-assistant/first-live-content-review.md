# Первый реальный обзор — адресная проверка выбора направлений

Проверен operational READ ONLY snapshot обзора **d3d7be3b-d97e-421b-8345-d2ec62151666**, terminaldc1b80fc-b18e-4096-aae2-41fee5abc3cd. T0=T1 **11Nov2026 18:13:07.857UTC**; T2 **18:13:33.422UTC**. Это уже созданный владельцем overview после предыдущего builder preflight block; в этой проверке новых AI/provider/Refresh вызовов/owner UI действий не было. Исходный обзор/packet не менялись, новый вопрос модели не отправлялся.

[Полные original/facts/invocation/terminal +независимый decode actual wire](../../backups/ai-assistant-um4q-live-20261111/first-live-content-evidence.json), [производная арифметика из этих фактов](../../backups/ai-assistant-um4q-live-20261111/first-live-content-calculations.json). Facts stage a47e98a8-580b-4802-80b8-c751af6ab170, invocation stage a402ec23-024a-44c7-8956-4c06d0952273. В wire **68/68facts**,43297bytes; context.archivedOnly/archivedFields пусты, packet.web пуст. Полный source URL разрешается из frozen fact по его точному ID. Ниже подтверждена принадлежность факта сохранённому/переданному контексту, не выполнена новая внешняя проверка статистики или её актуальности.

## Что процитировал сам обзор

| Пара | Сохранённые непрайсовые факты | Ограничение интерпретации |
|---|---|---|
| EUR/USD | ECB deposit2.5% effective16Sep; Eurostat EA21 October HICP4.0%y/y/core2.6%y/y; Q3 GDP0.4%q/q. IDs fact-a4b6426f7728c950df0a9915 /fact-0cc1aea5ec47ba9b97fa8c54 /fact-0f49afe5069998db80f033bb /fact-96adb649005ce516ae83cc57. | latestReleaseVerified:false. Эти значения не показывают текущий EUR–USD policy outlook, surprise/ожидания или реакцию FX. Более высокая инфляция не является автоматически аргументом за падение EUR. |
| USD/JPY | BIS USD target midpoint3.875% и JPY benchmark1.25%, обе effective3Nov; разница2.625pp. Japan September CPI2.1%y/y/all-items NSA (verified-latest в packet); Japan GDP Q2≈0.36%q/q (latest verification missing). IDs fact-018609cb99c7d37e174cd26d /fact-0f2652e4df0de7833148ee56 /fact-f2046b84bc311f615a8ac61b /fact-5b0640e054d7cbe7ecfcd064. | Датированный rate spread совместим с процентным преимуществом USD, но не доказывает будущее укрепление. Macro+policy-reference повторяют одну BIS запись: ссылки fact-4d3b385e73374571fe5d388a иfact-088be40322f45c29405ba76e не являются независимыми подтверждениями. |

Italian Industrial Production1.2%m/m также есть в EUR/USD general citations(fact-085473eaca514de011ff3407), но reporting period/comparison unverified; в направленное обоснование не превращён. News.factIds пусты у обеих карточек; проверенный directional news catalyst не предъявлен.

## Дополнительные переданные факты, не разобранные в явном обосновании

Все три **Eurex discount-curve derived forwards**, valuation10Nov, окно0.5–0.75year/simple percent p.a./ACT365F; metadata/расчёт из сохранённых curve evidence, не новый live observation:

| Currency/benchmark | Forward% | Same-window change vs2Nov,bp | Fact ID |
|---|---:|---:|---|
| USD/Fed Funds |4.670904|+17.774683|fact-00182da3bec6981ef4d46f67|
| EUR/ESTR |3.018870|−0.301236|fact-a6a617867f70145321d48536|
| JPY/TONAR |1.711665|−6.702770|fact-a4caaca2de5fa5d17a759bb0|

Из них арифметически: USD−EUR spread1.6520pp и расширениеsame-window spread **+18.0759bp**; USD−JPY2.9592pp и расширение **+24.4775bp** (5retained curve observations,2→10Nov,8calendar days). Это потенциально USD-positive relative-rate context, **моя интерпретация**, а не доказанная причина валютного движения/новый catalyst/ожидаемая FX-доходность. OIS включает premia, окно6–9месяцев не равно5-дневному horizon. Уровни/изменения одного процентного канала не следует считать несколькими независимыми драйверами. Обзор не процитировал/не разобрал эти forwards; наличие в context не доказывает внутреннее использование моделью.

Также переданы Q3US real GDP≈0.8394%q/q (преобразовано из3.4%SAAR) и EA21GDP0.4%q/q; US unemployment4.1%October. Это сохранённый сравнительный growth context без latest-release verification/consensus surprises; обзор не сопоставил его. Японский GDP относится кQ2 — нельзя выдавать сравнение с USQ3 за одинаковые периоды. Не восполняем отсутствующие market expectations, CB reaction functions или post-release FX response.

## Вывод о направленности

Сам оригинал прямо пишет supported mainly by closed H4/D1. D1 независим по расчёту/таймфрейму, но это тот же price/SMA channel, не независимое экономическое подтверждение. Contract допускает limited price-based hypotheses при optional macro/news gaps; он не обязывает выбрать направление и не устанавливает здесь новый порог «ровно2подтверждения».

Поэтому направление — объяснимая **ценовая интерпретация**, но качество отбора как комплексного research не доказано. Порог перевода watch-without-direction→candidate не объяснён: EUR/JPY тоже имеет aligned H4/D1, но оставлен без направления из-за отсутствия отличающего macro/news context; у выбранных карточек similar gaps не объяснены как достаточные. Для строгого multi-factor прочтения разумнее watch-without-direction либо чётко ограниченная техническая гипотеза, без заявления о независимой поддержке. Оба выбранных направления означают ставку на общий USD-factor, не два независимых сюжета.

**Подтверждённая factual inconsistency:** gaps обеих выбранных карточек говорят no nearest-high reference, но packet.coverage иactual wire содержат fact-a48806171569f6938d4fc80d — USD PPI m/m13Nov13:30UTC/source-listed, timing unverified; рядомcorePPI. Это event risk, не аргумент направления. Исходный output не исправлялся задним числом.

Эта узкая проверка не является полным A5/аудитом всех source adapters, отчётом о прибыльности или выполненным paid follow-up. Одна последующая дискуссия/вопрос модели этой проверкой не потреблялась.
