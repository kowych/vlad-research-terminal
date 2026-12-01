# Компактный owner Daily — план для билдера

12 ноября 2026. **Рекомендация: оставить существующую сетку инструментов, убрать общую панель Daily AI и техническое представление SMA; в карточке показывать один сохранённый AI-вывод и AI details.** Статус: план, не реализация и не разрешение рабочего применения.

## Основание и проверенные факты

Основание — [brief владельца](daily-ui-cleanup-researcher-brief.md), текущий checkpoint и [implementation report](implementation-report.md). Последняя записанная рабочая сборка — **`PlRZzBeEypwIirzOed_dq`**, `backups/daily-ai-highlight-fix-20261111/runtime`; её применение/восстановление принято по отчёту. Самостоятельно прочитан сохранённый BUILD_ID и побайтово сверены 10 относящихся к плану файлов checkout с этим runtime: компоненты Tracker/AI/SMA с CSS, Daily page, Daily AI contract/reader и RU-словарь — совпадают. Работающий процесс и operational DB для планирования не открывались.

Проверены текущие условия rendering и все раскрытия этого пути. [Reader](../../lib/research/daily-ai-store.server.ts) по умолчанию возвращает последний `completed` с `unknownCalls===0` в `selected`, независимо от более нового `latest` running/failed. [Hook](../../components/DailyAi.tsx) читает сохранённые ответы GET-запросами; новая генерация не является действием карточки. Это поведение сохранить.

В локальном [исходном сохранённом model JSON](../../backups/daily-ai-first-failure-20261111/model-result.json) независимо подтверждены **17 entries / 5 interesting / 3 highlights**: `usd-jpy`, `aud-usd`, `gbp-usd`. По отчёту именно этот неизменённый результат восстановлен. `interesting` не означает наличие точки. Старые Research Assistant R1–R5 и четырёхпарный интерфейс не являются предметом этого cleanup.

Браузер и отдельный прототип для плана не нужны: решение следует из существующей разметки и данных. Реальное новое расположение/focus ещё не проверены — это обязательная приёмка будущего кандидата.

## Один рекомендуемый вариант

Требования владельца: убрать глобальный AI block целиком; три приоритетные точки; первым в раскрытой карточке Long/Short/Unclear из AI; убрать самостоятельные технические панели; сохранить данные/историю и платный workflow.

Решение ресёрчера — следующая локальная компоновка, без перестановки инструментов и изменения сетки:

```text
[Классы активов]                         [Refresh]
[Поиск инструмента]   17 markets   [Expand all]
Только при необходимости: короткое сообщение о загрузке/ошибке/старом AI.

USD/JPY                                  ●  −
Ближайшее календарное событие — существующая строка/ссылка
─────────────────────────────────────────────
Long                                      ← жирно, первым в теле
Сохранённый короткий AI-тезис целиком.
▸ AI details
Context · Record in journal

EUR/USD                                     +
```

Сохранить существующие линии, шрифты, отступы карточек и responsive-сетку 3/2/1. В шапке справа — одна trailing-группа: **точка, зазор 10px, существующий +/−**; название слева, группа `margin-inline-start:auto`, не сжимается. Календарь остаётся отдельной строкой под названием, со своими ссылками. Не добавлять цветные полосы приоритета, отдельные badges или повторное «highlighted» в теле.

Точка — заполненный круг **6×6px** цвета `var(--foreground)`, различимый в обеих темах. Это часть существующего `<summary>`, не кнопка и не отдельная tab-stop. Дать доступное имя **«Приоритет AI» / “AI priority”**, например через `role="img"` и `aria-label`, а не один hover-title. При показе прежнего результата имя уточняет: «Приоритет сохранённого AI от …». Сам круг не `aria-hidden`, если его смысл больше нигде доступно не подписан. +/− остаётся декоративным знаком раскрытия; Enter/Space работают на нативном summary. Нажатие на точку раскрывает ту же карточку, не запускает другое действие.

В раскрытии: один `<strong>` с Long/Short/Unclear, следующий абзац — **исходный `entry.thesis` без переписывания, перевода, CSS-обрезки или нового AI-summary**. Существующий контракт уже ограничивает thesis 500 символами. Убрать конкурирующий заголовок `AI · вверх/вниз`, disposition/date-строку и дублирующую рамку/верхний отступ AI-panel. **AI details** — одно главное дополнительное раскрытие, с этим коротким названием в RU и EN; внутренние подписи локализованы, сохранённый текст остаётся на языке запуска.

