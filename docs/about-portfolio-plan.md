# About: компактное профессиональное портфолио

**16 ноября 2026 · Реализовано, применено и опубликовано по последующему заданию владельца.** [Живая About](https://muklanovich-research.pages.dev/about/) · [Отчёт](about-portfolio-implementation-20261116.md). Исходный макет ниже сохранён как историческое предложение. Аудитория — работодатели data analytics, automation и Applied AI. Позднее уточнение владельца: посетители приходят из CV, точные даты опыта на странице не нужны.

[Открыть макет](about-portfolio-prototype-20261116/index.html) · [Desktop](about-portfolio-prototype-20261116/desktop-en-light.jpg) · [320 px / RU / dark](about-portfolio-prototype-20261116/mobile-320-ru-dark.jpg) · [Первоначальный аудит](about-portfolio-review-20261116.md).

## Рекомендуемый минимальный срез

Одна страница: **имя и специализация → Research case → компетенции → две строки опыта → контакты**. Позиционирование: **Data analytics · Automation · Applied AI projects**. Это области работы, не утверждение о должности AI Engineer или коммерческом опыте AI production.

Главное действие **View project / Посмотреть проект** ведёт к `#research-case` на этой же странице: посетитель сразу получает задачу, решение, роль автора, результат и доступные доказательства. LinkedIn/GitHub — второстепенные текстовые ссылки первого экрана. В кейсе — public demo, конкретная Journal-идея и repository. Journal остаётся примером использования, а не главным действием для работодателя. Случайный переход к котировкам не заменяет объяснение проекта.

CV в этом срезе **не дублируем**: по уточнению владельца, он уже является входной точкой. Публичный PDF не выбран; не показывать Download CV, disabled-кнопку, пустой href или «скоро». Отдельного email/contact form не добавлять. Если владелец позже предоставит разрешённый файл, обычная вторичная ссылка «Download CV (PDF) / Скачать CV (PDF)» допустима после проверки файла; это не условие текущего среза.

За 30–60 секунд посетитель видит специализацию, личную роль с раскрытием использования AI, один связный проект и три доступных перехода к доказательствам. Это проектная цель, **не измеренный результат пользовательского исследования**.

## Факты, источники и пределы утверждений

Повторно прочитаны AGENTS/checkpoint, предыдущий About-аудит, `daily-data-pipeline.md`, `applied-ai-development.md`, About/CSS/i18n, Navbar/Footer, public-site re-export/layout/CSS/build path. Адресно просмотрены current Daily model/service/store и публичная папка `lib/research` GitHub. Новые тесты Daily и AI-прогоны не выполнялись.

| Категория | Что разрешено говорить | Основание и ограничение |
|---|---|---|
| Профессиональный опыт | Rubix — data management; Aon — global benefits analysis | Публичный LinkedIn повторно открыт без входа. Это сведения профиля, не независимая проверка работодателя. Там Senior Data Manager и Global Benefits Junior Analyst; исторические материалы расходятся, поэтому точные titles/даты не переносим. Владелец разрешил обойтись без дат |
| Опыт с данными и автоматизацией | Общая специализация analytics/data quality/automation | Уже опубликованный авторский About и материалы владельца; коммерческие масштабы, savings/KPI и самостоятельное владение каждым инструментом не установлены |
| Технологии проекта | Python, PostgreSQL, TypeScript/Next.js, OpenAI API | Текущие исходники и зависимости. Это стек Research, а не личный proficiency badge |
| Текущий рабочий Daily | Ручной общий AI review списка наблюдения, сценарии/зоны, источники, EN/RU, prior, сохранение | Подтверждено текущим кодом и checkpoint; работа последнего live-run/развёртывание взяты из сохранённого отчёта, в этой задаче заново не испытывались. Не обещаем покрытие каждого поля для каждой карточки |
| История и качество | Версии, cutoff, ссылки на факты/уровни, сохранённые ответы/ошибки | Data-pipeline и адресный code review. Проверки контракта не доказывают полноту смысла, прибыльность или отсутствие ошибок |
| Личная роль | Задача, domain rules, product decisions, acceptance, review данных и AI-результатов | Задания владельца и реальные примеры разбора в Applied AI document. Разработка с AI-помощниками раскрыта явно; самостоятельный full-stack seniority не заявляется |
| Демонстрируемое сейчас | Можно показать путь по UI и Journal; объяснить задачу, ограничения и конкретные критерии ответа | Публичный Journal и обсуждения/разборы. Самостоятельное программирование, SQL exercise, регулярный semantic benchmark и коммерческий AI production не проверены |
| Изучаемое | Python, TypeScript, AI engineering через проект | Учебный документ прямо отделяет навыки от AI-generated code; не использовать «expert», «production AI engineer» |
| Public | Daily — synthetic DEMO; Journal — выбранные опубликованные материалы | Оба внешних раздела повторно открыты. DEMO явно сообщает, что это не AI review и не live data |
| GitHub | Доступный public repo более ранней версии | Main/README повторно прочитаны; в публичном `lib/research` нет нынешних `daily-ai-*`. Не обещаем, что ссылка подтверждает текущий AI-кейс |

**Существенное неизвестное:** глубина самостоятельного владения каждым языком/инструментом; разрешённый публичный пример текущего рабочего AI-ответа; наличие выбранного публичного CV. Они не заполняются предположениями: CV опущен, AI-код назван проектной технологией, картинка взята только с публичного DEMO. Даты и образование не нужны для этого среза. Блокирующих вопросов владельцу после уточнения про CV нет.

## Доказательства и изображение

| Переход/элемент | Что посетитель действительно получит | Что это не подтверждает |
|---|---|---|
| [Public Daily](https://muklanovich-research.pages.dev/daily/) | Настоящий доступный UI с фильтрами/карточками и DEMO notice | Текущий private AI-ответ, актуальные котировки, forecast quality |
| [Journal example](https://muklanovich-research.pages.dev/journal/?instrument=xag-usd&month=2026-11&idea=1e2b1445-2db2-4b40-8551-2e64297ea784#idea-1e2b1445-2db2-4b40-8551-2e64297ea784) | Одна опубликованная идея XAG/USD и два датированных update; видно, как мысль сохраняется во времени | Автоматическую связь Journal с конкретным AI-run или репрезентативную доходность |
| [Repository](https://github.com/kowych/vlad-research-terminal) | Доступный код более раннего этапа и история | Текущий Daily AI: это предупреждение стоит рядом со ссылкой |
| [LinkedIn](https://www.linkedin.com/in/uladzislmuklan/) | Профессиональный профиль/контакт | Независимую верификацию занятости; LinkedIn может предложить вход |
| Единственное изображение | `public-daily-demo.jpg`, реальный crop внешнего Daily, 1280×560; подпись с датой снятия 16 ноября и DEMO | Private screenshot или новый AI output; дата capture не равна свежести источников |

Картинка показывает интерфейс/ограничение публичного доступа. Текст рядом раскрывает работающий private workflow; не выдавать картинку за его доказательство. Заголовок «What the project demonstrates» относится к описанному проекту, а доступные внешние доказательства имеют явно отмеченный объём. Для независимой проверки нынешнего AI работодателем доказательств пока недостаточно. Не создавать фиктивный AI response, fake live screen или ссылки на непубличные локальные документы. Один разрешённый статический AI-пример можно предложить позже отдельным действием, без открытия рабочих API.

Ровно одна простая **HTML-схема** внутри раскрытия: Sources → Saved context → Checked AI review → Journal. Под схемой явно сказано, что переход к Journal ручной: автоматическая привязка записи к AI-run не подтверждена. Схема объясняет разделение ответственности приложения, модели и пользователя; отдельного diagram engine нет.

## Существующие блоки

| Сейчас | Решение | Польза посетителю |
|---|---|---|
| Большое имя | Оставить две строки, уменьшить верхний отступ и размер до 64 px desktop | Кейс начинает читаться на первом экране |
| Data analytics · Financial markets | Заменить согласованным позиционированием | Сразу видна релевантность data/automation/AI; рынки остаются областью кейса |
| Read the journal | Заменить primary View project; Journal внутри кейса | Сначала объяснение работы, затем пример |
| Idea / Observation / Review | Удалить отдельную декоративную полосу; перенести смысл в строку пользовательского цикла | Без повторения общей идеи вместо результата |
| Why Research | Заменить Problem / Solution / My role | Ясно, зачем проект и что сделал автор |
| Daily and Macro | Объединить в Research case; не пересказывать меню | Описаны данные/AI/история, исправлена SMA-only подача; public boundary сохранён |
| Контакты | Оставить внизу и короткими ссылками в hero | Доступны без поиска, без нового backend |
| Shared Navbar/Footer | Оставить код/навигацию/стиль | Весь срез ограничен About |

## UI-спецификация

**Общее.** Текущие Geist/Geist Mono, существующие light/dark variables и спокойные разделители. Без cards-dashboard, новых панелей, анимаций и каруселей. Макет использует реальные сохранённые public header/footer markup/CSS; заменён только body About. В прототипе shared controls имеют локальные обработчики без сохранения, React hydration и API; в приложении сохранить существующие LanguageProvider/ThemeToggle/Navbar/Footer, не переносить этот shim.

| Элемент | Desktop >900 px | 701–900 px | Mobile ≤700 px; отдельно 320 px |
|---|---|---|---|
| Контейнер | max-width 1280 px, padding 48 px 32 px 24 px | те же края32 | padding-top32, края24; ≤360 края16 |
| Hero | grid 1.1fr/1fr, gap64, padding28 сверху/52 снизу | gap32, lead20 | одна колонка, gap24, padding22/32 |
| Имя | clamp(42px,5vw,64px), 400, line-height1.03, tracking−.055em | тот же clamp | clamp(34px,8.8vw,54px), line-height1.03; 320:34px. Две строки с явным br, не nowrap и не shrink текста до нечитаемого |
| Специализация | 15px/1.65, max35ch, margin-top22 | то же | 14px, max36ch, margin-top16 |
| Lead | 22px/1.5, max37ch | 20px | 20px/1.5, max42ch |
| CTA | primary ≥48px, padding10/16; social ≥44px; gap12/20; wrap | wrap без обрезки | primary на всю ширину, ниже текстовые LinkedIn/GitHub |
| Case | border-top; padding32/40; H2 36px/1.12; deck21px/1.5 | то же | padding28/32; H2 30px, на320 —28; deck19px |
| Case body | grid 1fr/1.15fr, gap48, margin-top32 | gap28 | одна колонка: problem/solution/role → image/caption/boundary → result |
| Изображение | width100%, height auto, intrinsic1280×560, contain; тонкая рамка, без кропа внутри | то же | полная ширина; читаемая подпись14/13px, по ссылке открывается полный JPG. Мелкие цифры в thumbnail не требуются для понимания |
| Result | один текстовый блок с верхней/нижней линией, padding20, margin-top28, max85ch | то же | margin-top24 |
| Evidence/skills | 3 колонки равной ширины, gap32; без логотипов/skill bars | gap24 | три последовательных блока, gap20 |
| Body | 16px/1.65; H3/H4 16px/1.5,600 | то же | то же; paragraph не меньше16px |
| Secondary | 14px/1.65, caption13px/1.55, eyebrow12px mono | то же | eyebrow11px только ≤360; остальной текст не сжимать |
| Sections | padding-block32, border-top; H2 24px/1.3 | то же | padding28; H2 22px |
| Опыт | 2 колонки, company+область; gap32 | область под company | 2 последовательные строки, на320 область под company |
| Контакты | текст слева, две ссылки справа, gap40 | wrap | текст и затем ссылки, margin-top16 |

**Цвет/состояния.** Body использует foreground/background. Дополнительный основной muted: light `#52525b`, dark `#b4b4bc`; accent light `#324bc5`, dark `#9aabff`. Ссылки подчёркнуты с underline-offset5px; hover accent/underline, primary меняет foreground/background. Focus-visible 2px accent, offset5px; не удалять outline interactive elements. Не полагаться на цвет для отличия DEMO/ссылок. Изображение остаётся light screenshot в обеих темах: это содержимое, не пустая theme-error surface.

**Раскрытие.** Одно native details/summary «How the workflow fits together / Как устроен процесс», изначально закрыто; min-height48px, Enter и Space открывают/закрывают, фокус остаётся на summary. Внутри только схема/1 абзац/строка project stack. На desktop4 шага в ряд, mobile2×2. Всё существенное о задаче, роли, результате и public boundary видно без раскрытия. Не добавлять second Details и modal gallery. Размер картинки открывается обычной ссылкой, `noopener noreferrer`; работоспособность страницы не зависит от открытия новой вкладки.

**Переход к кейсу.** Реальный href `#research-case`, section tabindex−1, scroll-margin-top = фактическая header height +20px; заголовок/фокус не скрыты sticky nav. Сохранить DOM-порядок mobile, один H1, последовательные H2–H4, section aria-labelledby, alt с явным DEMO и локализованную подпись ссылки на JPG. Не добавлять tabindex>0. На320 не скрывать переполнение через `overflow-x:hidden` ради зелёного замера.

**Загрузка/ошибка.** Статичный About не требует loading API/state machine. Зарезервировать размеры картинки; alt и соседний текст позволяют прочитать кейс даже при её отсутствии. Не ставить spinner/Refresh. Внешние профили могут требовать вход; не обещать downloadable CV или live AI. Сохранить нативный текст и href при отключённом JS; язык — existing app mechanism, в макете EN является исходной разметкой.

## Современные референсы: что перенесено

Страницы повторно изучены16ноября; это актуально доступные примеры, не рейтинг конверсии и не утверждение, что их дизайн создан в2026.

| Источник | Полезный приём для Research | Что не переносим |
|---|---|---|
| [Brittany Chiang](https://brittanychiang.com/) | Имя/специализация сразу; опыт и проекты с прямыми evidence links; двухколоночная иерархия | Sticky personal sidebar, цветовую тему, текст, project counts, цифры успеха |
| [Maggie Appleton — About](https://maggieappleton.com/about) | Ясные области работы и короткое объяснение вклада в каждую роль | Serif/декор, длинную биографию, её должности/стаж |
| [GitHub Next — PDD Kit](https://githubnext.com/projects/pdd-kit/) | На первом экране назначение, стадия и авторство; дальше проблема, объяснение, иллюстрации с оговоркой об их доказательной силе | Масштаб статьи, интерактивные доказательства, formal verification или новый engineering stage для Research |
| [Simon Willison — About](https://simonwillison.net/about/) | Короткое представление, немедленные ссылки на реальные именованные результаты, отдельное раскрытие контекста | Newsletter/спонсорские секции и новые каналы публикации |

Выбор компоновки — редакционное решение для данного проекта. Внешние тексты, screenshots и оформление целиком не копировались; изображение макета принадлежит публичному Research.

## Файлы и порядок реализации

1. После рассмотрения плана — согласованный About-only source candidate поверх точного текущего runtime, не всей dirty working tree. Сохранить before/hash/manifest.
2. `app/about/page.tsx`: заменить body по ниже приведённым текстам/структуре, сохранить существующий I18nText/Link. Прежде кода прочитать relevant Next16 local guide по требованиям AGENTS.
3. `app/about/about.module.css`: локальные стили по таблице. `lib/i18n-ru.ts`: точные новые EN→RU пары без изменения остальных переводов; не удалять старые shared keys по одному совпадению.
4. Новые статические файлы `public/about/research-daily-demo-20261116.jpg` и `public-site/public/about/research-daily-demo-20261116.jpg`: одинаковые bytes уже выбранного публичного изображения. Shared About re-export используется в двух targets, у каждого свой public directory. Никаких новых media-allowlist записей из private Journal или запросов к БД. Копирование статического portfolio asset не должно затрагивать pipeline публикации Journal media.
5. `public-site/app/about/page.tsx` уже re-export; логика/новый route не нужны. `app/layout.tsx`, Navbar/Footer/globals, backend/DB/provider/model/prompt/budget/public publication workflow не изменять. Prototype HTML/CSS/JS и сохранённые compiled styles не переносить в production.
6. Точечная проверка About render/i18n, scoped lint/types и браузерная приёмка согласованного кандидата. Старый `tests/public-site/r5.test.mjs` содержит ожидания прежнего текста/CTA: обновить только затронутый About render/assertions, сохранить Home/recentIdeas/privacy проверки. Не запускать весь suite по привычке.
7. Для проверки public target использовать существующий подход R5: `publicBuildRuntime` напрямую с frozen allowlisted snapshot/approved media, чистым env без DB/API credentials, локальными font mocks и запретом исходящего доступа. Это изолированная сборка-кандидат; **не** `npm run public:build`, не current pointer writer, translation preparation или deploy. `scripts/public-site-preview.mjs` читает рабочий current.json: не менять pointer ради теста; отдавать только отдельную candidate out-папку на своём порту. Нынешний HTML-макет вообще не запускает Next.
8. Перед любым последующим рабочим применением: точный delta/manifest, прежний runtime и отдельно прежний public artifact, recovery без отката данных. Рабочий restart и внешний upload — отдельные явно разрешённые действия. Ни рассмотрение плана, ни проверка candidate не означают разрешение на них.

Минимальный delta:3 существующих source-файла,2 одинаковых статических image asset, узкая актуализация About-теста. Документация/evidence отдельно. Не начинать новую CMS/backend/проектную систему.

## Отдельно: GitHub и shell

GitHub в этой задаче **не менялся**. Рекомендации на отдельное согласование:

- Description: `Personal market research workspace: saved data, AI-assisted reviews and a trading journal. Public site includes a limited demo.`
- Website: `https://muklanovich-research.pages.dev/about/`.
- README lead: `Research is my personal market research workspace. This repository contains an earlier public version; the current local application includes a shared AI review with sources, scenarios and history. The public Daily is a synthetic demo. I define the workflow and domain rules and use AI assistants to develop the code.` Затем3 ссылки: About/demo/Journal; ниже отдельно описать, что действительно доступно в данном commit. Не заменять старый setup на непроверенные инструкции нового runtime.
- Не писать «current source» до отдельного разрешённого, очищенного и проверенного Git handoff. Не push весь WIP, backups, private screenshots, env и рабочую историю ради портфолио. Topics необязательны.

Shared footer сейчас описывает автора как market archive; это допустимое описание продукта. Для минимального среза не менять. Возможная общая brand copy/OG-картинка — отдельно, не условие приёмки About и не повод менять меню.

## Проверка макета и критерии приёмки

Изолированный preview: только `docs/about-portfolio-prototype-20261116` на127.0.0.1:4196; сторонние скрипты отсутствуют, CSS/fonts локальны. CSP запрещает connect и сторонние assets. Две языковые версии с одним и тем же набором полей. Prototype notice внизу отделяет предложение от live About; его не переносить в production.

Самостоятельно проверено: widths1280/768/390/320 × EN/RU × light/dark; один H1, image loaded, document/body без горизонтального overflow. На320 отдельно native details EN/RU, Enter/Space, видимый2px focus, menu, primary anchor и открытие полного JPG. Результаты — [browser matrix](about-portfolio-prototype-20261116/browser-matrix.json), [interactions](about-portfolio-prototype-20261116/interaction-checks.json), [final checks](about-portfolio-prototype-20261116/verification.json). Все ссылки используют реальные targets; внешние Home/About/Macro/Daily/Journal и выбранная идея, GitHub/profile/README и LinkedIn повторно открывались. Это проверка доступности targets, не полный аудит Macro или доходности Journal.

В одном из16 DOM-замеров bounding box `OL.flow` внутри **закрытого native details** выступил за viewport320 после смены размера. Ни document overflow, ни видимого переполнения нет. Raw bounds сохранены; исключение скрытого содержимого указано отдельно, не удалено из evidence. Обе окончательные открытые версии EN/RU проверены на320: right304 при viewport320. Причина такого bounding box браузера отдельно не установлена; не выдавать предположение о шрифтах за доказательство. После основного прохода исправлены только тексты prototype-shell обработчика по существующему словарю (включая «О себе», «Обзор», «Макро», footer и aria-label темы); приложение/shared code не менялись. Повторный визуальный проход ради этой текстовой синхронизации не выполнялся; актуальный shared React shell должен быть проверен на кандидате билдера.

Для билдера критерии:

- За первый экран понятны имя, три направления и переход к одному Research case; primary доступен в пределах900px высоты даже на320.
- Кейc содержит problem/solution/role/result/evidence; AI coding раскрыт; отсутствуют неподтверждённые titles/стаж/KPI, master-stack claims и обещания эффективности прогноза.
- Public DEMO не представлен как текущий AI; warning о раннем repo не потерян; дата снимка/синтетический характер видны и переведены. Нет private USD/account/confidence, env/raw response, источников работодателя.
- EN/RU и обе темы, desktop/tablet/mobile320; полноценный keyboard проход, no positive tabindex, no clipped focus/overflow; схема раскрывается и закрывается без fetch. Скриншот имеет правильный alt, loaded dimensions и доступную full-size ссылку.
- CV отсутствует без неработающей кнопки; LinkedIn/GitHub доступны; Journal link ведёт к указанной опубликованной идее, при её withdrawal перед применением заменить на `/journal/` с согласованным label, не показывать404.
- Source/runtime/public artifact statuses раздельны. Page views, disclosures и reload не вызывают AI/provider/translation/publication или DB writes. Истории/сбор/модель/бюджеты не меняются.

Preview4196 оставлен для рассмотрения, временный viewport сброшен; временные внешние вкладки закрыты. Макет использует замороженные часы shell и не сохраняет предпочтения языка/темы.

Сохранены SHA604 исходных/config файлов на начало проверки; итоговое сравнение фиксируется отдельно. БД не подключалась, рабочий runtime не запускался/не перезапускался. Это не глобальная гарантия отсутствия фоновой активности владельца.

## Точные EN/RU-тексты

Ниже весь page copy; ключи соответствуют `copy.json` макета. Имя в обеих версиях — **Uladzislau Muklanovich**. Shared nav/footer переводы остаются существующими. `prototype` — только notice макета; `skip` — доступная ссылка к кейсу. Инструкции/неизвестное из этого плана не публиковать как page copy.

| Ключ / место | EN | RU |
|---|---|---|
| `about` | About the author | Об авторе |
| `specialism` | Data analytics · Automation · Applied AI projects | Аналитика данных · Автоматизация · Проекты Applied AI |
| `intro` | I focus on reliable data and repeatable workflows. In Research, I apply my background in analytics and automation to a practical AI workflow for market research. | Мой фокус — надёжные данные и повторяемые процессы. В Research я применяю опыт аналитики и автоматизации к практическому AI-анализу рынков. |
| `view` | View project | Посмотреть проект |
| `caseLabel` | Selected work · Personal project | Основной кейс · Личный проект |
| `caseTitle` | Muklanovich Research | Muklanovich Research |
| `caseLead` | From scattered market data to a review with sources and a decision history. | От разрозненных рыночных данных — к обзору с источниками и истории решений. |
| `problemLabel` | The problem | Задача |
| `problem` | Market research combines prices, economic releases and news. Reviewing them separately makes it difficult to preserve the context behind a decision. | Исследование рынков объединяет цены, экономические публикации и новости. При раздельном просмотре трудно сохранить контекст, на котором основано решение. |
| `solutionLabel` | The solution | Решение |
| `solution` | A personal workspace that brings saved data, calculations and AI analysis into one review, with a journal for following ideas over time. | Личное рабочее пространство, которое объединяет сохранённые данные, расчёты и AI-анализ в одном обзоре, а журнал помогает следить за развитием идей. |
| `roleLabel` | My role | Моя роль |
| `role` | I define the workflow, market rules and acceptance criteria, and review data and AI results. I use AI assistants to develop the code. | Определяю пользовательский процесс, рыночные правила и критерии приёмки, проверяю данные и результаты AI. Для разработки кода использую AI-помощников. |
| `resultLabel` | Working result | Работающий результат |
| `result` | One manual update saves the available data and starts a shared AI review of the watchlist, with scenarios, zones, sources and a comparison with the previous completed day. I review the chart myself and record ideas, updates and reviews in Journal. | Одно ручное обновление сохраняет доступные данные и запускает общий AI-обзор списка наблюдения: сценарии, зоны, источники и сравнение с предыдущим завершённым днём. График проверяю самостоятельно, а идеи, обновления и разборы сохраняю в Journal. |
| `demo` | Open public demo | Открыть публичное демо |
| `repo` | Browse repository | Посмотреть репозиторий |
| `boundary` | The public Daily is a synthetic DEMO, not the working AI review. The public Journal contains selected published material. | Публичный Daily — синтетическое DEMO, а не рабочий AI-обзор. В публичном Journal доступны выбранные опубликованные материалы. |
| `repoNote` | The public repository shows an earlier version; it does not yet contain the current Daily AI workflow. | Публичный репозиторий показывает более раннюю версию; текущего процесса Daily AI в нём пока нет. |
| `caption` | Public Daily DEMO · captured 16 November 2026. Synthetic examples, not live market data or an AI result. | Публичный Daily DEMO · снимок от 16 ноября 2026. Синтетические примеры, не текущие рыночные данные и не ответ AI. |
| `alt` | Public Daily demo with an explicit DEMO notice and instrument cards; this is not the private AI review. | Публичное демо Daily с явной пометкой DEMO и карточками инструментов; это не приватный AI-обзор. |
| `imageLink` | View full-size demo image | Посмотреть демо-изображение в полном размере |
| `evidenceTitle` | What the project demonstrates | Что показывает проект |
| `dataTitle` | Data with a history | Данные с историей |
| `dataBody` | Source dates, saved versions and availability checks preserve what was known at the time of a review. | Даты источников, сохранённые версии и проверки доступности позволяют восстановить сведения, известные на момент обзора. |
| `aiTitle` | AI with checks | AI с проверками |
| `aiBody` | Prepared context, structured EN/RU output and checks of references and calculated levels. | Подготовленный контекст, структурированный EN/RU-ответ и проверка ссылок и рассчитанных уровней. |
| `loopTitle` | A complete user workflow | Законченный пользовательский процесс |
| `loopBody` | Review → check the chart → record an idea → add updates → review the outcome. | Обзор → проверка графика → запись идеи → обновления → разбор результата. |
| `journal` | See a Journal example | Посмотреть пример Journal |
| `details` | How the workflow fits together | Как устроен процесс |
| `step1` | Sources | Источники |
| `step2` | Saved context | Сохранённый контекст |
| `step3` | Checked AI review | AI-обзор с проверками |
| `step4` | Journal | Journal |
| `detailBody` | The application calculates levels and prepares a dated snapshot. AI explains that context; the application checks the response and saves it with its sources and history. Reopening a page reads the saved result without a new AI call. Moving from the review to Journal is a manual step. | Приложение рассчитывает уровни и готовит срез на определённую дату. AI объясняет этот контекст; приложение проверяет ответ и сохраняет его вместе с источниками и историей. Повторное открытие страницы читает сохранённый результат без нового AI-вызова. Переход от обзора к записи в Journal остаётся ручным шагом. |
| `stack` | Project technologies: Python · PostgreSQL · TypeScript / Next.js · OpenAI API | Технологии проекта: Python · PostgreSQL · TypeScript / Next.js · OpenAI API |
| `limit` | A personal research workflow; decisions and entries remain manual. | Личный исследовательский процесс; решения и входы остаются ручными. |
| `skillsTitle` | What I work on | Над чем я работаю |
| `skill1` | Data quality & analysis | Качество и анализ данных |
| `skill1Body` | Checking consistency, investigating missing data and keeping the source and reporting context clear. | Проверка согласованности, разбор пропусков, понятные источники и контекст отчётности. |
| `skill2` | Workflow automation | Автоматизация процессов |
| `skill2Body` | Defining repeatable steps, exceptions and checks for recurring data work. | Повторяемые шаги, обработка исключений и проверки для регулярной работы с данными. |
| `skill3` | Applied AI projects | Проекты Applied AI |
| `skill3Body` | Defining useful inputs and response criteria, reviewing failures and improving the workflow through saved examples. | Определение полезных входных данных и критериев ответа, разбор ошибок и улучшение процесса на сохранённых примерах. |
| `learning` | Currently developing: Python, TypeScript and AI engineering skills through Research. | Развиваю навыки Python, TypeScript и AI engineering через Research. |
| `experience` | Professional background | Профессиональный опыт |
| `rubix` | Rubix | Rubix |
| `rubixBody` | Data management | Управление данными |
| `aon` | Aon | Aon |
| `aonBody` | Global benefits analysis | Аналитика global benefits |
| `profile` | Full professional background on LinkedIn | Полный профессиональный опыт — в LinkedIn |
| `contact` | Continue the conversation | Связаться |
| `contactBody` | For professional background and contact, find me on LinkedIn. The public repository is on GitHub. | Профессиональный опыт и контакт — в LinkedIn. Публичный репозиторий — на GitHub. |
| `prototype` | Proposal · isolated prototype, not the live About page | Предложение · отдельный макет, не рабочая страница About |
| `skip` | Skip to project | Перейти к проекту |

Metadata, без новой системы локализации: title `About`; EN description `Uladzislau Muklanovich — data analytics, automation and Applied AI projects. Explore Research, my personal market research workspace.` RU-вариант, если существующий путь metadata его поддерживает: `Uladzislau Muklanovich — аналитика данных, автоматизация и проекты Applied AI. Research — моё личное пространство для исследования рынков.` Не добавлять отдельную metadata localization infrastructure ради этой страницы.

## Готовое ограниченное задание билдеру

```text
Цель
Реализовать после принятия плана один About-only кандидат для работодателей data analytics, automation и Applied AI по docs/about-portfolio-plan.md и docs/about-portfolio-prototype-20261116/index.html. Это дополнение к CV: точные даты/спорные должности и download CV не нужны.

Изменения
Заменить About на hero → один Research case → три группы компетенций → Rubix/Aon без дат → контакты. Взять точный EN/RU copy из плана/copy.json, локальные стили и размеры из UI-таблицы. Primary View project ведёт к #research-case, Journal — дополнительный пример; LinkedIn/GitHub доступны в hero и контактах. Сохранить AI-assisted coding disclosure, public DEMO/repo ограничения, ручной переход к Journal. Использовать единственный выбранный публичный DEMO JPG с датой/alt и full-size ссылкой; одна native details со схемой. Обновить только About source/CSS, его i18n, статические assets в двух public directories и затронутые About render-ожидания. Подготовить точный manifest/recovery и отчёт по кандидатам owner/public отдельно.

Границы
Не менять Navbar/Footer/globals/navigation, Daily/Journal/Macro/backend/DB/model/budgets. Не копировать prototype shell shim/compiled CSS в приложение. Без Refresh, реальных AI/provider/translation/backfill, public:build orchestration, upload, профилей GitHub/LinkedIn и Git mutations. Не публиковать private screenshots/данные. Не применять кандидат, не restart рабочий runtime; не расширять до redesign/CMS/новых проектов. Frozen allowlisted public input + existing local fonts, чистое env и offline direct build только для изолированной приёмки; рабочий public pointer не трогать.

Проверка
Scoped About render/i18n/link checks и lint/types; сохранить остальные R5 assertions. Один законченный проход exact candidate в собственном preview:1280/768/390/320, EN/RU, light/dark, клавиатура/focus, anchor, details Enter/Space, full-size image, ссылки/DEMO/repo notices, reload и отсутствие платных/изменяющих действий. Не выдавать mock/prototype за принятую реализацию, публичный repo за текущий AI-код, validator PASS за forecast quality. После source-ready и isolated-verified остановиться с manifest/recovery: применение/публикация требуют отдельного задания.
```

## Координационный review после Daily21 — 16 ноября 2026

План, EN/RU-copy, сохранённые desktop/mobile изображения и живой макет4196 просмотрены. Независимо проверен primary anchor: фокус переходит в research-case, заголовок остаётся ниже sticky header. Матрица ресёрчера прочитана; полный browser suite повторно не выполнялся. Отчёт Daily21 и deployment receipt прочитаны, новые тесты/Refresh/AI не запускались.

**Рекомендация:** сохранять выбранную компоновку и готовить реализацию после решения владельца, с небольшим редакционным проходом. Это review, не разрешение на применение/публикацию.

1. **Устранить устаревшее17 в будущем page copy.** Параллельно применён Daily21, build lNXJ5d3OuehCVygbcOMFx. Новые4 пары ещё не проверены живым анализом. Предпочтительно убрать число из вечного About-текста: «Одно ручное обновление сохраняет доступные данные и запускает общий AI-обзор списка наблюдения: сценарии, зоны, источники и сравнение с предыдущим завершённым днём». EN: «One manual update saves the available data and starts a shared AI review of the watchlist, with scenarios, zones, sources and a comparison with the previous completed day». Второе предложение о ручном графике/Journal сохраняется. В текущем макете и таблице исходный17 пока не менялся; исторический факт последнего успешного17-run не переписывать на21.
2. **Сократить повторяющиеся оговорки.** Сохранить конкретные границы DEMO рядом с изображением, early-repo рядом с ссылкой и один краткий текст об исследовательском характере. Оставить честную роль автора/AI-assisted development. Не нужно повторять отрицания прогнозной точности в нескольких блоках или фразу «Project technologies are not a claim of expert proficiency in the full stack»: достаточно положительного «Currently developing…». Это предложение редактуры; точный финальный EN/RU зафиксировать до реализации.
3. **Различать объяснение и доказательство AI.** Нынешняя картинка показывает публичное synthetic DEMO и не демонстрирует качество текущего private AI. Для первого среза допустима с явной подписью; один реальный разрешённый статический AI-пример позже усилит кейс. Не создавать ради этого платный ответ и не публиковать private screenshot автоматически. Это не блокирует ограниченный About-кандидат.

Готовое задание выше пока ограничивает билдера source candidate/isolated acceptance. Рабочее применение и внешний upload остаются отдельными действиями.

## Итог применения — 16 ноября 2026

Рабочий build `iWGJ-1A0IfPeWsPEI0IVg`, public revision74. Exact EN/RU copy уточнён в таблице выше; число инструментов исключено из результата, повторные оговорки сокращены. Исторический review и старое source-only задание выше не задают текущий статус: последующее явное задание разрешило restart/upload, оба выполнены. Прототип оставлен неизменным; production использует новый About source/CSS и existing shell. [Проверки, ограничения и recovery](about-portfolio-implementation-20261116.md).

## Последующее упрощение владельца — 16 ноября 2026

Применено и опубликовано удаление перечисленных владельцем блоков: hero CTA/social links; только заголовок Muklanovich Research (описание кейса сохранено); DEMO image/caption/boundary; proof links/repo note; workflow/details/stack/limit; Rubix/Aon experience и contacts. Skills, intro и содержательное описание проекта остаются. Предыдущие таблицы описывают исторический полный вариант; этот follow-up имеет приоритет. [Фактический результат](../backups/about-trim-20261116/RESULT.md).
