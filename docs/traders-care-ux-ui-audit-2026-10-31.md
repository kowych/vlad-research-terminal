# UX/UI-аудит: Traders Care и Muklanovich Research

Дата: **31 октября 2026**. Аудит и предложения; реализация не согласована и не начата. Файлы приложения, данные, конфигурация и production не изменялись. Результаты ниже — снимок просмотренных страниц, не заключение обо всех возможных состояниях продуктов.

## 1. Дизайнерская оценка

**Traders Care выглядит цельнее прежде всего благодаря ясной иерархии действий, повторяемым поверхностям и понятной связи между этапами работы. Research уже имеет узнаваемый редакционный стиль, но применяет его и к чтению материалов, и к рабочим операциям без достаточного различия плотности.**

Рекомендация: сохранить спокойную монохромную основу Research, изображения и авторскую подачу. Выделить компактный рабочий режим для Journal/Daily и более свободный редакционный режим для публичных материалов/About. Перенять правила приоритета, состояния и прогрессивное раскрытие, а не декоративную оболочку референса.

Фиолетовый акцент, градиентные CTA, изображения устройств и скругления сами по себе не объясняют преимущество. У референса также обнаружены реальные ограничения: разные визуальные системы лендинга и инструментов, overflow на промежуточной ширине, скрытый видимый заголовок калькулятора на mobile, мелкие targets подсказок.

Journal как центр owner-продукта остаётся продуктовой гипотезой из предыдущего исследования. Большинство предлагаемых ниже улучшений полезны независимо от её принятия.

## 2. Метод, покрытие и границы

Обозначения:

- **M — измерено:** computed styles, bounding boxes, DOM/CSS или расчёт контраста из проверенных цветов.
- **O — наблюдалось:** реальное взаимодействие или видимый экран.
- **S — по исходникам:** поведение/состояние найдено в коде, но не воспроизводилось в этом проходе.
- **P — предложение:** целевое значение или проектное решение, ещё не реализованное и не согласованное.

### Покрытие

| Поверхность | Что проверено | Ограничение |
|---|---|---|
| Traders Care, лендинг RU | Desktop/mobile, темы, композиция, CTA, шесть демонстрационных разделов в предыдущем исследовании; в этом проходе tabs, клавиатура, шрифты, цвета и responsive | Демонстрации с примерами, не работа в аккаунте |
| Traders Care, Position size EN | Реальный ввод условных чисел, результат, нулевой stop-distance, focus, размеры полей, подсказки, responsive | Ничего не сохраняется; это открытый инструмент, не форма журнала |
| Traders Care, FAQ/Backtest/pricing | Публичные страницы и демонстрации изучены в предыдущем проходе; детали доступны в сохранённом продуктовом сравнении | Не подтверждают внутренние save/error/sync/AI состояния |
| Research, локальный гостевой Journal | Обзор, анализ AUD/JPY, light/dark, метаданные, изображения, viewer, Escape, responsive | Owner controls не появляются в гостевой сессии |
| Research, owner | В существующей сессии повторно прочитана форма New idea через accessibility tree; ранее просмотрены обзор, запись и follow-up. Проверены исходники формы | Чистый синхронный снимок owner-редактора не использован как визуальное доказательство; мобильный owner-редактор не принят как live-проверенный |
| Research, Daily | Поиск, empty-state, меню/Escape, сетка, controls, даты и шрифты | Гостевой экран; новый owner-анализ не запускался |
| Research, Macro/US | Порядок блоков, глобус, показатели, шесть графиков, подписи и переключатели диапазонов | Точность рыночных данных и методология не аудировались |
| Research, публичная версия | Главная, назначения CTA; ранее опубликованный Journal | Отдельный static export, не owner-приложение |

Ширины в CSS px: **1440, 1280, 1024, 768, 640, 390, 320**. Полный ряд использован для лендинга и обзора Journal; детали, Daily и Macro — на выбранных desktop/tablet/mobile ширинах. В большинстве замеров высота 900 px; исходный замер лендинга также 1280×720. Это responsive viewport, не испытание на физических телефонах.