## Единая версия и направление

В `FxTracker` один раз определить `displayedReview` из **default `view.selected`**, только при `completed`, известном расходе, наличии `result` и `snapshot`. Передавать тот же объект в header marker и `DailyAiCard`. После удаления selector не выбирать автоматически `latest`, `history[0]`, `previous` или первый `interesting`; запрос по умолчанию остаётся без `?id`. Удаление визуального selector не означает удаление history API или архивных записей.

| Выход AI | Видимый результат |
|---|---|
| `displayedReview.result.highlights.includes(instrumentId)` | Точка; максимум 3 на всей доске, независимо от поиска/фильтра. Не добирать до трёх из видимых карточек |
| `entry.direction === 'up'` | **Long** |
| `entry.direction === 'down'` | **Short** |
| `entry.direction === 'unclear'` | **Unclear** |
| Нет пригодного сохранённого entry/host | Короткое сообщение «AI-вывод пока недоступен»; без направления, точки и пустого AI details |

Long/Short/Unclear — буквальные названия в обеих локалях, как запросил владелец. Для FX это направление отображённой пары; не переинвертировать USD/JPY и не вводить отдельные правила для XAU/BTC/ETH. Не обращаться к `smaState.bias`, `cross`, legacy `verdict` или текущей цене для вычисления этой подписи. `insufficient` с существующим `direction:unclear` — настоящий **Unclear** с исходным объяснением; отсутствие результата — не Unclear.

При обновлении заменять единую версию целиком: точка, направление, thesis, POI, change и current/prior source anchors принадлежат одному `state.id`. Новые live-календарные reminders сохраняют своё прежнее значение и не выдаются за источник более старого AI-вывода. Источники AI продолжают ссылаться на его frozen snapshot.

Контрольный сохранённый результат:

| Инструмент | Заголовок в раскрытии | Точка |
|---|---|---|
| USD/JPY | Long | Да |
| AUD/USD | Short | Да |
| GBP/USD | Short | Да |
| EUR/USD, NZD/USD | Short | Нет, хотя оба `interesting` |
| XAU/USD | Unclear | Нет; нельзя заменить на Short из H4 |

## Что удалить, оставить и изменить

| Элемент сейчас | Решение для owner Daily | Причина/сохранённая возможность |
|---|---|---|
| `DailyAiOverview` целиком | **Удалить rendering и больше нигде не переносить** | Уходят заголовок/next 3–5 days, инструкция Refresh, latest attempt/status metadata, history/select, стоимость, язык, общая summary, список highlighted, no-previous-day. Не делать нового большого disclosure вместо него |
| Внешний `<details>` карточки инструмента | **Оставить** | Одна привычная точка раскрытия; сохранить Expand/Collapse all и состояние открытых карточек |
| `DailySmaCross` в шапке | **Убрать из owner rendering** | Не конкурирует с приоритетной точкой/AI direction; исходный расчёт cross остаётся |
| `DailySma`: H4 bias, D1 bias, last Refresh | **Убрать самостоятельную панель** | Не показывать второе направление и техническую шапку раньше AI |
| `DailySma` → Details/Подробности | **Убрать из owner rendering** | Уходят расчётные инструкции, outcomes, H4/D1 panels и обе вложенные таблицы «20 calculation closes» |
| `Previous Daily history` → legacy `PairResearch` | **Убрать эту owner-ветку** | Вместе с ней уходят Historical analysis/Analysis limitations из legacy UI. Не удалять записи или сам shared компонент |
| `DailyAiCard` headline/повтор `highlighted`/disposition/day | **Изменить** | Только жирное направление и thesis; дата среза/ограничения — внутри AI details, исключения старого результата описаны ниже |
| `AI details` | **Оставить и уплотнить** | Причины → противоречия → ближайшие риски → POI → пересмотр → содержательное изменение с предыдущего дня → пробелы данных → источники |
| `Sources and dates`, вложенный `Raw fact` | **Оставить внутри AI details** | Это доказательства, не duplicate Details. Current/prior ссылки раскрывают нужный факт и дают focus; raw H4/D1/SMA/bars остаются в глубине источника |
| `Refresh Details` над фильтрами | **Убрать в compact owner режиме** | Не переносить таблицу этапов, timestamps и publication metadata в новую панель. Полезные running/error/action-needed сведения вынести в короткое сообщение рядом с Refresh |
| `Refresh needs attention. See Details.` | **Заменить в owner-ветке** | Не оставлять ссылку на исчезнувший UI. Legacy/guest ветку и общий перевод `Details` не удалять ради этой задачи |
| Calendar reminders/notice, Context/Journal, поиск/фильтры/порядок | **Оставить** | Пользовательские функции и границы доступа не меняются |
| SMA/D1 readers, сбор, snapshot/model input, saved result/history/ledger | **Оставить без изменений** | Чистится представление, не подготовка анализа и не хранилище |

