# Падающие unit-тесты — 30 ноября 2026

Срез 2 плана [Daily](daily-pipeline-plan-20261130.md). Тесты не менялись, это только список с классификацией.

## Ветка рабочей версии (`quality/check-fast`, от `journal/daily-context-v2` = код build `9yVfpG_IQAIpr3SOVh4wf`)

**Состав ветки.** Каталог `tests/` в снимке остался от коммита 25.10, тогда как `scripts/` и код — из runtime. Поэтому `scripts/check-tests.mjs` не находил `tests/_support/test-files.mjs`, и unit-этап **не запускался вовсе**. Значит, CI на GitHub для `runtime/2026-11-30` падает уже на unit-этапе: результат на GitHub не проверялся, `gh` не установлен. Срез 2 добавил этот вспомогательный файл.

**Итог:** `node scripts/check-tests.mjs unit` — 560 тестов, 532 pass, **28 fail**.

| Файл | Падений | Класс | Факт |
|---|---|---|---|
| `tests/market/pair-research.test.mjs` | 14 | Архивная функция | Pair research пропускается в Refresh («archived AI analysis is not executed») |
| `tests/market/pair-research-validity.test.mjs` | 4 | Архивная функция | То же |
| `tests/market/pair-research-status.test.mjs` | 4 | Архивная функция | То же |
| `tests/market/pair-research-queue.test.mjs` | 1 | Архивная функция | То же |
| `tests/fx-tracker/contracts.test.mjs` | 1 | Устаревшее ожидание | Каталог инструментов 28, тест ждёт 24 (каталог расширен) |
| `tests/journal/ui-contracts.test.mjs` | 1 | Устаревшее ожидание | RU-подпись «· TP» вместо ожидаемой «· цель» |
| `tests/fx-tracker/manual-refresh.test.mjs` | 1 | **Возможная регрессия** | После входа владельца возврат на `/`, тест ждёт `/journal` |
| `tests/journal/functional-regressions.test.mjs` | 1 | **Возможная регрессия** | То же правило возврата (`returnTo`) |
| `tests/journal/model.test.mjs` | 1 | **Возможная регрессия (целостность R)** | Закрытие с R без известного начального риска не отклоняется, тест ждёт ошибку `/initial planned/` |

Регрессии подтверждаются только тестами; намерение изменения не проверено. Разбор — отдельной задачей.

## Основной checkout (с чужим WIP)

По аудиту: 992 теста, 103 fail. Из них 57 — research и 37 — market. Эти же 57 и 37 падают на runtime. В checkout больше тестов, чем в ветке (новые тесты Notion, Daily AI, MT5), но они не закоммичены. Чтобы CI проверял актуальный код, нужен отдельный срез: перенести в ветку тесты, соответствующие рабочей версии, без тестов MT5 WIP.

## Lint и TypeScript

- **В ветке и в основном checkout** добавлена одна строка: исключение `backups/` в `eslint.config.mjs` и `tsconfig.json`. Незакоммиченные строки checkout сохранены.
- **Lint** всего дерева с `backups/`: 7–9 с, 0 ошибок (было: не завершался за 6+ минут).
- **tsc:** 0 ошибок в ветке (было: 1 287 в `backups/`). В основном checkout без `next typegen` остаются 3 ошибки `RouteContext` — это сгенерированные типы, их создаёт шаг typegen внутри `npm run check`.

**CI.** Workflow `.github/workflows/check.yml` уже есть и запускает полный `npm run check` с тестовой БД на каждый push. Второй workflow не добавлялся.

## Разбор «возможных регрессий» — 30 ноября 2026 (пункт 2)

Все пять падений, кроме архивных, оказались **намеренными изменениями поведения при устаревших тестах**. Регрессий в коде не найдено. Ветка `fix/stale-test-expectations` (`6b91bba`, поверх `quality/check-fast`) обновляет 5 ожиданий; код приложения не менялся, выкладка не нужна.

| Тест | Было в тесте | Сейчас | Доказательство намеренности |
|---|---|---|---|
| `journal/model` — R без USD-риска | Отклонить (`/initial planned/`) | Принимается; R не конечный — по-прежнему отклоняется | Решение 09.11: [journal-manual-r-verification-2026-11-09.md](journal-manual-r-verification-2026-11-09.md) — «UI and server permit manual R without USD», фиксированный начальный 1R |
| `journal/functional-regressions`, `fx-tracker/manual-refresh` — возврат после входа | `/journal` | `/` | `lib/positions/return-to.ts`: явная смена и комментарий «Unsupported destinations return to Home»; `/`, `/journal/new`, `/journal/notion` добавлены в allowlist; в основном checkout этот тест уже обновлён на `/`. Защита от внешних редиректов не ослаблена |
| `fx-tracker/contracts` — счёт каталога | 24 инструмента, 48 рядов | 28 и 57; Tracker по-прежнему 17 | +4 Daily FX пары (EUR/GBP, EUR/AUD, GBP/AUD, GBP/JPY); +9 рядов: crypto 24×7 H4/D1, XAU Sydney D1, 4 новых пары H4; ни один ряд не удалён |
| `journal/ui-contracts` — подпись закрытия | «· цель» | «· TP» | `MonthlyJournal.tsx`: явное сопоставление target→TP, stop-loss→SL (в октябре выводилось сырое значение причины) |

**Итог unit в ветке:** 560 тестов, 536 pass, **24 fail** = 23 архивный pair research + **1 настоящая несогласованность**.

**Найдено:** ряд `xau-usd.twelvedata.sydney.d1.v1` ссылается на сессию `td-xau-sydney-day-v1`, которой нет в `catalog.sessions`. Код использует id как константу (`lib/market/xau-session.ts`, `ingestion/daily_sma.py`), поэтому на работу Daily это не влияет; это пробел целостности справочника. **Не исправлено:** Daily SMA composition guard (`scripts/check-daily-sma-runtime.mjs`) закрепляет SHA-256 `data/market-catalog.json`. Правка каталога без пересчёта манифеста сломала бы Refresh и cutover; пересчёт — осознанное снятие защиты, нужно отдельное решение. Объявление сессии подготовлено на основе `sourceContract` ряда и проверено тестом, затем откачено.

**Исправлено 30.11 по решению владельца** (`fix/stale-test-expectations`, коммит после `6b91bba`). В `catalog.sessions` объявлена `td-xau-sydney-day-v1`: описание из `sourceContract` ряда и `lib/market/xau-session.ts`. В `data/daily-sma-runtime.json` обновлена **только** контрольная сумма каталога (`14e59320…` → `ad8a2df2…`), как при добавлении FX-пар 13.11; старая сумма совпадала с работающим runtime. Защита состава Daily проходит (64 файла). Каталог штатно разворачивается в guarded 55432. Unit рабочей версии: 560 тестов, **537 pass, 23 fail — только архивный pair research**. На 3000 не применено: поведение Daily не меняется, нужно лишь для целостности справочника при следующей выкладке.
