# Исправление подтверждённых R1–R5 перед применением AI-пилота

## Текущее адресное задание: остаток R1 после приёмки kxD8

11 ноября 2026. По [новому независимому заключению](researcher-review.md#reacceptance-kxd8) R2–R5 **закрыты**, размерные regressions R1 проходят. Остался один defect: field-level trimming снимает обязательный excerpt cited/requested страницы, оставляя ID и разрешая оплату/отправку. Центр прочитал новое заключение/evidence pointers, самостоятельно mocks не повторял. **Исправить только этот остаток**, не переоткрывать R2–R5/не добавлять Market Regime идеи/не делать новый общий аудит.

Основание: `backups/ai-assistant-reacceptance-20261111/cited-required-gap.json`, секция отчёта «R1: оставшийся дефект обязательного page excerpt». На том же frozen packet/RU150,2feeds+4pages, original15787bytes с2cited pages одного ЦБ и GDP/unemployment либо explicit second page вопросом модель получает metadata второй страницы fact-5893ea6c15c9c335cc7d7847 без её2000char excerpt; при этом mock reserve/send разрешены. EN4cited pages воспроизводит тот же класс ошибки. Это потеря mandatory content, не размер/запас сам по себе.

**Исправление:** защита required/requested/original-cited факта распространяется на необходимые поля, прежде всего фактически использованный excerpt. Сохранение ID/title/sourceRef не считается сохранением evidence. Правило «один полный excerpt на publisher» не может выкидывать content обязательных дополнительных страниц. Redundant feed excerpt допустимо исключать только когда corresponding page excerpt действительно остался в model input, а не представлен metadata-only. Источник/receipt/omissions должны честно отражать фактический sent context; оригинальный archive не менять.

Если после удаления только optional контекста полный обязательный набор не помещается, вернуть конкретный `question-essential-context-too-large` **до reserve/beforeSend/model send**, без автоматического повторения/AI repair/повышения guard. Не превращать исправление в blanket rejection всех нормальных questions: прежние passing случаи сохраняют поведение. No new dollar cap/новые источники/смена Luna.

**Приёмка:** regression на exact independent RU2cited/explicit second page и EN4cited. У каждой mandatory страницы excerpt восстановлен decoder побайтово **либо** честный preflight rejection с0reserve/0beforeSend/0transport; ни одного успешного send с урезанным essential content. Отдельный тест feed/page зависимости и неизменности originals/архивов/context receipts. Существующие passing size/single-page/GDP/definitions/ECB/source-UI regressions не сломаны. Scope pure/service mocks/types/lint, build для нового конкретного кандидата; UI не меняется — повторный browser pass не нужен.

Выход: новый exact build/delta/manifest/recovery, implementation-report/checkpoint с доказательством R1 field integrity и статусом source-ready/isolated-verified, **not applied/no live run**. Старый review/fixtures/results не переписывать. Рабочее применение/реальные AI/web/provider/Refresh/upload/Git/общие config/budget изменения по-прежнему не разрешены. Это продолжение ранее согласованного offline исправления R1, не запуск нового этапа.

## Предыдущее задание на R1–R5 — история и сохранённые границы

11 ноября 2026. Владелец передал независимый review и прямо запросил промпт билдеру. **Объём: исправить R1–R5, проверить изолированно, подготовить новый конкретный кандидат. Рабочее применение/новый live run не входят.**

## Цель и контекст

Устранить пять воспроизводимых дефектов кандидата JmxuvDHaCTY-fVpuC927d. Основной источник требований — [researcher-review.md](researcher-review.md), секции R1–R5, его scripts/fixtures/evidence. Сначала AGENTS.md, верхний checkpoint, decisions и этот review. Не возвращаться к общему аудиту или новому продукту. Центр прочитал отчёт; результаты исследователя принимает по отчёту, самостоятельно их повторно не воспроизводил.

## Изменения и критерии приёмки

### R1 / P1 — устойчивые tool/question тела

Воспроизвести independent offline-review на frozen70fact packet и candidate imports. Не подменять его более повторяющимися builder fixtures: EN/RU bodies66107–81456 и schema-valid question50249bytes должны быть regression inputs. Согласовать достаточный контекст всех этапов с полным64KB/48KB wire-body (instructions/schema/tools/UTF-8/escaping), не полагаясь на выгодное повторение строк/interner. Планировать вместимость tool/final/question прежде следующего оплачиваемого этапа; нормальный разрешённый путь не должен тратить предыдущие calls и предсказуемо проваливать финал.

Сначала устранять избыточность, затем только детерминированно выбирать необязательное с прозрачными omissions. Preserved critical/cited/requested facts/contradictions/nearestHigh обязательны, World/policy/forwards не обнулять массово. Не повышать guards как способ закрыть R1, не добавлять денежный gate/AI repair/новый compressor service. При действительно исключительном неподдерживаемом вводе — конкретный fail-before-send без нового reserve/fetch; не выдавать ограничение за отсутствие фактов.

### R2 / P2 — факты по предмету вопроса и прозрачность

Question projection должна учитывать question, а не только citations прошлого ответа. Реальный пример review про GBP GDP/unemployment должен передать GDP0.5percent q/q заApr–Jun2026 и unemployment4.7percent labour force заJun–Aug2026, с definitions/датами/refs. Не hardcode конкретный вопрос или эти значения: небольшая детерминированная селекция доступных показателей/валют, консервативное обращение с неоднозначностью; без отдельного AI-классификатора/новой search-платформы. Сохранять original citations/critical context; если requested essential не помещается — честное адресное ограничение до оплаты.

Сохранять и показывать **фактический** набор контекста уточнения: «использовано при ответе / осталось только в архиве» и причины. Не показывать full70fact source panel как доказательство, что модель получила все70. Исторический original/terminal/packet не менять; для старых записей без такого evidence не выдумывать использованный набор.

### R3 / P2 — определения и форвардное окно

Явно передавать компактные существенные qualifiers macro: native unit/seasonal adjustment/geography/composition/growth basis там, где они меняют смысл, включая `percent y/y, NSA` при transform=native. Не возвращать целиком native objects. Forward: startYears0.5/endYears0.75 и day-count/расчётная семантика из действующего source contract, не из памяти модели. Не менять форвардную формулу/рейтинг. После восстановления этих полей заново измерить R1 на полном финальном исправлении.

### R4 / P2 — реальные ECB refs

На двух реальных fact refs review с HTTPS `www.ecb.europa.eu//press/...` согласовать узкую нормализацию известных эквивалентных paths/инструментальных refs с исходным contract. Original URL/archive не переписывать. Offline mock transport подтверждает регистрацию и разрешённое чтение обоих refs; ответ не должен быть ошибкой allowlist до транспорта. Exact-host/HTTPS/query/redirect/DNS/SSRF guards сохранить. Добавить negative cases нормализации; PDF/HTTP metadata-only ограничения не снимать. Реальный GET для проверки не нужен.

### R5 / P2 — понятные источники и навигация

Type-specific labels/summary: price pair+TF/closeAt/close/SMA; release currency+title из schedule/период; macro concept+value/unit/period. Различать дату закрытия/наблюдения, публикации и доступности — не подписывать availableAt как close. Citation в карточке/ответе ведёт к точному сохранённому факту, раскрывает его при необходимости и даёт понятный keyboard focus/выделение. Учитывать original/question/revision контексты, чтобы ссылки не вели к чужой версии/omitted fact без объяснения. Raw evidence остаётся дополнительным защищённым раскрытием. Без redesign/новой навигации/изменения общих страниц.

## Проверка

Использовать scripts/evidence исследователя как regression oracle, не редактировать исходные результаты review или frozen exports, чтобы получить PASS. Каждому R1–R5 — отдельное доказательство закрытия, включая новые realistic EN/RU/non-repeating/UTF-8 inputs и GDP/unemployment question. Проверки на полном конечном candidate после всех пяти исправлений, а не независимые passing промежуточные размеры. R1: overview/tool/final/question bytes и preserved/omitted context; R2/3: semantic values/definitions/tenor +actual question-context evidence; R4: оба real refs/negative guards; R5: exact citation target/readable labels/date roles.

Scoped pure/integration/types/lint, один необходимый итоговый packaging build. Один короткий isolated guarded55432/fake-model+network UI recheck источников/citation jump/focus/вопроса/пересмотра и mobile320/390/RU/EN; не повторять весь законченный UX-аудит или весь проектный suite. Доступ owner/guest/private source/история/нет вызовов GET/reload и schema/wire compatibility не регрессируют. Fixture identity проверить до старта; operational5432 не использовать. Активную вкладку владельца не трогать.

## Выход и границы

Новый exact candidate поверх актуального permanent runtime, reviewed delta, manifests/composition/recovery; не deploy dirty checkout и не исправлять старый кандидат/его immutable evidence задним числом. Обновить implementation-report и checkpoint: таблица R1–R5→изменение→проверка→evidence, размеры и semantically retained/omitted, фактические source-ready/isolated-verified/candidate-built; applied/live пока нет. Оставшиеся defects/ограничения перечислить прямо, необязательные UX polish из review не объявлять обязательными R6+.

Без cutover/restart3000/реальных AI/web/provider/Refresh/upload/новых расписаний/миграций/изменений общих env/ключей/бюджетов/Git. Сохранить Luna low/4пары/ручной обзор+1вопрос/64KB48KB/общий ledger, Daily/Journal/Positions/privateUSD/историю/чужой WIP; новый pilot dollar cap не вводить. Никакого второго аналитика/verifier/AI repair или платного fallback. Качество реальной Luna всё ещё неизвестно. Следующее решение о применении/live запуске — после конкретного проверенного кандидата.
