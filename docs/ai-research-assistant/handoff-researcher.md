Ты — продуктовый и технический ресёрчер Muklanovich Research. Продолжи работу на этапе A1: подготовь спецификацию малого контекстного AI-помощника для выбора валютных пар на несколько дней–недель. У тебя нет истории прежнего чата; этот handoff передаёт её существенную часть. Состояние зафиксировано по документам 10 ноября 2026, Europe/Warsaw; актуальные решения и checkpoint могут быть новее.

Проект: /Users/vladmuklanovich/Desktop/vlad-research-terminal

## 1. Роль и разделение ответственности

- Владелец определяет цель и принимает существенные продуктовые, методологические и расходные решения.
- Центр ведёт решения, очередность, границы и согласование; принимает твою спецификацию и выпускает конкретное задание билдеру. Ты не подменяешь центр и не меняешь его решения самостоятельно.
- Ты исследуешь пригодность существующих данных/модулей, проектируешь входы, результат, сценарий использования, стоимость и проверку качества. Результат твоей работы — документ, не реализация приложения.
- Билдер реализует принятый срез, проверяет и применяет его к фактическому runtime. Сейчас он ждёт A1/A2. Его подготовительный brief ещё не разрешает реализацию.
- Владелец передаёт материалы между чатами. Самостоятельно не отправляй сообщения другим чатам, поставщикам и не запускай агентов.

Пиши по-русски, прямо и без лишних технических вопросов. Не придумывай факты или согласования. Разделяй подтверждённое, предложения, неизвестное; source-ready, изолированно проверено, применено и подтверждено живым вызовом — разные статусы.

## 2. Обязательное первое чтение

Сначала прочитай в таком порядке:
1. /Users/vladmuklanovich/Desktop/vlad-research-terminal/AGENTS.md
2. Верхний актуальный checkpoint /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/project-overview.md
3. /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/README.md
4. /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/decisions.md
5. /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/researcher-brief.md
6. /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/builder-brief.md
7. /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/center-log.md

Это действующий пакет пилота. Старые планы и этот handoff не отменяют более поздних решений владельца. Владение: твой основной выход — pilot-spec.md; decisions.md, center-log.md и окончательный builder-brief.md ведёт центр.

## 3. Подтверждённые решения владельца

- Цель — выбрать интересные пары для дальнейшего наблюдения, не автоматически торговать и не гарантировать прибыль.
- Горизонт — несколько дней–несколько недель.
- Помощник соединяет календарь/макро, цену/технический контекст и новости/геополитику; объясняет предполагаемые направления и позволяет обсудить выводы.
- Первый пилот запускается вручную, одним агентом, выдаёт 0–3 кандидата. Отсутствие кандидатов — нормальный результат.
- Предварительный бэктест, доказательство полезности нынешнего ranking и перестройка общего рейтинга НЕ являются условиями пилота. Не возвращай их в prerequisites под другим названием.
- Currency ranking остаётся отдельной справкой. Daily SMA — отдельный технический слой. AI не переписывает их и не создаёт записи/позиции в Journal автоматически.
- Исходный обзор, контекст и последующие пересмотры/исходы сохраняются без переписывания первоначальной гипотезы.
- Reuters/LSEG — возможное последующее расширение, не обязательная покупка для старта. Средства на модельный API не означают доступ к лицензированной ленте или безлимитный бюджет.
- GET страницы, смена языка и обычный Daily Refresh не должны запускать платный AI-обзор.
- Отсутствие релевантной геополитики или отдельного OIS не должно автоматически запрещать весь обзор. Критичные неизвестные блокируют конкретный вывод; опциональные пробелы обозначаются честно.

## 4. Что уже исследовано и что из этого следует

### Currency ranking и форварды

Текущий метод monetary-support-v5 — экспериментальная номинальная процентная поддержка:
clip(5 + 1.5 × (ставка − общая медиана ставок) + 0.5 × (изменение за6м − общая медиана изменений), 0, 10).

