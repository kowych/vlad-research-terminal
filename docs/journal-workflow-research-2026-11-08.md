# Journal: месячный обзор, новая идея и экран инструмента

**Позднейшее изменение требований владельца:** фильтры главной страницы теперь нужно убрать полностью, месяцы выбирать только Prev/Next. Прежний вариант Month/Instrument/Apply ниже описывает уже внедрённый предыдущий пакет, а не актуальное следующее задание. Новые требования к навигации и будущим P/L идеи/месяца, сохранение Closed-композиции и единое задание находятся в [актуальном review, N5/N6](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-workflow-review-and-next-brief-2026-11-08.md).

> Согласованный пакет реализован и применён к localhost:3000 8 ноября. [Приёмка, фактический build и ограничения](journal-workflow-verification-2026-11-08.md). Ниже сохранено исходное исследование до реализации.

Исследование от 8 ноября 2026, Europe/Warsaw. Уточнение владельца: предыдущие замечания относятся к содержимому **внутри выбранного инструмента**, а не к новому самостоятельному разделу продукта. Ниже также разобраны новые требования к главному Trading journal и созданию идеи.

**Статус: исследовано, не реализовано.** Интерфейс, runtime, конфигурация, данные и публикация этим исследованием не изменены. Подготовлено основание для одного согласованного пакета работ. **Владелец отказался от Sideways: остаются LONG/SHORT, расширение модели исключено.**

## Вывод

Запрос складывается в три последовательных среза:

1. **Месячный обзор:** Observing → Open → Closed; два фильтра, короткие карточки и спокойная единая сетка.
2. **New idea:** немедленный переход в полноценный редактор с выбором инструмента внутри; убрать повторения и лишние служебные пояснения.
3. **Внутри инструмента:** единая ширина и вертикальный ритм, открытые условия, ясная типографика и компактные действия из предыдущего исследования. Это относится и к instrument/month, и к открытию конкретной идеи внутри этого контекста.

Почти всё — изменение отображения существующих возможностей. **Удаление поля Cancellation level должно сохранить старые значения**; его нельзя реализовать как механическое удаление HTML. Направления LONG/SHORT и их торговая семантика остаются прежними.

## Проверено

- Актуальный checkpoint и код месячного board, фильтров, маршрута Journal, owner loader, IdeaForm/FormFrame, picker, модели/валидации, даты и image consent.
- Шесть ключевых файлов текущего checkout побайтно совпадают с permanent runtime `backups/journal-board-20261108/runtime`: OwnerMonthlyOverview TSX/CSS, JournalIdeaBoard, MonthlyJournal, InstrumentPicker, model. По checkpoint build — `QCbEzXxh0uAImnaNGKRxB`; отдельная HTTP-переаттестация build не проводилась.
- Реальный owner desktop overview в Brave: Open0 → Observing5 → Closed1, четыре поля фильтра + Apply, лишний summary, выдержки мыслей и дата со временем. Save/Refresh/Publish не нажимались. Для проверки было открыто отдельное окно; из-за нестабильного выбора активного native window последующие формы не прокликивались, чтобы не воздействовать на окно владельца. Не утверждается, что весь owner flow заново проверен браузером.
- New idea, picker, текстовые поля и риски удаления проверены в совпадающем source. Клик по любому месту Month в реальном браузере отдельно не воспроизведён: сейчас это обычный `input type=month` без обработчика открытия по всей поверхности.
- Для страницы инструмента использован предыдущий screenshot и его подтверждённые DOM-метрики из [первого исследования](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-idea-layout-research-2026-11-08.md). Новых измерений динамических layout shifts здесь нет.

Полный test/build, запуск preview, DB-записи, providers/AI/переводы/upload/restart и Git-мутации не выполнялись. Это проверка требований и зависимостей, не приёмка отсутствующих изменений.

## 1. Главная Trading journal

