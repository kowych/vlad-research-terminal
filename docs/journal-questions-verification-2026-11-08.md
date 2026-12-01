# Journal: общий блок завершения/разбора и исходная оценка рынка — 2026-11-08

## Реализованный срез

Завершение наблюдения и связанный с ним разбор размещены в одной рамке существующего follow-up. Связь определяется completionId, а не соседством текста. Сохраняются собственные даты событий и порядок промежуточных записей; старый разбор не относится к новому завершению после resume. Данные и торговая модель не изменены.

Вопросы разбора используют прежнюю типографику ответов: 17.6px/26.4px в проверенном desktop. Ответы используют общий follow-up body: 14.96px/27.676px, тот же font-family. Вопросы заметно крупнее ответов. Общая рамка, отступы и граница переиспользуют follow-up; отдельного публичного оформления нет: static site импортирует тот же Journal.

После основного текста формы создания/редактирования добавлены два необязательных ручных ответа:

- `marketIntent`: “Which way is the market trying to go?” / «В какую сторону пытается двигаться рынок?»;
- `marketProgress`: “Is it doing a good job in its attempt to go that way?” / «Удаётся ли ему двигаться в этом направлении?».

Ответы показываются под исходной мыслью. Это поля исходной идеи, независимые от последующего review. Пустые/whitespace-only разделы не показываются. Ограничение каждого ответа — 10000 символов, как у соседних авторских полей. JSONB/команды/optimistic versions/request keys и существующие черновики переиспользованы, миграции нет.

Изменение ответа создаёт авторскую редакцию и сохраняет прежние ответы/перевод в history. Перевод выбирается существующим AuthorCopy по языку страницы и текущей sourceRevision. Добавлены явные translation/public/history allowlists; static export переиспользует publicIdea. Отсутствующие поля в старом клиентском payload сохраняют ответы, явная пустая строка очищает. Старые записи читаются без backfill, выдуманных ответов и новых translation targets. Открытие страницы не запускает AI. Автоматическая публикация/перевод после реального Save остаются существующим механизмом.

## Изоляция и проверки

| Проверка | Результат и риск |
|---|---|
| Новые pure/render | 5 PASS: необязательность, validator, редактирование/история/очистка, старый payload, current/stale EN/RU, пустые разделы, guest/static allowlists, grouping/даты/промежуточный follow-up |
| Guarded55432 | 4 PASS: два новых API-сценария плюс существующие public queue/export suites. Настоящие команды create/edit → reread, idempotency, 409, ограничения, translations, private/guest/USD, legacy no-write. Сеть запрещена, worker translation подменён; реальных переводов нет |
| Существующие профильные регрессии | 27 PASS model/R4/cleanup/author-language; scoped финальный набор 10 PASS; author-translation integration 1 PASS. Перекрывающиеся наборы не суммируются как уникальные тесты |
| Один целевой UI-проход | Собственная скрытая IAB-вкладка, guarded preview54022: EN desktop → рамка completion/review/типографика → форма с двумя ответами → RU390 с актуальным сохранённым переводом → EN edit обоих ответов → Save → сохранённая редакция и предыдущие ответы в history. Overflow отсутствует (390/390). Активный браузер владельца не использовался |
| Types/lint/build | Scoped ESLint PASS, standalone TypeScript exact runtime PASS, отдельный owner production build PASS. Root backup tree не включался в типизацию, рабочий build не перезаписывался сборкой |

Тесты: [pure](../tests/journal/market-assessment.test.mjs), [render](../tests/journal/market-assessment-render.test.mjs), [guarded API](../tests/journal/market-assessment.integration.mjs), [preview](../tests/journal/market-assessment-preview.mjs). Логи `/tmp/journal-questions-{base,unit,profile,db,translation,lint}.log`, runtime types/build logs и screenshots — `backups/journal-questions-20261108`.

## Применение

