# A4 — evidence для ресёрчера / A5

11 ноября 2026, Europe/Warsaw. **Активация применена, первый UI-запуск сохранён как data-blocked. Настоящий модельный обзор и уточнение не получены.** Не выдавать это за осмысленный выбор0пар или проверку качества Luna.

## Новый отдельно разрешённый run после owner Refresh — фактический итог

**Failed до модели: `critical-context-too-large`. Не0кандидатов. Вопрос/ответ/пересмотр не создавались.**

| Запись | ID |
|---|---|
| Owner Refresh, finished12:06:58.316UTC | `41d3a0df-0e43-4f57-a475-f9f5b330d17d` |
| Новый root/request | `afe823ad-1a4e-4006-8791-fb855dd816ca` |
| Frozen facts | `fded3137-c9e0-41c1-8f58-2cae6275c4c5` |
| Terminal | `cce61b35-48a3-44a1-92d8-0d551eec0ba6` |

T0=T1=`2026-11-11T12:12:07.684Z`; T2=`2026-11-11T12:12:08.344Z`. По всем4парам eligible: H4close=expected`2026-11-11T12:00:00Z`, D1close=expected`2026-11-10T20:00:00Z`.70полных frozen facts: H4/D1 по4, upcoming calendar10, releases8, macro20, policy8, references4, forwards4, World8. Full sourcePublishedAt/availableAt/checkedAt/referencePeriod/url/readExtent и omissions сохранены; датированное archive excerpt не считать новым live fulltext. Хронология каждой локальной записи проверена относительноT0; nearest High сохранён.

[Полный приватный export](../../backups/ai-assistant-a4-20261111/after-owner-refresh/evidence-after-reload.json), [итог/даты H4](../../backups/ai-assistant-a4-20261111/after-owner-refresh/a4-result.json), [точная offline диагностика](../../backups/ai-assistant-a4-20261111/after-owner-refresh/context-diagnostic.json), [UI после reload](evidence/a4-context-failed.png). Body88,016bytes после удаления24optional facts всё ещё выше technical64,000. Служебные inputIds/metadata в model projection требуют отдельного исправления; оригинальные70facts нельзя заменять или терять. Вызова/response/budget reserve не было. Этот packet пригоден для независимой диагностики полноты/экономности контекста, не для оценки ответа Luna.

Reload сохранил state hash `3c6ed7d204217fe90f1514a5b6413e9847231ab5fe709902da31d3cb0120ee18`, facts hash `3ed8bbf375f963f5143855fb8e0a0c2769900a4756d03f95bb027f67d105e4fc`. Старый root/его3assessment rows exact. Новая история не перезаписывает первый data-blocked. По обеим попыткам input/output/reasoning tokens0, cost$0, unknown holds0, model/official HTTP0; returnedModel/responseId отсутствуют. Actual enabled:true/buildqXy9c0aOjU057CwsZBEjc. Нет разрешения на третью попытку; остановка выполнена. Другим чатам handoff автоматически не отправлялся.

Read-only SQL для нового evidence:

```sql
SELECT id, cutoff, evidence_hash, packet, created_at
FROM fundamental_assessment_runs
WHERE rubric_version = 'ai-context-pilot-v1'
  AND (id = 'afe823ad-1a4e-4006-8791-fb855dd816ca'
       OR packet->>'parentId' = 'afe823ad-1a4e-4006-8791-fb855dd816ca')
ORDER BY created_at, id;
```

Ниже — неизменённые факты первой попытки; её запрет повторения позднее был узко переопределён новым согласием владельца только для указанного post-Refresh run.

## Первый run — историческое evidence

### Идентификаторы

| Запись | ID |
|---|---|
| Обзор/request/root | `805a3cd5-02e0-44db-ac9e-77c2a3163efa` |
| Frozen facts stage | `1fb79d85-f4a9-4e62-8aad-92b6baedc10c` |
| Terminal state | `9e25585a-ba34-466e-90c2-8d1db22f0715` |
| Question / response / revision | Не создавались: к data-blocked вопрос не задаётся |

