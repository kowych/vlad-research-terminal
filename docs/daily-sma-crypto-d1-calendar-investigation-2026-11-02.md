# Daily Refresh: crypto D1 и календарь — исследование

Дата: **2 ноября 2026**, Europe/Warsaw. Job: `92880f0e-b9d5-4db4-95d8-0367be568749`, завершён16:10:51.986UTC /17:10Warsaw.

**Статус: исследование; исправлений нет.** Читались source, официальные материалы и сохранённые receipts. Рабочая БД открывалась только через соединение с `default_transaction_read_only=on`; offline-воспроизведение не использовало сеть или DB writes. Refresh, рыночные API, AI, upload, restart, конфигурация и бюджеты не запускались/не менялись. WIP и исторические записи сохранены.

## 1. Вывод

**Crypto D1:** непосредственный отказ доказан — `zone = meta.get('exchange_timezone')` даёт `None`, а D1-ветка требует UTC alias. Корневая ошибка — общий для crypto/XAU контракт, который считает наличие exchange metadata единственным способом доказать UTC-день. Для точного Twelve Data Crypto источника официально описаны UTC и24/7; этим можно обосновать отдельный ограниченный source profile. Обязательность `exchange_timezone` для каждого crypto D1 ответа в проверенных официальных материалах не установлена. Это не повод принимать произвольный неизвестный источник или игнорировать противоречащую временную информацию.

**Календарь:** ошибка не связана с crypto. В момент Daily календарь находился в cooldown после проверки15:14UTC; повторное получение не выполнялось в соответствующей ветке. Сохранённой недели **2026-11-08 нет**, а Daily требует текущую и следующую. Недели рассчитаны правильно. Подтверждённый технический разрыв — общий cooldown и `succeeded` относятся к более узкому результату, чем обязательная пара недель Daily. Текущая неделя и release-result check сохранены, но они не доказывают next-week coverage. `partial` при таком состоянии обоснован; превращать его в `complete` нельзя.

Для календаря **не доказано**, почему предыдущие попытки не создали next-week snapshot: текущий launcher может запрашивать только текущую неделю; full-week worker может завершить её успешно, а ошибку следующей вернуть без сохранения в health. Отсутствуют receipts нужного предыдущего next-week ответа. Нельзя назвать причиной недоступность Forex Factory или слишком раннюю дату публикации только по отсутствию строки в БД.

## 2. Основание и новые проверки

Прочитаны [AGENTS](../AGENTS.md), актуальный [checkpoint](project-overview.md), [результат реального Refresh](daily-sma-live-refresh-2026-11-02.md), [предыдущий ремонт](daily-sma-refresh-contract-repair-2026-11-02.md), [первое исследование](daily-sma-refresh-root-cause-2026-11-02.md).

Новое evidence:

- [Read-only audit](/tmp/research-crypto-d1-calendar-20261102/readonly-audit.json), наблюдение16:25:31.947UTC /17:25Warsaw: `muklanovich_research`, role research,5432, read-only;20 receipt records конкретного job, calendar health/snapshots и воспроизведение существующего reader на времени16:10:45UTC.
- [Offline reproduction](/tmp/research-crypto-d1-calendar-20261102/offline-reproduction.json), [скрипт](/tmp/research-crypto-calendar-offline-20261102.py):8 синтетических crypto cases через текущий `parse_node`, проверка closed/forming и планирования двух недель. Это не восстановленные raw bodies поставщика.
- [Source hashes](/tmp/research-crypto-d1-calendar-20261102/source-hashes.json):10 исследованных runtime/config файлов для проверки сохранности.

Запущены только существующие pure/offline проверки: Python crypto contract **10/10**, calendar `RetryPolicy` **7/7**, Node calendar schedule **3/3**. Нового current-test-DB прогона не было; фиктивные данные в working5432 не записывались. Наличие этих pass не заменяет проверку корректности ожидаемого контракта.

## 3. Crypto D1: фактическая цепочка

### Запрос и ответ

Точный final receipt:

`daily:sma20:receipt:92880f0e-b9d5-4db4-95d8-0367be568749:7cef5f37-0415-4158-bddc-f4f23879aa2c:final`

| Поле | Сохранённое значение |
|---|---|
| Endpoint / symbols | GET `/time_series`; `BTC/USD`, `ETH/USD` |
| Interval / outputsize | `1day` /24 |
| Request timezone / order | `UTC` /`desc` |
| Ordinal / attempts |4 /1|
| Reserve |2 local credits |
| Send / response |16:10:39.305791 /16:10:39.478841UTC |
| HTTP / body |200 /4881 bytes |
| SHA256 |`459e794a4e824da4f8c2fba5328a09d20253ef564394848632ece1cd42d7d777`|
| Оба member |failed; layer=`time`, field=`exchange_timezone`, observed=`null` |

