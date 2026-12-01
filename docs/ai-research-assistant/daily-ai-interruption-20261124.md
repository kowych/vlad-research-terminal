# Daily AI: прерванный запрос и адресное продолжение — 24 ноября 2026

## Изменено и применено

Working3000 build **`LEeEoT37SRlgdErItHqcm`**, runtime `backups/daily-ai-interruption-20261124/runtime`, listener84587. Узкие14файлов поверх фактического `BljYWSJUb51seVS0Qjt8c`; корневой dirty checkout и MT5 WIP не применялись. [Точный delta](../../backups/daily-ai-interruption-20261124/exact-delta.patch), [manifest/deployment](../../backups/daily-ai-interruption-20261124/deployment.json).

Для invocation **`1fcee2e2-79e6-4a5a-ab5b-0e57cb475287`** run **`9dba9260-d096-479e-95da-aa0829d811f4`** сохранено разрешённое владельцем продолжение: append-only record **`5a2a6267-e3f7-4511-ae5d-a36c6dbe5346`**. Оно разрешает **новый ручной Daily**, не повтор оригинала, и не распространяется на другие unknown/активные попытки или другие функции. В будущих случаях рядом с существующим Refresh notice доступно одно явное owner-only same-origin действие. Оно только сохраняет подтверждение; Refresh/AI не запускает.

Исходные reserved/failed events, failed runs (включая последующий `1569b00f…`), raw/audit, snapshots/prior, выбранный сохранённый обзор и история не переписаны. Резерв **4573090microusd ($4.573090)** сохранён как верхняя оценка, **actual=null**, не расход. Один разрешённый read-only GET organization costs вернул403: configured credential не имеет доступа к organization billing. Без responseId/usage восстановить точную стоимость не удалось. Не подставлялись0, $0.50 или сумма резерва. [Billing receipt](../../backups/daily-ai-interruption-20261124/evidence/provider-cost-read.json), [точное разрешение и контроль оригиналов](../../backups/daily-ai-interruption-20261124/acknowledgement.json).

## Поведение после обрыва

- Сохраняется уникальный `X-Client-Request-Id` (invocation UUID) до transport; затем dispatch stage, `x-request-id` сразу после headers и raw response/responseId/usage при получении полного ответа — до settlement. Авторизация в evidence не записывается. Body/model/prompt/context/store:false не изменены.
- Worker остаётся detached от браузерного запроса; его AbortSignal не берётся из вкладки/HTTP request. Закрытие вкладки/сети клиента не отменяет независимый worker. Собственный timeout/сетевой сбой провайдера завершается failed без retry.
- Execution lease и сохранённые PID+process birth защищают живую попытку. SIGTERM/SIGINT прерывают transport и позволяют сохранить terminal unknown. После SIGKILL/startup/следующего явного owner action/child exit восстанавливается только попытка без lease с доказанно умершим owner. GET показывает умершего worker как interrupted без записи в БД. Для legacy без owner применяется существующий terminal/10min-heartbeat критерий; при неопределённости живой worker не снимается.
- Записанный контракт persist-before-transport отличает доказанный no-send (known0) от possible-send (unknown). Старые попытки без такого доказательства остаются unknown. Аварийная попытка не отправляется заново.
- Поздний проверенный usage может сохраняться отдельным идемпотентным usage-reconciliation evidence. Старый failed event остаётся null; общий учёт использует effective actual ровно один раз вместо оценки. Конфликтующий/неполный usage не принимается. Для старого реального invocation reconciliation не создавался — usage отсутствует.