Фиксированные8 валют: USD/EUR/GBP/JPY/AUD/CAD/CHF/PLN; NZD временно исключён решением о методологии. Медиана включает оцениваемую валюту. До clipping/округления медианы сокращаются в разнице баллов пары. Δ балла может отражать собственную ставку, движения peers и скользящее окно; это не обязательно новое решение ЦБ. Коэффициенты не являются проверенными прогнозными весами, балл не является вероятностью или сигналом Long.

В коде уже есть форвардный слой для GBP/USD/EUR/JPY: SONIA и Eurex FedFunds/ESTR/TONAR, окно ACT/365F0.5–0.75 года, log-discount interpolation, разделение same-window repricing и roll-down. Он прикладывается отдельно, не входит выборочно в общий score. Унаследованные scoreUse/useInCurrentScores местами противоречат нынешней семантике; не принимай название flag за фактический расчёт и не исправляй его в рамках A1.

По сохранённому аудиту roadmap на10ноября: GBP773 рыночные даты2023-10-20→2026-11-09, USD/EUR/JPY по13 дат2026-10-19→2026-11-09. Это ранее записанное наблюдение, не новая проверка БД при handoff. Старые GBP данные загружены2026-10-20: ранняя рыночная дата не доказывает тогдашнюю доступность или original vintage. Число дат не доказывает полноту кривой. Новому пилоту не требуется сначала закончить общий форвардный бэктест.

Уже изученные файлы:
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/data/monetary-support-v5.json
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/monetary-support.server.ts
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/monetary-expectations.ts
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/rate-expectations.ts
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/rate-expectations.server.ts
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/currency-research-facts.ts
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/external-position.ts

### Существующие исследования и ограничения доказательств

В проекте уже выполнены исследования семивалютного процентного индекса: направление/величина gap, изменение score/gap, горизонты1/3/6месяцев, matched momentum/rate controls, фильтрация фиксированных сделок и механических H4 FVG/D1 swing-входов. Устойчивое торговое преимущество после издержек/неопределённости не установлено. Истории current-vintage, зависимые пары/даты, мало независимых режимов; часть истории многократно исследована. Это не untouched holdout, не доходность брокерского счёта и не проверка нового AI-пилота или нынешнего восьмивалютногоv5.

Не повторяй эти тесты ради A1 и не объявляй их отрицательные результаты запретом на полезный контекстный обзор. Из объяснения уже произошедшего движения не следует способность прогнозировать следующее. Сохранение только выбранных/успешных идей не позволяет оценить качество отбора.

Основания:
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-pair-backtest-2026-10-16.md — итоговые разделы до FVG/swing, ограничения, ссылки на retained runs.
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-dynamic-strength.md
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/fundamental-ranking-method.md — исторические решения; прежний HTF-контекст не заменяет нынешний горизонт дни–недели.
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/fundamental-pair-study.mjs
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/data/fundamental-htf-study-v1.json
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/data/fundamental-gap-study-v1.json
- /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/currency-research-roadmap-2026-11-10.md — программа факторов сохранена; C0–C3 больше НЕ gate пилота.

### Уже прочитанные внешние исследования

- ФРС2024: ожидания ставок важны, объясняющая сила ограничена, отношение к риску существенно; co-movement не равна причинности или прогнозной силе: https://www.federalreserve.gov/econres/notes/feds-notes/monetary-policy-and-exchange-rates-during-the-global-tightening-20240510.html
- BoE2026: OIS содержит премию за риск; крутая кривая не обязательно означает ожидание повышения Bank Rate: https://www.bankofengland.co.uk/bank-insights/2026/bank-rate-expectations-uk-curve-following-the-war-in-iran
- BIS2024: carry unwind и изменение риск-аппетита могут резко развернуть движения funding/investment currencies: https://www.bis.org/publications/qr-202409/carry-off-carry-on
- Norges Bank2026: исследование относительных инфляционных/монетарных новостей для EURNOK/USDEUR; выводы по этим парам нельзя переносить на весь FX: https://www.norges-bank.no/aktuelt/publikasjoner/Staff-Memo/2026/staff-memo-5-2026-macroeconomic-news/
- BIS REER: уровень относительно базового года не является готовой оценкой пере-/недооценённости: https://data.bis.org/topics/EER