Полноценный browser zoom 200%, text-only zoom, screen reader, принудительные сетевые ошибки, сохранение, upload, конфликт редакций и success после записи **не проверены live**. 320 px reflow не выдаётся за полный тест zoom. Hover в Research описан по CSS; не все hover/active варианты воспроизводились указателем. Reduced-motion правила прочитаны, системное предпочтение не переключалось. CLS как численная метрика не измерялся.

## 3. Аннотированные визуальные примеры

### A. Иерархия лендинга Traders Care

![Traders Care: выбранный этап, CTA и граница демонстрации](traders-care-ux-ui-audit-2026-10-31/01-reference-annotated.png)

1. Выбранный этап отличается фоном, границей и оформлением подписи; клавиатурный focus имеет отдельную обводку.
2. Основной CTA имеет другой визуальный вес, чем переключение этапов.
3. Изображённый журнал остаётся демонстрацией. Он не подтверждает работу кабинета.

### B. Обзор Journal Research

![Research: навигация, размер месяца и содержание строк](traders-care-ux-ui-audit-2026-10-31/02-research-annotated.png)

1. Общая навигация не показывает текущий раздел: у ссылок отсутствует aria-current, визуальный active-вариант не реализован в Navbar.
2. Месяц — 79,2 px на ширине 1440. Он визуально доминирует над списком.
3. При незаполненных авторских summary строки дают почти только название инструмента. Это честное отсутствие контента, но обзор слабо помогает выбрать запись.

Эти изображения сравнивают **иерархию**, а не равные по назначению экраны: первый — лендинг, второй — гостевой обзор журнала. Для owner нужно добавлять действия, для гостя — контекст опубликованного материала, не приватные состояния.

### C. Ошибка референса на промежуточной ширине

![Traders Care: калькулятор при ширине 640 px](traders-care-ux-ui-audit-2026-10-31/tc-calculator-640.jpg)

M/O: viewport 640 px, document scrollWidth 663 px. Header nav имеет правую границу 662,77 px; Sign in выходит за экран. Это повторно проверенный overflow, не визуальная оценка по фотографии. На 320 px найден scrollWidth 334 px; конкретная причина этого второго переполнения отдельно не установлена.

## 4. Карта визуальной системы Traders Care

### 4.1. Цвета лендинга — M

| Роль | Dark | Light |
|---|---|---|
| Ground | #0B0B0D | #EEF0F3 |
| Raised surface | #131316 | #FFFFFF |
| Основной текст | #EDEDF0 | #141418 |
| Вторичный текст | #A6A6AF | #4A4D57 |
| Muted | #85858E | #5F6370 |
| Разделитель | #24242A | #D9DCE2 |
| Акцент | #8D7CF8 | #5B45D6 |
| Profit | #32AE70 | #167A4E |
| Loss | #FF5A6A | #D92D3B |
| Warning | #E8875A | #A04820 |

Computed border у отдельных элементов — #2A2A32; это не везде тот же цвет, что token line. Selected tab: accent fill с alpha 0,08 и border с alpha 0,60. CTA использует белый текст, radial-gradient с rgba(164,151,247,0.55) и linear-gradient #6856DC → #3E30C0, плюс inset highlights. Это измерения конкретного лендинга, не утверждение об общей системе кабинета.

Расчёт контраста для непрозрачных пар:

| Пара | Контраст |
|---|---:|
| TC muted #85858E / ground #0B0B0D | 5,38:1 |
| TC secondary #A6A6AF / ground #0B0B0D | 8,14:1 |
| TC light muted #5F6370 / ground #EEF0F3 | 5,25:1 |
| TC light profit #167A4E / white | 5,35:1 |

Это отдельные проверенные пары, не сертификация всей страницы. Прозрачности, градиенты и текст внутри изображения требуют проверки фактического фона.

### 4.2. Typography — M