`X-Client-Request-Id` — диагностика для Support, **не idempotency key**, не гарантия получения ответа/стоимости и не защита от повторной оплаты. [Официальный контракт](https://developers.openai.com/api/reference/overview#debugging-requests). Новых retries, новых денежных caps и изменения OpenAI storage policy нет.

## Проверено изолированно

**10/10 guarded55432 integration +5/5 offline/renderer**, scoped lint без ошибок, production webpack + TypeScript PASS; composition64files PASS. [Integration](../../backups/daily-ai-interruption-20261124/evidence/final-integration.txt), [offline](../../backups/daily-ai-interruption-20261124/evidence/offline.txt), [build](../../backups/daily-ai-interruption-20261124/evidence/build.log).

| Сценарий | Результат |
|---|---|
| Already-aborted до reservation; ошибка beforeSend | 0 reserve/0 send; либо reserved→known0 без send соответственно |
| Headers получены, body/network оборвался | Сохранён x-request-id; actual unknown, 1 mock send, без retry |
| Exact confirmation, reload/restart state, повтор ACK | Одна запись подтверждения; старый ledger/snapshot неизменны; новый ручной mock run разрешён |
| Повтор старого run; другой unknown; активная lease/попытка | Повтор/обход отклоняются; живой worker не завершается recovery |
| Реальный отдельный synthetic child + SIGKILL/SIGTERM | Unknown сохраняется, running завершается, restart/recovery идемпотентен; внешнего transport нет |
| Поздний raw usage; повтор; конфликт/invalid usage | Actual2770microusd учитывается один раз, original failed=null; конфликт/invalid отклонён |
| Обычный успешный mock | Прежний расчёт2770microusd; client/provider/response IDs и usage сохранены |
| Owner API, guest/cross-origin, malformed confirmation | Owner работает; guest/cross-origin403, malformed400; подтверждение не запускает AI |
| RU/EN notice/action и browser independence | Адресный renderer + source contract: native button, существующий стиль; request.signal не передаётся, detached/unref сохранены |

Не выполнен новый полноценный browser UI pass или реальный эксперимент с закрытием рабочей вкладки. Независимость подтверждена неизменённым detached transport-контрактом и отдельными child-process тестами; вкладка владельца не использовалась. Проверки не являются подтверждением нового живого ответа модели.

## Фактически проверено после применения

Served build/manifest совпали; Home/Daily/Journal200, read-only Refresh status200, guest DailyAI и continuation403, MT5 API404. Все11отдаваемых WOFF2 SHA совпали с genuine Geist/Geist Mono reference; fixture fonts отсутствуют. Model Sol medium/Standard, output32000, guard524288, calendar-expiry fix прежние.

До/после cutover25protected controls совпали. После адресного ACK все исходные assessment records, ledger, agent responses, cache/snapshots, Journal/positions, sessions/bindings и provider credits совпали. Два owner-store чтения сохранили selected/history; GET/reload не создают ACK/usage/reservation. Финальные HTTP reads не изменили данные. [Final read check](../../backups/daily-ai-interruption-20261124/evidence/final-read-check.json).

Фактический manual-Daily guard: unknown1 / acknowledged1 / blocking0. **Работа разблокирована для нового ручного Daily.** Неизвестный резерв остаётся учтённым; другие функции по-прежнему не получают автоматического обхода unknown. Новых Refresh, inference/translation/market-provider calls, резервов, списаний, миграций и Git-действий0. Единственное изменение рабочей БД — разрешённая append-only отметка.

## Recovery и ограничения

Предыдущий полный runtime **`BljYWSJUb51seVS0Qjt8c`** сохранён без изменений в `backups/daily-ai-font-restore-20261123/runtime`, включая compiled artifact, genuine fonts, private bindings, Python environment/provider link. [Recovery](../../backups/daily-ai-interruption-20261124/RECOVERY.md) проверяет известный listener, manifests и отсутствие активных задач; откат не восстанавливает БД и не удаляет данные. Старый backend игнорирует новую отметку и может снова блокировать Daily — это явно указано, holds нельзя удалять ради rollback.

Старый фактический расход остаётся неизвестным. Полезность и стоимость следующего живого ответа здесь не проверены. Следующий шаг владельца: reload Daily и обычный ручной Refresh, без повторного запуска старого run. Самостоятельно Refresh не запускался.
