# Daily AI: отказ связи Refresh со snapshot после prompt-only применения

12 ноября 2026. Диагностика центра; **исправление не реализовано**.

## Подтверждено

- Последний run `c92d32ed-9cbd-4c88-b61f-66e81380cc77`, 14:21:20–14:21:21 Warsaw: `failed / refresh-snapshot-binding-unavailable`.
- Snapshot отсутствует, provider responses отсутствуют, стоимость **$0**, unknownCalls **0**. Новая инструкция модели не отправлялась. Это не повтор предыдущего highlight-дефекта.
- Соответствующий Refresh завершён как partial. Сохранены 17 SMA history states; prices:17/18 received, XAU D1 unavailable; SMA16updated/1partial; macro partial GB. News/policy/calendar complete. Эти пробелы допустимы по нынешнему контракту и не должны блокировать весь AI.
- Вся история `daily:manual:state` этого job прочитана read-only. Последнее состояние имеет правильный jobId, status partial, непустой finishedAt. Нового состояния поверх него нет. Worker ожидает финальную запись до вызова AI.
- Финальное состояние записано и архивировано по часам БД **13:21:20.591Z**, но содержащийся в нём `finishedAt`, полученный через JS Date, равен **13:21:20.601Z**, на10мс позже. `collectPilotPacket` берёт cutoff из `transaction_timestamp()` БД; `collectDailyAiRaw` отклоняет `refresh.finishedAt > packet.localCutoff`.
- Четыре относящихся к дефекту source-файла побайтово совпадают с applied runtime `CUe37YjnKicBSVEzajdEY`.

**Вывод по коду и порядку сохранённых событий:** остальные условия binding выполнены; отказ объясняется сравнением двух часов на границе записи. Уже сохранённое terminal data state может выглядеть будущим на несколько миллисекунд. Точный cutoff неуспешного collector не сохранён, поэтому точную величину превышения восстановить нельзя.10мс — разница записанного app finishedAt и DB write time, а не измеренный failed cutoff delta.

[Run summary](../../backups/daily-ai-prompt-live-failure-20261112/summary.json), [binding diagnosis](../../backups/daily-ai-prompt-live-failure-20261112/binding-diagnosis.json), [saved binding evidence](../../backups/daily-ai-prompt-live-failure-20261112/binding-evidence.json). Полные run/stages сохранены отдельно в том же каталоге. Operational DB читалась транзакциями read-only; новых Refresh/AI/provider-вызовов нет. Приложение/runtime/старые данные не менялись.

## Узкое задание билдеру

Исправить согласование времени/сохранённости между окончанием data Refresh и сборкой AI snapshot. Использовать согласованный DB timestamp либо авторитетную сохранённую запись завершения, доступную не позже cutoff. Выбрать минимальное решение в текущем механизме, сохранив jobId/status и защиту от реально будущих/чужих данных. Не удалять future-data guard, не добавлять произвольный временной допуск, sleep, retry или новый coordinator. При необходимости сохранить в технической ошибке конкретный failed predicate и проверяемые времена, без новой панели.

Адресно проверить: сохранённый terminal partial с10мс разницей часов допускается по авторитетному времени записи; чужой job/running/не завершённый или действительно недоступный на cutoff snapshot отклоняется до reserve/send; текущие optional XAU D1/GB gaps не становятся veto; idempotency/no-auto-retry прежние. Тесты на guarded55432, без operational fixtures/провайдеров. Для измерения применимости использовать фактические данные/evidence, не утверждать существование полного готового AI snapshot — он в этом run не был сохранён.

Подготовить и применить узкий проверенный кандидат с полным предыдущим runtime/recovery, без других UI/prompt/model/лимитов/данных/Git изменений. Проверить состав runtime: если меняется worker/composition pinned source, включить точные необходимые файлы/SHA. Старый failed run оставить неизменным. AI-ответ для восстановления отсутствует; старый ответ не копировать под новым временем. Не запускать ни новый Refresh, ни платный replay автоматически. Реальный результат нового prompt остаётся непроверенным до отдельно инициированного owner запуска.
