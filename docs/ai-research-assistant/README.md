# Daily AI: действующее решение

Состояние на **16 ноября 2026**. [Общий checkpoint](../project-overview.md) · [roadmap](../research-roadmap.md) · [краткий итог реализации](implementation-report.md).

## Пользовательский путь

1. Владелец запускает обычный Refresh Daily.
2. Приложение сохраняет доступные данные и их ограничения.
3. Один запрос анализирует все 17 инструментов на 3–5 дней; используются snapshot и последний завершённый предыдущий день.
4. Daily показывает 0–5 точек и раскрываемые карточки с Long/Short/Unclear, сценарием, зонами и источниками.
5. Решение об участии и подтверждение на H1 остаются владельцу.

Повторное чтение/reload не вызывает AI. Автоматического retry и добора точек до квоты нет. Partial data не равно провалу всех карточек.

[Путь данных и добавление пар](../daily-data-pipeline.md). Список остаётся17; в коде prompt/schema/приёмка теперь следуют configured universe, без отдельной константы17.

## Данные и разделение ответственности

Приложение рассчитывает и связывает со свечами S/R, простой OB, Fib0.5, untouchedH4FVG, сравнительные ставки и календарный контекст. Оно выводит точные границы, ожидание и отмену сценария. Модель выбирает допустимые сценарии/POI и объясняет механизм, препятствия и причину внимания.

- H4/D1, SMA, S/R, FVG и Fib — один ценовой канал, не независимые подтверждения.
- FVG сохраняет legacy геометрию/first-touch lifecycle; использованные/непроверенные зоны не выдаются за untouched.
- Exact Fib0.5: подтверждённый локальный pivotA и developing extremeB из последующих закрытых H4.
- Unknown lower support для Short обычно означает watch; узкое утверждённое confluence-исключение описано в [текущем overview](../project-overview.md#текущий-daily-ai).
- Scenario/POI только из собственных supplied IDs. Missing D1 alone не запрещает ограниченный H4; XAUD1 отложен.
- EN/RU — один анализ с общими решениями; ошибка перевода ограничивает отдельное поле.
- Хранятся original input/output, prior, source facts, ошибки, corrections и ledger. Внутренние рассуждения модели не выводятся из наличия citation.

## Текущая модель и ограничения

`gpt-6.1-sol`, reasoning medium, tools пусты, один shared EN/RU запрос. Daily guard524288bytes, output32000tokens, timeout600s; конфигурация manual-no-app-dollar-cap, без automaticretry. Конфигурацию/тарифы сверять перед отдельной сменой модели, не переносить цифры из исторического Luna-пилота.

Последний рассмотренный live run8395253d… стоил$0.377216. Это фактический расход одного среза, не фиксированный тариф на все будущие Refresh.

## Где читать код

| Область | Файлы |
|---|---|
| Сбор и исполнение | daily-ai-service.server.ts, daily-ai-store.server.ts |
| Prompt/schema/input | daily-ai-model.ts, daily-ai-projection.ts, daily-ai-wire.ts |
| Зоны и контекст | daily-ai-zones.ts, daily-ai-price-context.ts, daily-ai-scenario.ts |
| Приёмка/язык | daily-ai.ts, daily-ai-evidence.ts, daily-ai-text-check.ts, daily-ai-language.ts |
| Отображение | components/DailyAi.tsx, components/FxTracker.tsx |

Пути lib-файлов выше относительно `lib/research/` из корня проекта. Полные доказательства искать по ссылкам из [implementation report](implementation-report.md).

## Качество и история

- [Первый live Fib/FVG review](daily-ai-live-review-20261115.md).
- [Следующий live review нового prompt/location](daily-ai-editorial-live-review-20261115.md).
- [Learning case001](learning-case-001.md) — учебный сохранённый case и уточнения владельца, не полный benchmark.
- [Предыдущий полный implementation report](../history/2026-11-15/ai-implementation-report.md).
- [Прежний pilot index](../history/2026-11-15/ai-assistant-README.md).

A1–A4, pilot-spec, старые brief/decisions/center-log относятся к исходному контекстному AI-пилоту. Они сохранены; старое разрешение «один overview+одно уточнение» не является действующим разрешением нового платного прогона. Отдельный `/research/assistant` и нынешний Daily не следует смешивать.

Работающие guards/tests не доказывают прибыльность. Полезность оценивается по сохранённым случаям и обычному использованию. Новые задания не должны добавлять детекторы/поля/вызовы без конкретной нужды.