| Роль/поверхность | Измерение |
|---|---|
| Лендинг, основной стек | "LP Wix Madefor Text", system-ui, sans-serif |
| Лендинг, display | "LP Wix Madefor Display", system-ui, sans-serif |
| Лендинг, mono declaration | "LP JetBrains Mono" |
| Utility pages | sfText / sfDisplay, fallback и Inter TC; это другая система |
| Base лендинга | 16 px при 1280; 17 px при 1440 |
| Hero H1 | 37,44/38,94 px при 1280×720; 46,8/48,67 при 1440×900; weight 500; tracking −0,035em |
| H1 mobile | 31,2/32,45 px при 390; 28/29,12 при 320 |
| Product H2 | 51,84/55,99 px при 1440; 28/30,24 mobile; weight 600; tracking −0,02em |
| Utility H1 | 34/37,4 px при 1280 |
| Utility inputs | 15 px; utility select 13 px |
| Hero CTA | 16 px; navigation CTA 15 px |

Font-face declarations и источники WOFF2 проверены в stylesheet. FontFaceSet имел status loaded; document.fonts.check вернул true для display/text/mono с кириллической проверочной строкой. Это подтверждает доступность объявленных faces; используемый face для каждого отдельного glyph через Rendered Fonts не устанавливался. Название Inter в html class не является доказательством, что лендинг сейчас нарисован Inter.

H1 лендинга зависит не только от ширины, но и от высоты: класс содержит min(3.3vw,5.2svh,60px). Поэтому нельзя выдавать одно число за постоянный размер. Переносить эту зависимость в рабочий Journal не рекомендую.

### 4.3. Grid, spacing, radii — M

- Header wrapper: max-width 1440 px, на 1440 внутренние поля 80 px; на 1280/1024 — 40 px; на mobile — 20 px.
- Header desktop: 72 px content + border; fixed. Mobile: около 58–73 px в проверенных размерах.
- Product section: padding-block 64/80 px в исходном замере 1280×720.
- Desktop stage tabs: шесть частей со стрелками, gutters 8 px; при 1024 каждый tab около 131,5 px, при 1440 — 187,5 px.
- Product demo panel: max-width 1000 px. Это ограничивает изображённый интерфейс и удерживает его как отдельный объект.
- Mobile вместо горизонтальной цепочки используется вертикальное раскрытие. Перестроение наблюдается между 768 и 1024; utility классы задают lg-границу, не следует угадывать её по скриншоту.
- Наблюдаемые интервалы: 8, 12, 16, 20, 24, 40, 64, 80 px. Это выборка, не восстановленная полная spacing scale.
- CTA/control radius 8 px; stage tab radius 20 px. У utility select/input radius 6 px, theme icon 8 px.
- CTA 52 px в hero, 40 px в desktop header, 44 px в mobile hero; mobile header CTA 36 px.
- Utility inputs/selects 36 px, padding input 4×12 px; help targets 16×16 px.

**Не переносить как систему Research:** декоративные device frames, вращение тарифных карточек, насыщенные градиенты, hero-пространство и мелкий текст внутри уменьшенного demo. Это средства презентации, а не доказанная рабочая эргономика.

### 4.4. Interaction — O/M

- ArrowRight на product tab переносит focus и selection на следующий tab.
- Focus-visible: accent outline 2 px, offset 3 px. Selected и focus — различные состояния.
- Header transitions 300 ms, easing cubic-bezier(0.16,1,0.3,1); CTA 200 ms; tab color transition 300 ms.
- В stylesheet есть prefers-reduced-motion: reduce, ограничивающий CSS animation/transition. Поведение autoplay video при этом не проверено.
- У calculator результат обновляется после ввода. При Entry = Stop результат становится «—» и stop distance 0; отдельного объяснения рядом с полем в проверенном состоянии не появилось. Рекомендация: объяснять причину невозможности расчёта.
- Tooltips имеют именованные buttons и keyboard focus; targets 16 px малы для touch. Это не автоматическое нарушение WCAG: необходимо учитывать исключение по spacing.

## 5. Измеренная система Research

### Цвета

