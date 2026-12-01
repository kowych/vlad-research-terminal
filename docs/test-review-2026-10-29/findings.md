<a id="infrastructure"></a>
## 4. Проблемы инфраструктуры и доказательства

1. **P1 — тестовая foundation отстаёт от текущего Journal.** [check-db-init.mjs:12](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/check-db-init.mjs:12) исполняет `database/schema.sql` + seed/catalog, но не current migration chain; [конец schema.sql](/Users/vladmuklanovich/Desktop/vlad-research-terminal/database/schema.sql) заканчивается066. [Journal HTTP:45](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/journal/persistence-http.mjs:45) добавляет067/068 сам; export/publication/translation создают собственный упрощённый Journal DDL. Read-only запрос к **research_test / research_test_runner** подтвердил: `information_schema.columns` для public journal_months/journal_memberships/journal_image_links пуст. Это факт о test foundation; working5432 не проверялся и не менялся. Нельзя считать произвольную LIKE/ручную schema доказательством работы текущей ревизии.

2. **P1 — LIKE не воспроизводит рабочие FK/triggers.** `CREATE TABLE ... LIKE public... INCLUDING ALL` переносит не все application invariants; FK и triggers требуют отдельного создания. В public test schema сейчас99 FK и38 user triggers; среди существующих `market_http_*` test schemas есть варианты с0 FK, а с добавленным Journal — с7. Это не сравнение одинакового числа таблиц, а подтверждение, что наличие «реального PostgreSQL» ещё не означает наличие production invariants. Примеры: [manual-refresh-http:20](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/manual-refresh-http.mjs:20), [public export:6](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/public-site/export.integration.mjs:6). Исправление — один способ создать пустую изолированную schema по текущей deploy/migration цепочке, с реальными constraints/triggers. Не переписывать сами исторические миграции и не накатывать ничего в working DB в рамках этого ревью.

3. **P1 — актуальный quality gate вызывает устаревший refresh lifecycle.** [lifecycle post:77](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/lifecycle.integration.mjs:77) отправляет запрос без owner cookie и ожидает202. Дальше требует `?scope=prices/daily/analysis/all`. [Текущий POST:17](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/api/fx-tracker/refresh/route.ts:17) сначала проверяет owner session, а любой scope отклоняет400. Это несовместимость контрактов по коду; runtime этот долгий integration в ревью не запускался. [check.mjs:90](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/check.mjs:90) всё ещё его запускает. Новый owner manual-refresh-http в quality gate отсутствует. Сохранить уникальные crash/last-good проверки в текущем workflow, а старый runner убрать.

4. **P1 — тесты обходят проверяемый production-код.** [manual-refresh-http:35](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/manual-refresh-http.mjs:35) переписывает credential preflight на `if(false)` и подставляет весь worker; [manual-pipeline:56](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/manual-pipeline.integration.mjs:56) заменяет business modules/classification/research; [country-news-http:29](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/country-news-http.mjs:29) вставляет503 в source route. Оставлять настоящий coordinator, store, query, validation и handler; заменять только внешние provider/AI/upload transport либо явный fault boundary. Synthetic verifier может доказать обработку его решения, но не способность модели различать истинные/ложные утверждения.

5. **P1 — новый код может остаться без обязательной проверки.** [check.mjs:36](/Users/vladmuklanovich/Desktop/vlad-research-terminal/scripts/check.mjs:36) собирает Node units только из fx-tracker/calendar/market/positions/tooling/journal; integration/Python перечисляет вручную. По текущим scripts **20 наборов вне обычного check**:19 Node modules, перечисленных ниже, и `tests/market/currency-policy-news.test.py`. Внешний `tests/providers/legacy-guards.test.py` отдельно исключён намеренно: это opt-in с явным SOURCE, а не забытый Research runtime test. Прототип и public units включались в наш отдельный offline run; вывод `npm run check` этого не доказывает. Не надо запускать всё историческое: после чистки один bounded entrypoint должен запускать ровно согласованный набор.