Всего job имеет4 send/response, без retries,19 локально зарезервированных credits. Header `used=8` последнего response не означает отдельную стоимость8: headers не складываются в billed total. Новый balance/API usage в этом исследовании не запрашивался.

### Где останавливается обработка

| Слой | Конкретный код | Установленное поведение |
|---|---|---|
| План и transport | [collector:145](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:145), [transport:99](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/twelve_data.py:99) | Передаются точные request parameters; transport сохраняет body hash/status и возвращает JSON без удаления metadata |
| GET symbol-map | [parse_node:67](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:67) | Выбран соответствующий node; object/meta/status=ok/symbol/interval проверены **до** time failure. HTTP200 сам по себе этого не доказывает, порядок кода вместе с receipt — доказывает |
| Time profile | [zone lookup:83](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:83), [D1 condition:93](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:93) | Для crypto/metal D1 допускается только zone из `UTC_ZONES`; `None` отвергается кодом `td-time-exchange_timezone` |
| Values/canonical datetime | [values:96](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:96) | В этом job до чтения values, их count и разбора datetime выполнение не дошло |
| Нормализация/closed | [normalise call:164](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:164), [end filter:170](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:170) | Не выполнялись для этих D1 nodes; их grid/OHLC/закрытость пока не проверены |
| Сохранение | [archive:175](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:175) | Нет записи этих D1 в native archive; error receipt сохраняется отдельно. Успешный H4 не отменяется |

`dict.get` не различает отсутствующий key и явный JSON null. `safe_value(None)` и receipt сохраняют один `null`. Поэтому доказано значение lookup, **не точная форма исходного JSON**. Hash без body не позволяет восстановить её. Нельзя также утверждать, что ответ обязательно содержал24 D1 candles или корректные даты: этот этап проверки не достигнут.

## 4. Что означает crypto D1 у этого источника

### Официальные основания