Работает build **`qzbdgEFDHKUHgUqyMVGoL`**, permanent runtime `backups/journal-questions-20261108/runtime`, listener34294/parent34263 при cutover. Только 11 согласованных файлов наложены на предыдущий проверенный cleanup runtime; 493 source/asset hashes и новый HTTP manifest подтверждены. Root Daily/collector и посторонний WIP не развёрнуты. Страница, API, переводчик и static builder используют один срез. Ремонт разрешения зависимостей публикации сохранён.

Перед заменой verified working5432 (`muklanovich_research`) использована read-only, активные jobs/workers/locks отсутствовали. До/после restart все 18 контрольных групп, env и owner-сессии совпали. Working read-only smoke: выбранная реальная EUR/JPY, две заметки и одна общая группа completion/review; guest не получает risk/accountId/recordHistory, guest/expired publication API403; historical idea URL, месячный Journal и Positions200. Production Save не использовался.

## Публичный сайт и сохранность

**Published revision41**, 8 ноября 2026 **17:06:03.870UTC /18:06:03Warsaw**. Один существующий worker/один upload, без тестового Save. [Основной сайт](https://muklanovich-research.pages.dev/journal/?instrument=eur-jpy&month=2026-11&idea=530750f0-0f15-4767-931e-5b54836382d7), [deployment f0cc98fd](https://f0cc98fd.muklanovich-research.pages.dev).

На обоих внешних адресах snapshot200 побайтно совпал с activated artifact (SHA256 `bcfc08809328ccf406fd5aa7e5940cb56a12e74664a017a6186ef375b5dea830`); совпали байты compiled JS с новым `data-completion-group`. Сохранённая EUR/JPY содержит завершение и разбор. Выбранная страница200. Публичная страница использует общий проверенный UI-компонент; повторный внешний браузерный проход не выполнялся. Тестовые названия/ответы отсутствуют в snapshot; реальные старые идеи не получили выдуманных новых полей. Реальное отображение/сохранение новых ответов подтверждено guarded API/UI, а не тестовыми Save на рабочем сайте.

Перед публикацией targets0; AI/переводы/providers/Refresh не запускались, бюджеты/ledgers неизменны. После публикации все business/session/env controls совпали. Разрешённые изменения: только `public:request` и `public:publication`; после подстановки их исходных payloads полный cache digest равен before. Существующий archive-триггер создал 7 соответствующих receipts (1 request+6 publication, provider Research, transport static-publication, series_slug=null, OHLC0); это не рыночный сбор. Общий input-count delta точно равен этим 7 receipts, свечи неизменны. История не удалялась ради совпадения.

[Deployment](../backups/journal-questions-20261108/deployment.json), [working smoke](../backups/journal-questions-20261108/working-smoke.json), [внешняя проверка](../backups/journal-questions-20261108/external-verification.json), [сохранность](../backups/journal-questions-20261108/preservation.json). Тестовый preview54022 после приёмки остановлен; fixture DB/evidence сохранены.

## Возврат и ограничения

Предыдущий полный runtime `backups/journal-cleanup-20261108/runtime`, build `h2ijzsxq6jN9P8kLJtbHd`, сохранён вместе с исправленной публикацией. [Порядок возврата](../backups/journal-questions-20261108/RECOVERY.md): только без активных jobs; остановить проверенный новый listener и запустить прежний runtime существующим способом, не откатывая DB/env/сессии/историю. Старый UI сохраняет новые поля через модель, но не показывает/редактирует их. Публикация Cloudflare — отдельный объект.

Реальных ответов владельца в новых полях пока нет; они не заполнялись автоматически и не подменялись fixture-данными. Полный браузерный аудит/матрица тем и production-записи не выполнялись. Риск/R, visibility, consent изображений, месяцы, Daily/Macro, бюджеты и существующие правила публикации не менялись; Git-операций и новых зависимостей нет. Следующий этап не начат.
