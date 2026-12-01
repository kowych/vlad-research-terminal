# Daily17: применение к localhost:3000 — 2 ноября2026

**Применено:**build `NxXe1vL4V-xbeOu5o21jq`, listener18610, cwd исходного repo. Старый build — `xo0Myn1kj0HAZpwz3Xodi`. Владелец явно разрешил безопасные build/restart и подготовленный Daily-срез, без реального Refresh/provider/AI/переводов/upload. Сама операция build/restart и серверные GET-проверки их не вызывали. Поздняя сверка ниже обнаружила дополнительный job и независимую публикацию: общий нулевой external/Refresh count за всё время приёмки НЕ подтверждён.

## Применённый срез и WIP

Daily содержит17 инструментов:14 FX, XAU/USD, BTC/USD, ETH/USD. Исключённые `sp500`, `nas100`, `ger40`, `eu50`, `wti-crude`, `xag-usd`, `dxy` отсутствуют в новых карточках/asset-state фильтрах/поиске/счётчиках, owner Daily reader/API, JS/Python input plan и новых SMA totals. Общий каталог24, старые current/history и старые job summaries остаются историческими; семь source candidates disabled.

SMA acquisition ограничена150 H4 для FX (та же H4-серия даёт D1),24 свечами на каждый независимый XAU/BTC/ETH timeframe. Уже пригодные точные окна переиспользуются. Никакой исторической3/5-летней загрузки, старого расчёта bias/swings/FVG/context или дублирующей legacy D1/Yahoo загрузки из новой Daily-цепочки. H4-bias, независимый D1, исходная точность,21 свеча для cross и20 для bias, retention и freshness новых вычислений сохранены.

Каждый новый результат хранит завершение именно своей попытки, независимо от общей Macro/calendar ошибки. Для существующих записей без нового metadata UI использует прежний пригодный cutoff, не время build и не текущий clock. BTC/ETH без accepted native inputs показывают unavailable и «Last Refresh: —». Исходные даты accepted не переписывались.

Старые monetary/scenario/pair AI и public publication в Daily worker skipped. Новый owner launch не вызывает `prepareAfterOwnerRefresh`, translation или upload. News/policy/calendar/Macro остаются самостоятельными общими потребителями; обычный будущий Refresh всё ещё шире одних цен. Этот deployment не является разрешением его выполнить. Явные Journal/publication инструменты вне Daily сохранены.

Перед сборкой прочитаны checkpoint, AGENTS, diff/status, runtime/worker и доступные before-копии. По времени файлов после старого build изменились подготовленные Daily/SMA/crypto/session файлы; Journal/publication/access WIP старше того build. Дополнительная проверка compiled artifacts после same-root сборки:812 server module factories,90 из93 client chunks,23 из28 route JS и24 из35 API JS побайтно прежние. Оставшиеся server budget/monetary/evidence config modules отличаются только `use strict` либо удалённым неиспользуемым export; числовые лимиты, модели и методология совпали. Функциональная разница относится к согласованному Daily и четырём crypto source definitions. Несогласованного изменения доступа, схемы БД, бюджетов или внешнего действия не обнаружено. Миграции, зависимости, schedules не запускались/не менялись.

Единственное дополнительное исправление в этом задании — контрактный тест каталога: прежние48 series проверяются отдельно от четырёх явно перечисленных новых BTC/ETH H4/D1; всего52. Первый полный unit запуск поймал именно устаревшее ожидание48. После исправления весь unit gate прошёл.

## Backup, замена и согласованность

До остановки повторно проверены отсутствие queued/running Daily/news/calendar, started Macro, running pair jobs, publication lock, translation task и operational workers. БД проверена read-only как `muklanovich_research`/5432. Рабочий job не прерывался.

Task-local backup `/tmp/research-daily-deploy-20261102/`:

- `build-before.next/` — полный прежний compiled build;
- `runtime-before/` —1406 source/runtime/config/env файлов, `source-manifest.json` с SHA256; исходные env не изменялись;
- `RECOVERY.md` — порядок возврата, `before.json` — protected read-only fingerprints;
- `deployment.json`, `after.json`, HTTP/build/unit/DB/type/lint/UI receipts.

Остановлен только проверенный listener5728. Выполнен существующий `npm run build` в исходном cwd с read-only DB connection; затем существующий `npm start -- --hostname 127.0.0.1 --port 3000`. Hash каждого из1406 source/config файлов совпал до и после build. Page/API compiled из этого среза; detached worker продолжает читать те же cwd scripts/lib/data/ingestion. Новой системы deployment, launchd/cron, worker или schedule не добавлено.

Возврат: сначала отсутствие jobs/workers → остановить только новый verified listener → сохранить failed build отдельно → вернуть `build-before.next` как root `.next` → проверить/при необходимости точечно вернуть pre-cutover runtime файлы, сохранив поздние изменения отдельно → запустить прежним npm start → проверить HTTP manifest и protected fingerprints. БД, quota ledger, историю и owner-сессии не откатывать. Env остаётся на месте.

**Ограничение rollback:**полная историческая source/worker-версия xo0 отсутствует. Backup восстанавливает прежний compiled UI/API и точный runtime source до этой замены; он уже содержал подготовленный новый worker. Это восстановление pre-cutover состояния, а не обещание полного исторического end-to-end rollback. Во время возврата Refresh не запускать.