`rubric_version=ai-context-pilot-v1`; mode фактов `live`, language запуска `en` из существующего owner UI. Никаких mocks в operational.67сохранённых source facts,4пары excluded. Содержательный ответ/направление/числовая confidence отсутствуют.

T0/T1=`2026-11-11T11:56:55.330Z`; запуск12:56:55.306Warsaw, terminal12:56:56.426Warsaw. T1=T0, поскольку внешнего web не было. Reload сохранил root hash `db9da338061a038c64a4226aada0b8739972da026d0c10b04e6eb1c1d1ded8e6` и initial evidence hash `9434aea4d8d6360f5963dfd012acb066d39b3b2ee89e16cdc010507c9334258d`.

## Причина остановки

На всех EUR/USD,GBP/USD,USD/JPY,EUR/JPY:

| Данные | Последняя закрытая свеча в packet | Ожидалась к T0 по существующему reader | Результат |
|---|---|---|---|
| H4 |10Nov16:00UTC (17:00Warsaw)|11Nov08:00UTC (09:00Warsaw)|Latest expected closed candle missing; исключение пары|
| Независимый D1 |9Nov20:00UTC (21:00Warsaw)|10Nov20:00UTC (21:00Warsaw)|Также unavailable; не причина менять H4-метод|

Это timestamps существующей реализации, не новая торговая сессия/методика. Для GBP/USD дополнительно отмечена freshness/coverage календаря. Отсутствие одного optional фактора не назначалось общим stop gate; здесь критический H4 отсутствует у всех4пар.

## Что читать

Полный приватный export из существующих operational tables: [evidence-after-reload.json](../../backups/ai-assistant-a4-20261111/evidence-after-reload.json). Он содержит immutable runs/packets, source map, барные доказательства, request state и пустые responses/budget arrays. [Итоговая проверка](../../backups/ai-assistant-a4-20261111/a4-result.json), [распределение источников/omissions](../../backups/ai-assistant-a4-20261111/source-summary.json), [UI](evidence/a4-data-blocked.png), [report](implementation-report.md).

Read-only SQL для точного первоисточника:

```sql
SELECT id, cutoff, evidence_hash, packet, created_at
FROM fundamental_assessment_runs
WHERE rubric_version = 'ai-context-pilot-v1'
  AND id IN (
    '805a3cd5-02e0-44db-ac9e-77c2a3163efa',
    '1fb79d85-f4a9-4e62-8aad-92b6baedc10c',
    '9e25585a-ba34-466e-90c2-8d1db22f0715'
  )
ORDER BY created_at, id;
```

Факт сохраняется в `packet.payload.packet` записи facts и `packet.state.packet` terminal. SourcePublishedAt/availableAt/checkedAt не перенесены из будущего; проверены относительноT0. Веб-tools не вызывались, readExtent относится к уже сохранённым метаданным/excerpts. Не цитировать URL как прочитанный live full text.

## Расходы и границы выводов

Model requests0, official external HTTP0, input/output/reasoning tokens0, стоимость$0, unknown holds$0. Return model ID/API response ID отсутствуют. Наличие ключа и активного конфига не подтверждает доступ аккаунта к Luna. Общий ledger/standing$0.25UTC не изменён, нового pilot cap нет.

Есть3новых `market_input_revisions` по тому же `ai-context-pilot:request:<root>`: штатный `tracker_input_archive` фиксирует claim/execution/terminal изменения cache. Это не provider acquisition; price bars остались94104. [Доказательство механизма/IDs](../../backups/ai-assistant-a4-20261111/input-archive-explanation.json).

Ресёрчер может проверить корректность причины исключения, воспроизводимость source packet/chronology и разумность отображённых ограничений. Оценивать качество направлений/ответа Luna, прибыльность или полезность обсуждения пока нечего. Новый прогон, сбор свежих котировок/Refresh, retry/repair/fallback этим заданием не выполнялись и не должны выводиться из данного handoff как разрешённое следующее действие. Другому чату это сообщение автоматически не отправлялось.
