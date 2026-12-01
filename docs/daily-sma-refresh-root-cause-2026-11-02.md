# Daily SMA Refresh — корневая причина и план ремонта

**Позднее обновление:**source/test ремонт выполнен отдельно, без live API/Refresh/restart: [исправленный контракт и фактическая offline-приёмка](daily-sma-refresh-contract-repair-2026-11-02.md). Исходное исследование ниже сохранено как история; его статус «не реализовано» относится к моменту исследования.

Дата проверки: **2 ноября 2026**, Europe/Warsaw. Исследуемый job: `88c97182-2058-495c-aaeb-485190ff0f03`. Развёрнутый срез по deployment evidence: build `NxXe1vL4V-xbeOu5o21jq`.

**Статус: исследование завершено; исправление и внешний контроль не выполнялись.** Проверены код, документы, сохранённые snapshots, история конкретного job в рабочей БД с принудительным read-only и локальный quota ledger. Выполнено offline-воспроизведение с заменённым HTTP, без обращений к рыночным API.

## 1. Краткий вывод

**Подтверждён дефект внешнего контракта в новом SMA collector:** он требует `meta.timezone`, которого нет в опубликованной схеме `/time_series`. Тесты вручную добавляют это поле и потому подтверждают собственное предположение обработчика. Ответ с документированной структурой metadata воспроизводимо отвергается настоящим `request_td` → `daily_sma.refresh` ещё до записи свечей.

**Для конкретного реального job это ведущая, но не окончательно доказанная причина каждого отказа.** Исходные HTTP bodies/metadata и обычные credit headers в проверенных материалах отсутствуют. Сохранённый `source-identity-mismatch` объединяет symbol, interval и timezone, а также маскирует отсутствие batch-узла и nested provider error. Поэтому нельзя утверждать, что в каждом реальном ответе `timezone` был `null`, symbol совпадал или поставщик вообще вернул успешные свечи.

Найдено больше доказательств расхода, чем было в deployment-отчёте: **локальный ledger относит к этому job 19 зарезервированных credits**. Это подтверждённый локальный учёт попыток перед HTTP, **не подтверждение фактического списания поставщиком**. По коду и сохранённым ошибкам восстанавливаются четыре группы GET-запросов на 19 symbol-inputs; HTTP receipts для независимого подтверждения каждого запроса не найдены.

Все 17 записей истории job прочитаны из рабочей БД. В каждой есть identity error; всего отказали 19 запрошенных рядов. В рассматриваемом временном окне нет новых native input/bar revisions для настроенных series. Старые accepted frames в before/final snapshots совпадают. Инициатор job не установлен и никому не приписывается.

**Ремонт:** исправить интерпретацию wire-контракта и разделение provider/shape/identity ошибок, сохранить точный request context и безопасные receipts, затем проверить реальный transport/parser вместе с collector и текущим хранилищем. Простая замена имени поля или удаление проверки timezone недостаточны.

## 2. Доказательства и пределы проверки

### Проверенные материалы

| Доказательство | Что именно установлено |
|---|---|
| [AGENTS](../AGENTS.md), [checkpoint](project-overview.md), [deployment](daily-sma-deployment-2026-11-02.md), [Refresh](daily-sma-refresh.md), [coverage](daily-sma-coverage.md) | Текущая методология и границы; deployment и поздний job отделены от изолированных tests |
| [final.json](/tmp/research-daily-deploy-20261102/final.json), `at=2026-11-02T14:51:42.743Z` | Build, последний job, сохранённые attempts/accepted, native bars93313; snapshot не содержит исходных provider bodies |
| [recent-runtime.json](/tmp/research-daily-deploy-20261102/recent-runtime.json) | Job11:39:18.439983–11:41:36.625739UTC, prices/SMA/calendar partial, AI/publication skipped; отдельная публикация13:04UTC не является стадией этого Daily job |
| [Read-only audit](/tmp/research-daily-sma-root-cause-20261102/readonly-audit.json), наблюдение15:22UTC /16:22Warsaw | Подключение к `muklanovich_research`/5432, role research, `default_transaction_read_only=on`;17 job-specific history rows, ledger19,0 новых native revisions за интервал job |
| [Сверка source и saved evidence](/tmp/research-daily-sma-root-cause-20261102/saved-evidence-summary.json) | Пять ключевых текущих source/config файлов побайтно совпадают с `runtime-before` deployment backup;17 старых accepted-состояний совпадают до/после |
| [Offline reproduction](/tmp/research-daily-sma-root-cause-20261102/contract-reproduction.json), [скрипт](/tmp/research-sma-contract-repro-20261102.py) | Реальные `request_td` и collector, подменён только HTTP/Quota/storage; документированная форма metadata воспроизводит отказ. Это синтетические bodies, **не захват реального ответа** |

