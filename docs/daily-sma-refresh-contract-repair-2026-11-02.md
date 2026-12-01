# Daily SMA: исправление Twelve Data wire-контракта — 2 ноября2026

**Статус:**исправлено в исходниках, проверено offline и в guarded test55432. Рабочая загрузка с реального Twelve Data не подтверждена. Рабочий Next build `NxXe1vL4V-xbeOu5o21jq` не заменялся и не перезапускался. Основание — [сохранённое исследование](daily-sma-refresh-root-cause-2026-11-02.md); история job88c97182 и прежние accepted не переписывались.

## Что исправлено

- `daily_sma.py` разбирает документированные single success и GET symbol-map до OHLC. Global/member provider error, HTTP/JSON, missing member, неверные node/meta/values/status и конкретные symbol/interval/zone mismatches имеют разные причины. Не выбирает «первый подходящий» ответ; не раскрывает POST-batch wrappers. Частичный batch сохраняет пригодный соседний символ.
- Убрано выдуманное обязательное `meta.timezone`. Exact request context фиксирует endpoint, symbols, interval, outputsize, timezone/order и job/request IDs. H4 naive datetime означает UTC по явно отправленному intraday `timezone=UTC`, независимо от `exchange_timezone`. Явный несовместимый offset отвергается; UTC offset принимается. Неизвестный timestamp/profile не угадывается.
- Для D1 timezone override не считается гарантией UTC. Crypto/XAU D1 принимается только при metadata `exchange_timezone` из явных UTC aliases (`UTC`, `Etc/UTC`, `GMT`, `Etc/GMT`), совместимых с существующей UTC daily identity. Missing/non-UTC exchange zone не конвертируется и не переименовывает свечу — точный отказ. Даже London winter UTC-offset не подменяет постоянный UTC profile. Реальный XAU non-UTC D1 потребует отдельного решения о профиле; этот ремонт не сдвигает прежнюю сессию.
- Sydney07 FX/XAU H4 grid сохранён, включая DST; crypto — UTC24/7. H4 из FX не переводится в независимые UTC multiples-of4. FX D1 по-прежнему строится из той же H4-серии;20/21 closes, OHLC, закрытость, continuity/latest close, freshness и retention остаются в общем неизменённом SMA-калькуляторе.

