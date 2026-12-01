# Daily AI: исходы Luna и Sol

## Дополнение: 3/5 календарных дней и сохранённые сценарии Sol

**24 ноября2026; новый read-only срез12:09:14.750873UTC /13:09 Warsaw.** Это ровно две запрошенные проверки. Прежние20 Luna, их P0 и12 групп зафиксированы; результаты по торговым сессиям сохранены в отдельной исходной части ниже. Новых графиков, baseline или внешних запросов нет.

### 1. Luna: сохраняется ли результат на обещанном горизонте?

**Частично:** через3 календарных дня направление совпало в20/20 строках и12/12 первых наблюдениях групп; через5 —19/20 и11/12. Одна ошибка пятидневного направления —EUR/CHF#16 (−0.041% от прежнегоP0). Это слабее прежних20/20 на close пяти торговых сессий; отдельные окна нельзя смешивать.

| Выборка | Calendar days | Направление совпало | Отмена до границы | Missing | Pending |
|---|---:|---:|---:|---:|---:|
|Все20 строк|3|20/20|1/20|0|0|
|Все20 строк|5|19/20|1/20|0|0|
|Первые12 групп|3|12/12|1/12|0|0|
|Первые12 групп|5|11/12|1/12|0|0|

Границы —строго publication+72/120ч, **P0 не изменён**. Фактические endpoints Luna: для#1 —16Nov08:00UTC и18Nov08:00UTC; для#2–20 —16Nov12:00UTC и18Nov12:00UTC. Это09:00/13:00 Warsaw соответственно. Использован close последней допустимой полной H4, без интерполяции. Все точные publication/boundary/endpoint/bar IDs в приложении.

**Исправление прежнего отчёта:** EUR/CHF отменился **14Nov00:00UTC /01:00 Warsaw**, когда H4 13Nov20:00→14Nov00:00 закрылась на0.92460 ниже frozen0.92511. Я ошибочно применил weekday-фильтр синтетической D1 research-сессии к native H4 и пропустил этот пятничный бар; прежняя дата16Nov05:00 и post-reference−1.4пипса неверны. Следующая после ретеста H4 уже отменяющая: до неё нет отдельного полного post-contact бара, поэтому его MFE/MAE здесь **неоценимы, а не равны нулю**. В обоих календарных окнах отмена1/20, либо1/12 групп. Само направление может совпасть после отмены — это не успех исходного сценария.

Evidence исправления: bar `44b58518-5c4a-42b7-8494-de7fe6ef0841`, input `b4b0dd1a-c9c9-4b4b-86df-aacf04aeb935`, identity binding=true; acquired15Nov12:32UTC, то есть это ретроспективная дата закрытия, не доказательство оперативного уведомления владельца14ноября. Исходные packets/архив и старые расчётные файлы не исправлялись. [Отчёт до дополнения](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/report-before.md) сохранён побайтно; старый график#16 ниже помечен как устаревший по cancellation. Торговые session-based returns1/3/5 не изменились.

### 2. Sol: направление и зона с наблюдаемым контактом

По сохранённому `invocation-started.body.model` найдено **143 пригодных опубликованных сценария `gpt-6.1-sol` из9 обзоров13–24ноября**. По прежнему правилу группировки:99 первых наблюдений групп и44 продолжения. Группировка выполнена до maturity/coverage-фильтра: первые missing/pending не заменены более удачными продолжениями. Имеются4 prompt hashes; они сохранены в исходной таблице каждого случая. Это оценка Sol в сохранённых версиях, не только последнего prompt.

**Основной ответ:** среди первых наблюдений направление совпало в58/71 (81.7%) через3 дня и55/67 (82.1%) через5. Однозначный контакт зоны до отмены —47/71 (66.2%) и45/67 (67.2%). Одновременно правильное направление и контакт —37/71 (52.1%) и38/67 (56.7%). Это контакт диапазона, не исполненная сделка.

| Выборка / окно | Всего / проверено | Направление+ | Контакт до отмены; из них отдельный ретест | Направление+ И контакт | Отмена | Pending / missing |
|---|---:|---:|---:|---:|---:|---:|
|**Первые группы** /3д|99 /71|58/71|47/71; ретест 26/71|37/71|24/71|27 /1|
|**Первые группы** /5д|99 /67|55/67|45/67; ретест 26/67|38/67|25/67|27 /5|
|Продолжения /3д|44 /36|33/36|27/36; ретест 17/36|24/36|2/36|4 /4|
|Продолжения /5д|44 /34|30/34|26/34; ретест 18/34|22/34|3/34|4 /6|

Знаменатель —только вызревшие окна с полным требуемым H4-покрытием и P0/endpoint. Всего maturity достигли112 строк;31 из обзоров23/24ноября pending на обоих горизонтах (27 первых,4 продолжения). Из зрелых окон неполны5 на3днях и11 на5днях; это BTC/ETH gaps19Nov08:00/12:00UTC, включая отсутствующий ожидаемый P0 отдельных строк. Они показаны как missing, без переноса начальной/конечной цены. В продолжениях отдельно есть один flat пятидневный исход, не записанный в совпадение.

**Неоднозначность:** в6 первых гипотезах (`S044,S066,S078,S102,S105,S108`) контакт/ретест и отмена попали в одну H4. Порядок внутри свечи неизвестен; в однозначный контакт **до** отмены и совместный числитель они не включены. Отмена по закрытию при этом наблюдаема и учтена. Касания после известной отмены также не повышают контактный результат.

Для reaction reference=close контактной H4; для break-retest —close отдельного retest после закрытого break. MFE/MAE —со следующей полной H4 до границы окна, с исключением cancel-свечи и всего позднего. Для первых групп имеются47 post-contact расчётов на3днях и45 на5; для продолжений26 и25. Для каждого —точный reference, safe end, MFE/MAE впипсах либоUSD и процентах, барные IDs в [calculations.csv](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/calculations.csv) и [sol-calendar.json](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/sol-calendar.json). Они не свёрнуты в торговый win rate/средний R. Словесное/H1-подтверждение по-прежнему неоценимо.

### Правила дополнения и приложение