| Требование | Что есть сейчас | Действие и критерий результата |
|---|---|---|
| Поменять Open и Observing | Порядок задан массивом `open, observing, closed` | Порядок DOM и отображения: **Observing → Open → Closed** и на desktop, и на mobile. Правила принадлежности, totals и записанные данные не менять |
| Month открывается при нажатии в любом месте поля | Нативный month input, без обработчика showPicker | Сделать всю внутреннюю поверхность одним trigger нативного month picker, включая padding; сохранить клавиатурный ввод и label. Feature detection и fallback, без перекрывающего прозрачного слоя |
| Instrument — только анализировавшиеся инструменты | `data.instruments` уже содержит инструменты выбранного месяца; `allChoices` добавляет весь JOURNAL_INSTRUMENTS | В фильтре использовать **All instruments + data.instruments**. Источник — все eligible идеи месяца до filter/search/LIMIT, не только текущие50 карточек. Полный каталог оставить в New idea |
| Убрать Observation and review | Есть отдельный select и URL-параметр | Убрать select и скрытое действие этого параметра в новом обзорном workflow. Модель завершения/разбора и API старых клиентов не удалять |
| Убрать Find an idea | Есть search input, query q и обработчик | Убрать поиск из этого интерфейса. Старый q не должен продолжать невидимо фильтровать список. Не удалять author thought или исторические данные |
| Apply — тот же шрифт и размер, что в полях | Поля явно16px, button наследует другой размер | Общий control font16px, одинаковая высота44–48px, padding и baseline. В месяце и Instrument одинаковые labels/отступы |
| Month/Instrument слева, Apply справа | Сетка и media rules рассчитаны на пять элементов | Два поля собрать слева с gap16px, Apply прижать вправо и выровнять по нижней границе полей. Не распределять три элемента равномерно. На узком экране кнопка в следующем ряду справа; поля не должны создавать overflow |
| Убрать Ideas found / On this page / By last saved change | Видимый div count | Убрать строку. Сортировку и серверные total/asOf/next не удалять: они нужны для корректного чтения и пагинации |
| Counts секций как надпись | h2 22px/500, span13px monospace | Число наследует font family, size, weight и line-height заголовка, например `Observing 5`. Не применять отдельный маленький mono badge |
| Убрать Only ideas explicitly included... | Дополнительный paragraph пустого результата | Убрать пояснение; оставить короткий общий empty state месяца и возможность снять действующий фильтр |
| Убрать No ideas in this section | Разные сообщения для истинного0 и записей на других страницах | Пустая секция с total0: только заголовок с0 и разделитель, без подписи. Случай total>0, но записи на следующей странице, учесть отдельно в pagination; не выдавать его за истинно пустую секцию |
| Оставить Trading journal над месяцем | Строка `Journal / Trading Journal`, CSS uppercase | EN ровно **Trading journal**, RU **Торговый журнал**. Убрать дублирующий Journal / и принудительное uppercase, иначе одна замена текста не даст нужный регистр |
| Убрать thoughts & reasoning из карточек | p.excerpt с оригиналом/сохранённым переводом | В карточке оставить title, инструмент/направление, короткую дату и существующие Entries/Updates. Thought продолжает храниться и показываться внутри инструмента. Fallback отсутствующего перевода заголовка сохранить |
| Оставить только дату | overviewSavedDate включает hour/minute | Форматировать только день, месяц и год в Warsaw. Исходный savedAt и точную сортировку не менять. Сейчас это дата последнего сохранения, не дата создания; смена смысла даты не входит в запрос |

**Принятая для плана трактовка Instrument:** анализировавшиеся инструменты выбранного месяца. Это соответствует месячному обзору и уже имеющемуся DTO. Если нужен список за всю историю независимо от месяца, это другая область выборки; не подменять её молча текущими50 карточками.

### Две интеграционные ловушки фильтров

1. В `search()` сейчас стоят `String(f.get('q'))` и `String(f.get('observation'))`. После удаления полей `FormData.get()` вернёт null, а строка станет **`"null"`**: получится скрытый поиск или недопустимый observation. Нужно изменить и обработчик, а не только убрать controls.
2. Старые ссылки/overview return могут содержать q/observation/after. Новый месячный интерфейс должен нормализовать их к видимому набору month/filter и начинать с первой страницы. При этом не ломать API старых клиентов, разрешённые исторические URL и безопасный internal return. Back/Forward не должны возвращать невидимый фильтр.