В AI details не выводить пустые списки/заголовки; не создавать списки «Нет противоречий». Отсутствие выбранных POI — одна строка «Обоснованные POI не выбраны», а не выдуманные уровни. Содержательные limitations и предупреждение partial calendar/непроверенного времени сохранить. При наличии previous оставить короткую секцию изменения с `e.change.reason` и previous citations. При `change.status:first` без previous убрать отдельный заголовок/статус сравнения и host-сообщение «Нет предыдущего дня»; исходный непустой `e.change.reason` оставить одним обычным абзацем в конце AI details. Так уникальное ограничение не потеряется и не потребуется классифицировать или переписывать текст модели.

Срез **`state.snapshot.asOf.localFacts`** и день обзора показывать в AI details с понятной подписью и Europe/Warsaw. Не выдавать время reload, append-only revalidation/correction или текущий SMA GET за время нового AI-анализа. Не добавлять глобальную launch-language/cost строку обратно. Исходный язык и все суммы остаются в данных/API; локальный переключатель интерфейса не переводит сохранённый thesis.

## Состояния без служебной панели

Одна **условная текстовая область у существующего Refresh**, до списка карточек: без собственного заголовка, контейнера-панели, истории и `latest attempt`. Обычно пустая. `role="status"`/`aria-live="polite"`, для новой ошибки `role="alert"`; не озвучивать каждое polling-событие. На mobile текст переносится, не обрезается ради одной физической строки. Связанные data+AI проблемы можно выразить двумя короткими предложениями, не теряя важную ошибку из-за приоритета одного статуса.

| Состояние | Сообщение RU / EN и поведение карточек |
|---|---|
| Первый GET, saved state ещё неизвестен | «Загрузка сохранённого AI…» / “Loading saved AI…”; без точек и искусственных направлений. Не запускать генерацию |
| Нет saved AI, нет run | «AI-вывод ещё не сохранён.» / “No saved AI conclusion yet.” Если ручной Refresh доступен, достаточно существующей кнопки, без нового обучающего блока |
| Первый AI-run | «Данные сохранены; AI-вывод готовится.» / “Data saved; AI conclusions are being prepared.” Пустые карточки с коротким ожиданием, не Unclear |
| Refresh/data или AI running, last success есть | «Обновление выполняется; показан AI от {срез}.» / “Updating; showing AI from {cutoff}.” Сохранить старые точки/выводы одной версии, не подсвечивать их как обновлённые |
| Новый AI failed, last success есть | «Новый AI-вывод не получен; показан обзор от {срез}. Автоповтора нет.» / “New AI conclusions unavailable; showing review from {cutoff}. No automatic retry.” Не подменять карточки failed-версией |
| Нет last success, новый run failed | «AI-вывод не получен. Автоповтора нет.» / “AI conclusions unavailable. No automatic retry.” Без directions/dots |
| Unknown outcome/cost | Коротко «AI не завершён; расход требует проверки. Автоповтора нет.» / “AI did not finish; cost needs review. No automatic retry.” Без суммы и кнопки повторной оплаты; last success сохраняется с датой |
| Read error | С already loaded success: «Не удалось проверить обновление AI; показан обзор от {срез}.» / “AI update could not be checked; showing review from {cutoff}.” Без loaded success: «Сохранённый AI временно недоступен.» / “Saved AI temporarily unavailable.” Не очищать last loaded success |
| Saved обзор другого Warsaw-дня или данные обновились без нового AI | «Показан сохранённый AI от {срез}; нового вывода нет.» / “Showing saved AI from {cutoff}; no newer conclusion.” Не удалять его и не объявлять его текущим |
| `data-blocked` / все данные insufficient | Если backend default reader сохраняет старый success — сохранить его с пометкой. Если success нет — «Для нового AI недостаточно данных.» / “Not enough data for new AI conclusions.” Если сохранён настоящий completed all-insufficient — показать его Unclear/theses/limitations, без точек |
| Completed, `highlights:[]` | Ни одной точки; направления и theses всех entries остаются. Нет глобального «none highlighted», нет подстановки приоритетов из interesting |
| Отдельный инструмент unavailable/insufficient | Исходный Unclear и тезис при наличии валидного entry; обязательные пробелы в его AI details. Missing entry — отдельное отсутствие вывода, не расчёт направления по SMA |
| Refresh partial/failed, ошибка status/source/publication | Один короткий понятный итог из существующих полей: например «Данные обновлены частично: календарь недоступен» / “Data partly updated: calendar unavailable”. Сохранить смысл source warning/blocked instruments, если требуется действие. Если уже сообщается об ошибке публикации — оставить короткое «Публичная версия не обновлена; прежняя сохранена». Не показывать всю таблицу/сырой код и не запускать recovery/publication |