```text
app/prototype/notebook/journal-model.test.mjs
tests/fx-tracker/manual-pipeline.integration.mjs
tests/fx-tracker/manual-refresh-http.mjs
tests/market/context-http.mjs
tests/market/country-news-http.mjs
tests/market/daily-scenario-contract.integration.mjs
tests/market/daily-scenario-packet-http.mjs
tests/market/daily-scenario-pilot.integration.mjs
tests/market/evidence-http.mjs
tests/market/macro-fx-http.mjs
tests/market/prices-http.mjs
tests/market/rbnz-recovery.integration.mjs
tests/market/rbnz-transport.integration.mjs
tests/positions/owner-http.mjs
tests/positions/session-http.mjs
tests/public-site/export.integration.mjs
tests/public-site/publication.integration.mjs
tests/public-site/snapshot.test.mjs
tests/translation/author.integration.mjs
```

6. **P1 — isolation negative tests проверяют несколько отказов одновременно.** [check-environment:35](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/tooling/check-environment.test.mjs:35): все9 unsafe targets без валидного instance marker, часто также с неверными role/port. In-memory mutation убрала только hostname guard; все9 исходных cases по-прежнему отклоняются, но полностью валидный baseline с единственной ошибкой remote hostname теперь принимается. Репозиторий не мутировался; это локальная mutation probe, не полный mutation test suite. Negative cases строить от valid baseline, ломая ровно одно условие.

7. **P2 — мнимые runtime tests.** [baseline.test:8](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/baseline.test.mjs:8) и следующие4 declarations исполняют только legacy-reference.txt через replay, production не импортируют. [cache.integration.sql:25](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/fx-tracker/cache.integration.sql:25) тестирует upsert, написанный внутри самого теста. [refresh-access.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/refresh-access.ts) и [daily-read-cache.ts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/fx-tracker/daily-read-cache.ts) больше не импортируются рабочими app/lib/scripts. Их тесты не защищают текущие request paths. Native production parity оставить один раз; архивные oracle/data/evidence сохранить.

8. **P2 — non-hermetic scenario suite.** [pilot.integration:8](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/daily-scenario-pilot.integration.mjs:8), [contract.integration:10](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/daily-scenario-contract.integration.mjs:10) и [packet-http:18](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/daily-scenario-packet-http.mjs:18) зависят от private `/tmp/research-scenario-private`, сохранённого preview-location, packets/receipts и фиксированного3196. Это воспроизводящие диагностики конкретного retained окружения, не самостоятельный regression suite на чистом checkout. Нужен один минимальный sanitized committed regression corpus + собственная schema/port/state; private материалы не переносить в репозиторий.

9. **P2 — source/JSX/copy вместо behavior.** Journal AST `count>15`/`count>90`, exact RU strings, font props, prompts regex, проверка `if(publicSnapshot)return` не переживают эквивалентную переработку и часто не доказывают заявленную гарантию. В полном реестре они выделены на удаление или разделение: useful safety contract сохранить по status/data/result; UI copy/formatting/specific DOM shape убрать.

10. **P2 — ложноположительное исключение fixture harness.** [stats-nz:94](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/market/stats-nz.test.py:94) считает FileNotFoundError/AssertionError/KeyError успешным отказом устаревшего workbook. Такой тест может быть зелёным из-за отсутствующего fixture. Указывать domain error и reason; ошибки сборки теста должны падать.

11. **P2 — ручной safety manifest неполон.** [database-entrypoints.json](/Users/vladmuklanovich/Desktop/vlad-research-terminal/tests/_support/database-entrypoints.json) не содержит пять фактически guarded modules: daily-scenario-contract.integration, providers/acceptance.integration, public-site/publication.integration, tooling/database-isolation.integration, translation/author.integration. Сам guard в них есть; это найденный пробел в проверке entrypoint, не обнаруженный обход sandbox/DB isolation. Убрать необходимость поддерживать два расходящихся списка.

