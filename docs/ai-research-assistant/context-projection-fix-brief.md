# A4 fix — компактная проекция контекста

11 ноября 2026. Узкое исправление/изолированная проверка/подготовка кандидата. **Без нового live run или рабочего cutover.** Основание: failed `afe823ad-1a4e-4006-8791-fb855dd816ca`, [A4 handoff](a4-review-handoff.md).

## Вывод центра

Прочитаны checkout `pilotModelPacket` в `lib/research/ai-context-pilot-sources.server.ts` и `pilotBody` в `lib/research/ai-context-pilot-model.server.ts`: blacklist удаляет bars/inputs/evidence/definition, распространяет прочие native data/envelope поля, оставляя inputIds/дубли metadata. Затем trim удаляет целиком world/policy/forward/policy-reference. Full wire-body включает JSON-строку с escaping overhead.

По сохранённой диагностике:88016body bytes/64000guard после24optional omissions; remaining price8facts16563bytes, release8/16050, calendar10/12433, macro20/23577. D1 inputIds1893bytes/факт, H4 820. Это чтение диагностики билдера и текущего checkout; exact deployed replay/runtime match центр не повторял. Полные70facts/старые runs должны остаться неизменными.

## Цель и изменения

1. Воспроизвести offline на реальном frozen packet из [export](../../backups/ai-assistant-a4-20261111/after-owner-refresh/evidence-after-reload.json), без operational writes/network; regression на реальном shape, не только маленьком synthetic fixture.
2. Сделать явную typed allowlist-проекцию по типам вместо почти полного native spread. Оставить модели достаточные значения/единицы/периоды/даты/freshness/unknowns/baseline-validity/comparison/attribution/readExtent/существенные ограничения и refs. Полные bars/inputIds/native records/revision internals/дубли остаются на хосте. Short refs допустимы с однозначной full mapping. Не мутировать original packet/hash/history.
3. Сжимать представление до удаления содержания. Не обнулять World/policy/forwards, пока место занимают служебные IDs. Необходимый optional отбор — deterministic/с omission reasons, сохраняя противоречия/nearestHigh/независимые блоки. Не substring фактов и не AI-суммаризация. Не менять collectors/readers/допуск/формулы/источники.
4. Проверить полный serialized body (instructions/schema/tools/UTF-8/JSON escaping), оба tool-перехода/финал, уточнение с original. Для question допустима достаточная компактная проекция исходного результата/релевантных фактов при полном сохранённом original. Простое повышение64KB/48KB не считать исправлением контракта.

## Проверка и выход

- Реальный70fact packet→overview≤64KB; critical facts/nearestHigh/source map/полезный3block контекст сохранены. Before/after по разделам/omissions; байты не выдавать за измеренную экономию tokens/cost.
- Mock path: без tools/с максимальными допустимыми feed+HTML excerpts/final, question-revision≤48KB с representative maximal valid original. RU/EN/multibyte,0кандидатов, неполный D1, period/unit/chronology/baseline/citations сохраняют контракт. Исключительный oversize честно fail-before-send, без reserve/model attempt.
- Projector не мутирует full archive/старые terminals. Scoped tests/types/lint, build для конкретного кандидата; UI не меняется — повторный browser audit не нужен. Подготовить exact delta/runtime candidate/manifest/composition/recovery относительно актуального permanent runtime, не dirty checkout.
- Обновить implementation-report/checkpoint: source-ready/isolated-verified, байты/точные проверки/ограничения. Applied/live качество пока не объявлять.

Сохранить Luna low/4пары/Daily/Journal/WIP/историю/общий ledger; новый hard dollar cap не вводить. Без AI/web/provider/Refresh/upload/operational fixtures/миграций/env/ключей/общих budget/Git-мутаций. Прежние разовые live-grants использованы; следующий live run и применение нового кандидата требуют отдельного явного разрешения.
