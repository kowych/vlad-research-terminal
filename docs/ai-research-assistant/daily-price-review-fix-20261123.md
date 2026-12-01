# Daily AI: устранение календарного отказа — 23 ноября2026

**Уточнение после приёмки шрифтов:** build `8uAaJhUJwG2HvydiUdrhR` содержал реальное визуальное изменение: test-font `fixture` попал в compiled CSS через build-env. Прежнее утверждение об отсутствии визуальных изменений было неверным, хотя UI source не менялся. Исправлено и адресно проверено в build `BljYWSJUb51seVS0Qjt8c`; [отчёт](daily-font-restore-20261123.md). Ниже сохранены факты первоначального календарного среза; его старый artifact больше не текущий.

**Применено к localhost:3000, build `8uAaJhUJwG2HvydiUdrhR`, 13:43 Warsaw.** Следующий обычный Refresh запускает владелец. В этом задании Refresh, AI/provider-запросов и новых списаний0.

## Узкое изменение

- Из `daily-ai-service.server.ts:production()` удалён только отказ `daily-price-review-required` из-за текущей даты. Проверки enabled/model=`gpt-6.1-sol`/medium/Standard сохранены.
- В `data/daily-ai-model.json` дата проверки обновлена на2026-11-23 как справочная, добавлены `priceReviewPolicy: reference-only` и официальные source URLs. Поле календарного истечения `priceValidUntil` удалено; это не продление срока.
- В composition обновлены только SHA этих двух файлов. Итого production delta —3файла; остальные2716source-файлов совпали с фактическим прежним runtime. MT5 source/migrations/API в кандидат не включены.
- Модель, prompt, schema, UI, история, guard524288/262144, output32000, shared policy, reserve/settlement, usage validation, dedupe/unknown holds, отсутствие retry/fallback не менялись.

## Тарифы проверены официально

Источники23ноября: [Pricing](https://developers.openai.com/api/docs/pricing), [GPT-6.1 Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol), [Prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching).

USD за1M токенов, Standard Responses:

| Band | Input | Cached read | Write30m | Write12h | Output |
|---|---:|---:|---:|---:|---:|
| ≤272000 input |2|0.10|2.50|5|10|
| >272000 input, весь request |4|0.20|5|10|15|

Существующий `assistant-pricing.ts` соответствует этим ставкам, включая disjoint read/write/ordinary и худший поддерживаемый write lifetime для reservation. Формулы/ставки не менялись. Pricing policy ID `standard-sol-2026-11-15` обозначает прежнюю неизменившуюся расчётную версию; новая дата проверки хранится отдельно. [Сохранённая сверка](../../backups/daily-ai-price-review-20261123/evidence/pricing-review.json).

## Проверки

- [Новый regression на точной production-функции](../../tests/research/daily-price-review.test.mjs): старый runtime воспроизводит отказ по дате; исправленный принимает2026-11-23 и2099-12-31 даже с legacy expiry2026-11-20. Все filesystem/key dependencies — mocks, никаких reserve/send. Disabled/неподдерживаемая модель/effort/tier отклоняются до I/O. Неверный usage не оценивается известной стоимостью. **3/3 PASS**, в том числе против source фактически собранного кандидата.
- [Guarded55432 integration](../../tests/research/daily-price-review.integration.mjs): один mock send→reserve+settlement2770microusd; второй вызов того же run не оплачивается; неподдерживаемый request0reserve/0send; некорректный usage→unknown hold, следующий запрос блокируется до оплаты. **3/3 PASS**, реальные вызовы0.
- Scoped lint, Next TypeScript/webpack build с запрещённым внешним transport и5432 — PASS. Composition60files PASS, Daily21/23inputs и deferred XAU D1 сохранены. [Evidence](../../backups/daily-ai-price-review-20261123/evidence/).
- Старые попытки retained `daily-wire`/`daily-sol` harness сохранены отдельно: fixtures на17инструментов не совместимы с нынешним каталогом21 (`levels` у отсутствующего instrument). Они не выдаются за PASS и не исправлялись вне scope. Новые профильные проверки accounting не зависят от устаревшей карточной fixture. Полный suite/браузерный аудит не повторялись: UI не менялся.
- Перед переключением подтверждены отсутствие active Refresh/AI/translation/publication/worker и действующие bindings; held существующие claim/price advisory locks. После переключения served static manifest совпал с build; Home/Daily/Journal200, guest Daily AI403, MT5 API404.
- Read-only fingerprints рабочих таблиц, ledger/agent responses, сессий, cache/history и env/provider credits совпали до/после. Failed run `01d65256-dae3-4601-ae4a-1c438387d228`,3сохранённые стадии включая snapshot/terminal, **точно не изменён**; у него model responses0/ledger0/cost0. Общий бюджет enabled, unknown holds0/held0 на итоговой проверке. Исходник не перепринимался и не перезапускался.

## Применение и возврат

Runtime: `backups/daily-ai-price-review-20261123/runtime`; listener68885. [Deployment receipt](../../backups/daily-ai-price-review-20261123/deployment.json), [точный delta](../../backups/daily-ai-price-review-20261123/delta.json), [source manifest](../../backups/daily-ai-price-review-20261123/source-manifest.json), [compiled manifest](../../backups/daily-ai-price-review-20261123/build-artifact-manifest.json).

Полный прежний runtime сохранён неизменным: `backups/about-trim-20261116/runtime`, build `zpQtDESFC0W2lwoIqtIFA`, включая `.next`, source, private bindings и Python environment. [RECOVERY](../../backups/daily-ai-price-review-20261123/RECOVERY.md) и guarded cutover умеют вернуть его без DB rollback; прежняя версия имеет известный date-expiry дефект.

**Владельцу можно выполнять обычный Refresh.** Новый живой ответ и его фактическая стоимость в этом срезе не проверялись. Старый failed run остаётся в истории; автоматического retry нет. Данных MT5, Journal и Daily старых ответов этот fix не меняет.