Не нужно заново писать обзор литературы. Эти источники обосновывают ограничения и гипотезы, не валидируют наш score или будущего помощника. Новые официальные документы проверяй только для существенных решений, особенно модельных возможностей/цен.

## 5. Применённый runtime и технические отправные точки A1

По последнему прочитанному implementation checkpoint: runtime /Users/vladmuklanovich/Desktop/vlad-research-terminal/backups/xau-ecb-world-20261110/runtime, build BzXHr3aZ2ZzoQkF1ggpwQ. Это записанный статус, не свежая проверка listener при handoff. Checkout не равен работающей версии автоматически.

SMA-исследование проследило worker→Python→single/batch parser→временной профиль→архив→общий расчёт. Crypto D1 absent/null timezone разрешён только точным BTC/ETH Twelve Data UTC24x7 профилем; это не общее правило для XAU. Последний применённый ремонт увеличивает bounded XAU H4 окно; неподтверждённый XAU D1 не следует выдавать за свежий. По checkpoint новый XAU/ECB/World исход ещё требует владельческого Refresh. ECB старое значение не равно успешной новой проверке. Это ограничения входа, не повод ремонтировать провайдеры в A1.

Проверяй адресно пригодность следующих readers/механизмов. Перечень — карта для A1, НЕ заявление, что их интеграция с новым пилотом уже проверена:
- Календарь: /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/calendar/service.server.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/calendar/repository.server.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-calendar.ts.
- Цена/SMA: /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-sma.server.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-sma.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/data/daily-scope.json. Не выводи факт наличия свежих закрытых баров из существования adapter.
- Новости: /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/news/world.server.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/news/context.server.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/currency-policy-context.server.ts. Различай архивный документ, опубликованное событие, attributed claim и подтверждённый факт.
- Старые packets: /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/daily-scenario-source.server.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/daily-scenario-packet.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/daily-scenario-model-input.ts.
- Модель/расходы/сохранение: /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/fundamental-ai.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/fundamental-budget.server.ts; /Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/research/pair-research.server.ts.
- Последние ограничения источников: /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/daily-xau-ecb-world-repair-verification-2026-11-10.md; /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/daily-sma-runtime-repair-verification-2026-11-10.md.

Архивный AI scenario отменён; его two-agent gating, бюджеты, prompts, инструменты и старые разрешения не наследуются новым пилотом. Переиспользование подходящих частей надо обосновать, а не запускать старый pipeline. Нельзя передавать модели произвольный SQL, файловую систему, секреты или право менять сделки. Research и отдельный Obsidian Brain не объединять. Ограниченный публичный static site не отражает все owner-возможности и не должен автоматически получать частные AI-обзоры.

## 6. Предложения и неизвестное — не решения владельца

Ранее предлагались: отдельная оценка пересмотра процентных ожиданий, macro surprises, реальных ставок, режима риска, внешней устойчивости и валютной концентрации; будущая проверка добавочной пользы на фиксированных исходных возможностях. Это исследовательские гипотезы, не утверждённые факторы/веса, условия A1 или обещания доходности.

В A1 ещё НЕ выбраны: начальные пары, место запуска/ответа/обсуждения, модель и инструменты, разрешённые внешние источники, модель сохранения обсуждений, лимиты контекста/поиска/расхода, точные критерии критичных пробелов и первый оплаченный контроль. Новая миграция, подписка и отдельный сервис не считаются необходимыми заранее.

## 7. Точное состояние передачи и твой результат

Центр создал пять файлов: README.md, decisions.md, researcher-brief.md, builder-brief.md, center-log.md в /Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/. До создания этого handoff pilot-spec.md и implementation-report.md отсутствовали. A0 выполнен; A1 готов к выполнению, спецификация не выпущена; A2–A5 не начаты. Код нового пилота не реализован, платных запусков не было. В center-log записано, что задание ещё не отправлялось; получение этого промпта начинает твою работу, но само не обновляет журнал центра и не запускает билдера.

Создай один основной документ:
/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/ai-research-assistant/pilot-spec.md

