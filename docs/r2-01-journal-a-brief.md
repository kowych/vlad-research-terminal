# Первое ограниченное задание R2-01 — Journal A, месячный обзор

**Актуализация9ноября2026:** прежний Journal-first отменён владельцем. Старт `/` и обычный login без next — существующая Home; безопасный explicit next/исторические ссылки сохранены. Public R5 Home не откатывается. [Применённый пакет](daily-runtime-home-verification-2026-11-09.md). Старые задания ниже отражают свои даты.

**Дополнение6ноября2026:** режим публикации выбран — automatic-after-save через существующую очередь, без отдельного обязательного Publish. $ закрыты. Решение о неопределённом режиме ниже отражает подготовку2ноября и больше не является открытым вопросом. Фактическое внедрение R2-01 см. в checkpoint.

**Статус2026-11-02: R2-01 реализован и изолированно проверен; не применён к production. Весь R2 не завершён.** [Результаты и ограничения](r2-01-journal-a-verification.md). Исходное задание ниже сохранено. [Выбранная спецификация R1.3](r1-journal-a-spec.md).

**Уточнение владельца, 2026-11-02:** публичный характер содержимого кроме $ принят; способ внешней публикации пока не выбран. Автоматический enqueue после Save не считать дефектом по умолчанию и не отключать в R2-01. Этот вопрос не блокирует месячный обзор и owner-start. Результат первого среза — подготовленный и изолированно проверенный runtime, без автоматического deployment.

## Цель

Сделать Journal стартом владельца и дать пригодный для поиска **строго месячный** обзор в выбранном стиле A. Из обзора открыть конкретную существующую идею и вернуться к тем же месяцу/инструменту/поиску. Этот срез не закрывает весь R2 и не меняет правила публикации.

## Изменения

1. Прочитать AGENTS, свежий checkpoint, R1.3, current git status read-only и релевантный локальный Next guide. Сохранить WIP. Проверить source/runtime отдельно; до правок составить перечень затрагиваемых файлов.
2. Старт владельца: обычный вход без явного next и owner-корень ведут на `/journal`; явные next/Context/месячные URL имеют приоритет. Использовать существующую owner-проверку/return-to guard. Guest Home/доступы/static Home остаются. Не применять общий redesign Navbar или Macro.
3. Обзор A: выбранный месяц, пред./след., инструмент и поиск, title/excerpt/original language, фактические counts entries/follow-ups, owner «Новая идея». Сохранить существующее авторское summary отдельно. Пустой период, loading/error различимы. Без слов «активные/открытые сделки» и KPI.
4. Добавить server-side owner read projection поверх существующих Journal records/memberships. Только нужные поля, выбранный месяц, без dollar amounts/images bytes/полных history aggregates. Поиск по названию/мысли/символу, фильтр инструмента — до ограничения результата. Размер страницы50 идей, стабильный курсор; счётчик явно относится к результату фильтра. Порядок по подтверждённой persisted дате изменения с tie-break ID. Если такой даты нет — стабильный порядок по исходной дате идеи+ID с честной подписью; «Изменено» не выдумывать, новую схему не добавлять.
5. Новый owner DTO не заменяет существующий `JournalOverview` public DTO. Использовать отдельный тип/ветку по authenticated owner; guest/static export не получают owner-данные или признаки скрытых старых записей. Не прогружать все месяцы для клиента.
6. Переход к существующему `/journal?instrument=…&month=…#idea-<uuid>`: якорь/фокус к заголовку конкретной идеи; старый URL без якоря работает как раньше. Возврат сохраняет контекст. Подробную отдельную страницу/новый form layout не реализовывать в этом срезе. Существующие entry/update формы доступны прежними командами.
7. Стили A только внутри Journal: монохромность,1px разделители, radius0, системный шрифт, читаемая ширина, light/dark, native mobile controls/menu, focus и44px targets. На mobile без горизонтального overflow. Общие CSS/root110%/Macro не менять.

Ожидаемые файлы: `app/page.tsx` и существующий owner entrypoint/return-to только для default-start; `app/journal/page.tsx`, `components/journal/JournalOverview.tsx` и его scoped CSS, `lib/journal/contracts.ts`, `repository.server.ts`, owner GET-ветка `app/api/journal/route.ts`; минимальный anchor/focus/return в `MonthlyJournal.tsx`/OwnerJournal. Уточнить по фактическому коду, не создавать второй Journal pipeline. Shared consumers проверить, не переписывать.

## Границы

- Public — утверждённая целевая policy; private-first не реализовывать. Суммы $ закрыты. В первом R2 не менять `publicIdea`, image/history export, visibility существующих/новых записей или automatic publication behavior. Полное применение новой policy — отдельный поведенческий срез до рабочей приёмки обновлённых форм.
- Текущие сохранения public content могут ставить publication в очередь. Не нажимать Save в production ради проверки этого обзора и не запускать такой worker. Синтетические сохранения — только guarded test55432 с внешними transport/worker эффектами заблокированными; не представлять это как live publication acceptance.
- Без недельной группировки, cross-month списка/переноса, новых lifecycle, статистики, broker sync, анализа/сборов/переводов, зависимостей или миграций. Monthly summary сохраняется при недоступной068 без ложного save.
- Не менять Daily/SMA20/crypto D1/календарь/Macro/Positions/исторические Context. Не удалять архив или закрытые технические maintenance records.
- Без Refresh/providers/AI/upload/production build-restart/commit/push/reset/clean/stash. Предварительный проверочный build допустим отдельно от рабочего `.next`, с env/session preservation; это не deployment.

## Проверка и сдача

- Pure/reader: выбранный месяц и instrument/search; memberships против backdated update; новая идея/несколько entries; пустой месяц, error; стабильные50+cursor без пропусков/дубликатов; original RU/EN, summary и недоступная068; unknown timestamp не подменяется временем страницы.
- На guarded test55432: настоящая HTTP/owner GET projection, guest старый DTO без $/owner fields/скрытых existence indicators, истёкшая owner-сессия; отсутствие записей/jobs/публикации от чтения; old month/Context URLs; никаких fixtures в5432.
- Браузерный isolated UI: A1440/390/320 и промежуточная ширина, RU/EN, light/dark, focus/keyboard/zoom, длинный текст и сохранение фильтров. Найти → открыть нужный заголовок → открыть существующую форму входа/обновления → вернуться. Реальные save/conflict проверять изолированно, не в production.
- Targeted tests, TypeScript, scoped ESLint и отдельный build. Проверить guest/static snapshot contract на совместимость без upload и автоматических переводов.
- Зафиксировать реальные timestamps/source/runtime/evidence; Macro и соседние страницы без регрессий. Обновить checkpoint. Отдельно перечислить незавершённые R2 idea/form/publication-срезы; не объявлять весь Journal внедрённым по одному обзору.

**Готово:** безопасный месячный owner-обзор A и owner-start подготовлены/проверены в изолированном runtime; старая торговая модель и public export совместимы. Рабочее применение требует отдельного разрешения и приёмки. Следующий срез автоматически не начинать.
