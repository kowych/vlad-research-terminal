# Daily AI — первый live-run: исправление валидатора и восстановление без оплаты

11 ноября2026. Владелец сообщил об ошибке после первого DailyRefresh и поручил продолжить разбор. **Центр выполнил только read-only диагностику/локальную репродукцию, приложение/рабочие записи не менял.** Следующая задача билдеру — точечное исправление и восстановление уже полученного результата, не новая API-попытка.

## Подтверждённая причина

Run/job `7dcad5c0-1c73-471a-994f-b68d5cd04797`, started21:19:21.160UTC/finished21:20:28.247UTC(22:19–22:20Warsaw), state.failed/error=`invalid-daily-ai-instrument`. Источник — actual operational5432, `transaction_read_only=on`, без INSERT/UPDATE. [Сохранённое evidence](../../backups/daily-ai-first-failure-20261111/saved-evidence.json), [summary](../../backups/daily-ai-first-failure-20261111/summary.json), [точная локальная репродукция](../../backups/daily-ai-first-failure-20261111/exact-validator-reproduction.json).

OpenAI вернул **completed**,17entries/3highlights, usage56020input+8889output(100reasoning), учтено10047microusd/$0.010047,unknown0. Не timeout/не token-limit/не all-H4-missing. Highlights:usd-jpy/aud-usd/gbp-usd. Ещё eur-usd иnzd-usd имеют valid down/interesting, но не highlights. Валидатор `lib/research/daily-ai.ts` отвергает interesting вне highlights, хотя product «выделить0–3лучших» не требует, чтобы остальные не могли быть интересными.

Центр загрузил exact deployed `_oqE1fkSfxbUq-AEpqTrT` validator через его module loader: original точно даёт эту ошибку. Временный **in-memory diagnostic-only** probe с заменой только двух extra interesting→watch проходит все остальные проверки. Это не сохранённая коррекция/не предложенный пересказ ответа; доказывает узкий trigger. Raw output/model reply и state/ledger не менялись.

## Исправление

1. Разделить понятия: `disposition=interesting` — оценка конкретного инструмента; `highlights` —0–3приоритетных из них. Удалить reverse requirement «каждый interesting обязан быть highlight». Оставить interesting→known direction, highlights≤3/unique/known/current entry сinteresting+known direction,17unique entries, valid current/prior facts, H4 eligibility/citation, POI/units/sources/chronology/changes guards. Не менять модельные направления/тезисы/список приоритетов или делать AI repair.
2. Regression на **этот exact saved model JSON+snapshot**:17entries/5interesting/3highlights принимаются. Сохранить negative tests:highlightнеinteresting/unknown/duplicate/>3,interestingunclear,invalidfacts/POI/excludedprice/noH4citation/falseprior. Профильные pure/service tests/types/lint, нужная packaging build; UI-код/общий аудит/реальныйAPI для этого не нужны.
3. Применить узкий проверенный fix к актуальному permanent runtime с previous full runtime/manifest/composition/env/session/provider-state/publicpointer preservation и actual HTTP/owner/guest/history приемкой без новогоRefresh/AI. Не разворачивать dirty checkout и не менять бюджеты/лимиты/ключи.

## Восстановить существующий уже оплаченный результат

После новой проверки всех инвариантов исправленным validator использовать **существующий completed provider payload** указанного run. Никакой regeneration/transport/retry/новогоRefresh/requestID/нового ledger event/списания/освобожденияholds. Идентичность originalresponse/parentrun/snapshot/cost/unknown0 проверить до записи. Если они изменились — не восстанавливать вслепую.

Original failed terminal/raw response/facts/ledger неизменны. Восстановление — **новая явно помеченная terminal/revalidation запись**, привязанная к старому root/response/причине и build валидатора; update текущей cache projection в той же guarded transaction допускается как восстановление настоящего пользовательского результата, не fixture. Сохранить old failed history evidence и исходные cutoff/provider timestamps; у revalidation свой реальный timestamp, не backdate его доступность. Операция идемпотентна: повтор не создаёт второй recovery result/платный call. Ни нового общего reprocessing сервиса/фонового job, ни переработки всех старых runs.

Обновлённый reader/UI должен показать все17конкретных результатов и те же3highlights с тем же $0.010047 и actual original day/cutoff;GET/reload/expand не вызываютAI. Расширенное interesting вне top3 допустимо: текущий UI уже отдельно использует highlights для выделения. При ошибке в других гарантиях не угадывать исправленные values, вернуть конкретный диагностический blocker.

В конце коротко обновить implementation-report/checkpoint: точный баг, fix, тест по real response, actual build, восстановленный run/revalidation provenance, расходы/calls unchanged. «No previous completed day» у первого run — нормальное состояние, не дефект и не повод fake history. Нет AI/provider/web/Refresh/upload/migration/schedules/Git/изменения торговых данных/нового paid permission. Данный brief для ручной передачи; выполнение билдером/применение/восстановление пока не подтверждены.
