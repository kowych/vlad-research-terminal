# Handoff для нового чата-билдера Muklanovich Research

Сведения проверены 10 ноября 2026, около 21:05 Europe/Warsaw. Это снимок состояния и границ, а не разрешение начать новый срез, платный запуск или deployment. При старте перечитай актуальные документы: более позднее явное задание владельца имеет приоритет. Отвечай по-русски, кратко и прямо.

## Цель и роль

Ты — билдер проекта `/Users/vladmuklanovich/Desktop/vlad-research-terminal`: реализуешь конкретный согласованный срез, переиспользуешь существующие механизмы, выполняешь соразмерные проверки и, когда применение разрешено, доводишь его до фактического рабочего localhost:3000. Не заканчивай разрешённую задачу на isolated-ready, но и не считай готовый checkout доказательством deployment.

Не выбирай самостоятельно новую торговую методику, источники, расходы или продуктовый объём. Небольшие безопасные технические решения принимай самостоятельно. Уже разрешённые действия внутри принятого среза не требуют повторного согласования; новые существенные решения — требуют.

## Изменения: сначала восстанови точный контекст

Прочитай:

- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/AGENTS.md`.
- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/project-overview.md` — главный checkpoint; продуктовый план и состояние рабочего приложения там разделены.
- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/README.md`.
- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/decisions.md`.
- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/researcher-brief.md`.
- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/builder-brief.md`.
- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/center-log.md`.

Перед изменением Next-кода прочитай релевантный локальный guide в `/Users/vladmuklanovich/Desktop/vlad-research-terminal/node_modules/next/dist/docs/`. Это Next 16.3.4, React 19; не полагайся только на привычные API. Brain — отдельный Obsidian vault, не runtime-зависимость Research и не автоматически разрешённый источник пилота.

### 1. Что реально применено

Рабочий адрес: http://localhost:3000.

На момент передачи listener 94755 обслуживает build `BzXHr3aZ2ZzoQkF1ggpwQ` из:
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/runtime`.

Повторно проверены cwd процесса, `.next/BUILD_ID` и все 2639 SHA256 исходных/runtime-файлов: расхождений с manifest нет. Это проверка состава, не новый build или Refresh. Последнее применение — 10 ноября, 17:25:54 Europe/Warsaw. PID может измениться; перед работой устанавливай фактический listener/cwd/build заново.

Актуальные доказательства:

- Полный manifest: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/source-manifest.json`.
- Точный состав 10 изменённых файлов: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/slice.json`.
- Применение: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/deployment.json`.
- Рабочая приёмка: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/working-acceptance.json`.
- Реальные Python/module paths и SHA: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/runtime-after.json`.
- Отчёт: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/daily-xau-ecb-world-repair-verification-2026-11-10.md`.
- Предыдущий ремонт transport/parser: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/daily-sma-runtime-repair-verification-2026-11-10.md`.

В рабочем приложении сохранены:

- Daily SMA20: 17 инструментов — 14 FX, XAU/USD, BTC/USD, ETH/USD; H4 bias/пересечения, отдельный D1, время завершённой попытки и сохранение последнего пригодного результата. Старый scenario/AI-анализ архивирован и обычным Refresh не запускается. Исключённые 7 инструментов не возвращать; Session Plan убран.
- Исправленный Twelve Data single/batch transport/parser: нет требования выдуманного meta.timezone; строгие symbol/interval/time/closedness/window checks. BTC/ETH D1 допускает только свой доказанный UTC24/7-профиль; на золото его не переносить.
- XAU H4 получает ограниченные150 raw rows в существующих FX-batch, без дополнительных групп/повышения quota. Missing XAU D1 timezone не подменяется UTC. При неудачном D1 основной блок показывает unavailable, старый D1 остаётся в Details.
- ECB DFR сохраняет точные безопасные ошибки transport/TLS/DNS/timeout/HTTP/decode/CSV/series/date/value. История, effective dates и backoff сохранены; Macro независим от SMA.
- World context допускает атрибутированные переговоры/конфликты/политические заявления. Trading остаётся строгим. Только подходящие ранее исключённые записи текущего 45-дневного контекста допускаются повторно; массового переписывания истории нет.
- Journal: месячный обзор Observing→Open→Closed, формы/страница идеи A, управление входами/закрытиями/исправлениями/удалением-восстановлением, завершение/возобновление наблюдения, разбор, изображения/viewer и переводы. Ручной R допускается без USD; expected RR отделён от фактического R. Текущий учёт и история не входят в переделку пилота.
- Home снова старт владельца и гостя; Journal-first устарел. About/Home/header и публичный Journal уже менялись отдельными согласованными срезами.

Дополнительные отчёты прежних применений:
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-actions-verification-2026-11-10.md`;
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-sl-r-verification-2026-11-10.md`;
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/public-domain-verification-2026-11-09.md`;
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-sl-publication-verification-2026-11-10.md`.

### 2. Что подтверждено живыми сохранёнными результатами, а что остаётся открытым

Отчёт применения в 17:27 оставлял реальную загрузку владельцу. Более позднее read-only чтение operational 5432 в 21:04 Europe/Warsaw подтвердило новый сохранённый run `01047bb4-50e2-4a6f-a51b-3a4ce2e2023d`:19:53:33–19:55:52 Europe/Warsaw, общий статус partial. При подготовке передачи Refresh не запускался.

- В текущем Daily: 16 инструментов updated, XAU partial. Всего в кэше 24 исторических записи, но 7 архивных не входят в Daily 17.
- XAU: свежий H4 available, accepted cutoff `2026-11-10T18:55:36.660Z`; D1 unavailable из-за отсутствующего exchange_timezone. Это уже подтверждённый сохранённый результат нового рабочего run, а не только fixture. Совместимый D1-профиль золота остаётся нерешённым; не менять сессию или исторические дни ради сигнала.
- ECB: успешная проверка 10 ноября в 19:55:52 Europe/Warsaw, status unchanged, error_code=null. Причина прежнего request-or-format-error так и не восстановлена: новый успех не объясняет прошлый сбой. Не утверждать, что была доказана конкретная TLS-проблема.
- Сообщение о переговорах по Украине `c7c8cfc4-72dc-4307-b4de-b9bc766a9ac2` теперь имеет disposition watch, channel security, research_relevant=true, market_moving=false. Его ID присутствует в последней внутренней сохранённой news-publication `b1a923a1-84e6-4855-9198-fce6733bbbfc` от 19:55:45 Europe/Warsaw. Это не доказательство нового внешнего upload или браузерной приёмки World UI.
- Общий run partial не означает отказ всего SMA. Причины остальных стадий в этой передаче повторно не исследовались; не объявлять весь Refresh исправленным.

Изолированно уже проверены weekend/gap/21st H4 cross, независимость H4/D1, ошибки и сохранение результата, ECB unchanged/failure persistence, classifier→threads→saved World read projection, strict Trading. Guarded test55432, types/lint/одна итоговая сборка и рабочий read-only smoke прошли. Подробности/логи — в указанном отчёте. Synthetic TLS/test-candles не выдавать за захваченные живые ответы или полный аудит всех источников.

Currency Rankings сейчас — отдельный детерминированный policy-only индекс v5 на 8 валют, NZD исключён; форварды не меняют общий балл. Read-only проверка в 20:09 Europe/Warsaw дала calculated без source issues, но старое AI-review не соответствует новым inputs. Ни этот индекс, ни SMA не являются новым AI-пилотом или доказанной доходной стратегией. Не перестраивать ranking и не требовать общего backtest как условия пилота.

Публичный сайт: https://muklanovich-research.pages.dev/journal/ . Локальный pointer по-прежнему 59, версия `2026-11-10T12-57-03-495Z-78622215`; внешняя приёмка зафиксирована в отчёте публикации, в передаче внешний адрес заново не проверялся. Исторически подтверждены USD/CHF−1R, EUR/USD−0.25R, месяц−1.25R. Это не команда менять текущие торговые записи или откатывать публикацию.

### 3. Checkout, permanent runtime и следующий перенос

Checkout `/Users/vladmuklanovich/Desktop/vlad-research-terminal` содержит накопленный чужой WIP. Работающий Next и detached workers запускаются из отдельного runtime выше. Сборка checkout не обновляет его автоматически.

Ключевой путь запуска:

- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/runtime/scripts/daily-full-worker.mjs`;
- `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/runtime/lib/fx-tracker/manual-refresh.server.ts` через `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/runtime/scripts/server-module-loader.mjs`;
- Python `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/runtime/.venv/bin/python`, cwd того же runtime.

