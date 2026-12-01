# Daily AI: одна противоречивая карточка отклонила общий обзор

12 ноября 2026. Диагностика центра; приложение и runtime не изменены.

## Подтверждённая причина

Run **`4d329bbc-5848-4f7b-b3fc-203e9d50fee6`**,15:10–15:11Warsaw, после применения `hRAFNG0XypqLwzHN438lL`: failed `invalid-daily-ai-instrument`. Provider completed17, snapshot/prior сохранены, **$0.011205**, unknown0; input73243/output7760. Реально отправленные snapshot/prior совпадают с terminal state.

Все predicates текущего instrument guard применённого валидатора проверены на всех17 карточках. **Единственный current-card failure — XAU/USD: direction down при disposition insufficient.** Контракт требует unclear при insufficient. Host H4current/D1unavailable/eligibility limited; текст карточки также говорит о недостаточности. Это реальное противоречие модели; его нельзя выдавать за подтверждённый Short или автоматически переписывать в Unclear.

Остальные16 карточек проходят существующие current-card проверки. Исходные highlights USDJPY/EURUSD/BTC не затрагивают XAU.6comparison issues (AUDUSD/USDPLN/USDJPY/USDCHF/XAU/BTC) уже корректно изолируются существующим механизмом; этот отказ произошёл раньше, в current-card loop. Binding также прошёл. Предыдущие исправления не откатывались; новые ошибки относятся к другому уровню проверки.

**Общий дефект приёмки:** current-card guard использует общий throw: одна невалидная карточка отбрасывает весь пригодный обзор. Предыдущие узкие исправления не закрыли этот уровень отказоустойчивости. Качество модельного вывода тоже несовершенно; тесты восстановления не подтверждают будущую безошибочность модели.

[Summary](../../backups/daily-ai-after-comparison-failure-20261112/summary.json), [точные predicates](../../backups/daily-ai-after-comparison-failure-20261112/validator-diagnosis.json), [XAU и фактически отправленный вход](../../backups/daily-ai-after-comparison-failure-20261112/xau-diagnosis.json). Rawresponse/stages сохранены в том же каталоге. БД читалась read-only, source validator совпадает с applied runtime. Новых Refresh/AI/provider-вызовов и operational writes центром нет.

## Задание билдеру: общий небольшой контракт изоляции

**Цель:** один ошибочный инструмент не уничтожает проверенные результаты других; недостоверная карточка не превращается в торговую гипотезу.

1. Разделить проверки envelope и карточек. Невалидный общий JSON/неполный или дублированный набор17canonical IDs остаётся общей ошибкой. Каждый распознанный инструмент проверяется отдельно всеми current-card guards. Ошибка карточки делает недоступным только его effective AI-вывод, с технической причиной и исходной карточкой в provenance. Не whitelist только XAU или insufficient/down: покрыть весь current-card validator.
2. Сохранить строгость current refs/eligibility/H4/POI/direction/text. Неизвестные источники или уровни не принимать и не исправлять по похожести: такая карточка недоступна, остальные независимые валидные карточки остаются доступными. Не подменять её направление/приоритет/тезис, не брать вместо неё старую карточку под новой датой.
3. Highlights оставить только среди прошедших карточек с interesting+up/down, в исходном порядке, без replacement/fill. Существующая comparison isolation применяется только к прошедшим карточкам. Все17 инструментов остаются в Daily; недоступный вывод показывается коротким нейтральным сообщением в существующем месте. Не показывать Long/Short/Unclear либо точку для невалидной карточки. Использовать имеющийся missing/unavailable UI и минимальное явное внутреннее состояние, а не фальшивую валидную карточку.
4. Если валидных текущих карточек0, не объявлять успешный полноценный обзор. Точно обозначать partial availability, не возвращаясь к старому глобальному AI-блоку. Не допустить утечки rejected card в читающий API, Journal-ссылки или next-day prior как принятой гипотезы; raw остаётся только audit/evidence. Не создавать новую подсистему.
5. После проверки узко применить fix с предыдущим full runtime/recovery. Восстановить оплаченный run4d329 отдельной идемпотентной correction:16исходных текущих выводов, XAU AIнедоступен, исходные3highlights; для16valid cards5bad comparisons недоступны/11valid сохранены. Сохранить все17raw cards, failed terminal, snapshot/prior/response/ledger/$0.011205 и исходные даты. Correction имеет реальное новое время, связь с оригиналом и per-card/per-comparison причины; не делать raw correction in place.