| Роль | Dark | Light |
|---|---|---|
| Background | #0A0A0A | #FAFAF9 |
| Foreground | #F4F4F5 | #18181B |
| Surface | #18181B | #F4F4F5 |
| Line | #27272A | #D4D4D8 |
| Muted | #71717A | #52525B |
| Subtle | #52525B | #71717A |

Контраст Journal timestamp/обычных muted подписей: **#71717A / #0A0A0A = 4,10:1**; тот же текст на surface #18181B — 3,67:1. Для 11 px обычного текста это ниже ориентира 4,5:1. Light muted — 7,40:1. Не следует повышать контраст всего приложения одинаково: Daily переопределяет muted через color-mix и требует своей проверки.

### Typography, grid и controls

- Root font-size 110% = **17,6 px**. Это намеренная настройка исходников; rem-spacing и px-controls поэтому масштабируются неодинаково.
- Journal: Geist / Geist Fallback / Arial / Helvetica. Mono в RU явно переключён на Menlo / Consolas / Liberation Mono. Фактический glyph fallback для кириллицы в основном sans не установлен.
- Daily: отдельный стек -apple-system / BlinkMacSystemFont / Segoe UI; основной размер 13 px, filters 11 px. Это проверенная причина визуального отличия от Journal.
- Общий shell max-width **1408 px**, padding-inline **26,4 px**. Journal shell padding-top 44 px desktop / 26,4 mobile.
- Обзор месяца H1: **79,2 px при 1440**, 70,4 при 1280, 36,96 при 390. На 320 заголовок занимает две строки.
- Header: **71,4 px** desktop; **120,6 px** на 768/1024; **111,5 px** на 390/320. Закрытый mobile menu уже занимает вторую строку.
- Journal prose: **17,6/32,56 px**, max story width **950,4 px**. Тексту полезно отдельное ограничение длины строки; галерею можно оставить шире.
- Timestamp: **11/19,8 px**, muted; mobile строка даты переносится.
- Journal использует tabular-nums; это сильная сторона. Timestamp font shorthand возвращает font-variant-numeric normal, но monospace обеспечивает стабильную ширину glyph.
- Month arrows: 44×44 px desktop, 40×44 mobile. Language buttons: около 35×31 px; подпись 10,912 px. Daily filters: height 38 px.
- Daily grid: три колонки на 1440, две на 1024/768, одна на 390/320; gap 28 px. Source breakpoints 1050 и 640 px.
- Guest gallery при 390 остаётся двухколоночной: thumbnail около 164 px; при 320 — около 129 px. Viewer позволяет открыть оригинал, поэтому это компромисс preview, не потеря данных.
- US chart range controls: около **21–28 × 22,5 px**, font **9,68 px**; axis labels **10,56 px**. Графики имеют role=img с подписью периода; доступ к полной численной истории через отдельную таблицу в этом проходе не подтверждён.
- Macro globe height **528 px** на 390/320. Calendar heading находится около **y=983 px** при исходной прокрутке. Полезная подготовка к сделке оказывается ниже первого экрана.

На проверенных ширинах у Journal overview/detail, Daily, Macro и US country не найден общий horizontal overflow. Это не распространяется автоматически на все страницы и состояния.

## 6. Сравнительная таблица UX/UI

Приоритеты: **P1** — чтение/основные рабочие действия; **P2** — согласованность и эффективность; **P3** — необязательная полировка. Сложность относительная, без обещания сроков.

