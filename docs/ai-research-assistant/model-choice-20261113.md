# Daily AI: выбор более сильной модели — предложение

13 ноября 2026. Владелец сообщил готовность платить больше~$0.01заобзор и спросил об улучшении качества. **Конкретная новая модель/бюджет/платный эксперимент ещё не утверждены.** Приложение и конфигурация не менялись, model/provider-вызовов нет.

## Основание и рекомендация

Текущий Dailyrequest действительно использует `gpt-6-luna`, reasoninglow, Standard/default,18000output. Для анализа17инструментов с current/prior, несколькимиTF, opposingzones и макро это сложнее узкого извлечения данных. Предлагаемый основной вариант — **GPT-6.1 Sol / medium / Standard**, один общий запрос. Болеедорогой ориентир максимальногокачества — Astra/medium. Это ожидаемое улучшение согласованности/рассуждений, **не проверенное преимущество на наших данных** и не гарантия более удачныхрыночныхгипотез.

По официальной [model selection](https://developers.openai.com/api/docs/guides/model-selection), Luna lowориентирована на scopedproblem-solving/extraction, Solmedium—сложнуюработу, Astra—наиболее мощный вариант. Рекомендуется сравнивать на одинаковых входах с заранее определёнными критериями. Для нашей проверки полезность — точнаязона/ожидание/отмена/состояние, отсутствие противоречивыхTF/дат и meaningfulchange; не более уверенный стиль.

## Стоимость по фактическому утреннему объёму

Runa1c720:74312input/9247output, cached0,cache_write_tokens74309, reasoning117внутриoutput. Текущий локальный ledger пишет$0.012055. Оценка на **тех же token counts**, не предсказание новогоoutput:

| Модель | Standard input/output за1M | Безcachediscount/writepremium | При1.25×writeдляreported74309inputtokens |
|---|---|---|---|
|GPT-6 Luna|$0.10/$0.50|$0.012055|$0.013912|
|GPT-6.1 Sol|$2/$10|$0.241094|$0.278249|
|GPT-6 Astra|$10/$50|$1.205470|$1.391242|

Источники с текущимиrates/writepricing: [Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol), [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), [Astra](https://developers.openai.com/api/docs/models/gpt-6-astra), [pricing](https://developers.openai.com/api/docs/pricing). Mediumreasoningможетизменитьдлинуответа/latency, реальнуюстоимостьустанавливаетusage/providerbilling. Конкретнаяaccountavailabilityнепроверялась. ЦеныStandard/shortcontext, безregionalpremium/toolcharges.

## Ограничения и будущий переход

Лучше модель — не замена конкретному scenario contract. Сначала зафиксировать короткий формат primaryscenario: основание/зона/ожидание/отмена/текущеесостояние. Один Solmediumнаfrozenутреннемinput может сравнить новуюконфигурацию с сохранённымLunalow безproviderRefresh; это платныйmodelcall, **сейчас не запускался и не разрешён лишь готовностьюплатитьбольше**. Неизменныйinput/promptнужендляосмысленногосравнения; изменениеодновременноформатаиmodelнеприписыватьоднойлишьmodel.

Адресно обнаружено в текущемкоде для учёта будущимbuilderзаданием: `pilotCall`не только отправляетrequest, но и принимаетreturnedmodelпоLuna-onlyregex, резервирует/считаетactualпоLuna-onlyrates(.1/.5microusd/token) и имеет90sresponse timeout. В sharedconfigdailyUsd/runUsdпо$0.25. Поэтому **замена одной modelстроки опасна**: возможен paidresponse с отказомпослеполучения/неверныйучёт/блокировкабюджетом. Нужен согласованный узкий переход request+responseallowlist/model-awarecost/reserve/cacheaccounting+согласованнаяобщаяbudgetpolicy; проверитьtimeout/compatibilitybeforetest. Это не новый capнаготовыйответ и не разрешение увеличиватьbudgetсамостоятельно. Не переоцениватьстарыйledgerзаднимчислом; расхождениеwriteestimateбиллингавынестиотдельно при необходимости.

Новаяоркестрация, несколькоагентов, дополнительныйверификатор,сменаисточниковилиплатныйA/Bbatch не требуются. В этомturnтолькоофициальныеpublicdocs,read-onlysourcechecksиарифметика; migration/productiontests/applicationне выполнялись.
