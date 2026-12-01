# Daily AI: четыре ошибки change отклонили весь ответ

12 ноября 2026. Диагностика центра, без изменения приложения/runtime/operational DB.

## Подтверждено

Run **`9e7d5528-4d14-49d1-bdb2-e22195a8dc50`**,14:37–14:38Warsaw: `failed / invalid-daily-ai-instrument`. Binding прошёл, snapshot17/prior сохранены, provider completed, input73159/output8116, стоимость **$0.011374**, unknown0. Это новый тип отказа после исправления часов; повторять clock fix не требуется.

В реально отправленном запросе snapshot/prior совпадают с сохранённым state; новая инструкция присутствует. Prior корректно относится к предыдущему дню11ноября, run7dcad, а не к сегодняшнему утреннему обзору. Request укладывается в установленный guard. Во время диагностики новых AI/Refresh/provider-вызовов не было.

Точный валидатор из applied `btOKhF3j8ViFLpphkKx8b` воспроизводит отказ. Все OR-predicates instrument guard проверены по отдельности на всех17 entries:

| Карточка | Причина отказа |
|---|---|
| NZD/USD | `change.previousFactIds` содержит неизвестный `fact-018609cb99c7d37d174cd26d`. В реальном prior передан `fact-018609cb99c7d37e174cd26d`. |
| USD/PLN | Та же ошибочная ссылка в change. |
| EUR/JPY | change.status maintained и текст «unclear persists», но в prior direction up, сегодня unclear. |
| BTC/USD | change.status maintained при смене disposition watch→interesting. Direction down неизменно; нынешний валидатор требует revised и при изменении disposition. Это несогласованность с существующим контрактом, а не доказательство неверного текущего Short. |

Других instrument guard failures не обнаружено. В offline-копии удалены две неизвестные prior refs и изменены два статуса только для изоляции условий; оставшиеся проверки проходят, effective highlights EURUSD/USDJPY/BTC. **Это диагностическая манипуляция, не утверждённая коррекция:** смена enum не исправляет ложный текст EUR/JPY; удаление неизвестного ID не доказывает полноту обоснования. Raw output не менялся.

[Run summary](../../backups/daily-ai-after-binding-failure-20261112/summary.json), [полные predicates и результаты](../../backups/daily-ai-after-binding-failure-20261112/validator-diagnosis.json), [сверка реально отправленного входа](../../backups/daily-ai-after-binding-failure-20261112/sent-input-check.json). Полный saved response/stages/snapshot сохранён в том же evidence-каталоге. Source validator совпадает с применённым runtime.

## Рекомендуемый следующий срез

Принимать строго проверенные текущие карточки независимо от пригодности дополнительного сравнения. Ошибка `change` должна отключать **только сравнение соответствующей карточки**, сохраняя честное короткое обозначение недоступности внутри AI details;13прошедших comparisons не удалять. Полная структура17/current fact refs/eligibility/direction/POI остаётся строгой; нарушения этих данных не превращать в разрешённый fallback. Схема ответа модели и UI-компоновка сохраняются, лишь минимально необходимое внутреннее состояние пригодности сравнения и его отображение; использовать существующие паттерны, без новой подсистемы.

Четыре недостоверных comparison blocks сохранить в raw evidence и исключить из effective отображения. Не выдавать их за first/maintained/revised наугад, не подбирать IDs по похожести, не заменять модельное объяснение одним новым enum. Технический provenance должен указывать карточку, failed predicate и причину. Изолировать все change-проверки, включая previous refs/status/reason, а не whitelist только этих двух сообщений. Будущие ошибки текущих facts остаются blocking.

После профильной проверки узко применить исправление и восстановить этот уже оплаченный run отдельной идемпотентной correction-записью:17исходных текущих карточек/3исходных highlights,4сравнения недоступны/13сохранены. Подтвердить остальные guards на оригинальном payload. Сохранить первоначальный failed terminal/raw response/snapshot/prior/ledger/стоимость/времена источников; correction имеет новое фактическое время и ссылку на оригинал. Предыдущий full runtime сохранить. Никаких новых Refresh/AI/retry/provider/модели/бюджетов/миграций/Git действий.

Проверки: exact saved17payload; ошибочный prior ID и false maintained не ломают текущий обзор и не видны как подтверждённое сравнение; корректные13comparisons неизменны; неизвестный **current** ID/POI и недопустимое направление по-прежнему отвергаются; first-day и корректные unchanged/revised cases сохранены; повтор коррекции не создаёт дубль/оплату. При необходимости изолированный targeted render/API на guarded55432, без полного повторного UI-аудита и без operational fixtures.

Более строгий выбор IDs через request schema и вычисление формальных change-флагов приложением возможны позже, но не обязательны для этого исправления и не должны затянуть восстановление. Качество содержательных тезисов новой инструкции этим диагнозом не подтверждено. Центр не реализовал этот срез и не выполнил correction.