Основание правил времени: [официальный time_series contract](https://twelvedata.com/docs/market-data/time-series) и [asset timezone defaults](https://support.twelvedata.com/en/articles/5745849-timezones). Wire fixture явно помечена synthetic/documented-shape, а не captured real response.

## Безопасная диагностика и credits

В существующей `fx_tracker_cache` добавляются immutable `daily:sma20:receipt:<job>:<request>:…` записи: planned, transport events и final per-member outcome. До identity failure уже доступны request/attempt, HTTP status, body size/SHA256, metadata/time-profile либо field failure с expected/observed. В Details ошибки источника хранится receipt reference. Отдельного API, публичного DTO, схемы БД, очереди или системы логирования не добавлено; owner SMA reader/public export не читают произвольные receipt keys.

Произвольные provider messages, raw exceptions/body/URL, Authorization/key/cookies/env и сырые rejected OHLC не сохраняются. Неизвестные metadata strings представлены типом/длиной/hash; известные symbols/intervals/IANA zones и безопасные ISO timestamps можно прочитать. Row rejections ограничены тремя безопасными diagnostics; counts сохраняются полностью.

`reservedCredits` — durable локальный резерв до HTTP. `reportedCreditsUsed/Left` — отдельно headers поставщика; missing/invalid header остаётся `null`, не0 и не подтверждённым балансом. Cumulative header semantics не выданы за самостоятельно вычисленный billed total; failed reservation не возвращается автоматически. Diagnostic write failure останавливает HTTP/следующие группы без скрытого повтора. Сохранён planned receipt + общий ledger остаются исходным evidence резерва.

В `request_td` receipt и `max_attempts` — явные local arguments, никогда не query parameters. Legacy return shape и обычные3 attempts не изменены; специальный прежний acceptance permit остаётся EUR/USD D1/60/1 attempt. Новый локальный bound допускает только уменьшение до1–3, не расширяет budget или старый permit. Summary prices теперь отдельно requested/received/reused/failed; доступность SMA и XAU partial не выдаются за download.

## Проверено

| Проверка | Результат |
| --- | --- |
| Python |10 contract tests +4 collector +26 provider/quota +12 price-location =52/52 PASS. Single/GET map без invented field; nested403/429, global/HTTP error, unknown status/wrapper/missing node, точные symbol/interval/zone/type failures; H4 UTC versus Sydney DST, crypto weekend, D1 ignored override, offsets, forming/future/invalid OHLC/conflicts; safe usage receipts и fail-closed diagnostic storage. |
| Настоящий связанный путь |Collector CLI/job binding/advisory lock → реальный `request_td`/JSON parser → реальный изолированный persistent Quota → collector/store → current SQL trigger/archive → shared SMA/retention/history. Подменён `urllib.request.urlopen`; виртуализировано только время ожидания тестового quota. Рабочий ledger не использовался. |
| Current DB |5/5 профильных guarded test55432 suites PASS: новый HTTP-contract, manual Refresh pipeline, базовый SMA, scope17, session preparations. После последнего изменения safe rejection diagnostics и member429 повторены затронутые2/2 PASS. Локальный reserve20 и4 synthetic HTTP в полном наборе17; повтор exact current windows без новых запросов. |
| Отказы/замена |BTC member403/429 не теряет успешный ETH; member429 не повторяет batch. По отдельности неверные metadata/shape/D1-zone/offset/global/HTTP/JSON не добавляют bars. Старые BTC accepted и XAU D1 exact сохранены; отдельный совместимый новый input заменяет BTC H4 на Short. Gap/thin archive остаётся unavailable; forming/future не пишутся как closed. Receipts прежнего job остаются exact. |
| Privacy/побочные эффекты |Ни fixture key/SECRET, ни Authorization/apikey/full URL в receipts.0 AI responses/budget events/Context side effects в тестах. Scope17 и семь disabled candidates без изменения. |
| Node/types/lint/build |101/101 профильных Node, TypeScript noEmit, scoped ESLint PASS. Отдельный production build `ZamsyYsf7R5gEDyOge0EM` в `/tmp/research-sma-contract-repair-build-THujWj`; рабочая `.next` не менялась. |

Evidence/before-копии/logs: `/tmp/research-sma-contract-repair-20261102/`. Hashes env, рабочей `.next/BUILD_ID`, catalogue/source/scope JSON и `daily-sma.ts` совпадают с началом задачи. Рабочая БД этим срезом не открывалась; все fixture writes только research_test/55432. Нет реального Refresh/API/AI/translation/upload, production restart, бюджета/расписаний/зависимостей/миграций либо Git операций. Чужой WIP сохранён.

## Что остаётся проверить одним отдельно разрешённым запросом

Предложение из исследования сохраняется: **один GET `/time_series`, `EUR/USD,BTC/USD`, `interval=4h`, `outputsize=24`, `timezone=UTC`, `order=desc`; максимум1 HTTP attempt и2 локальных symbol credits**, без retries/redirect follow-ups/pagination/fallback/full Refresh. Перед ним нужны отдельное датированное разрешение именно этого scope, свежая общая allowance и отсутствие конфликтующего job. Использовать существующий общий ledger и существующий no-redirect opener в ограниченном контроле; старый одно-кредитный EUR D1 permit не переиспользовать и не расширять.

Контроль должен подтвердить текущие реальные envelope/status, symbols/intervals/exchange zones, timestamps/grid/закрытость и usage headers либо дать точный безопасный отказ. Он не докажет задним числом body исторического job и не удостоверит XAU или D1/entitlement по H4-ответу. Не запускался автоматически.

**Граница runtime:**detached worker читает cwd, поэтому source Python-ремонт доступен будущему ручному worker и без Next restart; это не доказательство единой заново развёрнутой версии. Новая Next-сборка/summary не применена, следующий реальный запуск требует отдельного контролируемого разрешения. Не объявлять всю production-загрузку исправленной по этим offline fixtures.

## Later implementation — 10 November2026

The historical evidence/proposals above are preserved. The approved acquisition/crypto D1 slice is now applied to the actual journal-actions runtime, with24-file composition guard and full guarded55432 HTTP-path acceptance using its real source/Python. [Current runtime repair report](daily-sma-runtime-repair-verification-2026-11-10.md). No real Refresh/provider request was made; live acceptance remains pending the owner's manual Refresh. Old raw responses were not recovered; calendar and independent Macro repair remain outside this slice.