12. **Стоимость монолитов и повторов.** persistence-http, lifecycle, manual-pipeline, monetary-support, pair integration наращивают одну stateful цепочку; ранняя ошибка скрывает все последующие assertions. Нужны именованные независимые existing-outcome scenarios и общая лёгкая fixture factory. Не заменять это декартовым произведением endpoint×currency×locale×timeframe×все ошибки. Exact integer/price business examples оставить, matrix повторяющейся orchestration — сжать. Общий request/session smoke выполнять один раз на группу routes, сохраняя уникальные route-level authorisation checks.

<a id="verification"></a>
## 5. Что проверено и что не установлено

- **Node:** все83 `.test.mjs`, включая prototype и public-site, отдельно от штатного check: **689 pass,0 fail,0 skipped**,23.15s. Использовалась `checkEnvironment(...,{fast:true})`: DB targets удалены, provider/AI keys очищены. Это не результат полного `npm run check` и не доказательство работоспособности backend.
- **Python:**31 локальный test file, каждый отдельным `.venv/bin/python -B` в том же очищенном окружении: **238 выполненных pass,37 DB cases skipped,0 fail**. External legacy SOURCE suite не запускался; Brain не читался.
- **PostgreSQL:** только read-only metadata в подтверждённой `research_test`/`research_test_runner`, port55432, через существующий `test-db.mjs` и guard. Ни fixture writes, ни migrations, ни изменения operational5432 не выполнялись. Обнаружены отсутствие Journal public tables и различия количества constraints/triggers в существующих test schemas.
- **Mutation probe:** только in-memory копия checkEnvironment; подтверждён blind spot группы unsafe-target tests. Ни production, ни test source не менялись.
- **Статический анализ:** чтение157 active test modules и связанных fixtures/loaders/runner/bootstrap/routes/current production modules; ratings привязаны к исходным file:line. Параметризованные declarations показаны группой,42 top-level integration scripts — отдельными procedural modules. Fixtures/support, исторические docs/reports и provider reference не подсчитаны как самостоятельные tests; проверены там, где от них зависит тест. Старые evidence/backup copies не являются действующим suite.
- **Полный backend/HTTP suite не запускался.** В частности, фактическое runtime-падение lifecycle и поведение всех handlers на полностью current DB здесь не подтверждены: несовместимости обоснованы кодом, а schema drift — фактическим read-only запросом. Создавать дополнительные окружения и переписывать tests ради получения зелёного полного прогона означало бы начать следующий этап вместо запрошенного review.

Зелёный offline run совместим с серьёзными blind spots: он не исполняет37 Python DB cases и не доказывает, что current handler работает с полной current DB. Полезные unit tests parsers/arithmetic/causality/consent/privileges остаются. Не нужен coverage target, новый endpoint или новый test framework.

## 6. Ограниченный порядок последующего изменения

1. Единая test schema текущей deploy ревизии и один согласованный runner; не трогать working DB/старые schemas/evidence.
2. Исправить current owner/session/refresh API suite; перенести туда только уникальные persisted outcomes из fake/historical harness.
3. Удалить48 перечисленных declarations/groups и ненужные UI assertions из251 rewrite-групп, сохранив перечисленные уникальные contracts. Это не обещание удалить299 runtime tests: counts параметризованных прогонов и итоговое число replacements станут известны при реализации.
4. Self-contained scenario/publication/translation regression, один общий ledger race contract; stub только внешних transports. Никаких paid AI/provider/deploy calls.
5. Один bounded full gate на test DB; targeted mutation checks только по найденным спорным guarantees. Не начинать бесконечный audit/matrix/coverage-проект.

В процессе ревью параллельно изменились manual-pipeline.integration.mjs и daily-scenario-packet-http.mjs. Добавленные real scenario/store/ledger и atomic batch reserve cases перечитаны и учтены; количество declarations/groups осталось938. Эти изменённые procedural integrations не запускались. После чтения параллельных правок повторён bounded offline run:689 Node pass и238 Python pass/37 skipped; результаты совпали с первым запуском. CSV source_hash фиксирует конкретный рассмотренный снимок; более поздние изменения требуют только локальной переоценки diff.

Ревью завершено как документ. Само сокращение и переписывание suite не выполнялось.