- Calendar days —72/120ч от фактической сохранённой публикации; endpoint последней ожидаемой полной native H4≤границы. Нет интерполяции или подстановки более ранней свечи при missing. На выходных endpoint может заметно отставать: например, для части Sol окно заканчивается21/22ноября, последняя полная FX H4 —21Nov00:00UTC. Все фактические endpoints и lagHours сохранены.
- Native H4 calendar и синтетические D1 research days различаются. В календарной проверке допустим архивный Friday20→Saturday00 с подтверждённым завершением; для D1-cancellation по-прежнему используется полный прежний research-day. Это уточнение записано **до новых расчётов** в [protocol.md](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/protocol.md); [protocol-at-export](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/protocol-at-export.md) тоже сохранён. Геометрия событий, grouping и post-contact reference не менялись.
- P0 Luna сохранён побайтно по значениям/ID; P0 Sol —по прежнему правилу первого полного post-publication H4 open. Это не tick публикации: для FX/metal в пятничном вечернем Sol первая допустимая свеча только в воскресенье20UTC; crypto остаётся24/7. Слепые начальные/конечные неполные H4 не участвуют; отсутствие касания в них не доказано.
- Формат всех Sol `daily-ai-bilingual-v2`; сохранённый zone-version `daily-ai-zones-v1`, что само по себе не доказывает идентичность всех правил между датами. Prompt hash, request packet ID/hash, model, terminal/root/zone IDs, highlights и previousRun есть для каждой строки. Первое Sol-наблюдение может продолжать более раннюю Luna-гипотезу:99 групп —не99 независимых испытаний.
- [luna-calendar.json](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/luna-calendar.json) и [sol-calendar.json](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/sol-calendar.json) —полные frozen cases/расчёты; [calculations.csv](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/calculations.csv) —326 окон20×2+143×2, включая pending/missing; [summary.json](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/summary.json), [exclusions.json](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/exclusions.json), [inputs.json](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/inputs.json) —read-only receipt, исходные request/terminal JSON и1028 уже сохранённых candle revisions. Вся прежняя выборка/архив/графики сохранены отдельно.
- [calendar.py](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/calendar.py) и [verify.py](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/verify.py) воспроизводят расчёт офлайн; [manifest.json](../../reports/daily-scenario-outcome-pilot/2026-11-24-calendar-addendum/manifest.json) фиксирует hashes. Проверка **8033PASS**: независимые native-calendar endpoints и Decimal-направление/MFE/MAE, исходныеP0/model/forecast, pending/missing/ambiguity/cancellation guards и сохранность старых артефактов. Общий suite/build не запускались.

Только сохранённые данные и явная `REPEATABLE READ READ ONLY`; новых AI/provider/свечей/Refresh/app/prompt/runtime/deployment/изменяющих Git-действий нет. Совпадение направления, контакт и отмена здесь —фактические ценовые диагностики. Качество исполнения, прибыльность и устойчивость в других рыночных эпизодах этими двумя проверками не установлены.


---

## Исходный пилот: результаты по торговым сессиям сохранены отдельно

Таблицы направлений1/3/5сессий ниже не менялись. Сведения о native-H4 отмене#16 исправлены; побайтный первоначальный отчёт сохранён в приложении дополнения.

24 ноября2026 · срез БД **11:43:43.353136 UTC /12:43 Warsaw**. Только архив, без Refresh, AI/provider-вызовов и загрузки свечей.

**Проверены20 первых пригодных сценариев:12 групп гипотез,8 продолжений,3 обзора одного дня —13 ноября.** Модель всех случаев — **`gpt-6-luna`**, формат `daily-ai-bilingual-v1`, зоны `daily-ai-zones-v1`. Это разбор раннего агента, **не оценка нынешнего `gpt-6.1-sol` и более позднего prompt/zone/Fib/FVG-контракта**.

## Что показала выборка

