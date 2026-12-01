# Daily SMA: проверка реального Refresh — 2 ноября 2026

Проверен завершённый владельцем job `92880f0e-b9d5-4db4-95d8-0367be568749`: 16:08:36.979–16:10:51.986 UTC / 17:08–17:10 Europe/Warsaw. Проверка рабочей `muklanovich_research`/5432 выполнена SELECT-запросами с `default_transaction_read_only=on`. Повторного Refresh, внешних запросов, runtime-изменений и restart при проверке не было. Браузерная приёмка этим аудитом не выполнялась.

## Подтверждённый результат

- Все 17 H4 accepted обновлены до закрытия **2 ноября 16:00 UTC / 17:00 Warsaw**. В архиве в интервале job появились 106 native bar revisions: по 4 на 14 FX и XAU, по 23 на BTC/ETH.
- 14 FX и XAU имеют пригодные H4/D1; сохранённый итог SMA: 15 updated, 2 partial. Это не означает получение новых D1 у каждого: FX last D1 close остаётся 30 октября 20:00 UTC; XAU D1 — 31 октября 00:00 UTC, его пригодный вход переиспользован. Исходные даты неизменившихся accepted окон сохранены.
- BTC H4 **Short**, down-cross на последнем закрытии; ETH H4 **Long**. Оба crypto D1 unavailable, без accepted D1.
- Последняя crypto D1 batch получила HTTP 200, но оба member отказали с `td-time-exchange_timezone`: expected UTC daily boundary compatible with saved session, observed **null**. Это уже field-specific доказательство текущего отказа, а не предположение о старом job. Receipt: `daily:sma20:receipt:92880f0e-b9d5-4db4-95d8-0367be568749:7cef5f37-0415-4158-bddc-f4f23879aa2c:final`.
- Старый общий `source-identity-mismatch` в итогах этого job отсутствует. Приём реального H4 восстановлен; приём crypto D1 ещё не подтверждён. Требуется доказанный crypto daily UTC profile без требования несуществующего metadata echo; автоматическая подстановка зоны или ослабление всех временных проверок этим аудитом не одобряются.

## Запросы и квота

Четыре request receipts, один send и один HTTP 200 на каждую группу; повторов в transport receipts нет:

| Группа | Вход | Локальный резерв |
| --- | --- | --- |
| 1 | XAU/BTC/ETH H4, outputsize 24 | 3 |
| 2 | 8 FX H4, outputsize 150 | 8 |
| 3 | 6 FX H4, outputsize 150 | 6 |
| 4 | BTC/ETH D1, outputsize 24 | 2 |

Итого 19 requested inputs, 17 received, один отдельный пригодный XAU D1 reused, 2 failed. Локальный `credits.json` подтверждает used=19 и закрытый job. Headers used/left по группам: 3/5, 8/0, 6/2, 8/0; они отражают состояние минутного окна и не складываются как отдельные стоимости запросов. Суточный баланс/фактическое списание аккаунта у поставщика отдельно не запрашивались.

Дополнительное ограничение окна: каждый FX receipt содержит 150 returned rows, но только 105 closed accepted rows после нормализации. Успех D1 в этом job использует существующий архив; достаточность текущего outputsize для холодного архива не доказана. Аналогично XAU H4 дал 12 closed rows из 24 и дополнился архивом. Это отдельный вопрос достаточности окна, не причина crypto D1 metadata failure.

## Независимые этапы

News, policy, Macro complete. Calendar partial: `saved calendar week missing or not checked: 2026-11-08`. Monetary/scenario/pairs/publication skipped. Статус всего job partial обусловлен crypto D1 и календарём; календарь не блокировал H4/SMA. Активных queued/running Daily jobs при проверке нет.

## Дальше

Уточнить и исправить crypto D1 profile на основании уже полученной диагностики и официальной семантики источника. Сохранить строгое различие FX/crypto/XAU сессий, закрытость, continuity и retention. Не повторять полный Refresh только ради получения той же ошибки. Применение нового исправления и следующий внешний контроль остаются отдельными действиями.