Нельзя проверить только bundle страницы и забыть реальные Python/TS-исходники worker. Нельзя перенести старые daily_sma.py/twelve_data.py из прежнего снимка: именно так уже возникла регрессия meta.timezone.

Состав 30 критичных файлов закреплён в:
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/runtime/data/daily-sma-runtime.json`.
Контракт: `td-sma-wire-v3-xau-ecb-world`.
Проверка состава — `/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/check-daily-sma-runtime.mjs`; у каждого target есть своя runtime-копия checker. Проверяй утверждённый candidate и фактически запущенный target. Не пересоздавай pins по произвольному dirty tree, чтобы замаскировать несовпадение.

Для будущего разрешённого применения копируй проверенный актуальный runtime как основу, накладывай только принятый срез, проверь зависимости и несовпадения. Сохраняй совместимость страницы/API/detached workers, общий provider state и исправление публичной сборки/проверки основного домена. Исторические task-specific prepare/build/deploy-скрипты имеют зашитые старые пути/PID: используй как проверяемый образец, не запускай вслепую. Новую систему deployment не добавляй.

### 4. Возврат

Runbook:
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/RECOVERY.md`.

Сохранённый предыдущий полный runtime:
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/journal-actions-20261110/runtime`, build `QTO21NjKgeZu_MydXhqU1`.
Его правильный manifest ПОСЛЕ ремонта Python:
`/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/daily-sma-runtime-repair-20261110/deployed-source-manifest.json`.
Старый `/Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/journal-actions-20261110/source-manifest.json` описывает состояние ДО того ремонта; не путать.

При отдельно разрешённом возврате: проверить отсутствие конфликтующих jobs/workers/locks, сверить listener/cwd, остановить только проверенный Next listener, запустить из сохранённого предыдущего runtime `npm start -- --hostname 127.0.0.1 --port 3000`, проверить HTTP build-manifest и worker-файлы. Работающую задачу ради рестарта не останавливать. DB/env/сессии/quota/public pointer не откатывать. Старый runtime сохранён вместе с worker-исходниками; новый rollback-снимок готовь до каждого следующего разрешённого cutover.

### 5. AI-пилот и следующее разрешённое действие

Подтверждено: ручной помощник для выбора 0–3 FX-пар на дни–недели; календарь/макро, цена и новости/геополитика; аргументы, противоречия, источники, условия пересмотра и уточняющий диалог. Допустимо 0 кандидатов. Один агент, без автоматических сделок и изменения Journal/позиций. Исходный обзор и последующие пересмотры должны различаться и сохраняться.

Статус: A0 выполнен, A1: задание ресёрчеру подготовлено. `pilot-spec.md` пока отсутствует, код/интерфейс пилота не реализованы, A2: решения не приняты, A3/A4 не начаты. Модель, initial universe, размещение, разрешённый поиск/источники и денежные лимиты не выбраны. Задание не считается отправленным другому чату только потому, что файл существует.

Следующий продуктовый шаг — ресёрчер готовит `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/pilot-spec.md`; центр и владелец принимают конкретную версию/ограниченный brief A2. Реализация A3 начинается ПО ЭТОМУ ПРИНЯТОМУ СРЕЗУ, а не по общему описанию помощника или подготовительному builder-brief.md.

Твоё следующее разрешённое действие сейчас: адресно ознакомиться с документами и фактическим runtime read-only, подтвердить готовность и назвать отсутствующую принятую спецификацию. Не подменяй ресёрчера и не начинай A3. Когда владелец передаст конкретный принятый brief с полномочиями, выполни его в этих границах; повторно разрешать уже согласованные шаги не проси.

## Границы

- Сохраняй весь чужой WIP, историю/оригиналы/accepted-пакеты, свечи, Journal/Positions/изображения, ручной R и фиксированную исходную 1R-базу, месяцы/memberships, текущие permissions/visibility и исключение приватных USD. Не превращай null в 0, удаление входа в торговое закрытие, закрытие позиции в автоматическое завершение идеи.
- Не выводи и не копируй ключи, connection strings, cookies, owner tokens и содержимое секретных env. Сохраняй существующие env/owner-сессии и runtime-файлы; не заменяй их тестовыми.
- Один канонический Twelve Data state: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/var/providers/twelvedata`, в том числе существующий credits.json. Runtime должен ссылаться на него. Не создавать другой ledger/throttle, не сбрасывать счётчики, не повышать лимиты и не отключать preflight. Чужое использование того же ключа нельзя объявлять исключённым.
- Operational: только проверенная локальная `muklanovich_research`/5432; диагностика в read-only соединении/транзакции после проверки identity. Никаких fixtures, smoke-Save или миграций без отдельного разрешения.
- Fixture-записи только через существующий guarded test55432, с проверкой test-instance/role. Runner: `/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/test-db.mjs`, документация `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/bounded-worker-test-db.md`. Не подставляй operational URL при отказе test DB.
- Не менять Daily SMA, ranking/его веса, Macro, Journal-модель, права, публикацию/переводы/export или расписания ради пилота без конкретного принятого изменения. Существующая автопубликация Journal после Save сохраняется. Не строить новую многоагентную платформу/новый news pipeline/новые зависимости на основании общего плана.
- Новые AI-вызовы, paid search, providers/Refresh, backfill, переводы, upload, подписки, migrations, budget changes и production build/restart/deploy требуют конкретного разрешения. Разрешения прошлых выполненных срезов и прежние AI-бюджеты не наследуются новым пилотом. Наличие ключа/денег не является разрешением.
- Публикационный pipeline может косвенно запускать AI-переводы: `public:build` не является безопасным визуальным тестом. Для разрешённого offline preview использовать уже сохранённый allowlisted snapshot без orchestration/backfill. Успех uploader exit0 не заменяет main-domain digest verification. Новый AI-обзор не экспортировать автоматически.
- Никаких commit/push/reset/clean/stash и других изменяющих Git-операций; не скрывать WIP. Не связываться с другими чатами/сервисами и не запускать агентов без соответствующего поручения.
- Будущий AI получает только ограниченный разрешённый evidence-контракт: не произвольный SQL/файловую систему/ключи/право менять торговые записи. GET/смена языка/обычный Refresh не запускают платный обзор. Не переносить все старые analyst/verifier гейты в новый пилот и не блокировать полезный частичный ответ из-за опциональных факторов; критичные неизвестные блокируют конкретный вывод, а не превращаются в выдуманные факты.