Пагинация остаётся общей, как сейчас. Не загружать весь архив и не добавлять по отдельному запросу на колонку ради перестановки. При total>0 на другой странице оставить доступный Next page и при необходимости один короткий статус в области пагинации, например «Ещё идеи на других страницах» / “More ideas on other pages”. Это не возврат удалённой строки из трёх счётчиков.

### Предлагаемый верх обзора

```text
Trading journal                                  [ New idea + ]
November 2026

Month                  Instrument
[ November 2026 ▾ ]    [ All instruments ▾ ]      [ Apply filters ]

Observing 5            Open 0                    Closed 1
Название идеи                                    Название идеи
NZD/USD · LONG                                   EUR/JPY · LONG
6 Nov 2026                                       8 Nov 2026
```

Это схема состава, не готовый макет: порядок метаданных существующей карточки можно сохранить. Одинаковые вертикальные отступы — по одному масштабу8/16/24/32px, не случайными margin для каждой колонки.

## 2. New idea открывает редактор сразу

Текущий путь: New idea → появление inline InstrumentPicker → выбор пары → route с instrument/new=1 → owner loader → dialog. `app/journal/page.tsx` при отсутствии instrument отправляет owner в monthly overview, даже если new=1. Поэтому просто добавить `?new=1` к кнопке не решит запрос.

Предлагаемый путь:

**New idea → полноценная страница создания → выбор инструмента внутри формы → Save → сохранённая идея в её инструментальном контексте.** Cancel/Back возвращает ровно в прежний month/filter/page обзора.

- Для страницы создания допустим отдельный route `/journal/new` с месяцем и безопасным returnTo. Это экран редактора внутри Journal, не новый раздел продукта.
- Переиспользовать существующую IdeaForm/команду create/draft/conflict/error логику; выделить только необходимый form slice из MonthlyJournal, без общего рефакторинга всех редакторов.
- Полный поддерживаемый каталог доступен внутри New idea. Нельзя ограничивать создание только уже анализировавшимися инструментами: иначе нельзя добавить новый актив.
- При явном действующем instrument filter можно передать его как prefill. Без него — пустой выбор, **без автоматической подстановки EUR/USD** и без скрытой временной записи для произвольной пары.
- Открытие страницы не создаёт месяц/идею/файлы и не запускает перевод или публикацию. Только успешное Save использует существующий write contract.
- Старые ссылки instrument+new=1 должны продолжить работать либо адресно перенаправляться с тем же явным инструментом и контекстом. Обычные ссылки инструмента/идеи не перенаправлять в создание.
- Полноценный page editor не должен наследовать dialog-only ограничения высоты, footer и portal языка. Cancel/dirty guard/error summary сохраняются в подходящем для страницы виде.

## 3. Изменения формы