Состояния вычислять только из уже читаемых `view.latest/selected`, `error`, `job`, `update.attempt` и publication status; GET/polling/data→AI workflow оставить. При начале текущего ручного Refresh старый AI помечается сразу, не ждать появления AI `latest`. Связь нового сохранённого data attempt — **по jobId/времени существующей попытки**, не по изменению объекта `sma`, количеству GET или времени рендера. При несовпадении Warsaw-дня сообщать возраст, **не вводить новый TTL/правило торговой валидности**. После успешного чтения нового completed state все карточки/точки переключаются вместе; уведомление об ожидании исчезает. При старом результате повторять короткую дату среза после thesis только в раскрытой карточке — чтобы состояние оставалось понятным после прокрутки к ней; свежие карточки этой строкой не нагружать.

Не возвращать `See Details` или скрытую техническую ошибку вместо понятной причины. Длинные сообщения сокращать явными существующими категориями, не новым парсером произвольного текста; значимое ограничение по инструменту оставить в его сохранённых AI details. Текущие ошибки новых данных и frozen AI sources не смешивать.

## Затрагиваемые файлы и границы

Ожидаемый production delta — **четыре локальных UI-файла**:

1. [components/FxTracker.tsx](../../components/FxTracker.tsx): owner-only compact branch (`maMode && !publicSnapshot`), единый displayedReview, header dot, отключение owner SMA/Cross/legacy и global DailyAiOverview/Refresh Details, компактные состояния/исправление owner See Details. Сохранить обработчики Refresh, polling, фильтры/сортировку и non-owner/public rendering.
2. [components/FxTracker.module.css](../../components/FxTracker.module.css): scoped owner trailing-группа/точка, короткое сообщение и responsive/focus. Не менять общие guest размеры/сетку.
3. [components/DailyAi.tsx](../../components/DailyAi.tsx): убрать неиспользуемый Overview UI, перестроить Card, условные пустые секции/first-day change, дата среза/retained caption. Hook GET/polling и current/prior source resolution сохранить; никакого backend import для нового действия/генерации.
4. [components/DailyAi.module.css](../../components/DailyAi.module.css): компактная иерархия direction/thesis/details, удалить стили снятой overview и конкурирующий highlight border, оставить читаемые sources/raw/focus/overflow.

Добавить/обновить только адресные render/UI tests, проверяющие содержательные различия ниже, и evidence/docs/manifest будущего кандидата. Не писать новый presentation framework или универсальный status engine.

**Проверены, менять не требуется:** `app/daily/page.tsx`, `DailySma.tsx`/CSS, `PairResearch.tsx`, `DailyCalendarReminder.tsx`, общие RU-переводы. Отсоединить технические компоненты от owner карточки, не удалять модули/их расчётные тесты. Сохранить `readDailySmaForDaily`, `/api/daily-sma` и существующий polling даже после снятия панелей. Backend `daily-ai*.ts`, model/prompt/schema, `/api/daily-ai`, worker, data scopes, candle/SMA/POI formulas, budgets, original/revalidation/history остаются побайтово прежними. `data/daily-sma-runtime.json` не требует обновления из-за этих четырёх UI-файлов; существующие protected SMA/worker pins должны продолжить проходить.