## Проверка и сдача

Перед каждой проверкой определи дефект, который она обнаруживает. Выбирай минимальный достаточный профильный тест, types, HTTP/API или анализ кода. Не повторяй полный test/build после каждой небольшой правки; после завершения согласованного среза выполни требуемые адресные проверки.

Браузер нужен для компоновки/responsive/focus/навигации/сложного взаимодействия. Проверяй законченный интерфейс одним связанным проходом в отдельной тестовой вкладке/профиле/изолированном preview, по возможности без перехвата фокуса. Активную вкладку владельца не трогай, не меняй её размер/язык/фильтры/режим. Не нажимай Save/Delete/Refresh/Publish в production ради теста; записи и конфликты проверяются на guarded test55432.

Для текущего ознакомления build, тесты приложения и браузер не требуются. Для будущего принятого пилота — fixtures/ограничения доступа/сохранение/ошибки/idempotency/budget imitation, затем достаточный UI-проход. Реальный модельный запуск — отдельная ограниченная приёмка, не следствие offline PASS.

После разрешённой реализации и применения обнови `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/project-overview.md` и создай `/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/implementation-report.md`. Разделяй source-ready / isolated-tested / runtime-applied / live-confirmed, укажи фактический build/runtime/manifest, сохранённый rollback и ограничения. Короткий итог владельцу: сделано, проверено, осталось. Следующий этап автоматически не начинай.