| ID / задача и экран | Референс | Research сейчас / разрыв | Рекомендация и польза | Приоритет / сложность / зависимость |
|---|---|---|---|---|
| U01. Узнать текущее место | Демо выделяет выбранный шаг | Navbar links без current/active | aria-current и видимый маркер раздела; быстрее ориентироваться | P1 / низкая / общий Navbar |
| U02. Работать на tablet/mobile | Короткий header лендинга | Header 111–121 px | Одна строка brand + menu + основное управление; часы убрать из рабочего header | P1 / средняя / RU/EN, menu focus |
| U03. Найти нужную идею | Демо даёт предметную сводку | Обзор показывает тикеры; пустые summary оставляют большие пустоты | Краткий авторский контекст и последнее изменение; owner-state отдельно от guest | P1 / средняя / разрешённая public projection |
| U04. Понять иерархию обзора | CTA и stage controls различаются | Месяц 79 px сильнее списка | Рабочий H1 32–40 px, один основной action | P1 / низкая / совместная проверка списка и detail |
| U05. Записать обновление | Последовательный workflow | Record entry / follow-up после длинной истории | Поднять действия к началу идеи; вторичные команды в меню | P1 / средняя / без дублирования mutation controls |
| U06. Прочитать метаданные | TC muted dark 5,38:1 | Journal muted dark 4,10:1 при 11 px | Поднять контраст и metadata size до 12–13 px; сохранить light-палитру где она проходит | P1 / низкая / общий quiet token и локальные overrides |
| U07. Узнать состояние формы | Calculator обновляет результат | В Journal есть busy/error/conflict по коду, live не воспроизводились | Не переписывать; унифицировать feedback и гарантировать видимость ошибки рядом с полем/сводкой | P1 / средняя / meaningful save checks позже в test DB |
| U08. Быстро сохранить мысль | План показан вокруг идеи | В New idea сначала language/preview/instrument/visibility; title имеет initial focus | Сначала мысль, затем условия; publishing/translation во вторичную группу | P1 / средняя / сохранение drafts и language semantics |
| U09. Не опубликовать случайно | TC публичные ссылки описаны как opt-in | New idea default Public | Обсудить Owner only default и явную публикацию; не менять существующую видимость массово | P1 / низкая технически / продуктовое решение |
| U10. Читать длинный анализ | Demo разбит на зоны | Prose до 950 px шириной | Ограничить текст 60–75ch, изображения/данные оставить шире | P2 / низкая / desktop и RU/EN |
| U11. Узнавать одни controls | TC utility controls повторяются | Geist Journal, system Daily; px/rem и 38/44 px смешаны | Общие роли Button/Input/Segmented/Disclosure с размерами | P2 / средняя / поэтапное внедрение |
| U12. Точные числа | TC разделяет число, unit, label | Journal tabular-nums есть; типографика диапазонов/дат разная | Единые роли value/unit/date; не менять торговую точность и формат авторского текста | P2 / средняя / locale + источники данных |
| U13. Проверить риск календаря | У открытого TC tools календарь был Soon в предыдущем проходе | Research имеет рабочий календарь, но Macro начинает с глобуса | В рабочем маршруте календарь раньше глобуса; глобус оставить в исследовании | P1 / средняя / выбор назначения Macro |
| U14. Пользоваться фильтрами | В реальном calculator результат рядом с вводом | Daily controls мелкие, много вариантов до списка | Избранные инструменты/минимальный основной фильтр; остальные раскрывать | P2 / средняя / сначала проверить реальные действия |
| U15. Touch по chart controls | Help 16 px у TC тоже слабое место | Range 21–28×22,5 px, текст 9,68 px | Touch hit-area 44 px, desktop compact не менее 32–36 px | P1 / низкая / без раздувания самой chart area |
| U16. Смотреть chart screenshot | Demo показывает графики в device frame | Реальный viewer, Escape, focus return работают | Сохранить viewer; сделать мобильный preview крупнее или обозначить TF/порядок | P2 / низкая–средняя / gallery layout |
| U17. Закрыть menu | Не все состояния TC проверены | Research Escape не закрывает открытый details menu | Добавить Escape и возврат focus к opener; link selection уже закрывает меню | P2 / низкая / не называть отсутствие WCAG-нарушением автоматически |
| U18. Отличить пустоту от ошибки | Calculator «—» не объясняет нулевой stop | Daily empty-state понятен; technical unavailable отделён от рыночного результата | Сохранить различия; добавить короткое действие при недоступности, диагностику в Details | P1 / низкая–средняя / без auto Refresh |
| U19. Первое публичное посещение | TC объясняет задачу конкретно | Public Research даёт абстрактное описание и три равных перехода | Последние реальные материалы + один первичный CTA; демо явно вторично | P2 / средняя / текущий published snapshot |
| U20. Единый контентный язык | У TC RU смешивает «ты/вы», есть смешанные термины | RU/EN поддерживаются, даты/метки бывают плотными и длинными | Короткие глаголы, один термин на действие, не переписывать авторский текст | P2 / низкая / словарь интерфейса |
| U21. Снизить визуальный шум | Device frames и gradient помогают лендингу | Research сдержан и узнаваем | Сохранить это; не добавлять виджеты/KPI без пользовательского вопроса | P2 / низкая / не требует новых данных |
| U22. Поддерживать систему | Лендинг и tools TC имеют разные families/radii | Research имеет theme tokens, но много локальных размеров/overrides | Роли и общий component contract поверх существующего, без большого rewrite | P2 / средняя / сначала inventory реально используемого |