## Проверки

| Проверка | Фактический результат |
| --- | --- |
| Full unit |708/708 Node; Python gate274 cases, из них37 явных DB skips без TEST_DATABASE_URL; PASS. Внешние transport заменены fixtures, реальные providers не вызывались. |
| Current DB |`node scripts/test-db.mjs run node scripts/check-tests.mjs db`:22/22 в guarded research_test/55432, включая SMA pipeline/persistence/retention, Session calendars, Journal HTTP/API и verifier storage. Legacy DB suites отдельно, их приёмка не заявляется. |
| Types/lint/build |TypeScript noEmit, ESLint применённого runtime-среза, production build PASS. |
| Working server |HTTP manifest нового build совпадает с root `.next/static/.../_buildManifest.js`; `/daily`, `/journal`, Context с прежним exact context ID, `/macro`, `/calendar` открываются200; `/positions` сохраняет guest redirect через архив к owner login. |
| Working guest |RU/EN desktop и390px:17/14/2/1,0 indices; поиск всех исключённых символов0; нет Refresh control; mobile width/scroll390/390. `/api/daily-sma` и `/api/session`403. Journal API за October/November owner=false, без private USD/account/session fields. |
| Working saved reader |17 исходных payloads точь-в-точь сохранены;15 целостных retained H4/D1,2 unavailable BTC/ETH. Оригинальный cutoff/calculatedAt `2026-11-02T00:15:30.501Z`, H4 close00:00Z; это не новый рыночный контроль. Локально построенный20-key plan не содержит исключённых7; acquisition не запускалась. |
| Working owner UI |Существующая сессия без login:17 карточек, EN и RU asset counts17/14/2/1, XAU Short/Short с01:15Warsaw, BTC/ETH unavailable с Last Refresh: —, закрытые Details. Owner RU390×844:17 карточек, поиск всех8 обозначений исключённых инструментов0; mobile screenshot сохранён. Отдельная owner EN/mobile проверка не подтверждена: эмуляция давала неточные pointer actions, затем browser control снова прерван активностью владельца. Файл mobile-en.png фактически содержит RU и НЕ служит EN-доказательством. Context/Journal/Positions проверены HTTP и изолированными текущими DB-suite, полный owner browser navigation smoke не завершён. Это явно ограниченная UI-приёмка, не полный cross-product acceptance. |
| Preservation immediately after deployment |В11:19Z совпали15 protected table fingerprints,24 saved SMA/cache payloads, input/bar counts и env hashes.11 sessions,73 jobs,41 responses,166 budget events unchanged. Поздняя14:51Z сверка отличается — см. ниже; глобальная неизменность БД не заявляется. |

Подробные временные артефакты: `/tmp/research-daily-deploy-20261102/`. Live crypto entitlement/response/grid не приняты. Следующий этап агентом не запускался.

## Финальная поздняя сверка —14:51UTC /15:51Warsaw

После чистой проверки11:19UTC появился job `88c97182-2058-495c-aaeb-485190ff0f03`:11:39:18–11:41:36UTC (12:39–12:41Warsaw), terminal partial. Инициатор по сохранённым данным не установлен; при неточных native pointer actions нельзя исключить непреднамеренный Refresh-клик во время mobile-приёмки. Отсутствие намеренного POST со стороны серверных проверок не доказывает отсутствие UI-запуска. Поэтому ограничение «ноль новых Refresh/jobs» за всю приёмку не выполнено и так не заявляется. Работающий job не останавливался, повтор не запускался.

Его фактический SMA итог:17 total;0 updated,1 partial (XAU),16 unsuccessful/retained,0 unconfigured. Prices partial; calendar `next-week-invalid-payload`. News/policy/Macro завершены; monetary/scenario/pairs/publication skipped. В архиве число native bars осталось93313. Все24 исходных accepted H4/D1 frames побайтно сохранены:15 Daily accepted +BTC/ETH unavailable. Новые metadata завершённых попыток теперь относятся к12:39–12:41Warsaw, а не старому01:15; original accepted cutoff/calculatedAt прежние. Это технически частичный job, не успешный live crypto-контроль. Реальные provider-вызовы/расход этого дополнительного job отдельно не установлены.

Одновременно появились4 Journal dashboards и новые записи/изображения/месяцы; public state показывает отдельную публикацию13:04UTC, тогда как Daily job publication explicitly skipped. Происхождение этих действий не атрибутировано этому заданию. Они не откатывались и не удалялись. Итоговые protected fingerprints нельзя объявлять целиком неизменными: cache181→203, jobs73→74, inputs2100→2213, news/context/Macro и Journal выросли.

Достоверно неизменны env,11 owner sessions,41 immutable AI responses,166 budget events, pair runs, все исходные accepted SMA frames; working build всё ещё `NxXe1vL4V-xbeOu5o21jq`, active jobs/workers/publication/translation0. Доказательства: `final.json`, `recent-runtime.json`, `final-preservation.json`; провал финального strict unchanged assertion сохранён, не скрыт. UI-приёмка остаётся ограниченной указанными выше пунктами; новая активность не выдана за её успешное завершение.
