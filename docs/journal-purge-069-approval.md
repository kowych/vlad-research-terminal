# Отдельное согласование рабочей миграции069

Подготовлено для выбранного Journal-пакета, 2026-11-08. **Обновление:** владелец ответил «Разрешаю установить только миграцию069»; точная одобренная миграция установлена после приёмки в verified muklanovich_research/5432. [Installation receipt](../backups/journal-followup-20261108/migration-069.json), [итоговый отчёт](journal-followup-verification-2026-11-08.md). Реальные observations не удалялись. Ниже сохранён исходный запрос согласования и его границы.

## Точный diff

SHA256 точного файла: `cb0e9196bd8abb5a0b72648aa782c7282fe8bbf842baa64489d8f3528976b303`.

Полный additive diff — новый файл [069_journal_exact_purge.sql](../database/migrations/069_journal_exact_purge.sql). Миграции067/068 и baseline не переписываются. Создаются пустая transaction-bound таблица capability и3 функции; заменяются2 guard-функции и только один trigger на market_input_revisions. Обычные immutable UPDATE/DELETE сохраняются. Другие таблицы/trigger-функции, бюджеты и рыночная история не меняются.

Функция удаления берёт существующий publication advisory lock, блокирует выбранный Journal UUID, проверяет owner/kind/version/точное название и running translation. Capability ограничена backend_pid+txid+UUID и удаляется в той же транзакции. Function search_path фиксируется на pg_catalog и точную schema миграции; PUBLIC EXECUTE закрыт. Нет DISABLE TRIGGER, session_replication_role или CASCADE. В working использовать существующую роль research, не добавлять роль/службу.

Удаление и delete-only publication request атомарны. Удаляются только принадлежащие выбранному UUID live rows, включая архив task payloads. Общие месяцы/summaries/контексты/бюджеты сохраняются. Неожиданная зависимость приводит к полному rollback. Данные при установке миграции не удаляются; функция включается для явного будущего owner DELETE с подтверждением.

## Негативные проверки guarded55432

`tests/journal/followup-stage1.integration.mjs`: owner/guest403, неверная version409, неверное название400, publication busy409, running translation409; обычные immutable UPDATE/DELETE отклоняются. Неожиданный FK откатывает все предыдущие удаления. Попытка удалить другой UUID из trigger внутри purge-транзакции также отклоняется/откатывает target. Чужой aggregate/revisions/attachments и общие месяцы совпадают; capability после commit пуста. Retry не создаёт повторной публикации; поздний enqueue/worker после удаления не восстанавливает запись и не делает AI-вызов.

`tests/public-site/delete-only.integration.mjs`: настоящий purge→существующий worker→mock build/upload; запрет AI backfill проверен принудительным отказом функции подготовки, coalescing normal Save сохраняет delete-only до публикации, superseded revision не upload, публикационный lock не допускает удаления при старом build/upload. Mock upload failure оставляет объект удалённым локально и честный failed publication, не воскрешает данные. Реального upload/AI нет.

Логи `/tmp/journal-followup-stage1-final.log`, `/tmp/journal-followup-delete-publication.log`. Все проверки только guarded55432/isolated schema. Полная browser-приёмка обоих этапов будет завершена до применения пакета.

## Запрашиваемое разрешение

Разрешение только на установку указанной069 в verified muklanovich_research/5432 после финальной приёмки, без активных workers, с предыдущим runtime и проверкой исходных schema definitions. **Не разрешение удалять реальные observations или запускать тестовый production DELETE.** Без ответа миграция не применяется; остальной пакет разворачивается, Delete открывает preview с сообщением об ожидаемой активации и заблокированным подтверждением. Purge не будет назван готовым в production.

После реального удаления текущая внешняя копия исчезнет только после успешной штатной публикации. Старые backups/immutable deployment URLs/скачанные копии могут сохраняться; глобальное стирание не обещается.
