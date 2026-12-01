# R5 — реализован, применён и публично принят,9 ноября2026

**Статус: R5 завершён в согласованном объёме.** Source-ready, isolated-verified и public-live подтверждены отдельно. Следующие этапы не начаты.

## Локальное приложение

На [localhost:3000/about](http://localhost:3000/about) работает build **`cNyqfBwYm-xuGIrnLjkEo`**, permanent runtime `backups/r5-public-about-20261109/runtime`; cutover9ноября09:12:22Europe/Warsaw, listener53739/parent53707. About/Footer обновлены, owner-start и рабочий Journal не перестраивались. HTTP About200/одинH1/новые тексты/manifest совпали; guest owner-overview403. [Deployment](../backups/r5-public-about-20261109/deployment.json), [smoke](../backups/r5-public-about-20261109/working-smoke.json).

Только10 согласованных файлов поверх точного предыдущего runtime,2620 остальных исходных файлов совпадают, всего2630 manifest fingerprints. Не развёрнут весь dirty checkout; посторонний WIP сохранён. Первичные About/Footer/i18n/publicHome/layout совпадали с прежним runtime перед правкой. Before-копии и SHA в `backups/r5-public-about-20261109/source-before`/`before-source.json`.

## Что изменено

- Авторский About по принятому макету: крупное имя в две строки, краткие RU/EN тексты раздела6, primary Journal CTA, Idea→Observation→Review, назначение проекта и настоящие LinkedIn/GitHub. Shared Geist/LanguageProvider/theme variables сохранены. ОдинH1, readable typography,2px focus, responsive. CV/stack/AI coding/future promises убраны со страницы; исходная профессиональная история и before-файлы не удалены.
- Только публичная Home: текст раздела7, основной Journal и вторичный About, до3 реальных идей из существующего разрешённого snapshot. Pure selector deduplicates UUID между views, сортирует по idea.at desc/id stable, выбирает originMonth лишь среди разрешённых views, иначе доступный месяц. Прямой URL содержит инструмент/месяц/idea/anchor, без ручных UUID/названий в компоненте. Нет excerpts/thumbnails/метрик/owner actions;0идей означает отсутствие блока.
- Заголовки Home используют тот же current-language reader; missing/stale — одна record notice, старый перевод не подставляется. В author props для Home передаются только title/date/direction/version/language/title translation, не вся история входов.
- Общий Footer: настоящее короткое описание и LinkedIn/GitHub вместо ContactsSoon. Публичный layout скрывает Research при snapshot.research.length0; сам маршрут/данные сохранены. Navbar/menu/clock/global CSS не менялись. Sources, attribution, snapshot preparation/reference dates и DEMO остались.

**Файлы:** app/about/page.tsx, app/about/about.module.css, components/Footer.tsx и Footer.module.css, lib/i18n-ru.ts, lib/public-site/recent-ideas.ts, public-site/app/page.tsx и layout.tsx, public-site/components/RecentIdeas.tsx и home.module.css. Тесты отдельно: tests/public-site/r5.test.mjs.

## Реальная публикация

[Публичный сайт](https://muklanovich-research.pages.dev/) · [About](https://muklanovich-research.pages.dev/about/) · [immutable deployment](https://bab6fa20.muklanovich-research.pages.dev).

Версия **`r5-2026-11-09T08-06-39-990Z`**, опубликована **9ноября2026,09:13:14Europe/Warsaw**. Один upload через неизменённый существующий uploader/Wrangler4.154.0 и existing publication advisory lock, без public builder orchestration/AI/backfill. До upload совпали текущий public:request49, published49 и SHA внешнего snapshot. Credentials не передавались статической сборке или артефакту. [Receipt](../backups/r5-public-about-20261109/publication-result.json).

Snapshot bytes сохранены точно: **`1211e88144448f0b0260b1a53b8646dc8494c92c1d31c4f3e1a6499171c6e7d7`**, content request49,8public ideas/views. Дата подготовки данных **8ноября22:22Warsaw** не заменена новой датой публикации. R5 — новый presentation artifact, не новый Refresh. Публичные Home/About/Journal/snapshot HTTP200 и SHA побайтно совпали с принятым артефактом. [External proof](../backups/r5-public-about-20261109/external-after.json).

Фактические последние идеи: XAG/USD4ноября, AUD/USD3ноября, EUR/JPY2ноября; links выбираются автоматически из snapshot. Реальная внешняя EUR/JPY открыта с точным idea UUID, исходной датой, updates4/6ноября, завершением8ноября16:14 и review16:29Warsaw. Все4 опубликованных изображения загрузились, owner actions не показаны. Публичный About проверен EN desktop и RU390; опубликованный footer без пустого Research.

## Соразмерные проверки

-3 профильных pure/render test PASS:0/1/3+/cross-month duplicate, date/id stable order, разрешённый origin/fallback month, current/missing/stale title в обе стороны, одинH1/локали/CTA/отсутствие прежних обещаний/footer conditional Research. [Лог](r5-acceptance-2026-11-09/profile.log).
- Standalone owner/public TypeScript PASS, scoped ESLint PASS; один owner production build и один public-target webpack build PASS. Полный набор owner DB/tests не запускался: модель/API/хранение не менялись.
- Static preview собран напрямую через existing publicBuildRuntime из сохранённого allowlisted input и разрешённых media. Чистое окружение без DB/API credentials, OS outbound network deny, существующие локальные Geist font assets; не запускались public:build, snapshot writer, orchestration, переводчик или uploader ради визуальной проверки.310validated files. [Artifact checks](../backups/r5-public-about-20261109/artifact-checks.json).
- Один собственный hidden IAB проход законченного среза: Home→About→Journal→идея→updates→review; отдельно recent→exact idea; RU/EN,1440/768/390/320, dark/representative light, visible2px keyboard focus, CTA54.5px, surname/introduction wrapping, viewer Enter/Escape/opener. Overflow отсутствует. На320process складывается в одну колонку. Промежуточные/последующие мелкие правки UI не прокликивались повторно. После upload короткая фактическая публичная приёмка, не повтор полной матрицы. [UI facts](r5-acceptance-2026-11-09/ui.json).
- Private scan: snapshot без USD/risk/account/raw-history/internal fields, без новых media approvals; исходный allowlisted snapshot и approved media точны. Sources содержит BIS/ECB/CC0 и исходные dates; Daily остаётся DEMO. Статические0/1/3+ fixtures не были опубликованы: наружу загружен только сохранённый реальный input.
-18 protected data/env/session controls до/после совпали, jobs/workers/translation/publication locks отсутствуют. Ожидаемые изменения ограничены public:publication и его архивированием: prepared/uploading/published, новая artifact version/timestamps. Request49, Journal/Positions/history/images/budget ledger/env/owner sessions сохранены. StartedAt текущего publication receipt уточнён на начало контролируемой публикации вместо наследованного вчерашнего builder; content/revisions не менялись.

## Ограничения и возврат

Реальных AI/переводов/backfill/provider/Refresh0; Journal DB writes/Save/Delete0; migrations/Git0. **Один реальный upload.** Шесть старых EN-записей не переведены; RU показывает честный original/missing notice. Внешние контактные профили перенесены из подтверждённого проекта; отдельного доказательства внешней принадлежности/доступа не заявляется. Это не полный аудит стран/Daily/Macro.

Автопубликация после Save, visibility, бюджет, USD-проекция, модель Journal, Daily/Macro и069 не менялись. Обычный public:build по-прежнему может запускать переводы: не использовать как визуальный тест. Одноразовые R5 scripts/артефакт — evidence для существующего механизма, не новая система deployment.

Предыдущий полный runtime `r1lE8FFDSROjBJqG4Hbek` и предыдущий публичный артефакт2026-11-08T21-22-49-064Z-6208fdf1 сохранены. [Возврат](../backups/r5-public-about-20261109/RECOVERY.md): без active jobs вернуть прежний runtime существующим npm start, без отката данных/env/сессий. Внешний сайт этим не откатывается; для него нужен отдельный rollback/разрешённая публикация сохранённого старого артефакта, с проверкой более новых owner requests. Preview4190 остановлен; viewport override сброшен и собственная вкладка закрыта. R6/R7 не начаты; ранее согласованный manual R без обязательного USD остаётся отдельной ещё не реализованной задачей.