## 7. Предлагаемое визуальное направление — P

### Сохранить

- Монохромную основу, тонкие разделители, спокойный фон и узнаваемый wordmark.
- Geist как основу приложения; mono для кодов, времени и отдельных чисел, а не всех пояснений.
- Пространство вокруг авторского текста, настоящие изображения и датированную историю.
- Имеющийся viewer, приватность, авторский RU/EN и честные unavailable/empty/partial states.

### Перенять и адаптировать

- Иерархию primary / secondary / text action.
- Раздельные selected, focus, expanded и disabled states.
- Raised surfaces для групп ввода/контекста вместо рамки вокруг каждого пояснения.
- Короткую сводку до длинной истории; детали и происхождение данных по запросу.

### Предлагаемые роли размеров

| Роль | Целевой диапазон |
|---|---|
| Рабочий screen title | 28–36 px; месяц на overview максимум 40 px |
| Section title | 20–24 px |
| Body/author prose | 16–18 px; line-height 1,6–1,75; 60–75ch |
| UI controls | 14–16 px |
| Metadata/help | 12–13 px |
| Numeric data | 13–16 px; tabular numerals |
| Основной touch target | 44×44 px |
| Desktop compact control | 32–36 px при понятном spacing |
| Рабочие интервалы | 4/8/12/16/24/32 px |
| Расстояние между крупными sections | 32–48 px в рабочем режиме |
| Mobile page gutter | 16–20 px |
| Controls radius | 4–6 px, либо сохранить 0; выбрать одно системное решение |

Это проектная спецификация для обсуждения, не значения текущего приложения. Не снижать html 110% до 100% изолированно: это изменит весь rem-layout. Сначала задать роли и проверить пару реальных страниц, затем переносить поэтапно.

Большие hero titles и свободная композиция допустимы на публичной главной/About. Их не нужно превращать в компактный терминал.

Акцент необязателен. Первый вариант — существующий монохромный primary плюс различимые состояния. Второй — один сдержанный интерактивный акцент. Цвет не должен единолично кодировать profit/loss, выбранность или ошибку.

### Что упростить или переместить

- Часы — из основной рабочей шапки в необязательный вспомогательный блок.
- Publication status — компактная owner-строка; подробности выпуска по запросу.
- Translation, revisions и технические версии — доступны, но не конкурируют с записью мысли.
- Macro globe — в исследовательское представление; в рабочем маршруте сначала календарь/релевантный контекст.
- Пустые обещания в footer и неактуальные ссылки — убрать из основного маршрута после проверки. Данные/историю не удалять.
- Полный новый sidebar, radar-scorecard, animated dashboard, custom select вместо native и массовое округление всех блоков не обоснованы.

## 8. План по первопричинам

### Этап 1. Роли и компактность

Проблема: editorial и operational роли смешаны, размеры px/rem развиваются отдельно.

Результат: согласованная шкала typography/spacing, text/quiet/stroke tokens, компактный header, active nav. Сначала показать на Journal overview и одной Daily card. Сохранить текущие поведение, данные и публикационную границу. Не начинать массовый CSS rewrite.

### Этап 2. Общие components и состояния