1. `/time_series` описывает datetime как время **открытия** свечи. Для daily и более крупных interval request timezone игнорируется, используется exchange local time. В metadata описан `exchange_timezone`, но проверенная страница не даёт отдельной гарантии обязательного наличия поля во всех crypto responses. Пример AAPL — пример equities, не полный crypto-контракт. [Официальный endpoint](https://twelvedata.com/docs/market-data/time-series).
2. Официальная reference-страница **Crypto** прямо указывает timezoneUTC и trading hours24/7, а также daily intervals. Это основание именно для Twelve Data Crypto, а не общая догадка о рынке. [Crypto reference](https://twelvedata.com/exchanges/digital_currency?group=reference).
3. Официальная справка defaults отдельно указывает Cryptocurrencies→UTC, Forex→Australia/Sydney. [Timezones](https://support.twelvedata.com/en/articles/5745849-timezones).

Из этих источников следует предлагаемый контракт **известного Twelve Data Crypto D1 profile**: календарная дата `d` обозначает открытие `dT00:00:00Z`; интервал — `[dT00:00:00Z, (d+1)T00:00:00Z)`, включая выходные. Это вывод из документированных UTC/24x7/1day/open semantics, а не наблюдение утраченных rows последнего batch.

Для рассматриваемого времени:

- дата `2026-11-01` имеет end `2026-11-02T00:00:00Z` и может использоваться после фактической post-close acquisition;
- дата `2026-11-02` закрывается только `2026-11-03T00:00:00Z` и в16:10UTC2 ноября ещё forming;
- дата без времени или naive timestamp00:00 допустимы только в доказанном daily profile. Ненулевое время суток, явный противоречащий offset и неверный grid не должны автоматически превращаться в UTC midnight;
- закрытость определяется `end <= acquiredAt` и known-time/cutoff guards. Наличие строки с названием сегодняшнего дня не доказывает её завершённость. После этого отдельно проверяются20 последовательных закрытий, latest expected close и отсутствие gaps/conflicts.

Существующие SMA series уже заданы как `btc-usd.twelvedata.sma.d1.v1` и `eth-usd.twelvedata.sma.d1.v1`, provider=`twelve-data`, symbol соответствующий, session=`crypto-utc-24x7-v1`. Их источник — [catalog](../data/market-catalog.json), используемый через [SMA source map](../data/daily-sma-sources.json). Поэтому для них не требуется менять сессию/метод или брать legacy D1. Отдельные старые series с `crypto-warsaw-requested-date` к этому ремонту не относятся.

### Ответы на четыре вопроса

| Вопрос | Вывод |
|---|---|
| Обязан ли поставщик прислать exchange_timezone для crypto D1? | В проверенных официальных материалах такая универсальная обязательность **не подтверждена**. Текущее обязательное поле — требование приложения. Receipt доказывает null lookup, но не различает absent/null |
| Что означает дата? | В предлагаемом подтверждённом source profile — начало UTC-суток, end следующая UTC-полночь,24/7; закрытость только после end и acquisition/cutoff checks |
| Можно ли доказать UTC без этого metadata? | **Да, для точного известного Twelve Data Crypto D1 profile**, по endpoint + официальному Crypto UTC24/7 + совпадающим provider/symbol/series/session. Это не default для XAU/FX/неизвестного источника |
| В чём корневая ошибка? | Crypto и metal объединены в универсальное требование metadata echo вместо разрешения времени по доказанному asset/source profile. Защита fail-closed сработала, но её спецификация слишком узкая для известного crypto-контракта |

## 5. Crypto: минимальный ремонт и проверки

### Предлагаемое изменение, не выполнено

- В существующем `parse_node` или небольшом соседнем pure helper отдельно разрешать **только две указанные crypto SMA D1 series** с проверенным provider/symbol/timeframe/session. Не писать глобальный `zone or 'UTC'` и не распространять правило на весь `kind=crypto` при неизвестном источнике.
- При absent/null exchange metadata получать effective UTC из документированного profile и сохранять `timezoneBasis`/profile version. Поле не выдумывать в raw metadata; диагностически различать absent/null/valid/invalid на будущих ответах.
- Если metadata присутствует и явно противоречит принятому daily profile — отвергать; invalid zone type/name также отвергать. Не считать сезонное совпадение London с UTC доказательством постоянной UTC-сессии.
- Сохранить status/symbol/interval/types/outputsize, проверку формата/open timestamp, midnight/offset, нормализацию, OHLC, forming/future, continuity, latest-close,20/21 и retention. XAU D1 без доказанного compatible source contract остаётся отказом; FX D1 по-прежнему собирается из H4.
- Никакого пересчёта исторического job по несуществующим body. Первый следующий разрешённый input проверяется полностью; снятие этого metadata blocker не гарантирует отсутствия других ошибок его свечей.

### Почему прежние тесты прошли

Это **не просто отсутствующий test case**. [Contract test:46](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/daily-sma-contract.test.py:46) намеренно объединяет BTC, ETH и XAU, а отсутствующую зону (`None`, после pop поля) считает ожидаемым отказом. Таким образом, тест закрепляет неверное обобщение спецификации. У crypto нет положительного missing/null profile case.

[Synthetic acquisition fixture](../tests/fx-tracker/sma-acquisition-fixture.py) вручную добавляет UTC metadata для crypto/D1. Даже настоящий low-level mock HTTP → parser → current DB путь поэтому проверяет совместимую с обработчиком синтетику. Это полезная внутренняя интеграция, но она не доказывает обязательность metadata у поставщика. В текущей работе10/10 этих tests прошли одновременно с воспроизведённым отказом missing/null.

| Regression | Критерий |
|---|---|
| BTC/ETH D1 с absent/null/UTC metadata | Известный profile разрешает одинаковые корректные UTC dates; receipt сохраняет basis и исходное состояние поля |
| Wrong provider/symbol/interval/series/session; unknown crypto; XAU missing zone | Отказ без source fallback и без записи bars |
| Противоречащая зона/offset, malformed/date с ненулевым временем | Точный time/metadata отказ, не молчаливый сдвиг дня |
| Выходные, UTC midnight, Warsaw DST | Crypto-день остаётся24h UTC; ни skip weekends, ни Sydney grid к нему не применяются |
| Date Nov1/Nov2 при acquisition Nov2 16:10UTC | Nov1 closed; Nov2 forming исключён. Future/invalid OHLC/duplicates/conflicts не дают пригодный ряд |
|20 закрытых дней, gap/missing latest, thin window | Только полный пригодный ряд даёт D1 SMA; недостаток остаётся unavailable, не0/Sideways |
| Реальный CLI/parser/store в current test55432 | Подменён low-level HTTP, fixture без искусственного exchange field; старый accepted H4/history точны, новый D1 сохраняется независимо |

**Завершение crypto-среза:** изменённый профиль доказан источниками и адресно проверен offline/current DB, все временные guards сохранены. Working/live acceptance отмечается отдельно после соответствующего разрешённого применения, без автоматического нового платного запроса. Сырые rows исторического batch по текущим evidence восстановить нельзя.

## 6. Календарь: почему отсутствует неделя 2026-11-08

### Непосредственное условие отказа

В [Daily orchestrator:68](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/manual-refresh.server.ts:68) вызывается `ff_calendar_refresh.py --once --full-weeks`. При `cooldown-or-busy` вызываются read-only `calendarRefreshState()` и `savedCalendarRefreshIssues()`. Именно здесь формируется сохранённый текст ошибки — не в Twelve Data и не в crypto parser.

Состояние, проверенное из рабочей БД:

| Факт | Значение |
|---|---|
| Предыдущий calendar job |`a6b4dafe-fcf8-44ff-84e3-3623c3934b51`|
| Attempted |15:14:22.395UTC /16:14Warsaw |
| Health |succeeded; error_code=null; results_error_code=null |
| Last successful schedule check |15:14:22.508UTC |
| Last successful release-result check |15:14:23.009UTC |
| Next allowed |**16:14:22.565UTC /17:14Warsaw** |
| Daily calendar stage |Около16:10UTC, до nextAllowedAt |
| Current snapshot |`b298eb47-327c-470e-863e-be9d52cc8beb`, week=`2026-11-01`,115 events, membership_complete=true |
| Acquired / available |15:14:22.508180 /15:14:22.508236UTC |
| Current result snapshot |`d7295b01-ed23-4d0d-bf77-8ef3f331ad8e`, source=`calendar?week=this`, acquired15:14:23.009274UTC |
| Все snapshots с provider_week_start=2026-11-08 |**0** при read-only проверке |

При cooldown [enqueue:63](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/ff_calendar_refresh.py:63) не создаёт новый calendar job; [main:174](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/ff_calendar_refresh.py:174) возвращает `cooldown-or-busy` **без вызова fetchers**. Часовой interval в этом job не обойдён. Сохранённый reason и timestamps согласуются именно с этой веткой; для неё нового ответа next-week поставщика в этом job нет.

### Расчёт недель и SQL-проверка

- [currentProviderWeek](../lib/calendar/schedule.ts) начинает UI-неделю с понедельника Warsaw и получает соответствующее воскресенье FF. На2 ноября current=`2026-11-01`, next=`2026-11-08`.
- [Python full_week_fetchers:71](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/ff_calendar_refresh.py:71) для той же даты получает ту же пару. Учёт воскресного rollover/last endpoint — существующий отдельный механизм; на этом понедельнике неоднозначности нет.
- [savedCalendarRefreshIssues:18](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/calendar/refresh.server.ts:18) требует succeeded health и schedule/result checks; затем выбирает обе недели с `membership_complete`, `event_count>0`, known-time и `acquired_at >= last_successful_check_at`.
- Для current эти условия выполняются и есть связанный result snapshot. Для next нет ни одной строки вообще — это не только отбрасывание устаревшей записи нижней границей SQL.
- Настоящий `savedCalendarRefreshIssues(new Date('2026-11-02T16:10:45Z'))` на принудительно read-only соединении вернул ровно **`saved calendar week missing or not checked: 2026-11-08`**. Ничего не enqueue-илось и не записывалось.

Следовательно, в этом случае не обнаружено ошибки DST, вычисления следующей недели или потери уже сохранённой next-week строки. Текст «missing or not checked» широк, но для текущих данных missing действительно подтверждён. `partial` — корректная классификация неполного обязательного покрытия.

## 7. Календарь: корневой разрыв и предел доказательства

### Подтверждённая несовместимость scope

1. [startCalendarRefresh:36](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/calendar/refresh.server.ts:36) запускает worker с `--job-id`, **без `--full-weeks`**. Его обычный успех гарантирует current schedule/results, но включает тот же общий cooldown.
2. В [run:117](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/ff_calendar_refresh.py:117) health помечается succeeded и обновляется cooldown **после первого archive**, до получения/сохранения следующей недели.
3. Ошибка next fetch/archive записывается только в возвращаемый `nextWeekError` ([строка142](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/ff_calendar_refresh.py:142)); она не отражается в persisted `error_code`/scope health. Detached stdout игнорируется стандартным launcher. Значит, persisted succeeded не доказывает полную пару даже для запущенного full-weeks.
4. Daily требует пару и при действующем общем cooldown может только проверить сохранённое. Если next не получена предыдущим запуском, повторный Daily остаётся partial до следующей разрешённой попытки; текущая неделя при этом работоспособна.

**Это доказанный дефект контракта между scope получения, health и повторным использованием.** Установить, какой именно entrypoint создал предыдущий15:14 job и пытался ли он получить next, по одной state row нельзя. Наличие current-only launcher — доказанный возможный механизм, но не доказанное авторство/ветка прошлого запуска. Дополнительная причина несохранённой next может находиться в fetch/parser; данных для выбора между ними недостаточно.

### Доступна ли следующая неделя у источника

Код имеет два разных пути: фиксированный `ff_calendar_nextweek.json`; только при его404 — HTML `calendar?week=next` с проверкой семи дней/identity. Пустой export не считается доказанно пустой неделей.403/429 не обходятся fallback, cooldown сохраняется. [Existing fetchers](../ingestion/ff_calendar_refresh.py), [HTML parser](../ingestion/ff_calendar_results.py).

Индексированная официальная страница Forex Factory показывает маршрут **Next Week: Nov8–Nov14**, то есть такую неделю сайт умеет представлять. Это не гарантирует существование фиксированного nextweek JSON URL, совместимость сохранённого parser или HTTP-доступность в16:10UTC. Снимок поискового индекса не является новым collector response. [Официальная страница next week](https://www.forexfactory.com/calendar?week=next).

В этой работе ни JSON feed, ни HTML календаря коллектором не запрашивались. Нет основания объявлять, что8 ноября «ещё рано публиковать», что поставщик вернул404/403 именно этому job или что next-week expectation надо убрать. Предыдущий отчёт содержит отдельные старые next-week ошибки; они не заменяют body/status для рассматриваемого previous check15:14.

**Недостающее наблюдение:** сохранённый terminal result предыдущего calendar job, его запрошенный scope, safe HTTP/status/shape/expected-week для next JSON/HTML и причина несохранения. Если такого evidence нет, его нужно записать при **следующей отдельно разрешённой, наступившей по cooldown** попытке; новый внешний запрос сейчас не требуется и не выполнен.

## 8. Календарь: минимальный ремонт, проверки, критерий завершения

### Что можно исправить в существующем контракте

- Явно согласовать scope запусков: если Daily продолжает требовать current+next, общий calendar launcher должен либо получать эту пару в разрешённой проверке, либо хранить/показывать ограниченный scope и недостающую next. Не считать `status=succeeded` доказательством full coverage.
- Сохранять итог second-week fetch/archive/results и scope предыдущей попытки в существующем health/локальном status storage, включая безопасный код ошибки. Новая БД/очередь/координатор не нужны; выбор минимального поля/ключа сделать по существующим контрактам. Текущие snapshots и даты acquisition не переписывать.
- Сохранить единый limiter/lock и часовой cooldown/backoff. Не выдавать current-only проверке право обойти cooldown для «дозагрузки» next. После законного наступления следующей попытки получать только согласованный scope существующими fetchers.
- Различать `current ready / next missing / cooldown active` и provider/shape/storage failure. В этом состоянии итог Daily остаётся partial по действующему требованию. Перевод next в необязательное coverage — продуктовое изменение, не технический обход ошибки.
- Перед изменением fetch/HTML-parser установить его реальный сбой по сохранённому response либо контролируемому будущему receipt. Не расширять fallback с404 на403/429, не принимать пустой/чужой week и не создавать фиктивный snapshot.
- Проверить freshness policy по неделям: новая current-only проверка сейчас становится общей нижней границей `acquired_at` и может исключить прежнюю next. Это **потенциальный дополнительный случай**, не причина текущего job, где next отсутствует вообще. Не снимать cutoff/freshness целиком ради него.

### Почему существующие тесты не закрыли workflow

[Schedule tests](../tests/calendar/schedule.test.mjs) проверяют правильные даты и known-time. [Python tests](../tests/calendar/test_ff_refresh.py) проверяют rollover,404-only fallback, сохранение и cooldown. Они полезны и прошли в адресном offline-прогоне; ошибки next отдельно тестируются, но completion requirement не переносится автоматически в persisted health.

В [legacy manual-pipeline suite](../tests/fx-tracker/manual-pipeline.integration.mjs) даже есть `calendar-cooldown-missing-next`: он **ожидает partial**, что соответствует текущему job. Этот тест не доказывает, что реальный предыдущий launcher обязан был получить next и сохранил понятную причину её отсутствия. Suite также не является новым пройденным current-backend acceptance этой работы.

| Regression | Ожидаемый результат |
|---|---|
| Nov2 Warsaw, обе стороны DST/Sunday rollover | JS/Python одинаково выбирают provider weeks; для Nov2 этоNov1/Nov8 |
| Current-only success → Daily во время cooldown | Ноль новых HTTP, сохранён current, next missing и limited scope видны; Daily partial |
| Полная пара и results → Daily во время cooldown | Ноль новых HTTP; complete только по фактическим пригодным snapshots |
| Next404 → допустимый HTML; wrong week/empty/invalid schema | Только strict подтверждённая неделя сохраняется; failure не исчезает из terminal status |
|403/429/timeout/storage failure next | Нет обхода, скрытых повторов и false complete; current/last-good/history сохраняются |
| Новая current acquisition при ранее сохранённой next | Оговорённая per-week freshness, без продления старых дат и без произвольного удаления coverage |
| Calendar next missing и crypto D1 failure независимо | H4 и другие принятые ряды не блокируются календарём; их statuses не подменяют друг друга |

**Завершение календарного среза:** scope, persisted health и фактическое покрытие дают согласованный результат; partial объясняет причину и cooldown; full ready означает реальную пару по принятой политике. Гарантия получения next не может быть заявлена без проверки существующего source path. Если источник/парсер ещё не подтверждён, честно оставить конкретное ограничение, а не закрывать задачу сменой статуса.

## 9. Короткое задание билдеру

```text
Цель
Закрыть crypto D1 contract blocker и согласовать calendar scope/health/cooldown
по docs/daily-sma-crypto-d1-calendar-investigation-2026-11-02.md.
Этот brief — предложение следующего среза, не автоматическое разрешение на реализацию.

Изменения
1. Для двух существующих Twelve Data crypto SMA D1 series разрешать UTC-день через
   документированный Crypto UTC24/7 profile при absent/null exchange_timezone.
   Проверить provider/symbol/interval/series/session; противоречие, неизвестный профиль,
   неверный offset/grid отклонять. XAU/FX/legacy правила не расширять.
   Сохранить raw metadata state и timezoneBasis, не подставлять echo-поле в ответ.
2. Сохранить closed/known-time/OHLC/continuity/latest-close/SMA20/21 и retention.
   Исправить ошибочный expected result missing-zone crypto test; отделить XAU case.
3. У календаря согласовать scope общего запуска с требованием Daily current+next.
   Сохранять next-week terminal outcome/scope и честно отличать current success от
   full coverage. Не обходить общий cooldown. Сейчас partial корректен: next нет.
   Source/parser next чинить только по доказанному отдельному сбою, не по догадке.

Ограничения
Без live API/Refresh/AI/upload/restart, бюджета/расписаний/Git и operational writes.
Не переписывать job/history/accepted/дату acquisition, не заимствовать legacy D1,
не сдвигать дни/заполнять gaps/создавать пустую календарную неделю.
Никакой новой инфраструктуры или fallback после403/429.

Проверки и применение
Pure source-profile tests + настоящий CLI/low-level fake HTTP → current test55432
archive/SMA; missing/null/contradiction, forming/current day, weekends/DST/gaps,
независимость H4 и сохранность history. Calendar current-only/full scope, cooldown,
missing next, strict404 fallback, next failure persistence, per-week freshness.
Отчёт: source/test-ready отдельно от working/live. Представить diff/evidence до
любого применения. Если raw next response отсутствует — назвать недостающее
наблюдение; не запускать внешний контроль автоматически.
```

Следующий платный запрос для crypto не нужен для доказательства обнаруженной ошибки спецификации. При будущей разрешённой acquisition всё равно потребуется проверить сами D1 rows; сохранённый receipt не позволяет принять их задним числом. Для календаря missing coverage и cooldown доказаны; почему next ранее не была получена — отдельное ограниченное неизвестное.

## Later implementation — 10 November2026

The historical evidence/proposals above are preserved. The approved acquisition/crypto D1 slice is now applied to the actual journal-actions runtime, with24-file composition guard and full guarded55432 HTTP-path acceptance using its real source/Python. [Current runtime repair report](daily-sma-runtime-repair-verification-2026-11-10.md). No real Refresh/provider request was made; live acceptance remains pending the owner's manual Refresh. Old raw responses were not recovered; calendar and independent Macro repair remain outside this slice.