| Требование | Решение | Что сохранить |
|---|---|---|
| Direction | **Sideways исключён по решению владельца**; оставить LONG/SHORT | Исходные направления, поведение входов и history |
| Russian / English без original (mixed...) | EN `Russian`, `English`; RU `Русский`, `Английский`. Короткий label Language / Язык допустим | Значения ru/en, sourceLanguage и привязку сохранённых переводов. Не менять original language существующих записей |
| Убрать Public record... | Убрать пояснение из формы, не возвращать visibility-select в новом create | Новый обычный контент остаётся public, USD/account projection остаётся закрытой. Скрытие текста не меняет разрешения |
| Idea noted at (Warsaw) → Idea Date & Time | EN ровно **Idea Date & Time**, RU **Дата и время идеи** | Семантику Europe/Warsaw, DST и выбор повторённого часа. WarsawTime сам дописывает `(Warsaw)`, это тоже нужно учесть. Короткая timezone-подсказка может остаться отдельно |
| Убрать Cancellation level и Optional. This is separate... | Убрать поле/подсказку из основного редактора идеи | У старой идеи сохранять её существующий invalidationLevel при любом другом edit. Новая без поля получает null; не трогать SL/TP каждого входа |
| Убрать длинное file-publication пояснение | Удалить только указанную helper-строку | Checkbox/управление разрешением файла и server consent/hash checks. Не включать публикацию изображения автоматически |
| Убрать Original text and images keep... | Удалить статическую информационную строку из редактора | Историю, реальные ошибки Save/Publish, busy и подтверждение результата. Не скрывать неудачное сохранение вместе с лишними подсказками |
| Optional у двух вопросов в той же строке | Один label с вложенным inline span: `Which way is the market trying to go? (optional)` и `Is it doing a good job in its attempt to go that way? (optional)`; RU — существующий вопрос + `(необязательно)` | Тексты вопросов, необязательность и сохранённые ответы. На mobile естественный перенос допустим; не делать nowrap всего длинного вопроса |
| Пары в picker дважды | Сейчас option — `{label} · {name}`, а у FX оба значения совпадают, например EUR/USD · EUR/USD. Показывать label один раз; name добавлять только если отличается после нормализации | Канонический instrument id, alias search и полезное пояснение у отличающихся названий, например USOIL / WTI crude oil. Не удалять записи каталога ради косметики |

### Cancellation level: почему нельзя просто убрать input

Сейчас submit берёт `level` из FormData и при отсутствии ставит null. После удаления input старое значение будет теряться; после первого входа `editIdea()` также отклоняет смену уровня. Минимальный ремонт: create отправляет null, edit передаёт существующее значение из актуальной базовой идеи, а не извлекает удалённый input. При reconciliation брать согласованную latest base и сохранять прежний контракт версии. Не удалять поле модели, history, старые revisions или dated idea-level события.

### Решение по Sideways — закрыто

После исследования владелец уточнил: «ладно, давай без sideways». Добавление третьего направления и оба обсуждавшихся варианта поведения входов исключены из пакета. Существующие LONG/SHORT, модель, валидация и наследование направления входом остаются без изменений. Новые guards, самостоятельное направление входа и миграция данных не требуются.

## 4. Внутри выбранного инструмента

Предыдущие рекомендации применяются **в этом контексте**, включая выбор конкретной идеи через board/URL. Новый отдельный продуктовый уровень не предлагается.

Подтверждённые причины неровной композиции:

- Контейнер истории имеет max-width1100px, но conditions/timeline/revisions ограничены900px, а thought —67ch. Разная ширина сама по себе допустима, но связанные границы/действия сейчас не образуют общей оси.
- `.ideaMainActions` использует `justify-content:space-between`; четыре непосредственные кнопки разнесены по ширине. CSS для вложенных групп существует, а текущая разметка выводит buttons непосредственно в nav. Это объясняет растяжку, а не только «разные фоны».
- Pair11px/mono, вопросы17.6px, ответы14.96px и мелкие условия относятся к разным прежним ролям. Получается несогласованная иерархия, подтверждённая предыдущим screenshot/DOM.
- Условия находятся внутри общего More вместе с историей. Текущее рабочее содержимое и служебные сведения нужно разделить.

**Предлагаемая сетка:** один внешний контейнер и одинаковая левая ось для header, actions, основной мысли, вопросов, условий и timeline. Текст можно ограничить65–72ch внутри него, но линии и панель действий должны подчиняться общей сетке. Два condition-блока — равные колонки на desktop, одна колонка на mobile. Кнопки собираются рядом, не растягиваются до разных краёв.

В instrument/month уже есть заголовок инструмента: не повторять огромный GBP/USD для каждой идеи. При фокусе на конкретной идее инструмент должен оставаться заметным контекстом, а не11px сноской. Согласовать page heading/idea heading и фокус для обоих режимов, сохранив существующие URL/anchor/return.

**«Прыгает» пока не равно доказанному CLS-дефекту.** Не измерены сдвиги при загрузке, смене языка или открытии фото. Возможные участки для адресной проверки: замена OwnerJournal loading на контент, программный focus/scrollIntoView выбранной идеи и sticky toolbar. Это гипотезы для browser-приёмки, не доказанные причины. Изображения уже имеют aspect-ratio; нельзя без измерений объявлять их источником сдвига.