Read-only audit выполнял только SELECT, не импортировал worker/Refresh-entrypoints и не использовал owner cookies. Ошибка доступа к localhost в ограниченном окружении устранена запуском того же read-only скрипта с разрешённым локальным доступом; защиту от записи не отключали. Сырые credentials, env, Authorization, cookies и URL с секретами не выгружались.

Артефакты `/tmp` временные. Существенные выводы и значения приведены в этом документе; до очистки временных файлов при необходимости сохранить перечисленные обезличенные evidence в согласованном месте. В этой работе operational data не копировались целиком и не изменялись.

### Официальный контракт, проверен 02.11.2026

- `/time_series`: metadata содержит `symbol`, `interval`, `exchange_timezone`; пример успешного ответа имеет `status=ok`, `meta`, `values`. `timezone` описан как **параметр запроса**, а не обязательное echo-поле metadata. Для intraday он определяет представление datetime; для `1day` и более крупных интервалов документация говорит, что он игнорируется и используется exchange local time. Следовательно, output timezone нельзя механически приравнивать exchange timezone. [Официальная схема и пример](https://twelvedata.com/docs/market-data/time-series).
- Поддержка отдельно описывает FX default Australia/Sydney и crypto default UTC. Default, явно запрошенное представление и принятая сессия Research — разные вещи. [Timezones](https://support.twelvedata.com/en/articles/5745849-timezones).
- GET с comma-separated symbols и JSON POST `/batch` — разные способы batching. Для GET параметры общие, credits считаются по символам. [Batch API requests](https://support.twelvedata.com/en/articles/5203360-batch-api-requests). POST `/batch` имеет отдельную оболочку с `data`/request identifiers/`response`; её нельзя автоматически ожидать в нашем GET. [Официальный POST-пример](https://twelvedata.com/docs/advanced/batch-requests).
- Provider error имеет `status=error`, `code`, `message`;403 и429 имеют собственный смысл и не являются доказательством несовпадения инструмента. [Errors](https://twelvedata.com/docs/introduction/errors).
- Официальный Python SDK показывает symbol-keyed batch result, но `.as_json()` преобразует его в quotes. Это дополнительное подтверждение выбора символов, **не точная копия raw HTTP metadata**. Подключать SDK ради ремонта не требуется. [Официальный SDK](https://github.com/twelvedata/twelvedata-python#batch-requests).

В публичных описаниях default и date-parameter timezone встречаются разные формулировки. Поэтому ремонт должен опираться на endpoint/interval profile, exact request и проверяемые timestamps/session boundaries, а не на общее утверждение «у Twelve Data всё UTC». Полные актуальные metadata нашего ключа без нового разрешённого контроля неизвестны.

## 3. Фактическая цепочка и точка отказа

| Шаг | Код / запись | Поведение и доказательность |
|---|---|---|
| Кнопка | [FxTracker:112](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/FxTracker.tsx:112), button:157 | Owner UI делает POST `/api/fx-tracker/refresh`; polling GET читает статус. Наличие кода кнопки не устанавливает автора исследуемого POST |
| Авторизация/API | [route:13](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/api/fx-tracker/refresh/route.ts:13), [owner guard:3](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/refresh-owner.server.ts:3) | Проверка origin/session/flag; отказ partial scope; запуск fullUpdate. Job-таблица не хранит инициатора/session linkage |
| Job и detached worker | [repository:30](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/repository.server.ts:30), [worker:6](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/daily-full-worker.mjs:6) | Singleton, preflight, claim allowance, spawn с job ID; worker читает cwd source. stdout/stderr detached worker направлены в ignore, полноценного request log здесь нет |
| План нужных рядов | [orchestrator:41](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/manual-refresh.server.ts:41), [planner:9](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-sma-inputs.ts:9) | Пригодные окна переиспользуются; FX D1/H4 используют один native H4. Запускается `daily_sma.py --inputs …` |
| Группировка | [collector:40](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:40) | Группы `(tf,outputsize)`, ≤8 symbols; FX H4=150, прочие TF=24; UTC/desc; без pagination |
| Transport и учёт | [request_td:58](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/twelve_data.py:58), [reserve:146](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/provider_quota.py:146) | Reservation до HTTP; JSON decode возвращает исходный dict. Обычный путь допускает retries429 и не сохраняет credit headers/body |
| Разбор envelope/identity | [collector:59](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:59) | Single: весь raw; batch: `raw[symbol]`. Затем один OR для symbol, interval, `meta.timezone`; здесь формируется сохранённая ошибка |
| Нормализация/закрытость | [normalise:15](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/price_location.py:15), [collector:65](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/daily_sma.py:65) | Только после identity: datetime/OHLC/conflicts, crypto continuous grid; forming исключены по end≤acquiredAt. При нашем отказе этот шаг не достигается |
| Архив | [store:45](/Users/vladmuklanovich/Desktop/vlad-research-terminal/ingestion/price_location.py:45), [trigger:3](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/migrations/064_poi_closed_confirmation.sql:3) | Нормализованный `poi:*` payload; trigger проверяет series/instrument/provider/session/timeframe, сохраняет input и interval revisions. Это не архив исходного HTTP body |
| SMA | [reader:14](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-sma.server.ts:14), [calculator:39](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-sma.ts:39) | Архив читается по cutoff/identity;20 последовательных закрытий для bias,21 для cross; latest expected close и сессии проверяются независимо |
| Итог/retention/UI | [update:35](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-sma.server.ts:35), [retention:72](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-sma.ts:72), [карточка](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/DailySma.tsx:10) | Source errors делают новую attempt unavailable; history/current сохраняются, старый valid accepted остаётся. Карточка читает accepted отдельно от latest attempt |

Основной сбой находится **перед нормализацией и SMA**. Calendar partial — отдельная ошибка; он не объясняет отказ metadata во всех классах активов. News/Macro потребители и сохранённые старые сигналы не нужно переписывать для исправления этого контракта.

## 4. Какое именно условие неверно

В `daily_sma.py:61`:

```python
meta.get('symbol') != source['symbol'] or meta.get('interval') != interval or meta.get('timezone') not in ('UTC', 'Etc/UTC')
```

| Проверка | Ожидание collector | Документированная / воспроизведённая форма | Что известно о реальном job |
|---|---|---|---|
| Symbol | Точное `source.symbol`, например `BTC/USD` | В offline node совпадает | Реальное значение не сохранено |
| Interval | `4h` либо `1day` | В offline node совпадает | Реальное значение не сохранено |
| Timezone | `node.meta.timezone` обязательно UTC/Etc/UTC | В документированной форме есть `exchange_timezone`; lookup `timezone` в воспроизведении даёт `None` | Отсутствие/значение поля реального ответа не восстановлены |
| Batch member | Найденный object по точному symbol | Обычная symbol-map совместима с выбранной веткой | Реальные envelope keys не сохранены; missing member превращается в `{}` |
| Provider status | Collector отдельно не проверяет | Nested `status=error` не обязан содержать metadata/values | Такой error также даёт identity mismatch; его наличие в job неизвестно |

`request_td` не вырезает metadata: после `json.loads` возвращается тот же объект. Collector использует `request_td`, **не** старый `fetch_td`, который действительно преобразует ответ в OHLC-list и теряет metadata. Гипотеза «metadata потерялись в `fetch_td`» для этого пути не подтверждается кодом.

Отдельный дефект классификации: верхнеуровневый `status=error` перехватывается transport и превращается в общий `td-response-unavailable`, но nested error в symbol-map не проверяется. Отсутствующий symbol и неизвестная оболочка также проходят через пустую metadata. Non-object member/meta приводит к общему `candle-validation-or-storage-failed`. Сейчас один код скрывает несколько разных причин.

**Нельзя исправлять механической заменой `timezone` на `exchange_timezone` с требованием UTC для всех ответов.** Intraday label conversion, exchange timezone и Sydney/UTC session identity различаются. Для D1 отдельно требуется доказать сохранение принятой границы суток: параметр запроса сам по себе этого не гарантирует.

### Offline-проверка настоящего parser → collector

В этой работе выполнены пять воспроизведений; сетевые sockets запрещены, HTTP response/Quota/store заменены, рабочая БД не используется:

| Синтетический случай | Результат текущего кода |
|---|---|
| Single BTC H4: symbol/interval верны, есть `exchange_timezone`, нет `timezone` | Identity mismatch;0 store calls |
| Те же OHLC/metadata + тестовое `timezone=UTC` | Received;1 store call |
| GET batch BTC/ETH с документированной формой metadata | Оба identity mismatch;0 store calls |
| GET batch: одна совместимая с текущим тестом success-node, другая `status=error,code=403` | Первая сохраняется; ошибка второй ошибочно называется identity mismatch |
| Adversarial nested error с одновременно совместимыми metadata/values | Collector принимает обе nodes. Это тест недостаточной проверки статуса, **не наблюдение такого ответа у провайдера** |

В каждом воспроизведении настоящий `request_td` вызывал только один mock HTTP. Повторно запущен существующий `tests/fx-tracker/daily-sma.test.py`:4/4 pass. Одновременный pass и воспроизведённый отказ показывают конкретный пробел набора, а не корректность интеграции.

## 5. Что удалось установить о реальном запуске

### Сохранённые результаты

Job создан11:39:18.439983UTC, завершён11:41:36.625739UTC; local time12:39–12:41Warsaw. `completed=10,total=10` — десять стадий оркестратора, **не десять успешных запросов/инструментов**. `failed_instruments=[]` не опровергает source errors: конкретные отказы сохранены в SMA history.

- 14 FX: по одному отказавшему native H4; зависимый FX D1 также не получает нового пригодного расчёта.
- XAU: отказ H4; D1 не был запрошен по восстановленному плану, доступное окно переиспользовалось.
- BTC/ETH: по два отказа, H4 и D1.
- Итого19 source errors,17 instruments;0 updated,1 partial,16 retained по текущему счётчику.

**«XAU частично обновлён» здесь означает доступность одного timeframe в новой attempt, а не доказанную успешную новую загрузку.** `dataStatus` считается по числу available TF после чтения архива и применения source errors. Все запрошенные ряды отказали; это согласуется с0 новых native revisions и сохранёнными accepted. Термин `partial` нельзя использовать как receipt получения XAU D1.

### Восстановленный план запросов

Из history sourceErrors, конфигурации и точного алгоритма группировки получаются:

| Группа GET `/time_series` | Interval | Outputsize | Symbols / локальные credit units |
|---|---|---:|---|
| XAU/USD, BTC/USD, ETH/USD |4h|24|3|
| EUR/USD, GBP/USD, USD/JPY, USD/CHF, USD/CAD, AUD/USD, NZD/USD, EUR/JPY |4h|150|8|
| EUR/CHF, EUR/CAD, EUR/NZD, AUD/NZD, AUD/JPY, USD/PLN |4h|150|6|
| BTC/USD, ETH/USD |1day|24|2|

Все имеют `timezone=UTC,order=desc`, без start/end и pagination. **Это реконструкция четырёх request groups, не сохранённые wire-level receipts.** В частности, реальный job не проверяет single-symbol branch: все восстановленные группы многосимвольные. Single проверен только offline.

`var/providers/twelvedata/credits.json`, JSON path `standingManual.jobs[88c97182-2058-495c-aaeb-485190ff0f03]`: `used=19`, `closedAt=1793619696.662209`. Ledger изменяется в `reserve()` до HTTP и не возмещает failed attempts. Сумма3+8+6+2 совпадает с ledger; при неизменном пути не видно дополнительного резерва на retry для этого набора. Журнал не содержит отдельных timestamps/символов/HTTP outcomes каждой reservation, поэтому он не заменяет request receipts.

### Что не установлено

- Точные bytes/metadata/status/code каждого ответа; какое из трёх условий сработало в каждой node.
- Credit headers `api-credits-used/left`, фактический billed usage/остаток аккаунта и entitlement BTC/ETH/XAU. Header evidence сохраняется только в специальном acceptance-пути, который этот collector не использует.
- Кто инициировал job. Таблица job и локальный quota row не связывают запуск с конкретным человеком. Факт owner-authorized API path не доказывает, кто физически нажал кнопку; прямой запуск source также не исключается сохранённой записью.

Поиск в предоставленном deployment evidence, runtime log, целевых cache keys и code-path не дал исходного ответа или обычного provider receipt. В `fx_tracker_cache` не найдены диагностические ключи по receipt/quota/twelve/provider-pattern; это ограниченная проверка, не утверждение об отсутствии любой резервной копии на компьютере. Native archive содержит нормализованные bars, а при identity failure `store()` вообще не вызывается.

## 6. Причина реального job: ранжирование

| Гипотеза | Оценка и основания | Чего не хватает |
|---|---|---|
| H1. У success-nodes нет придуманного `meta.timezone` | **Ведущая.** Неверное обязательное поле подтверждено source/документацией; механизм воспроизведён через настоящий parser/collector; объясняет общий отказ FX/XAU/crypto до normalise | Raw node хотя бы одного реального batch. Нельзя распространить synthetic `None` на все19 реальных ответов |
| H2. Часть/все nodes — provider errors без meta, ошибочно названные identity mismatch | **Реальная альтернатива или сопутствующий дефект.** Nested errors сейчас теряются; могут сосуществовать с H1 | Status/code по символам, особенно entitlement/429; не выводить тариф из одного общего кода |
| H3. Неожиданная GET envelope/symbol-key или отсутствие member | Возможна, но нет положительного свидетельства. Code ожидает symbol-map; POST `/batch` здесь не вызывается | Реальные root keys и выбранный node path |
| H4. Реальное несовпадение symbol/interval или grid/session | Symbol/interval не исключены из-за объединённой ошибки; grid/session ещё не достигнуты и не объясняют этот код непосредственно | Metadata и несколько исходных datetime; затем отдельная проверка session grid |

Документированный contract defect уже достаточен для offline-ремонта и regression. **Закрытие причины именно исторического HTTP-ответа остаётся ограниченным утратой evidence**; будущий эксперимент проверит текущий контракт, но не восстановит задним числом bytes job88c97182.

## 7. Почему тесты пропустили дефект

| Набор | Что реально проверяет | Конкретный пробел |
|---|---|---|
| [Collector unit:32](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/daily-sma.test.py:32) | План/лимиты/нормализацию с fake connection, patched store/deploy и подменённым `request_td` | Fake вручную возвращает `meta.timezone=UTC`; опубликованный wire metadata не воспроизводится. Нет связи с настоящим HTTP/JSON parser |
| [Ошибки unit:50](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/daily-sma.test.py:50) | Отказ пустого/неверного источника и отсутствие записи | Проверяется failed, но не различение provider error / missing member / exact field mismatch; неверный symbol одновременно имеет пустые values |
| [Acquisition fixture:23](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/sma-acquisition-fixture.py:23) | Реальный collector/store и текущая test DB, synthetic session/grid/OHLC | Опять подменён целый `request_td`, опять вручную `meta.timezone`. FX Sydney и crypto UTC candles генерируются из ожиданий приложения, а не из provider capture |
| [Refresh integration:11](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/daily-sma-refresh.integration.mjs:11) | Реальные API/orchestrator/repository/store/calculator в test DB, но patched auth/preflight/spawn и synthetic acquisition | Сильная внутренняя интеграция не включает реальный Twelve Data transport/parser; reported fixtureCredits — счётчик fake, не usage receipt |
| [Provider tests:81](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/providers/provider.test.py:81) | Legacy `fetch_td` parity, batching, retries/лимиты и redaction с mock urlopen | Bodies обычно только `values`; metadata не важна старому helper. Raw UTC test заканчивается на `request_td`, не передаёт ответ новому collector |

Положительная сторона текущих тестов: настоящее хранилище/trigger/SMA/retention уже проверяются, всё переписывать не нужно. Недостаёт **одного связанного контракта на границе HTTP body → parser → collector → normalized archive**, а также отрицательных cases с точными причинами. Не обнаружены fixtures с документированным `exchange_timezone` для SMA и тестов семантики D1 timezone override; HTTP-status, partial batch и schema drift не проверены сквозным путём нового collector.

## 8. Минимальный устойчивый ремонт

### A. Явно разобрать ответ до identity и до OHLC

1. В существующем provider/collector слое выделить маленький общий разбор **именно GET `/time_series`**. `request_td` остаётся транспортом с общим quota; без SDK, новой очереди и второго limiter.
2. Поддержать ожидаемые формы: single success-object; GET symbol-map с индивидуальным success/error; top-level HTTP/JSON error. POST `/batch`, произвольные `data/response` wrappers и неизвестные shapes не раскрывать эвристически: отдельный contract error, без записи свечей.
3. Проверять object/status/types. Provider error классифицировать раньше metadata; сохранять safe numeric code и уровень global/member. Missing requested symbol, invalid node/meta/values и неправильный symbol/interval должны различаться.
4. Не принимать данные из другой node по совпадению порядка, не искать «первый похожий symbol», не заполнять отсутствующие values. Дополнительные поля не должны менять identity; неизвестные значимые формы и недостающие обязательные поля закрываются отказом.

### B. Разделить identity, output datetime и session

1. Привязать parse к неизменяемому request context: endpoint, symbols, interval, outputsize, requested timezone/order, job/request ordinal. Symbol и interval сверять с этим context и каталогом точно; разрешённые aliases — только явный документированный mapping, не произвольная нормализация.
2. Хранить raw `exchange_timezone` отдельно от requested/effective output timezone. Убрать ошибочное требование echo `meta.timezone` **посредством корректного контракта**, а не убрать контроль времени.
3. Для H4 определять значение naive datetime по явному `timezone=UTC` и подтверждённому intraday profile. Это известная семантика отправленного запроса, не default для неизвестного ответа. Явный offset валидировать и нормализовать согласованно; несогласованный ответ отклонять с field-specific причиной.
4. Для D1 использовать interval/asset/source profile: daily timezone override не считать гарантией UTC. Перед разрешением приёма доказать, что crypto D1 и XAU D1 соответствуют **существующей** UTC24/7 либо provider-day identity. Если metadata/профиля недостаточно или реальная граница иная — блокировать этот ряд, а не переименовывать/сдвигать день или менять series definition молча.
5. После разрешения времени запускать существующие OHLC/finite/duplicate/conflict checks и закрытость. Сохранить FX Sydney session, crypto UTC24/7, XAU-принятые правила и shared calculator:20 closes/21 cross, continuity/latest expected close, cutoff/availableAt. UTC-представление FX не означает принудительную UTC `%4` сессию.

### C. Сохранять минимальные безопасные receipts

Переиспользовать существующее локальное хранение и job ID, без новой инфраструктуры. До отказа identity сохранять ограниченный owner-only receipt отдельным от accepted ключом/записью. Он должен пережить последующий Refresh, а не существовать только как latest log.

- job/request ID/ordinal, attempt number, endpoint без секретного query, symbols, interval/outputsize/timezone/order, время reservation/send/receive, HTTP status;
- локально reserved credits отдельно от provider-reported credits-used/left; отсутствующий header означает unknown, не0 и не подтверждённый остаток;
- envelope kind, найденные requested/missing member keys, node status/code, разрешённые symbol/interval/exchange_timezone, наличие полей и failed checks с expected/observed;
- values count и несколько безопасных timestamps/offset-shapes; body size/hash и версия parser/profile. Извлечение metadata не заменяет валидацию свечей;
- ошибки по слоям: transport/HTTP, provider global/member, shape, identity field, datetime/session, candles, storage. В owner Details доступен краткий код и receipt reference; публичные DTO/сайт не расширяются.

Не сохранять Authorization/cookies/env/key/полный URL, произвольные error messages и raw exceptions. Provider message — только нормализованная безопасная категория; raw bodies, если отдельно нужны для исследования, сохранять ограниченно и частно с redaction и согласованным сроком. Receipt hook, если добавляется в `request_td`, должен быть явным локальным argument, который не попадёт через `**parameters` в запрос поставщику. Сбой diagnostic persistence не должен приводить к повтору HTTP или тихой потере budget evidence.

**Счётчики:** рядом с availability/retained различать requested/received/reused/failed inputs; XAU partial не выдавать за downloaded. Не требуется новый dashboard — достаточно корректного job receipt/summary. Ledger не обнулять и failed reservations автоматически не возвращать.

### D. Regression и обнаружение изменения API

| Проверка | Обязательное наблюдение |
|---|---|
| Documented-shape single/batch через реальный `request_td` с mock HTTP | Metadata с `exchange_timezone` проходит применимый profile; старое выдуманное echo не обязательно. Fixture подписана как official example / synthetic / captured |
| Partial batch и errors | Соседний успешный символ не теряется;403/429/HTTP/global error/missing member/shape не называют symbol mismatch; ошибочная node никогда не пишет bars |
| Identity | По отдельности неверные symbol, interval, тип meta/values, отсутствующие required поля; отказ без записи с точной безопасной причиной |
| Datetime/profile | Naive H4 при explicit UTC, offset-aware, FX Sydney DST/weekend, crypto weekend UTC, D1 ignored override, XAU daily boundary, несовместимые zone/grid; неизвестная семантика блокируется |
| Candles/SMA | Forming/future, duplicates/conflicts, invalid OHLC, gaps, insufficient20/21, exact latest close; без смены метода или подмены отсутствующих свечей |
| Сквозной current test DB | Настоящий collector entrypoint + transport/parser + store/trigger/reader/SMA/history. Подменить низкоуровневый HTTP и изолированный quota, а не готовый `request_td`; сохранить auth/singleton checks текущего набора |
| Failure/retention/usage | Received/requested/reused различаются; old accepted exact при отказе, успешная совместимая замена отдельной history; reservation раньше HTTP, receipt без секретов, uncertainty не становится refund |
| Drift | Удалённое required field, новая оболочка или неизвестный status дают contract-change/unsupported-shape и retained; additive незначимые поля не приводят к ошибочному выбору другого инструмента |

Для будущего drift достаточно выполнять этот gate при изменениях и сохранять понятный отказ **в следующем разрешённом Refresh**. Не нужны новые фоновые market probes, AI или расписания. Локальные counters/reason/receipt показывают будущий сбой; автоматического «ремонта» неизвестного контракта нет.

## 9. Один внешний эксперимент — только после отдельного разрешения

Цель — получить недостающий текущий wire-level факт: success/error, envelope, имена metadata, timestamps и headers. Это не повтор full Refresh и не доказательство исторического ответа job88c97182.

**Один GET `/time_series`, symbols `EUR/USD,BTC/USD`, interval `4h`, outputsize24, timezoneUTC, orderdesc. Максимум1 HTTP attempt, максимум2 local symbol credits; ноль retries/redirect follow-ups, pagination и fallback.** Два символа — минимальный batch для одновременной проверки общей FX/crypto ветки. Этот контроль не доказывает D1 или XAU entitlement/session; их нельзя объявлять исправленными по нему.

До запуска: датированное разрешение именно на этот scope/лимит, проверка актуальной allowance/остатка и отсутствия конфликтующего job; один общий reserve существующего ledger. Обычный `request_td` допускает3 attempts, поэтому использовать его как есть для этого эксперимента нельзя. Существующий one-credit acceptance жёстко задан на EUR/USD D1/60 и тоже **не подходит**: не ослаблять его scope и не переиспользовать grant. Если нельзя гарантировать один HTTP в текущем guard, остановиться до сети и подготовить минимальный согласованный diagnostic path.

Сохранить частный sanitized receipt/body непосредственно у transport, до parse/identity. Ожидаемые различия:

- H1: symbol/interval/status верны; `timezone` отсутствует, metadata имеет документированную форму; старый validator отклоняет тот же сохранённый node offline.
- H2: node/global `status=error` и safe code объясняют ошибку поставщика; рядом может быть успешный символ.
- H3: root/member shape отличается от поддерживаемой symbol-map; фиксируются keys/path, без догадки о timezone.
- H4: metadata identity либо timestamps реально несовместимы с запросом/сессией; приём блокируется.

Остановиться после **любого** результата: success/error/429/timeout/non-JSON/missing headers/неожиданный расход. Не выполнять `/api_usage` «для уточнения» и второй запрос: это дополнительные внешние действия. При timeout считать списание неизвестным, reservation не сбрасывать. Результат анализировать повторно только offline; в рабочий archive/accepted он не записывается автоматически.

## 10. Готовое задание билдеру

```text
Цель
Исправить контракт новой SMA acquisition на границе Twelve Data HTTP → parser → collector,
сохранить строгую идентичность/сессии/закрытость и обеспечить диагностику каждого отказа.
Основание: docs/daily-sma-refresh-root-cause-2026-11-02.md.
Подтверждённый дефект: обязательное meta.timezone не соответствует опубликованной схеме;
точные metadata исторического job88c97182 утрачены, H1 остаётся ведущей гипотезой job.

Изменения
1. Прочитай AGENTS, текущий checkpoint, source/diff и отчёт; сохрани существующий WIP.
2. В существующем provider/collector слое разбери single и GET symbol-map, отдельно
   HTTP/global/member provider errors, missing/invalid envelope и identity по полям.
   Не добавляй эвристический POST /batch unwrap или новый SDK.
3. Свяжи parse с exact request context. Раздели exchange timezone, output timezone,
   timeframe и session; исправь invented echo requirement. Для H4 используй доказанную
   explicit-UTC семантику, для D1 отдельно проверь source/asset profile и границу суток.
   Не принимай неизвестный profile или недостающие обязательные сведения по default.
4. Сохрани symbol/interval checks, Sydney FX, crypto UTC24/7, существующие XAU series,
   normalise/закрытость/continuity/latest-close и вычисление SMA20/21 без изменения метода.
5. Добавь минимальный owner-only job/request receipt с safe request parameters,
   HTTP/node outcome, metadata/check failures, reserved vs reported credits и body hash.
   Не сохраняй секреты/сырые URL/messages. Не меняй return-contract legacy потребителей
   без необходимости; локальные diagnostic options не передавай в provider query.
6. Обнови acquisition fixtures: документированная форма отдельно от синтетических свечей.
   Проведи настоящий request_td → collector → current test archive → SMA/retention путь
   с fake low-level HTTP/quota. Уточни summary: reused/received/failed != availability.

Ограничения
Этот текст описывает будущий ремонт, не разрешает его автоматически. После согласования
сначала только source/test срез. Без full Refresh, market API, AI/перевода/upload,
production restart, изменения бюджета/ключа/расписания, удаления истории, миграции baseline
или Git операций. Не отключать identity/freshness/session guards; не сдвигать свечи и
не заполнять пропуски. Не менять news/Macro/Journal/public и не активировать excluded7.
Исторический job/accepted/ledger не переписывать, инициатора не приписывать.

Проверки
Матрица раздела8: documented single/batch; nested403/429 и HTTP errors; отдельно неверные
symbol/interval/zone/shape; неизвестный статус; H4 UTC vs FX Sydney DST; crypto weekend;
D1 ignored override; forming/future/gaps/conflicts;20/21 candles; exact old retention.
Используй Node/Python и existing current-schema helper; DB-тесты только через guarded55432,
никогда не operational DATABASE_URL. Type/lint по затронутому коду; не выдавай fixture pass
за реальный контракт нашего ключа. Проверь redaction и общую quota, нулевые внешние calls.

Контролируемое применение
Предъяви source diff, результаты offline/current-DB, новый diagnostic example и остаточные
неизвестные. Затем отдельно согласуй максимум1 HTTP/2 credits из раздела9; не используй
обычный retrying Refresh или старый one-credit permit. После любого ответа остановись.
Успешный H4 probe не является приёмкой D1/XAU/всех17. Working build/restart и любая
реальная запись/следующий Refresh — отдельный конкретный scope после review.
Зафиксируй source-ready / fixture-verified / current-provider-verified / working-applied
раздельно в checkpoint. Следующий этап автоматически не начинать.
```

**Критерий закрытия ремонта:** документированные поддерживаемые ответы доходят до текущего archive/SMA без выдуманных metadata; ошибки поставщика и ошибки контракта различимы, неподходящие свечи не принимаются, прошлый accepted сохраняется, затраты наблюдаемы в пределах имеющихся доказательств. Реальная применимость source profiles подтверждается только соответствующим разрешённым контролем. Это устраняет обнаруженный дефект и делает будущие изменения контракта диагностируемыми, но не обещает безотказность внешнего API.