Результат: Button primary/secondary/text/icon; Input/Select с label/help/error; Segmented/Filter с clear selected; Disclosure; Status/Notice; Dialog с фиксированными зонами header/body/footer и возвратом фокуса. Переиспользовать существующие picker/viewer/native dialog механизмы. Не добавлять библиотеку без необходимости.

Проверка: light/dark, pointer/keyboard, disabled/busy/error; приёмка save/conflict отдельно на test DB, не на рабочих записях.

### Этап 3. Journal и формы

Результат: обзор даёт контекст, последнее изменение и понятный переход; detail открывает сводку/действия раньше длинного материала; form ставит мысль перед служебными параметрами. Оригиналы, revisions, images и значения сохраняются.

Развилки: центр продукта и единица учёта; private default; жизненный цикл идеи; какие public summary допустимы. Статусы по наличию записей не выдавать за состояние реального брокерского счёта.

### Этап 4. Daily и Macro

Результат: общий visual language controls, менее мелкие labels, избранный рабочий контекст, ранний доступ к календарю, крупные touch targets графиков. Широкое исследование и глобус сохраняются отдельно. Не менять детекторы, freshness, coverage, точность цен или AI-пайплайн.

### Этап 5. Публичная подача

Результат: опубликованные авторские материалы и About определяют первый маршрут; demos маркированы; рабочие owner-элементы не экспортируются. Публикация потребует отдельного поручения.

## 9. Критерии приёмки будущего builder

### Responsive и чтение

- Проверить 320/390/640/768/1024/1280/1440 px, а также точки непосредственно до/после изменённых breakpoints.
- Не допускается page-level horizontal scroll. Локальный scroll таблицы/графика допустим, если явно обозначен и сохраняет labels/units.
- Закрытый header: проектная цель до 64 px mobile и до 80 px desktop; tablet не получает лишнюю пустую строку.
- Browser zoom 200%: навигация, чтение, заполнение и закрытие формы без потери действий. Отдельно проверить reflow 320 px и увеличение текста.
- RU/EN: длинный месяц, название инструмента, custom pattern, отсутствующий/stale перевод, длинная source label. Авторское содержимое не переписывается для подгонки.
- Основной текст 16–18 px; metadata не меньше согласованной роли 12 px; длинный prose 60–75ch. Никаких новых уменьшений до 9–10 px ради fit.
- Галерея не обрезает источник, полный размер открывается; header/dialog не перекрывают close/save и focused element.

### Состояния и взаимодействия

- Все interactive controls различимы в default/hover/focus-visible/selected/disabled; expanded имеет явный индикатор.
- Основные touch actions 44 px; компактные controls отдельно проверены на spacing. WCAG 2.2 AA minimum 24 px с исключениями не подменять правилом «всё обязано быть 44 px».
- Menu: keyboard open/close, Escape, focus return; route selection сохраняет ожидаемый контекст.
- Dialog: корректное имя, initial focus, Tab/Shift+Tab trap, Escape, возврат фокуса; dirty/upload guard не теряется.
- Empty search отличается от missing/stale/provider error. Техническая ошибка не превращается в рыночный Skip/Sideways.
- Save/busy/success/error/conflict проверить на изолированной test DB: нет двойной отправки, черновик сохраняется согласно текущему контракту, есть понятное восстановление.
- Error текстом и через aria, не только красной рамкой; loading объявляется без сдвига основного action.
- Переход overview → detail → editor → back сохраняет месяц/инструмент и корректный URL. Рабочий cross-month list не создаёт автоматических memberships.
- Reduced motion выключает необязательное движение; время и результаты не зависят от окончания анимации.

### Цвета, числа и данные

- Обычный текст минимум 4,5:1, крупный минимум 3:1 на фактическом фоне; transparency/gradient проверять отдельно.
- Цвет не является единственным носителем направления, прибыли/убытка, ошибки или выбранности.
- Числа имеют понятные units, dates/timezone сохраняют смысл, aligned columns используют tabular numerals.
- Не менять точность исходных цен, rounding/copy contract, валюту риска, ручной R и трактовку partial closes ради визуальной унификации.
- Guest и public export не раскрывают owner-поля или факт наличия private records. Существующие visibility не менять массово.
- Оригиналы, история, изображения и archived Positions сохранены; никаких provider/AI/Refresh/upload вызовов от просмотра интерфейса.