Проверять готовый срез: открытие из board → загрузка → scroll → More → изображение → Back. Не «лечить» проблему отключением фокуса/keyboard navigation и не ставить фиксированную высоту всему документу, обрезая длинные ответы.

## Порядок исполнения после согласования

1. **Обзор:** порядок колонок, два фильтра/нормализация URL, единая сетка, короткая карточка/date-only, счётчики и empty states. Модель и классификация не меняются.
2. **Создание/редактор:** сразу page editor, picker без повторов, короткие labels и helper cleanup, скрытие Cancellation level с сохранением старых значений. Переиспользовать существующие команды и защиту draft.
3. **Страница инструмента:** общая сетка/типографика/действия/открытые условия по предыдущему и этому документу. Сохранить chronology, manual R, observation/review, изображения и историю.

### Соразмерная приёмка

- Обзор: пустой месяц;6 реальных по форме fixtures; несколько страниц50+; filter и month → Apply → Back/Forward → instrument → точный return. Legacy q/observation не остаются скрытыми; отсутствующие FormData поля не превращаются в строку null.
- Группы: Observing/Open/Closed одинаковый порядок DOM/mobile; total count сохраняется по полной выборке, не только текущей странице. Сортировка и microsecond cursor прежние.
- Создание: New idea сразу показывает полноценный editor без промежуточного picker в board; instrument выбирается внутри, неизвестное значение не сохраняется, никакой произвольной пары/записи до Save. Existing new=1 links и Cancel/dirty return проверены.
- Старый Cancellation level не меняется при edit только title/thought; исходные направления, риск, Daily, SL/TP и месячные memberships прежние. Новые записи без level работают с null.
- RU/EN, desktop1440, intermediate768, mobile390/320, один dark contrast check; длинные вопрос/title/option, одинаковые control fonts/heights и spacing, без horizontal overflow. Native month picker — click по тексту/пустой зоне/icon, keyboard и fallback в поддерживаемых браузерах.
- Ошибки, конфликт A/B/reopen и изображения проверять на guarded test55432, не рабочими Save. File consent/private USD/server allowlists и сохранённые переводы не расширять при удалении пояснений.
- Не запускать полный test/build после каждой смены текста. Сначала targeted contracts/render/route checks по diff, затем один законченный browser срез. Source-ready, isolated-accepted и deployed — разные статусы; runtime/publication не применять автоматически.

## Опорные файлы и документация

- [OwnerMonthlyOverview](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/OwnerMonthlyOverview.tsx), [overview CSS](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/OwnerMonthlyOverview.module.css), [JournalIdeaBoard](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/JournalIdeaBoard.tsx).
- [Owner SQL/список eligible instruments](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/journal/owner-overview.server.ts:27), [формат даты](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/journal/overview-presentation.ts), [маршрут Journal](/Users/vladmuklanovich/Desktop/vlad-research-terminal/app/journal/page.tsx).
- [IdeaForm/FormFrame](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/MonthlyJournal.tsx:195), [InstrumentPicker](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/InstrumentPicker.tsx), [image helper/consent](/Users/vladmuklanovich/Desktop/vlad-research-terminal/components/journal/JournalImages.tsx:48).
- [Idea model](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/journal/model.ts:125), [input contract](/Users/vladmuklanovich/Desktop/vlad-research-terminal/lib/journal/contracts.ts:13), [предыдущий разбор инструмента](/Users/vladmuklanovich/Desktop/vlad-research-terminal/docs/journal-idea-layout-research-2026-11-08.md).
- Native month picker: [MDN showPicker](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/showPicker). Вызов требует пользовательского действия; наличие метода не гарантирует одинаковый picker для всех input types/браузеров. [WAI combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/): при исправлении текста options сохранить семантику и клавиатуру существующего выбора.

История тестовой «Test test» из предыдущей задачи не трогалась повторно. Это исследование добавляет документацию; приложение остаётся в прежнем состоянии.