## Готовое ограниченное задание билдеру

```text
Цель
Реализовать compact owner Daily по docs/ai-research-assistant/daily-ui-cleanup-plan.md.
Один AI-вывод в карточке, приоритетная точка и AI details в существующем стиле.

Изменения
1. На актуальной сохранённой базе убрать global DailyAiOverview целиком и owner
   Refresh Details. Вместо диагностики — только условное короткое сообщение
   у Refresh по таблице состояний. Убрать мёртвое owner «See Details».
2. Единый completed known-cost displayedReview из default selected. Точки
   только из result.highlights. First body: жирное Long/Short/Unclear из AI
   direction, затем неизменённый thesis. Не выводить H4/SMA direction.
3. Снять owner DailySmaCross, DailySma/Details/20 closes/legacy disclosure.
   AI details оставить с содержательными reasons/contradictions/risks/POI/
   reconsider/change/limitations и current/prior sources; пустые секции убрать.
4. Маркер справа перед +/−, доступное имя без отдельной кнопки/tab-stop.
   Сохранить calendar links, Context/Journal, фильтры, порядок и Expand all.
   Retained AI явно обозначить; не менять возраст среза при reload/correction.

Границы
Только owner UI, ожидаемо четыре UI-файла + scoped tests/docs/evidence.
Не менять backend/API/model/prompt/validator/budgets/readers/polling/acquisition/
SMA-D1/POI/data scopes/историю. Никакого нового AI/provider/web/Refresh/перевода,
DB migration, публикации, расписания, Git mutation или рабочего cutover.
Не переносить весь dirty checkout. Guest/public и другие страницы сохранить.

Проверка
Scoped render/type/lint. На точной копии сохранённого run7dcad5c0…:
17 карточек, ровно3точки USDJPY/AUDUSD/GBPUSD; EURUSD/NZDUSD без точек,
хотя interesting. USDJPY Long, AUDUSD/GBPUSD Short, XAUUSD Unclear.
Все17 directions/theses и saved sources/POI/history до/после неизменны.
Проверить UI fixture с AI direction, отличным от SMA bias; AI wins.
Нет большого overview, owner Refresh Details, standalone SMA/Cross,
duplicate Details, cost/language/highlight list/no-prior-day и See Details.
Один законченный isolated exact-candidate preview: RU/EN, desktop и320/390px,
light/dark, клавиатура/focus, источники current/prior, поиск/Expand all/reload;
нет overflow, двойного toggle, потери calendar/Context/Journal links.
Покрыть GET loading/error, first running, retained running/failed/read-error,
unknown cost, stale day/new-data-old-AI, all-insufficient и completed0highlights.
Guest/public без AI UI/private payload; expand/locale/reload только saved reads,
model/paid/provider/Refresh POST0. Fixtures только verified guarded55432.
Зафиксировать exact build, узкий delta, SHA исходных result/snapshot/history,
внешние вызовы0, screenshots и ограничения. Старые backend suite/build не
повторять без конкретной причины; build для упаковки кандидата — изолированно.

Применение
Сейчас только source + isolated acceptance + exact runtime-кандидат,
manifest/composition/recovery и отчёт. План не разрешает рабочее применение.
Перед будущим отдельно разрешённым cutover заново проверить actual working
runtime/build и drift; базой по checkpoint является PlRZzBeEypwIirzOed_dq.
Перенести только принятый UI delta на актуальную базу; сохранить предыдущий
полный runtime и env/data bindings. Не откатывать DB/историю/result/ledger.
После отдельного разрешения — штатная смена runtime и GET-only owner/guest/
Daily smoke + served build identity. Никакого Refresh/AI-run для применения:
старый сохранённый ответ должен появиться в новой компоновке после reload.
```

Полный backend/security audit и оценка качества рыночных гипотез не являются условиями этой UI-правки. Платный re-run для проверки визуальной чистки не требуется.