## 10. Источники и артефакты

### Реальные страницы

- [Traders Care — лендинг](https://traderscare.io/ru), [Position size](https://traderscare.io/tools/position-size), [FAQ](https://traderscare.io/faq), [Backtest](https://traderscare.io/backtest).
- [Локальный Journal](http://localhost:3000/journal?month=2026-10), [анализ AUD/JPY](http://localhost:3000/journal?instrument=aud-jpy&month=2026-10), [Daily](http://localhost:3000/daily), [Macro](http://localhost:3000/macro), [US](http://localhost:3000/macro/us).
- [Публичный Research](https://muklanovich-research.pages.dev/). Состояние страниц и материалов относится к дате проверки.

### Код Research

- [Global CSS](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/globals.css:3): tokens, 110% root, shell, header и locale overrides.
- [Layout/fonts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/layout.tsx:10).
- [Navbar](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/Navbar.tsx:10).
- [Journal CSS](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.module.css:1).
- [Journal overview](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/JournalOverview.tsx:38).
- [Journal editor](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.tsx:175), [действия идеи](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.tsx:518).
- [Daily CSS](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/FxTracker.module.css:1).
- [Macro page](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/macro/page.tsx:1), [country charts](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/CountryMacroDesk.tsx:11).
- [Public homepage](/Users/vladmuklanovich/Desktop/vlad-research-terminal/public-site/app/page.tsx:1), [public scope](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/public-site.md:1).
- [Предыдущее продуктовое исследование](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/traders-care-product-comparison-2026-10-31.md).

### Критерии accessibility

Проверены 31.10.2026: [Contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [Target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), [Resize text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html). Это ориентиры проверки, не заявление о полной WCAG-сертификации.

### Файлы измерений

- [TC computed styles](traders-care-ux-ui-audit-2026-10-31/tc-measurements.json), [light palette](traders-care-ux-ui-audit-2026-10-31/tc-light.json), [responsive](traders-care-ux-ui-audit-2026-10-31/tc-responsive.json).
- [Calculator styles](traders-care-ux-ui-audit-2026-10-31/tc-calculator-styles.json), [responsive](traders-care-ux-ui-audit-2026-10-31/tc-calc-responsive.json).
- [Research overview](traders-care-ux-ui-audit-2026-10-31/research-responsive.json), [detail](traders-care-ux-ui-audit-2026-10-31/research-detail.json), [dark theme](traders-care-ux-ui-audit-2026-10-31/research-dark.json), [Daily](traders-care-ux-ui-audit-2026-10-31/research-daily-responsive.json), [Macro](traders-care-ux-ui-audit-2026-10-31/research-macro-responsive.json).

## 11. Главные неизвестные перед реализацией

1. Должен ли Journal стать первым owner-экраном и что является основной единицей: идея или исполненная сделка?
2. Какие быстрые действия реально используются чаще всего? Проверить на нескольких собственных сессиях до перестановки всех controls.
3. Нужна ли постоянно видимая сводка или достаточно верхней строки состояния? Проверить на одной длинной реальной записи.
4. Каковы приемлемые defaults публикации? Это решение о workflow, а не только дизайне кнопки.
5. Какие состояния save/conflict/upload и 200% zoom проходят фактически? Нужен отдельный bounded test, не рабочие fixture writes.
6. Как работает закрытый кабинет Traders Care? Без разрешённого аккаунта сравнение его реальной эргономики остаётся открытым.

Ближайшая дизайнерская развилка: **компактный Journal для ежедневной работы или приоритетное развитие редакционного публичного чтения?** Рекомендуемый порядок — сначала компактный рабочий Journal, сохранив отдельную редакционную подачу публикаций.
