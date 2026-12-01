# R5 — публичный путь и новый About

Дата проверки: **9 ноября 2026, Europe/Warsaw**. Статус: **исследование и изолированный макет; решение предложено, реализация и публикация не начаты**.

## 1. Вывод

Рекомендую представить Research как **личный исследовательский проект Uladzislau Muklanovich и открытый архив его рыночных идей**. Главная ценность публичного сайта уже существует: можно прочитать первоначальную мысль, увидеть последующие наблюдения и итоговый разбор. Новый функциональный продукт для этого строить не нужно.

Сегодня сайт сначала предлагает посетителю Daily/demo, а About смешивает биографию, каталог приложения, технический стек и планы подписки. Это ослабляет настоящее содержание. Предлагаемый R5: короткий авторский About, один основной переход в Journal, несколько реальных идей на главной и очистка публичного footer. Полный перенос owner-board на публичный сайт не требуется.

**Главная → автор и назначение → последние идеи → выбранная идея → обновления → завершение и разбор.** About объясняет автора; Journal остаётся местом чтения. Daily/Macro сохраняются как отдельные направления с существующими обозначениями demo и сохранённых данных.

## 2. Что проверено и где проходит граница

Прочитаны [AGENTS](../AGENTS.md), [актуальный checkpoint](project-overview.md), [R5 roadmap](research-roadmap.md#10-r5--публичная-версия-с-реальными-материалами), [приёмка последнего Journal](journal-followup-verification-2026-11-08.md). Учтены фактически внедрённые completion/review, RU↔EN, открытые условия, четыре owner-действия, результаты R и отсутствие фильтров owner-обзора. Публичная версия не обязана повторять owner controls или экспортировать его DTO.

Отдельная фоновая IAB-вкладка: реальные Home/About на desktop 1440×1000; About, Journal, история EUR/JPY и мобильное меню на 390×844; основные переходы Daily → Macro → Sources. Переключены RU/EN, открыт viewer опубликованного изображения, закрыт Escape. На проверенной истории четыре изображения загрузились; горизонтального переполнения на 390 и 1440 не обнаружено. Это адресная проверка, не полный обход всех стран, инструментов и браузеров. Активные вкладки владельца не использовались.

| Реальная страница | Наблюдение |
|---|---|
| [Главная](https://muklanovich-research.pages.dev/) | Три сопоставимых CTA: Daily, Macro, Journal. Автор в первом экране не назван; нет названий реальных идей. Есть дата snapshot и объяснение смешанного состава сайта. |
| [About](https://muklanovich-research.pages.dev/about/) | Имя, аналитика/качество данных/автоматизация и реальные адреса профилей присутствуют. Затем CV, возможности разделов, AI analyst/verifier, стек, voice input, assistant, subscription. Главный CTA ведёт в Daily. |
| [Journal, ноябрь](https://muklanovich-research.pages.dev/journal/?month=2026-11) | Шесть инструментов с ручными месячными summary; это другой, гостевой обзор. Он не показывает список настоящих заголовков идей и их дат. Например, USD/CAD summary — `Open position`. |
| [EUR/JPY](https://muklanovich-research.pages.dev/journal/?instrument=eur-jpy&month=2026-11) | Настоящая идея от 2 ноября, обновления 4 и 6 ноября, завершение 8 ноября 16:14 и разбор 16:29 Warsaw. Все три вопроса разбора доступны. Четыре изображения, viewer, ссылка назад в месяц. Owner-действий нет. |
| [Daily](https://muklanovich-research.pages.dev/daily/) | Явный DEMO: synthetic data, не live markets/actual trades/AI review. Reference time 17 июня 2024 отделён от даты подготовки snapshot. Это корректно. |
| [Macro](https://muklanovich-research.pages.dev/macro/) | Сохранённые BIS/ECB ставки с датами и ссылками на источники; календарь отдельно помечен DEMO. Дата snapshot не объявлена датой обновления наблюдений. Значения не проверялись заново у провайдеров. |
| [Sources](https://muklanovich-research.pages.dev/sources/) | Объясняет public allowlist, реальные сохранённые статистики, синтетические примеры, отсутствие private данных и отдельное согласие на изображения. Полезный отдельный документ. |
| [Research](https://muklanovich-research.pages.dev/research/) | Не 404: пустая страница `NO PAPERS PUBLISHED / The archive is being prepared`, доступная из footer. Реальные идеи при этом находятся в Journal. |

Исходные изображения: [Home desktop EN](r5-public-site-2026-11-09/home-desktop-en.jpg), [About desktop EN](r5-public-site-2026-11-09/about-before-desktop-en.jpg), [About mobile RU](r5-public-site-2026-11-09/about-before-mobile-ru.jpg), [Journal mobile RU](r5-public-site-2026-11-09/journal-mobile-ru.jpg), [история mobile RU](r5-public-site-2026-11-09/idea-mobile-ru.jpg), [история desktop EN](r5-public-site-2026-11-09/idea-desktop-en.jpg), [Daily DEMO](r5-public-site-2026-11-09/daily-demo-mobile-en.jpg), [пустой Research](r5-public-site-2026-11-09/empty-research-mobile-en.jpg). [Текст реально отрисованной истории](r5-public-site-2026-11-09/idea-desktop-en.txt).

## 3. Доказанные проблемы и приоритеты

P1 — блокирующая проблема; P2 — заметно мешает пониманию/чтению; P3 — второстепенное трение. В этом ограниченном проходе P1 не выявлены; это не полный security-аудит.

| ID / приоритет | Факт и влияние | Конкретное решение |
|---|---|---|
| F1 / P2 | Home и About ставят `Go to Daily` перед чтением автора. Посетитель получает синтетический экран раньше реального исследования. Источник: обе отрисованные страницы; `public-site/app/page.tsx`, `app/about/page.tsx`. | Основной CTA `Читать журнал / Read the journal`; About — спокойная вторичная ссылка с Home. Demo не скрывать, оставить в навигации. |
| F2 / P2 | About утверждает нынешнюю цепочку AI analyst → verifier и перечисляет FVG/swing/pair rankings без пояснения публичного demo. Актуальный roadmap отменил старый сценарный R3, Daily остаётся SMA. Утверждения создают неверное ожидание текущего продукта. | Убрать эти абзацы с About. Не переписывать Daily и не утверждать, что исторического кода/исследований не существует. |
| F3 / P2 | В публичном обзоре читаются ручные instrument/month summary, а не реальные заголовки. `Open position` визуально легко принять за рассчитанное состояние. Код: `public-site/components/Journal.tsx` → guest `JournalOverview`. | На Home дать до трёх прямых ссылок на реальные идеи с названием и датой идеи. В этом пакете не переделывать месячный public Journal. Не менять авторский summary и не объявлять его ложным: фактическая внешняя позиция здесь не устанавливалась. |
| F4 / P2 | В RU-истории EUR/JPY исходная идея и разбор остаются EN без объяснения рядом с этими записями. Обновления при этом действительно меняют RU/EN. В RU-месячном обзоре notice об отсутствующем переводе есть. | Использовать уже внедрённый truthful fallback текущего reader при следующей согласованной сборке. Отсутствующий перевод не заменять старой редакцией. Backfill не включать в R5. |
| F5 / P3 | About на mobile превращается в длинный каталог опыта/стека/планов; ответ «зачем читать» конкурирует с будущими функциями. | Четыре коротких смысловых блока, один CTA, контраст размеров основного и вспомогательного текста. |
| F6 / P3 | Footer обещает `CONTACTS — SOON`, хотя LinkedIn/GitHub уже есть; ссылка Research ведёт к пустому обещанию архива. | Убрать заглушку; оставить реальные контакты. Не показывать ссылку пустого Research в публичном footer, пока в snapshot нет research posts. Сам маршрут/источники не удалять. |

**RU/EN: разные причины, разные действия.** Перевод интерфейса реально работает. В сохранённом snapshot у EUR/JPY original `sourceLanguage=en`, revision2, актуального RU нет; у review original EN также нет RU. Поэтому это не доказательство ошибочного выбора имеющегося текущего русского перевода. Последний checkpoint отдельно подтверждает шесть известных EN-записей без RU и отсутствие разрешённого платного backfill. Текущий `AuthorRecordNotice` уже умеет объяснить missing/stale, публичный наблюдавшийся reader старше этого follow-up. Новый RU/EN About — статический авторский текст, не запрос к AI.

## 4. Публикация после Save: существующая цепочка

Новый механизм публикации **не нужен**. Прослежена цепочка текущего исходника; пять ключевых файлов побайтно совпали с последним записанным permanent runtime `backups/journal-followup-20261108/runtime`. Это узкая сверка файлов, не новая проверка listener/deployment.

1. [`lib/journal/repository.server.ts`](../lib/journal/repository.server.ts) в транзакции сравнивает прежнюю/новую публичную видимость и allowlisted current content. Только затрагивающее публичное содержимое изменение создаёт `requestPublication`; private-only Save не обязан менять сайт.
2. [`app/api/journal/ideas/route.ts`](../app/api/journal/ideas/route.ts) получает уже committed original, для соответствующих изменений ставит существующий перевод, затем вызывает `startPublicationWorker`, если `publicationRequested`.
3. [`publication.server.ts`](../lib/public-site/publication.server.ts): обычный запуск требует `RESEARCH_PUBLIC_DEPLOY=1`, detached worker получает `--pending`. Save и успешный внешний upload — разные результаты; GET страницы не запускает эту цепочку. Статусы pending/failed сохранены отдельно.
4. [`public-site-build.mjs`](../scripts/public-site-build.mjs) использует существующие lock/request revision, **перед экспортом вызывает preparePublishedTranslations**; затем repeatable-read/read-only export → статическая сборка → privacy validation → активация candidate → при разрешённом режиме uploader. Delete-only ветка пропускает перевод. Старый snapshot сохраняется при отказе; superseded revision не должна загружаться.
5. [`export.server.ts`](../lib/public-site/export.server.ts) / [`public.ts`](../lib/journal/public.ts) допускают только опубликованные идеи/месяцы, текущие допустимые тексты и переводы, изображения с exact-file consent. Private raw revisions/USD не превращаются в данные карточек Home. [`public-site/server.ts`](../public-site/server.ts) читает сохранённый input, а не рабочую БД при посещении сайта.

Исторический `MODULE_NOT_FOUND` static builder из [диагностики 8 ноября](journal-publication-diagnosis-2026-11-08.md) **уже исправлен**, что подтверждается [отчётом восстановления и внешней проверкой](journal-idea-cleanup-verification-2026-11-08.md). Текущий [`build-runtime.mjs`](../lib/public-site/build-runtime.mjs) разрешает установленный Next через Node parent lookup, оставляя исходники выбранного runtime. Старый failed39 нельзя выдавать за нынешний отказ.

На реальном публичном сайте показана подготовка **8 ноября 22:22 Warsaw**. Сохранённый activated candidate в `backups/journal-workflow-20261108/runtime/var/public-site/current.json`: revision49, `asOf=2026-11-08T21:22:49.159Z`, восемь уникальных идей / восемь instrument-month views, research0, notes0. Его snapshot SHA совпал с pointer; проверенные private keys отсутствуют. Корневой `var/public-site/current.json` старый, revision31, и не является текущим публичным доказательством.

[Сохранённая проверка и её ограничения](r5-public-site-2026-11-09/saved-publication-check.json). Совпадение отображаемой даты с candidate — подтверждение согласованности, **не новая побайтная сверка внешнего snapshot и не чтение текущего publication DB-status**. Реальный upload в этом аудите не проверялся запуском. Новый полный Save→translate→upload end-to-end не выполнялся. Утверждать мгновенную публикацию каждого Save нельзя.

**Существенная зависимость R5:** обычный public builder может инициировать платный перевод существующих EN-записей. Поэтому нельзя запускать `npm run public:build` как «безобидную проверку About». Для реализации нужен изолированный статический preview из уже сохранённого разрешённого input, без orchestration/translation/upload. Разрешение на будущую внешнюю публикацию и возможный backfill рассматриваются отдельно.

## 5. Что оставить, убрать и изменить

| Действие | Содержание и последствия |
|---|---|
| Сохранить | Имя, подтверждённую область работы, LinkedIn/GitHub, сдержанную редакционную типографику, существующий Journal reader, даты/хронологию, viewer, Sources, snapshot/demo notices. |
| Убрать с About | CV-хронологию, список технологий и детализацию AI coding. Это сокращение публичной страницы, не удаление профессиональной истории или файлов. CV при необходимости уже обслуживает LinkedIn; отдельную новую CV-страницу не создавать. |
| Прекратить обещать на About | Voice input, финансовый assistant, подписку, refining AI/news. Удалить рекламную подачу этих планов; внутренний roadmap и исторические исследования сохранить. Это не решение о реализации/удалении функций. |
| Убрать из публичного основного пути | Ссылку пустого Research archive и Contacts soon. Маршрут Research оставить доступным по URL; при реальных posts ссылку можно вернуть. Никаких redirects, удаления истории или переименования всей навигации. |
| Изменить | About целиком в пределах собственного компонента/CSS; Home — авторский вводный текст, один основной CTA и компактные ссылки на настоящие идеи. Footer — только названные тексты/ссылки. |
| Отложить | Owner-board для гостей, поиск/фильтры публичного архива, новая CMS/очередь публикации, биография с неподтверждёнными фактами. Статистика, импорт, AI и монетизация вне пакета. |

## 6. Один вариант About

**Композиция:** светлая тёплая поверхность, почти чёрный текст, тонкие разделители; один небольшой синий акцент у «Об авторе» и номеров трёх этапов. Акцент — графическая метка, не график рынка и не показатель результата. Без портрета-заглушки, карточек достижений, логотипов клиентов и искусственных метрик.

Desktop: общий контейнер до1280px, поля32px, асимметричная сетка 1.35:1 с промежутком72px. Слева крупное имя в две строки; справа intro24px, дополнительный текст17px и один тёмный CTA. Ниже тонкая полоса «Идея / Наблюдение / Разбор», затем цель и контакты. Имя примерно88px при1440; body без моноширинного шрифта, mono только метки. Вертикальный ритм опирается на8px.

Mobile390: поля24px, одна колонка, имя≈44.7px, intro21px, пояснение16px, CTA во всю ширину, контакты с зонами44px. На320 тройка этапов складывается вертикально вместо сжатия длинного слова. Использовать действующий Geist в приложении и существующие theme variables; глобальный размер шрифта/стили не менять. Изолированный HTML использует Arial/system fallback, поэтому точные переносы с Geist ещё проверяются при реализации.

### Готовый текст RU

**Об авторе**

**Uladzislau Muklanovich**

Аналитика данных · Финансовые рынки

Я занимаюсь аналитикой, качеством данных и автоматизацией. В Research применяю этот опыт к исследованию финансовых рынков.

Изучаю движение цены и макроэкономический контекст. В Journal публикую свои идеи и прослеживаю их развитие — от первой мысли до обновлений и итогового разбора.

**Читать журнал ↗**

Идея · Наблюдение · Разбор

**Зачем существует Research**

Research — мой личный рабочий инструмент и открытый архив. Он помогает сохранять логику решений и возвращаться к ней спустя время.

**Связаться со мной**

[LinkedIn ↗](https://www.linkedin.com/in/uladzislmuklan/) · [GitHub ↗](https://github.com/kowych)

### Ready copy EN

**About the author**

**Uladzislau Muklanovich**

Data analytics · Financial markets

I work in data analytics, data quality and automation. In Research, I apply that experience to studying financial markets.

I study price movements and their macroeconomic context. In Journal, I publish my ideas and follow their development, from the initial thought through updates to a final review.

**Read the journal ↗**

Idea · Observation · Review

**Why Research**

Research is my personal workspace and public archive. It helps me preserve the reasoning behind decisions and return to it over time.

**Get in touch**

[LinkedIn ↗](https://www.linkedin.com/in/uladzislmuklan/) · [GitHub ↗](https://github.com/kowych)

### Основание текста

Имя, области работы, формулировка «применяю опыт к исследованию рынков» и оба адреса профилей уже присутствуют в [`app/about/page.tsx`](../app/about/page.tsx). Назначение личного workspace с сохранением reasoning там же. Путь обновлений и разбора подтверждён реальной EUR/JPY и внедрённым Journal. Новых заявлений об опыте в годах, текущем работодателе, доходности, клиентах, компании или полном рыночном покрытии нет. Внешняя принадлежность/доступность LinkedIn/GitHub отдельно не проверялась; адреса перенесены из подтверждённого проекта, без контакта с владельцами профилей.

### Макет и изображения

- [Изолированный HTML](r5-about-prototype-2026-11-09/index.html), [локальный просмотр](http://127.0.0.1:4185/) — отдельный статический preview, не localhost:3000. HTML можно открыть как локальный файл; preview не нужен приложению.
- [Desktop RU](r5-about-prototype-2026-11-09/about-desktop-ru.jpg) · [Mobile RU](r5-about-prototype-2026-11-09/about-mobile-ru.jpg).
- [Desktop EN](r5-about-prototype-2026-11-09/about-desktop-en.jpg) · [Mobile EN](r5-about-prototype-2026-11-09/about-mobile-en.jpg) · [Dark mobile RU](r5-about-prototype-2026-11-09/about-mobile-dark-ru.jpg).
- [Замеры](r5-about-prototype-2026-11-09/browser-checks.json): scrollWidth=viewport на1440/768/390; отдельная проверка320 тоже без overflow. На768 между областью имени и intro40px. Keyboard Tab даёт видимый2px outline. Высота RU1440 —1138px, RU390 —1322px. Переключение языка и темы локальное, без API/storage/AI.

![Предложенный About, desktop RU](r5-about-prototype-2026-11-09/about-desktop-ru.jpg)

![Предложенный About, mobile RU](r5-about-prototype-2026-11-09/about-mobile-ru.jpg)

Header/footer макета показывают контекст и направление подачи, а не задают переписывание общего shell. При реализации сохранить действующий Navbar, переключатели, clock и mobile menu. Изменять footer только в отдельно перечисленных пределах.

## 7. Минимальная поддержка пути на главной

Готовый вводный текст:

- RU: «Личный исследовательский проект Uladzislau Muklanovich. Рыночные идеи, наблюдения и разбор принятых решений». CTA «Читать журнал», вторичная ссылка «Об авторе». Заголовок блока: «Последние идеи».
- EN: “A personal research project by Uladzislau Muklanovich. Market ideas, observations and reviews of trading decisions.” CTA “Read the journal”, secondary “About the author”. Section: “Recent ideas”.

Ниже — **до трёх компактных текстовых строк**, не новый dashboard: инструмент/направление, действительный title, дата идеи, ссылка на конкретный `idea` в разрешённом month. Это нужно, чтобы посетитель мог выбрать содержимое до перехода к ручным instrument summary. Источник — уже экспортированные `snapshot.journal.views`, без расширения snapshot schema. Deduplicate по idea.id между memberships; сортировать `idea.at` desc с устойчивым id tie-break. Не называть это датой публикации или последнего редактирования: соответствующего времени в этом public контракте нет. Брать originMonth только если он есть среди разрешённых опубликованных memberships/views; иначе разрешённый существующий месяц. При отсутствии безопасной цели запись не показывать. При0 идей блок полностью отсутствует, без заглушки обещаний.

Заголовок выбирается тем же current-language saved-text механизмом, что Journal. Original сохраняется, missing/stale обозначается, перевод при открытии не вызывается. Никакого ручного списка UUID/заголовков в компоненте. Не показывать thought excerpt, counts, R/USD, новые статусы или thumbnail, требующий нового media consent. Daily/Macro остаются в Navbar; дата snapshot и Sources остаются на Home. Существующий месячный public Journal в этом пакете сохраняется.

## 8. Одно ограниченное задание воркеру

**Задание подготовлено для передачи после выбора варианта. Само наличие brief не разрешает запуск реализации/production.**

```text
Цель
Внедрить согласованный R5: короткий авторский About по макету
docs/r5-about-prototype-2026-11-09/index.html и путь от публичной Home
к реальным опубликованным идеям. Основание: этот отчёт, разделы6–7.
Не превращать публичную версию в owner-приложение.

Изменения
P2-1. Заменить содержимое app/about/page.tsx и его about.module.css
на один предложенный вариант, с готовыми RU/EN из раздела6.
Сохранить metadata, имя, контакты и shared re-export public-site/app/about/page.tsx.
Использовать действующие Geist/theme variables/LanguageProvider; добавить только
нужные статические i18n-строки. Не переносить prototype JS/shell в приложение.
Один H1, правильные H2, семантическая последовательность трёх этапов,
decorative номера/стрелки скрыты от screen reader, visible keyboard focus.

P2-2. Только публичная Home: авторский вводный текст из раздела7,
основной CTA Journal, вторичный About; до3 ссылок на реальные идеи
из существующего allowlisted snapshot. Id dedup, at-desc+id tie-break,
без hardcoded records. Идея из нескольких months показывается один раз;
URL содержит допустимые instrument/month/idea, открывает нужную запись.
0/1/3+ идей работают; пустой блок отсутствует. Тексты используют текущий
saved translation либо честный original fallback. Никакого fetch/AI при чтении.
Месячный public Journal, owner-board, классификацию, результаты и summary не менять.

P3-3. Убрать Contacts soon; использовать существующие LinkedIn/GitHub.
В публичном footer убрать ссылку Research, если snapshot.research пуст;
сам /research и данные оставить. Заменить общую footer-подачу на краткое
описание личного проекта, без quantitative/AI/company promises.
Учитывать, что Footer общий: ограничить public-only условие через существующий
public layout, не менять навигационную архитектуру и owner workflows.

F4. Новый R5 должен использовать уже внедрённый reader с AuthorRecordNotice.
Проверить RU fallback на английской идее и review без перевода, current/stale
различать. Второй переводчик или duplicate fix не писать. Не выполнять backfill.

Границы
Владение: About-компонент/CSS, необходимые строки lib/i18n-ru.ts,
public Home и небольшой локальный public helper/CSS при необходимости,
названные footer/public-layout условия и адресные проверки.
Ты не один в кодовой базе: сохраняй чужой WIP, подстраивайся под новые правки,
не откатывай их. Сначала перечитай AGENTS/checkpoint и Next guide для затронутого API.
Без глобальных styles/font-size/reset, rename Daily/Macro/Journal,
модели/API/DB/экспорт-allowlist, новых dependencies/services, статистики,
импорта, AI-функций, монетизации, owner actions или изменений R/USD.
Не переписывать авторские идеи/summary и не удалять историю/изображения.
Никаких production Save/Delete/Refresh/Translate/Publish, build/upload,
backfill/provider/AI, runtime restart, конфигурации/бюджетов или Git-операций.
Обычный public:build НЕ использовать: он вызывает preparePublishedTranslations.

Проверка и приёмка
1. Адресные render/pure checks: RU/EN About; Home0/1/3+/cross-month duplicate,
   saved title current/missing/stale; ссылки только на разрешённые snapshot views.
   Не тестировать просто каждую строку статической копии.
2. Изолированный public preview из уже сохранённого разрешённого snapshot:
   обойти orchestration и переводчик. Использовать существующий безопасный
   publicBuildRuntime/RESEARCH_PUBLIC_INPUT с font fixture/offline assets
   и отрезанными credentials/network. Только preview/static output,
   не рабочая сборка, current artifact, public:request или uploader.
   Если нужен build — один public-target build после готового среза, без общего
   test/build всего owner-приложения. DB для этих представлений не нужна.
3. Одна отдельная вкладка: Home→About→Journal и Home recent idea→точная идея
   →update→completion/review→месячный обзор; old journal URLs остаются рабочими.
   Desktop1440/mobile390 RU/EN, узкая320 на overflow и длинное имя;
   dark и keyboard на репрезентативном About. Существующий image viewer работает.
4. Нет overflow/обрезанного имени/столкновений сетки. Body читаем, CTA≥44px,
   focus видим; normal text contrast≥4.5:1. Shared Navbar/menu/language/theme
   сохранены. Не фиксировать высоту под одну локаль. Глобальные стили не изменены.
5. Guest artifact не содержит private USD/accounts/raw revisions/owner controls;
   изображения только из уже разрешённого snapshot. DEMO/reference dates,
   snapshot date/Sources/attribution сохраняются. Real и demo не смешиваются.
6. Отчёт: scoped diff/files, выполненные проверки, screenshots, ограничения.
   Статусы source-ready / isolated verified / published разделить.
   Реальный deployment/upload и любой backfill ждут отдельного разрешения.
```

## 9. Оставшиеся неизвестные и недорогая проверка

1. **Распознаётся ли авторский проект за10 секунд?** Показать макет двум людям, затем спросить «кто автор / что здесь читать / куда нажать». Не добавлять аналитику/трекеры ради этого.
2. **Достаточно ли трёх идей Home вместо переделки гостевого overview?** Проверить одним локальным кликом на реальном сохранённом snapshot. Если люди всё ещё теряются, отдельно обсудить формат публичного архива; не копировать owner-board заранее.
3. **Точный момент последней внешней публикации/revision.** Здесь есть rendered snapshot time и saved candidate; если это понадобится для cutover, сравнить внешний snapshot SHA с утверждённым artifact и прочитать существующий publication state read-only. Не запускать worker для диагностики.
4. **Нужен ли платный RU backfill?** Это отдельное решение. Уже сейчас можно честно показывать original и понятный missing notice. R5 не зависит от покупки переводов.
5. **Открываются ли контакты для обычного посетителя?** Адреса подтверждены проектом, но внешний login/access профилей отдельно не проверялся. Достаточно обычного read-only открытия перед публикацией; новые адреса не придумывать.
6. **Точные переносы в Geist и общий shell.** Макет подтверждает композицию, но не заменяет адресную проверку статической Next-версии. Особенно700–900px и действующий html110%.

За этот аудит изменены только этот документ, evidence, изолированный HTML-макет и checkpoint. Прямых обращений к БД, provider/AI/translation requests, рабочих Save/Delete/Refresh/Publish, app build/upload/restart и Git-операций не выполнялось. Локальный просмотр на4185 обслуживает только папку макета; он не участвует в runtime Research.