## Проверка законченного пути

- Replay всех четырёх сохранённых paidDaily responses11–12ноября через действительный production acceptance путь, без модели/transport: first highlights mismatch, inconsistent highlight, comparison issues, новый XAU conflict. Зафиксировать expected available cards/highlights/comparisons для каждого, сохраняя исходники.
- Guarded55432 service check с реальным последним payload и stubbed transport/audit: нормальное исполнение, сохранение, чтение/default/reload/renderer и prior. Только вызов validator недостаточен. У проверочного mock нет внешнего трафика/операционной БД.
- Неправильные currentfact/POI/eligibility/direction изолируют соответствующий инструмент; unknown IDs в envelope/duplicates/missing17 не выдают ложный полный обзор; allinvalid не completed. Остальные16 не меняются. XAUнеShort, неUnclear, безdot и безстаройподстановки.
- Существующие0–3highlight/optionalcomparison/clockbinding/idempotency сохраняются; повтор коррекции не создаёт новой записи/оплаты. Адресный render/API достаточен, полный UI/backend-аудит без дополнительной причины не нужен.

Модель, prompt, бюджеты, сбор данных, новая генерация/retry/Refresh, миграции и Git-действия в этот срез не входят. Никаких новых списаний для проверки. Билдер завершает применением/восстановлением/проверкой чтения, а не очередным candidate-only. Новой живой генерации этим заданием не разрешено. Центр выполнил только диагностику и подготовил задание; fix/recovery ещё не выполнены.

## Уточнение владельца: нужен корень проблемы XAU, а не только изоляция

После возражения владельца адресно исследованы saved XAU raw/host, `ingestion/daily_sma.py`, source/catalog и прежний XAU-repair report. **Изоляция карточек — отказоустойчивость; она сама не восстанавливает XAU D1 и не предотвращает генерацию противоречивых полей.** Прежнее задание не следует считать достаточным ответом на новый запрос владельца.

Подтверждённый отдельный data root: XAU H4 current12Nov12UTC, но D1 отклонён парсером с `td-time-exchange_timezone`, observed null. Входной metal D1 принимается только при явном UTC-compatible metadata; существующая серия использует старую UTC-boundary identity. Сохранённый последний D1 close31Oct00UTC — история, SMA/bias unavailable. Это известный нерешённый контракт источника, а не исправляемое сменой enum отсутствие данных.

12Nov вновь проверены официальные [Commodity reference](https://twelvedata.com/exchanges/commodity?group=core), [XAU historical data](https://twelvedata.com/markets/300755/commodity/xau-usd/historical-data) и [пояснение Twelve Data для daily timezone](https://twelvedata.com/news/april-2026-updates): публичная reference указывает Australia/Sydney, timezone request не переопределяет дневные свечи. Это согласуется с ранее сохранённым `docs/daily-xau-ecb-world-repair-verification-2026-11-10.md`. Устанавливать UTC для null как общий fallback неправильно. Направление исправления — проверить конкретную семантику XAU D1, реализовать соответствующий versioned source/session profile с DST/calendar/closedness, не смешивая/переименовывая старую UTC-историю. Точная новая граница по реальному API response в этом исследовании не установлена, provider calls не выполнялись.

Второй корень — model schema допускает independent direction/disposition enums, включая комбинацию down+insufficient, которую приложение запрещает. Согласование допустимых вариантов ответа с validator должно предотвращать такие комбинации при генерации; guards остаются страховкой. Отсутствие optional D1 само по себе не делает current H4 полностью непригодным и не требует принудительногоShort.

Рекомендованный первый repair теперь — data/session contract XAU D1 плюс согласованный контракт direction/disposition; historical-response replay для системной проверки. Это предложения следующего builder задания, не выполненная реализация и не разрешение платного сбора/изменения истории. Новых AI/Refresh/API acquisition/операционных записей нет; были только локальные чтения и публичные официальные страницы.