- Направление по цене закрытия совпало в18/20 строк на первой сессии,20/20 на третьей и пятой. Это **не win rate сделок**: восемь строк повторяют гипотезы, FX связаны общими валютами, а горизонт перекрывается почти полностью.
- В доступных полных свечах цена коснулась frozen-зоны в5/20 строках:3 reaction и2 break-retest. В11 случаях уже сохранённый пробой не получил последующего ретеста. В4 строках контакта не видно; слепые участки вокруг публикации не позволяют утверждать абсолютное «цена вообще не была в зоне».
- После календарного уточнения полные post-contact наблюдения до отмены имеются в4 случаях:3 конечных изменения положительные,1 отрицательное. У#16 следующая свеча уже отменяющая; прежний пятый расчёт отозван. Это **не подтверждённые входы**.
- **EUR/CHF (#16), исправлено дополнением:** отмена14Nov01:00 Warsaw. Пятисессионное направление позже положительное, но отдельного полного post-retest бара до cancel-свечи нет; прежний результат−1.4пипса не использовать.
- В проверяемых срезах нет пропущенных ожидаемых H4, неразрешимых источников или неоднозначного same-H4 сочетания contact/cancel. Это не устраняет неизвестное внутри свечей и не доказывает полноту tick/H1-истории.

## Метод и пределы измерения

[Единый протокол v1.1](../../reports/daily-scenario-outcome-pilot/2026-11-24/protocol.md) сохранён до первого расчёта. Первоначальныйv1 и hash тоже сохранены. До просмотра движений уточнена только единица первой доступности: root+instrument, чтобы восстановленная карточка из partial-обзора могла войти с фактического времени восстановления. Уже пригодная опубликованная версия поздней не заменяется. Изменений метода под исходы нет.

1. Первая цена направления **P0 — open первой ожидаемой полной H4, строго после публикации**. Свеча, пересекающая публикацию, не используется своими экстремумами. Для#1 задержка около17мин; для#2–10 —3ч47мин; для#11–20 —21мин. Пропущенную ожидаемую свечу не заменяем более поздней.
2. FX: существующая research-сессия07:00 Sydney, Mon–Fri labels,6 native H4; это не broker/New York close. Crypto: UTC-дни24/7. D1 реконструируется из шести полных архивных H4, не из устаревшего provider D1. **D1/D3/D5 ниже — close первой/третьей/пятой сессии, считая сессию P0 первой**. Первая сессия может закончиться через4ч, а не через24ч. В JSON/CSV сохранены точные endpoints, а не условные «сутки».
3. «+» — движение в направлении прогноза: для Short падение цены положительно. FX единица — классический pip:0.0001, для JPY-quote0.01; это не пятая/третья цифра MT5 point. Crypto — USD изменения цены, не FX-пипсы. Процент направления считается отP0.
4. MFE/MAE направления — наибольшее благоприятное/неблагоприятное отклонение среди полных post-P0 свечей. В сводной таблице максимум за5 сессий; за1/3/5 отдельно всё есть в JSON/CSV.
5. Исходный prompt обещал3–5 **calendar days**. Поэтому наблюдение сценария ограничено publication+5×24ч; оно отдельно от пяти FX-сессий направления. В таблицах ниже направления могут продолжаться дольше исходного сценарного окна.
6. Контакт = пересечение OHLC с исходным диапазоном; retest — отдельная более поздняя H4 после подтверждённого break. Все13 break-retest в выборке уже имели saved flipped-role break до публикации; нового пробоя задним числом не искали.
7. H1/словесное подтверждение не проверяется по H4. Для post-zone диагностики reference — **close контактной/ретестовой свечи**; её экстремумы не используются. Движение считается со следующей полной H4. Cancel — исходное машинное закрытие за границей основного scenario; более широкий reconsider не превращается во второе правило отмены; сама cancel-свеча и все последующие исключены из scenario MFE/MAE. Точный tick касания неизвестен: приводится интервал свечи, событие закрытия датируется её end.
8. В начале остаётся слепой участок publication→P0, в конце — неполная H4 до calendar cutoff. Поэтому «полное покрытие» означает полное покрытие **определённых полных свечей**, а не непрерывную tick-проверку всей календарной полосы. Отсутствие касания внутри исключённых участков не доказано.

Рабочая БД читалась исключительно через `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY`; приложен receipt `transaction_read_only=on`. Изменяющий код приложения/Refresh/services не импортировался. Все1412 выгруженных revisions прошли identity/closed-at-acquisition проверку; conflicting closed vintages0. Для outcome разрешено позднее получение исторических баров: это ретроспективное наблюдение, не доказательство оперативной доступности котировок в тот день. Все20 исходных условий отмены —H4; отдельных D1-cancellation случаев в этой выборке нет.

## Какие версии попали

| Строки | Root run | Первая доступность Warsaw | Версия / prompt hash | Примечание |
|---|---|---|---|---|
|1|`7dbd756e…`|13.11 12:42:36|bilingual-v1 / `d39a223c…`|GBP/USD восстановлен; исходный partial13.11 12:04 не содержал пригодного сценария. Не backdate|
|2–10|`31542ff6…`|13.11 13:12:50|bilingual-v1 / `26a0762c…`|Первая пригодная версия; восстановление18:22 не подменяет её|
|11–20|`2da4499e…`|13.11 16:38:52|bilingual-v1 / `26a0762c…`|Из13 пригодных карточек взяты первые10 по instrumentId; восстановление18:52 не подменяет исходник|

Время — не раньше max(DB terminal.created_at,finishedAt,revalidation.at), microseconds сохранены. Это консервативная граница сохранённой доступности, не доказательство, что владелец открыл карточку именно в эту секунду. Model и prompt взяты из сохранённого запроса, не из текущих настроек. Полные IDs/hashes/история версий — [cases.json](../../reports/daily-scenario-outcome-pilot/2026-11-24/cases.json) и [run-versions.json](../../reports/daily-scenario-outcome-pilot/2026-11-24/run-versions.json).

## Highlights и остальные

Средние — описательные значения по строкам, без статистического вывода. Группы могут встречаться и с точкой, и без неё: GBP/USD и EUR/USD поменяли этот признак. Численности групп в колонках нельзя складывать как независимые выборки.

| Актив / точка | Строки | Группы | Δ первой сессии | Δ третьей | Δ пятой | Контакт зоны | Отмена |
|---|---:|---:|---:|---:|---:|---:|---:|
|CRYPTO / ●|0|0|— (n=0)|— (n=0)|— (n=0)|—|—|
|CRYPTO / без точки|4|2|+0.555% (n=4)|+5.148% (n=4)|+5.712% (n=4)|0/4|0/4|
|FX / ●|6|4|+0.069% (n=6)|+0.371% (n=6)|+1.077% (n=6)|2/6|0/6|
|FX / без точки|10|8|+0.052% (n=10)|+0.367% (n=10)|+0.866% (n=10)|3/10|1/10|


Проверка на повторы: если оставить только первую строку каждой группы, остаётся12 гипотез —10FX и2crypto. Средняя Δ5 у первых FX с точкой **+0.969% (n=4)**, без точки **+0.829% (n=6)**; crypto без точки **+5.712% (n=2)**. Это тот же один рыночный эпизод. Разницу нельзя считать доказательством пользы highlights; в crypto вообще нет отмеченной группы для сравнения.

## Направление после публикации

Все времена в отчёте Warsaw, на графиках UTC. G — группа; «↪» — продолжение. MFE/MAE приведены положительной величиной в пипсах для FX, USD для crypto, а не как заработок/убыток.

|#|Инструмент / направление / точка|Группа|P0|Δ1 %|Δ3 %|Δ5 %|MFE5: ед. / %|MAE5: ед. / %|
|---|---|---|---:|---:|---:|---:|---:|---:|
|1|GBP-USD / Short / ●|G01|1.32345|+0.172%|+0.143%|+1.011%|140.4 / 1.061%|16.9 / 0.128%|
|2|AUD-JPY / Short / —|G02|108.357|+0.096%|+0.980%|+1.754%|210.3 / 1.941%|25.8 / 0.239%|
|3|AUD-USD / Short / ●|G03|0.67779|+0.035%|+0.652%|+1.683%|120.9 / 1.784%|13.9 / 0.205%|
|4|BTC-USD / Short / —|G04|68899.6|+0.850%|+5.150%|+5.736%|6893.6 / 10.005%|234.4 / 0.340%|
|5|ETH-USD / Short / —|G05|1934.92|+0.260%|+5.146%|+5.687%|223.8 / 11.568%|21.6 / 1.115%|
|6|EUR-JPY / Short / —|G06|176.277|+0.081%|+0.479%|+0.548%|183.0 / 1.038%|38.4 / 0.218%|
|7|EUR-USD / Short / ●|G07|1.10266|+0.017%|+0.156%|+0.477%|72.9 / 0.661%|10.0 / 0.091%|
|8|GBP-USD / Short / —|G01 ↪|1.32205|+0.067%|+0.037%|+0.906%|126.4 / 0.956%|7.8 / 0.059%|
|9|NZD-USD / Short / ●|G09|0.55296|+0.087%|+0.588%|+0.703%|48.2 / 0.872%|16.3 / 0.295%|
|10|USD-PLN / Long / —|G10|3.99666|-0.058%|+0.041%|+1.220%|508.8 / 1.273%|48.7 / 0.122%|
|11|AUD-JPY / Short / —|G02 ↪|108.357|+0.096%|+0.980%|+1.754%|210.3 / 1.941%|25.8 / 0.239%|
|12|AUD-NZD / Short / —|G12|1.22575|-0.047%|+0.069%|+0.987%|143.3 / 1.169%|31.8 / 0.259%|
|13|AUD-USD / Short / ●|G03 ↪|0.67779|+0.035%|+0.652%|+1.683%|120.9 / 1.784%|13.9 / 0.205%|
|14|BTC-USD / Short / —|G04 ↪|68899.6|+0.850%|+5.150%|+5.736%|6893.6 / 10.005%|234.4 / 0.340%|
|15|ETH-USD / Short / —|G05 ↪|1934.92|+0.260%|+5.146%|+5.687%|223.8 / 11.568%|21.6 / 1.115%|
|16|EUR-CHF / Long / —|G16|0.92423|+0.123%|+0.013%|+0.232%|32.9 / 0.356%|28.3 / 0.306%|
|17|EUR-JPY / Short / —|G06 ↪|176.277|+0.081%|+0.479%|+0.548%|183.0 / 1.038%|38.4 / 0.218%|
|18|EUR-NZD / Long / —|G18|1.99409|+0.067%|+0.432%|+0.232%|120.7 / 0.605%|72.2 / 0.362%|
|19|EUR-USD / Short / —|G07 ↪|1.10266|+0.017%|+0.156%|+0.477%|72.9 / 0.661%|10.0 / 0.091%|
|20|GBP-USD / Short / ●|G01 ↪|1.32205|+0.067%|+0.037%|+0.906%|126.4 / 0.956%|7.8 / 0.059%|


**Пример различия окна:**#1 GBP/USD мог быть учтён с12:00UTC, а#8/#20 — только с16:00UTC. Контакт12:00–16:00UTC виден для#1. Для опубликованных внутри этой свечи обзоров нельзя приписать тот же контакт времени после их публикации. Поэтому одинаковая frozen-зона даёт разные наблюдаемые статусы; правила не заменены в пользу результата.

## Движение после зоны — отдельная диагностика

Reference — close уже закончившейся контактной/ретестовой H4. Величины от этого reference; при отмене конец ограничен последней полной свечой **перед cancel-свечой**. Это не вход по цене зоны.

|#|Инструмент|Reference / время Warsaw|Конец допустимого наблюдения|Изменение: ед. / %|MFE: ед. / %|MAE: ед. / %|Отмена|
|---|---|---|---|---|---|---|---|
|1|GBP-USD|1.32198 / 13.11 17:00|18.11 09:00|+46.5 пипса / +0.352%|+50.1 пипса / +0.379%|+8.5 пипса / +0.064%|—|
|9|NZD-USD|0.55271 / 16.11 01:00|18.11 13:00|+32.3 пипса / +0.584%|+45.7 пипса / +0.827%|+1.2 пипса / +0.022%|—|
|12|AUD-NZD|1.22647 / 16.11 01:00|18.11 13:00|+21.2 пипса / +0.173%|+38.3 пипса / +0.312%|+24.6 пипса / +0.201%|—|
|16|EUR-CHF|0.92537 / 13.11 21:00|Нет отдельной полной свечи до cancel|неоценимо|неоценимо|неоценимо|14.11 01:00|
|18|EUR-NZD|1.99543 / 13.11 21:00|18.11 13:00|-4.9 пипса / -0.025%|+107.3 пипса / +0.538%|+66.2 пипса / +0.332%|—|


У EUR/CHF следующая после reference H4 уже отменяющая; она полностью исключена, поэтому отдельного post-event MFE/MAE нет. Первоначальная дата и−1.4пипса исправлены календарным дополнением. На#18 EUR/NZD конечное изменение от reference отрицательное, несмотря на благоприятный максимум.

## Все случаи с исходным текстом и frozen-графиками

На каждом графике жёлтый диапазон — исходная зона; синий — публикация, оранжевый —P0, фиолетовый —close контактной/ретестовой свечи, красный —отмена. Grey исключён из scenario gains. После вертикали «5 calendar days» показан только direction-only контекст. Пробел выходных не дорисовывает движение; свеча пересекающая публикацию серая. [Все20 графиков одной галереей](../../reports/daily-scenario-outcome-pilot/2026-11-24/gallery.html).


### #01 · GBP/USD · 13.11 12:42 · ●

**Исходный тезис EN:** Worth attention now: the fresh H4 and unchanged D1 closes remain below their averages, while both structures are down. Shared USD exposure is a common driver across several pairs, not independent confirmation.

**Сценарий:** Short; реакция; frozen sr-resistance H4 [1.32357; 1.32455]. Отмена: закрытие H4 выше 1.32455. Disposition: `interesting`. G01; saved change=maintained.

**Исходное условие/пояснение:** Conditional local rejection at the nearby H4 resistance after interaction; H1 confirmation is for the owner. No new break or retest is inferred from the current close.

**События:** контакт 13.11 13:00–13.11 17:00; break —; retest не наблюдалось; отмена —.

**Направление отP0 1.32345 (13.11 13:00):** 1 сессия: +22.8 пипса / +0.172%; 3 сессия: +18.9 пипса / +0.143%; 5 сессия: +133.8 пипса / +1.011%. MFE5 +140.4 пипса / +1.061%; MAE5 +16.9 пипса / +0.128%.

**После зоны от close 1.32198:** Δ +46.5 пипса / +0.352%; MFE +50.1 пипса / +0.379%; MAE +8.5 пипса / +0.064%; до 18.11 09:00. Экстремумы touch/retest и cancel-свечи исключены.

**Итог/ограничение:** Контакт наблюдался; H1-подтверждение неоценимо. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 0.29ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `7dbd756e-f9cf-4327-8d64-50a31c528571`; terminal `f41a5e7b-7f3a-4548-ace2-ee3af6a10514`; zone `zone-1e0989df2df430f433633cde`; fact `fact-25d360ec4b1c3a308e5219e8`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #01 gbp-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/01-gbp-usd.png)



### #02 · AUD/JPY · 13.11 13:12 · без точки

**Исходный тезис EN:** Price is below SMA20 on H4 and D1, and D1 structure is down. The H4 area is marked broken-awaiting-retest, but nearby D1 support limits the downside scenario.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [108.674; 108.826]. Отмена: закрытие H4 выше 108.826 после пробоя. Disposition: `watch`. G02; saved change=maintained.

**Исходное условие/пояснение:** The H4 area is saved as broken-awaiting-retest in resistance role; D1 support nearby limits downside.

**События:** контакт не наблюдалось; break 13.11 09:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 108.357 (13.11 17:00):** 1 сессия: +10.4 пипса / +0.096%; 3 сессия: +106.2 пипса / +0.980%; 5 сессия: +190.1 пипса / +1.754%. MFE5 +210.3 пипса / +1.941%; MAE5 +25.8 пипса / +0.239%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-7ea7372daf28ac95df194dd9`; fact `fact-a0524a273401f11b59f5816f`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #02 aud-jpy](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/02-aud-jpy.png)



### #03 · AUD/USD · 13.11 13:12 · ●

**Исходный тезис EN:** Price is below SMA20 on H4 and D1; the saved H4 zone is marked broken and retested, providing a conditional continuation scenario. Higher AUD policy rate is countervailing, so price leads the direction.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [0.67985; 0.68104]. Отмена: закрытие H4 выше 0.68104 после пробоя. Disposition: `interesting`. G03; saved change=maintained.

**Исходное условие/пояснение:** The supplied zone has a saved broken-and-retested role flip; that state is the conditional setup, not a fresh entry signal.

**События:** контакт не наблюдалось; break 13.11 09:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 0.67779 (13.11 17:00):** 1 сессия: +2.4 пипса / +0.035%; 3 сессия: +44.2 пипса / +0.652%; 5 сессия: +114.1 пипса / +1.683%. MFE5 +120.9 пипса / +1.784%; MAE5 +13.9 пипса / +0.205%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-eacfd25bd20903a4475e6609`; fact `fact-e107df21b00b2cbffbf0df8b`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #03 aud-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/03-aud-usd.png)



### #04 · BTC/USD · 13.11 13:12 · без точки

**Исходный тезис EN:** H4 and D1 price are below SMA20, and recent breaks point down, but history is limited and structures are mixed. This is a price-only scenario, not a conclusion about crypto or USD broadly.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [71255; 71710.1]. Отмена: закрытие H4 выше 71710.1 после пробоя. Disposition: `watch`. G04; saved change=maintained.

**Исходное условие/пояснение:** The broken H4 area is a conditional retest reference; its current location is far and history is limited.

**События:** контакт не наблюдалось; break 13.11 05:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 68899.6 (13.11 17:00):** 1 сессия: +585.65 USD / +0.850%; 3 сессия: +3,548.60 USD / +5.150%; 5 сессия: +3,952.30 USD / +5.736%. MFE5 +6,893.65 USD / +10.005%; MAE5 +234.36 USD / +0.340%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 29/29; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-70be0db32df425d2844a8a45`; fact `fact-d2571e72f2e4362e9bd59493`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #04 btc-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/04-btc-usd.png)



### #05 · ETH/USD · 13.11 13:12 · без точки

**Исходный тезис EN:** Price is below SMA20 on H4 and D1, with recent breaks down. However, structures are mixed and history limited; this is a local price hypothesis, not independent confirmation of BTC/USD.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [1983.82; 2009.1]. Отмена: закрытие H4 выше 2009.1 после пробоя. Disposition: `watch`. G05.

**Исходное условие/пояснение:** Wait for a return from below to the broken H4 area; limited history and shared USD exposure constrain the inference.

**События:** контакт не наблюдалось; break 13.11 05:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 1934.92 (13.11 17:00):** 1 сессия: +5.04 USD / +0.260%; 3 сессия: +99.57 USD / +5.146%; 5 сессия: +110.04 USD / +5.687%. MFE5 +223.84 USD / +11.568%; MAE5 +21.58 USD / +1.115%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 29/29; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-d8e6a54869ac9d37bf53f820`; fact `fact-ceee5e8d12455d19e0b41a32`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #05 eth-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/05-eth-usd.png)



### #06 · EUR/JPY · 13.11 13:12 · без точки

**Исходный тезис EN:** Price is below SMA20 on H4 and D1, and the H4 zone is already marked broken and tested as resistance. Comparable forwards nevertheless favor EUR over a longer horizon and do not forecast 3–5 days.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [176.777; 176.906]. Отмена: закрытие H4 выше 176.906 после пробоя. Disposition: `watch`. G06; saved change=maintained.

**Исходное условие/пояснение:** A saved H4 break-and-retest role flip gives a conditional local downside observation; do not infer a five-day rate forecast.

**События:** контакт не наблюдалось; break 12.11 21:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 176.277 (13.11 17:00):** 1 сессия: +14.3 пипса / +0.081%; 3 сессия: +84.5 пипса / +0.479%; 5 сессия: +96.6 пипса / +0.548%. MFE5 +183.0 пипса / +1.038%; MAE5 +38.4 пипса / +0.218%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-733da71feb8c21bfb1678e49`; fact `fact-c4502b0a9ac3ab723fb98edd`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #06 eur-jpy](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/06-eur-jpy.png)



### #07 · EUR/USD · 13.11 13:12 · ●

**Исходный тезис EN:** Price remains below SMA20 on H4 and D1, and nearby H4 resistance frames a conditional downside scenario. This is a new H4 observation with unchanged D1; shared USD exposure is not independent confirmation across pairs.

**Сценарий:** Short; реакция; frozen sr-resistance H4 [1.10624; 1.10732]. Отмена: закрытие H4 выше 1.10732. Disposition: `interesting`. G07; saved change=maintained.

**Исходное условие/пояснение:** Wait for a return to the nearby H4 resistance and a bearish reaction; neither is confirmed. A closed H4 above the zone cancels the plan.

**События:** контакт не наблюдалось; break —; retest не наблюдалось; отмена —.

**Направление отP0 1.10266 (13.11 17:00):** 1 сессия: +1.9 пипса / +0.017%; 3 сессия: +17.2 пипса / +0.156%; 5 сессия: +52.6 пипса / +0.477%. MFE5 +72.9 пипса / +0.661%; MAE5 +10.0 пипса / +0.091%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** В полных наблюдаемых свечах контакта нет. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-c293172aed2db50b55e79ad8`; fact `fact-c0354e18a82b84a2b39cd144`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #07 eur-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/07-eur-usd.png)



### #08 · GBP/USD · 13.11 13:12 · без точки

**Исходный тезис EN:** H4 and D1 closes remain below SMA20, but nearby H4 resistance supplies only a condition to monitor, not a confirmed signal.

**Сценарий:** Short; реакция; frozen sr-resistance H4 [1.32357; 1.32455]. Отмена: закрытие H4 выше 1.32455. Disposition: `watch`. G01, продолжение#1.

**Исходное условие/пояснение:** A nearby H4 resistance provides a conditional rejection setup; no new reaction is recorded.

**События:** контакт не наблюдалось; break —; retest не наблюдалось; отмена —.

**Направление отP0 1.32205 (13.11 17:00):** 1 сессия: +8.8 пипса / +0.067%; 3 сессия: +4.9 пипса / +0.037%; 5 сессия: +119.8 пипса / +0.906%. MFE5 +126.4 пипса / +0.956%; MAE5 +7.8 пипса / +0.059%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** В полных наблюдаемых свечах контакта нет. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-1e0989df2df430f433633cde`; fact `fact-46155eb0dab0b90b105d3aea`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #08 gbp-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/08-gbp-usd.png)



### #09 · NZD/USD · 13.11 13:12 · ●

**Исходный тезис EN:** Price is below SMA20 on H4 and D1, and the saved H4 role flip to resistance gives a testable continuation scenario. NZD forward-rate evidence is unavailable, so this remains a price-based hypothesis.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [0.5538; 0.55413]. Отмена: закрытие H4 выше 0.55413 после пробоя. Disposition: `interesting`. G09.

**Исходное условие/пояснение:** The saved H4 zone has broken-awaiting-retest state; wait for a retest from below. No retest is yet recorded.

**События:** контакт 15.11 21:00–16.11 01:00; break 13.11 13:00 (сохранён до публикации); retest 15.11 21:00–16.11 01:00; отмена —.

**Направление отP0 0.55296 (13.11 17:00):** 1 сессия: +4.8 пипса / +0.087%; 3 сессия: +32.5 пипса / +0.588%; 5 сессия: +38.9 пипса / +0.703%. MFE5 +48.2 пипса / +0.872%; MAE5 +16.3 пипса / +0.295%.

**После зоны от close 0.55271:** Δ +32.3 пипса / +0.584%; MFE +45.7 пипса / +0.827%; MAE +1.2 пипса / +0.022%; до 18.11 13:00. Экстремумы touch/retest и cancel-свечи исключены.

**Итог/ограничение:** Пробой → отдельный ретест наблюдались; H1 неоценим. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-b051e7d39e1a3579f2845868`; fact `fact-a599aee28ff906b372234096`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #09 nzd-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/09-nzd-usd.png)



### #10 · USD/PLN · 13.11 13:12 · без точки

**Исходный тезис EN:** Price is above SMA20 on H4 and D1, and a new H4 upward break gives a local retest scenario. Structures are mixed, so this is not a broad trend claim.

**Сценарий:** Long; пробой → ретест; frozen sr-resistance H4 [3.98485; 3.98873]. Отмена: закрытие H4 ниже 3.98485 после пробоя. Disposition: `watch`. G10.

**Исходное условие/пояснение:** A fresh H4 break is saved; wait for a hold or retest of the broken area. Broader structure remains mixed.

**События:** контакт не наблюдалось; break 13.11 13:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 3.99666 (13.11 17:00):** 1 сессия: -23.0 пипса / -0.058%; 3 сессия: +16.2 пипса / +0.041%; 5 сессия: +487.7 пипса / +1.220%. MFE5 +508.8 пипса / +1.273%; MAE5 +48.7 пипса / +0.122%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 3.79ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `31542ff6-e61b-4feb-9181-21e334911e3f`; terminal `e0171284-c7e7-4e1c-a730-b5ab32b7ba3f`; zone `zone-bbbcf7389bc913604304c160`; fact `fact-e3d4fe9ab06fbc7076c87f44`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #10 usd-pln](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/10-usd-pln.png)



### #11 · AUD/JPY · 13.11 16:38 · без точки

**Исходный тезис EN:** The H4 zone is marked broken-awaiting-retest; wait for a retest from below. D1 support is nearby and AUD policy is above JPY, limiting the price-led downside case.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [108.674; 108.826]. Отмена: закрытие H4 выше 108.826 после пробоя. Disposition: `watch`. G02, продолжение#2.

**Исходное условие/пояснение:** The H4 zone is marked broken-awaiting-retest; wait for a retest from below. D1 support is nearby and AUD policy is above JPY, limiting the price-led downside case.

**События:** контакт не наблюдалось; break 13.11 09:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 108.357 (13.11 17:00):** 1 сессия: +10.4 пипса / +0.096%; 3 сессия: +106.2 пипса / +0.980%; 5 сессия: +190.1 пипса / +1.754%. MFE5 +210.3 пипса / +1.941%; MAE5 +25.8 пипса / +0.239%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-7ea7372daf28ac95df194dd9`; fact `fact-89fca79bf3e27741d99c2d0e`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #11 aud-jpy](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/11-aud-jpy.png)



### #12 · AUD/NZD · 13.11 16:38 · без точки

**Исходный тезис EN:** The close is just below nearby unbroken H4 resistance; wait for a return and rejection. AUD and NZD policy observations are from different dates; no comparable forwards are supplied.

**Сценарий:** Short; реакция; frozen sr-resistance H4 [1.22759; 1.22925]. Отмена: закрытие H4 выше 1.22925. Disposition: `watch`. G12.

**Исходное условие/пояснение:** The close is just below nearby unbroken H4 resistance; wait for a return and rejection. AUD and NZD policy observations are from different dates; no comparable forwards are supplied.

**События:** контакт 15.11 21:00–16.11 01:00; break —; retest не наблюдалось; отмена —.

**Направление отP0 1.22575 (13.11 17:00):** 1 сессия: -5.8 пипса / -0.047%; 3 сессия: +8.5 пипса / +0.069%; 5 сессия: +121.0 пипса / +0.987%. MFE5 +143.3 пипса / +1.169%; MAE5 +31.8 пипса / +0.259%.

**После зоны от close 1.22647:** Δ +21.2 пипса / +0.173%; MFE +38.3 пипса / +0.312%; MAE +24.6 пипса / +0.201%; до 18.11 13:00. Экстремумы touch/retest и cancel-свечи исключены.

**Итог/ограничение:** Контакт наблюдался; H1-подтверждение неоценимо. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-a52d6d9c4c4d70c6ef0e8d7e`; fact `fact-73c9ef3704526f337bfb8cac`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #12 aud-nzd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/12-aud-nzd.png)



### #13 · AUD/USD · 13.11 16:38 · ●

**Исходный тезис EN:** The zone has a saved break and observed retest, so continued rejection is conditional, not an entry signal. AUD's policy observation exceeds USD's, opposing the price-led downside case.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [0.67985; 0.68104]. Отмена: закрытие H4 выше 0.68104 после пробоя. Disposition: `interesting`. G03, продолжение#3; saved change=maintained.

**Исходное условие/пояснение:** The zone has a saved break and observed retest, so a continued rejection is conditional, not a fresh entry signal. AUD's policy observation exceeds USD's, opposing the price-led downside case.

**События:** контакт не наблюдалось; break 13.11 09:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 0.67779 (13.11 17:00):** 1 сессия: +2.4 пипса / +0.035%; 3 сессия: +44.2 пипса / +0.652%; 5 сессия: +114.1 пипса / +1.683%. MFE5 +120.9 пипса / +1.784%; MAE5 +13.9 пипса / +0.205%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-eacfd25bd20903a4475e6609`; fact `fact-b0908ca7fc4c9ab2ffb5f899`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #13 aud-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/13-aud-usd.png)



### #14 · BTC/USD · 13.11 16:38 · без точки

**Исходный тезис EN:** The zone is saved as broken-awaiting-retest; wait for a return from below. H4 and D1 history windows are limited and structures mixed, so this is price-only.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [71255; 71710.1]. Отмена: закрытие H4 выше 71710.1 после пробоя. Disposition: `watch`. G04, продолжение#4.

**Исходное условие/пояснение:** The zone is saved as broken-awaiting-retest; wait for a return from below. Both H4 and D1 history windows are limited and structures mixed, so this is price-only.

**События:** контакт не наблюдалось; break 13.11 05:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 68899.6 (13.11 17:00):** 1 сессия: +585.65 USD / +0.850%; 3 сессия: +3,548.60 USD / +5.150%; 5 сессия: +3,952.30 USD / +5.736%. MFE5 +6,893.65 USD / +10.005%; MAE5 +234.36 USD / +0.340%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 29/29; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-70be0db32df425d2844a8a45`; fact `fact-4fa7c0535f7300c82d713572`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #14 btc-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/14-btc-usd.png)



### #15 · ETH/USD · 13.11 16:38 · без точки

**Исходный тезис EN:** The H4 zone is marked broken-awaiting-retest; wait for a return from below. Limited history and mixed structures make this price-only, not independent confirmation of BTC/USD.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [1983.82; 2009.1]. Отмена: закрытие H4 выше 2009.1 после пробоя. Disposition: `watch`. G05, продолжение#5.

**Исходное условие/пояснение:** The H4 zone is marked broken-awaiting-retest; wait for a return from below. Limited history and mixed structures make this a price-only case, not independent confirmation of BTC/USD.

**События:** контакт не наблюдалось; break 13.11 05:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 1934.92 (13.11 17:00):** 1 сессия: +5.04 USD / +0.260%; 3 сессия: +99.57 USD / +5.146%; 5 сессия: +110.04 USD / +5.687%. MFE5 +223.84 USD / +11.568%; MAE5 +21.58 USD / +1.115%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 29/29; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-d8e6a54869ac9d37bf53f820`; fact `fact-240f7d47a4bd9bcdd2da305b`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #15 eth-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/15-eth-usd.png)



### #16 · EUR/CHF · 13.11 16:38 · без точки

**Исходный тезис EN:** The H4 zone is marked broken-awaiting-retest; wait for a retest from above. Tested D1 resistance is nearby and CHF forward comparison is unavailable.

**Сценарий:** Long; пробой → ретест; frozen sr-resistance H4 [0.92511; 0.92576]. Отмена: закрытие H4 ниже 0.92511 после пробоя. Disposition: `watch`. G16.

**Исходное условие/пояснение:** The H4 zone is marked broken-awaiting-retest; wait for a retest from above. Tested D1 resistance is nearby and CHF forward comparison is unavailable.

**События:** контакт 13.11 17:00–13.11 21:00; break 13.11 13:00 (сохранён до публикации); retest 13.11 17:00–13.11 21:00; отмена 14.11 01:00 (уточнено по native H4).

**Направление отP0 0.92423 (13.11 17:00):** 1 сессия: +11.4 пипса / +0.123%; 3 сессия: +1.2 пипса / +0.013%; 5 сессия: +21.4 пипса / +0.232%. MFE5 +32.9 пипса / +0.356%; MAE5 +28.3 пипса / +0.306%.

**После зоны от close0.92537:** нет отдельной полной свечи до отмены14Nov00UTC; MFE/MAE null. Прежний−1.4пипса исключён как движение после фактической отмены.

**Итог/ограничение:** Пробой → ретест → отмена; H1 неоценим. Native H4 в пятидневном calendar окне:18/18; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-76492b19d4780b0bf74a35d4`; fact `fact-668f8adea54636d7f68b0884`. Bar/input IDs и hashes — в cases/inputs/calculations.

**Сохранённый график#16 содержит прежнюю неверную линию отмены16Nov; использовать исправление14Nov выше. По границам задачи график не перестраивался.**

![Frozen #16 eur-chf](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/16-eur-chf.png)



### #17 · EUR/JPY · 13.11 16:38 · без точки

**Исходный тезис EN:** The H4 zone is marked retest-observed after a saved break; wait for renewed rejection, not a presumed new retest. Comparable 0.5–0.75-year OIS forwards favor EUR, not a 3–5-day forecast.

**Сценарий:** Short; пробой → ретест; frozen sr-support H4 [176.777; 176.906]. Отмена: закрытие H4 выше 176.906 после пробоя. Disposition: `watch`. G06, продолжение#6.

**Исходное условие/пояснение:** The H4 zone is marked retest-observed after a saved break; wait for renewed rejection, not a presumed new retest. Comparable 0.5–0.75-year OIS forwards favor EUR, not a 3–5-day forecast.

**События:** контакт не наблюдалось; break 12.11 21:00 (сохранён до публикации); retest не наблюдалось; отмена —.

**Направление отP0 176.277 (13.11 17:00):** 1 сессия: +14.3 пипса / +0.081%; 3 сессия: +84.5 пипса / +0.479%; 5 сессия: +96.6 пипса / +0.548%. MFE5 +183.0 пипса / +1.038%; MAE5 +38.4 пипса / +0.218%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** Сохранённый пробой был, последующий ретест не наблюдался. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-733da71feb8c21bfb1678e49`; fact `fact-24a20b06a1efc41f0b150653`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #17 eur-jpy](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/17-eur-jpy.png)



### #18 · EUR/NZD · 13.11 16:38 · без точки

**Исходный тезис EN:** Price is above both averages and tested H4 support is nearby, while D1 structure is mixed and D1 resistance overhead. Wait for a support reaction; do not assume it occurred.

**Сценарий:** Long; реакция; frozen bullish-ob H4 [1.99014; 1.99892]. Отмена: закрытие H4 ниже 1.99014. Disposition: `watch`. G18.

**Исходное условие/пояснение:** Price is above both averages and the tested H4 support zone is nearby, while D1 structure is mixed and D1 resistance overhead. Wait for support reaction; do not assume it occurred.

**События:** контакт 13.11 17:00–13.11 21:00; break —; retest не наблюдалось; отмена —.

**Направление отP0 1.99409 (13.11 17:00):** 1 сессия: +13.4 пипса / +0.067%; 3 сессия: +86.2 пипса / +0.432%; 5 сессия: +46.2 пипса / +0.232%. MFE5 +120.7 пипса / +0.605%; MAE5 +72.2 пипса / +0.362%.

**После зоны от close 1.99543:** Δ -4.9 пипса / -0.025%; MFE +107.3 пипса / +0.538%; MAE +66.2 пипса / +0.332%; до 18.11 13:00. Экстремумы touch/retest и cancel-свечи исключены.

**Итог/ограничение:** Контакт наблюдался; H1-подтверждение неоценимо. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-2c1de085ef17332559d82fcd`; fact `fact-0105c0c2d21aa213cd75ed89`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #18 eur-nzd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/18-eur-nzd.png)



### #19 · EUR/USD · 13.11 16:38 · без точки

**Исходный тезис EN:** Price is below nearby unbroken H4 resistance; wait for a return and bearish reaction. Shared USD exposure makes this correlated with other USD pairs.

**Сценарий:** Short; реакция; frozen sr-resistance H4 [1.10624; 1.10732]. Отмена: закрытие H4 выше 1.10732. Disposition: `watch`. G07, продолжение#7.

**Исходное условие/пояснение:** Price is below the unbroken nearby H4 resistance; wait for a return and bearish reaction. Shared USD exposure makes this correlated with other USD pairs.

**События:** контакт не наблюдалось; break —; retest не наблюдалось; отмена —.

**Направление отP0 1.10266 (13.11 17:00):** 1 сессия: +1.9 пипса / +0.017%; 3 сессия: +17.2 пипса / +0.156%; 5 сессия: +52.6 пипса / +0.477%. MFE5 +72.9 пипса / +0.661%; MAE5 +10.0 пипса / +0.091%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** В полных наблюдаемых свечах контакта нет. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-c293172aed2db50b55e79ad8`; fact `fact-ec211b8eb68e9ccb15f8cf3d`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #19 eur-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/19-eur-usd.png)



### #20 · GBP/USD · 13.11 16:38 · ●

**Исходный тезис EN:** The close is below nearby unbroken H4 resistance, with H4 and D1 structures down; wait for a return and rejection. GBP/USD shares USD exposure with other highlighted pairs.

**Сценарий:** Short; реакция; frozen sr-resistance H4 [1.32357; 1.32455]. Отмена: закрытие H4 выше 1.32455. Disposition: `interesting`. G01, продолжение#1; saved change=maintained.

**Исходное условие/пояснение:** The close is below nearby unbroken H4 resistance, with H4 and D1 structures down; wait for return and rejection. GBP/USD shares USD exposure with other highlighted pairs.

**События:** контакт не наблюдалось; break —; retest не наблюдалось; отмена —.

**Направление отP0 1.32205 (13.11 17:00):** 1 сессия: +8.8 пипса / +0.067%; 3 сессия: +4.9 пипса / +0.037%; 5 сессия: +119.8 пипса / +0.906%. MFE5 +126.4 пипса / +0.956%; MAE5 +7.8 пипса / +0.059%.

**После зоны:** не рассчитывается — нет допустимого post-contact/retest reference. Положительное direction-only изменение не заменяет неактивированный сценарий.

**Итог/ограничение:** В полных наблюдаемых свечах контакта нет. Полные ожидаемые H4 в сценарном окне: 17/17; слепой начальный участок 0.35ч, неполная конечная H4 исключена. H1-вход/реакция не доказаны.

IDs: run `2da4499e-77ee-4fe1-9fd4-5fc0f795eb64`; terminal `6b731cd6-56bc-4b2e-9d81-5ecb4e5579fb`; zone `zone-1e0989df2df430f433633cde`; fact `fact-19d6dbbf873f8e6bbe285247`. Bar/input IDs и hashes — в cases/inputs/calculations.

![Frozen #20 gbp-usd](../../reports/daily-scenario-outcome-pilot/2026-11-24/charts/20-gbp-usd.png)



## Исключения, воспроизводимость и проверки

Выборка не расширялась до более удачных/поздних случаев. Сортировка: фактическая сохранённая доступность, затем instrumentId. Недостающие OHLC не были причиной замены случая; в первых20 таких пропусков не оказалось. Если число первых20 исчерпано внутри одного обзора, оставшиеся карточки того же timestamp тоже исключены по cap.

| Причина | Число записей/карточек |
|---|---:|
|Failed terminals без пригодного опубликованного результата|8|
|Недирекционные карточки|97|
|Нет принятого frozen-сценария|154|
|Поздняя версия уже пригодного root+instrument|50|
|Не завершились5 сессий к cutoff|61|
|Пригодны, но позже первых20|85|


Это числа **записей разных версий**, не независимых прогнозов/сделок. Полный [список исключений с IDs и причинами](../../reports/daily-scenario-outcome-pilot/2026-11-24/exclusions.json) сохранён. Старые обзоры11–12 ноября без машинного scenario/range не доразмечались вручную по удачному движению. Поздниеv2/новые модели не добавлялись ради разнообразия.

Артефакты:

- [cases.json](../../reports/daily-scenario-outcome-pilot/2026-11-24/cases.json): исходные карточки/зоны/условия, IDs, model/prompt/version, timestamps, highlights, группы и все расчёты.
- [calculations.csv](../../reports/daily-scenario-outcome-pilot/2026-11-24/calculations.csv):60 строк20×горизонты1/3/5, значения/проценты, coverage и bar IDs; [inputs.json](../../reports/daily-scenario-outcome-pilot/2026-11-24/inputs.json): точные исходные packet JSON texts/hashes, metadata и1412 candle revisions с input IDs.
- [summary.json](../../reports/daily-scenario-outcome-pilot/2026-11-24/summary.json), [bar-audit.json](../../reports/daily-scenario-outcome-pilot/2026-11-24/bar-audit.json), [run-versions.json](../../reports/daily-scenario-outcome-pilot/2026-11-24/run-versions.json), [manifest.json](../../reports/daily-scenario-outcome-pilot/2026-11-24/manifest.json).
- [extract.mjs](../../reports/daily-scenario-outcome-pilot/2026-11-24/extract.mjs) — только явная read-only транзакция; повторная выгрузка требует нового каталога, существующий inputs не перезаписывается. [analyze.py](../../reports/daily-scenario-outcome-pilot/2026-11-24/analyze.py), [render.py](../../reports/daily-scenario-outcome-pilot/2026-11-24/render.py), [verify.py](../../reports/daily-scenario-outcome-pilot/2026-11-24/verify.py) — локальный replay без БД/сети. [report.py](../../reports/daily-scenario-outcome-pilot/2026-11-24/report.py) формирует этот отчёт из frozen outputs.

Offline replay:

```sh
python3 reports/daily-scenario-outcome-pilot/2026-11-24/analyze.py
python3 reports/daily-scenario-outcome-pilot/2026-11-24/verify.py
```

Историческая проверка старого скрипта (не обнаружила ошибочный Friday-фильтр отмены#16; она исправлена дополнением выше) дала [PASS:2278 адресных проверок](../../reports/daily-scenario-outcome-pilot/2026-11-24/verification.json): hashes исходных packets, temporal guards/календари, независимый Decimal-пересчёт60 directional rows, исключение event/cancel свечей, frozen scenarios/highlights и один график на случай. Это не проверка вторым поставщиком данных и не торговый backtest. Графики#1/#4/#16 визуально просмотрены, все20 PNG сформированы из тех же исходников.

**Чего пока заключить нельзя:** прибыльность/edge, win rate/R, исполнимость H1, качество нынешнего Sol/prompt, превосходство highlights, устойчивость по разным датам/рыночным режимам. Нужен отдельно согласованный следующий последовательный срез, а не переотбор этой выборки. Приложение/runtime/история/настройки не менялись; никаких Refresh, AI/provider/новых свечей/publication/commit/push.