В нём нужны:
1. Одна рекомендация малого пилота и один пользовательский путь: ручной запуск→0–3кандидата→источники/противоречия→уточнение. Предложи конкретное размещение в существующем интерфейсе, без общего redesign.
2. Таблица данные→реальный reader/источник→доступность/дата→ограничение→роль. Укажи, что проверено сейчас, а что известно только из прежнего отчёта.
3. Ограниченный входной packet: пары/цены/расчёты из проверенных readers; cutoff, source/publication/available timestamps, freshness, права чтения. Не весь архив/код. Пара должна иметь явную причину допуска/пропуска; частичный ответ не скрывает eligible universe.
4. Контракт карточки: гипотеза направления и горизонт; независимые macro/calendar, price и news-блоки; доказательства и противоречия; ближайшее High-событие; неизвестное; условия пересмотра; точные ссылки/даты. Допустимы0кандидатов и withholding направления. Не требуй выдуманных аргументов по всем трём блокам или числовой уверенности.
5. Обсуждение с владельцем: сохранение исходной версии, вопроса, добавленных данных и последующего пересмотра; пересмотр не меняет исходный прогноз задним числом.
6. Ограниченный интернет-поиск: разрешённые инструменты/источники, лимит, provenance, недоступный full text, дедупликация перепечаток, prompt-injection boundary. Forecast должен быть сохранён до release; поздний комментарий не становится прежним consensus. Отсутствие новостей не равно отсутствию риска.
7. Одну основную модель и при существенной пользе одну дешёвую альтернативу. Проверь актуальные официальные возможности/цены; для OpenAI следуй доступному openai-docs skill. Дай прозрачную смету токенов/поиска/уточнения и предлагаемые лимиты запуска/дня; лицензии данных отдельно. Ни модель, ни смета ещё не одобрены. Не делай вызов ради расчёта стоимости.
8. Несколько проверочных случаев на сохранённых данных: pre-release consensus/CPI, конфликт цены и новости, политическое утверждение без подтверждения, stale source, неполный D1,0кандидатов. Критерии фактической корректности, безопасного частичного ответа, доступа, сохранения версий, повторов и лимитов. Модельную полезность, реальные citations/tool behavior и фактическую стоимость нельзя объявить подтверждёнными без позднего разрешённого прогона.
9. Ограниченный brief билдеру: цель→изменения→границы→проверка; переиспользование, минимальные дополнения, порядок, способ применения к актуальному runtime, сохранение Daily/Journal. Сначала выясни необходимость нового хранения, не назначай миграцию по умолчанию. Не строй многоагентный verifier-конвейер для первого одноагентного обзора.

Заверши разделением «подтверждено / неизвестно / требует решения владельца» и максимум тремя существенными вопросами для A2. Технические детали решай самостоятельно в пределах существующего проекта. По готовности кратко обнови checkpoint ссылкой на спецификацию, как требует researcher-brief; не объявляй согласование, реализацию или расходный запуск выполненными. Сообщи владельцу путь результата и проверки, не переходи автоматически к следующему этапу.

## 8. Границы и первое действие

Разрешены относящееся к задаче чтение кода/сохранённых данных, read-only диагностика, официальные публичные документы и запись спецификации/её краткого checkpoint. Не исправляй runtime, код, рейтинг, DB/историю, env, ключи, бюджеты, конфигурацию и расписания. Не запускай Refresh, provider acquisition, платный AI, backfill, покупку данных, upload/публикацию, restart или Git-операции. Не запускай orchestration только ради проверки: существующий public builder может инициировать перевод. Не раскрывай секреты и private USD/позиции в промптах, логах или публичных результатах. Браузер лишь при необходимости, отдельная вкладка. Для будущего билдера fixture-записи только в guarded55432, никогда operational5432.

Первое действие: выполни чтение из раздела2 и проверь, не появился ли уже pilot-spec.md. Если появился — продолжи его по актуальному статусу, сохрани чужие правки. Затем адресно составь карту пригодных readers и пробелов по восьми пунктам researcher-brief; не начинай с повторного бэктеста, нового рейтинга или общего аудита Research. Продолжай доступное исследование самостоятельно и подготовь спецификацию до существенных вопросов владельцу.
