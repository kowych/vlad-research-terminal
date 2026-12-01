# Очистка файлов: результат и сохранённые границы

15 ноября 2026. **Очистка разрешена владельцем и выполнена.** Удалены проверенные генерируемые кеши; рабочие данные, исходники, сборки и доказательства сохранены.

## Результат

| Показатель | Значение |
|---|---|
| Удалено | 147 компиляторных кешей у 49 неактивных runtime и 3 небольших служебных объекта |
| Файлов | 433 |
| Объём файлов | 13110138783 байта, около 12.2 ГиБ |
| Измеренное увеличение свободного места | 13108817920 байт, около 12.2 ГиБ; показатель файловой системы может учитывать параллельную активность |
| backups до / после | около 31.8 / 19.6 ГиБ |
| Runtime-папок | все 52 сохранены, BUILD_ID совпали |

## Что именно удалено

Только `.next/cache/webpack`, `.next/cache/swc` и `.next/cache/.tsbuildinfo` у неактивных runtime. Ни `.next/server`, ни `.next/standalone`, ни compiled JS/manifests/source не удалялись. Кеши ускоряли повторную компиляцию и при необходимости создаются сборкой заново; старые исходные отчёты о полном составе runtime не переписывались.

Дополнительно удалены untracked `.DS_Store` в корне, `tsconfig.tsbuildinfo` и `tests/calendar/__pycache__`. Их небольшие точные копии оставлены в `backups/cache-cleanup-20261115/small-originals/`.

[Точный список удалённых путей](../backups/cache-cleanup-20261115/removed.json) · [план до удаления](../backups/cache-cleanup-20261115/plan.json) · [итог](../backups/cache-cleanup-20261115/result.json).

## Проверка безопасности

Перед удалением проверены текущие процессы и открытые файлы; кандидаты не использовались активными runtime. Путь каждого объекта ограничен allowlist, symlink-переходы запрещены, состав и метаданные повторно сверены перед удалением.

- **6367 защищённых файлов** — прежние SHA-256. Включены рабочий runtime/прямой rollback, выбранные исходные AI-ответы и tracked bytecode.
- **52 BUILD_ID** — прежние; папки runtime сохранены.
- **Git status** после удаления совпал с исходным: tracked work и чужой WIP не затронуты.
- Listener **42733**, build **1SsfVKJ9hSh_uBQpox4c2** — прежние.
- Статический JS по HTTP ответил **200**, байты совпали с файлом на диске; динамические страницы не запрашивались.

[Процессы](../backups/cache-cleanup-20261115/process-preflight.json) · [открытые файлы](../backups/cache-cleanup-20261115/open-files-preflight.json) · [файловая проверка](../backups/cache-cleanup-20261115/post-filesystem.json) · [статический smoke](../backups/cache-cleanup-20261115/static-smoke.json).

## Что оставлено

- Рабочий runtime `backups/daily-ai-ru-literals-20261115/runtime`.
- Прямой rollback `backups/daily-ai-live-followup-20261115/runtime`.
- Их кеши, все compiled outputs и все исходники остальных runtime.
- Корневой `.next/cache`: из checkout работают процессы, очищать его сейчас не потребовалось.
- `ingestion/__pycache__`: есть tracked files; не создавались незапрошенные удаления из Git.
- БД/dumps/manifests, Journal/Positions/media, provider credits/locks/credentials, AI inputs/raw responses/corrections/ledger, source snapshots и исследовательские evidence.

Оставшиеся 19.6 ГиБ backups не объявлены мусором. Там есть реальные резервные копии и точные версии; массовое удаление по возрасту не вводилось. TTL/автоматической очистки, общего архиватора и новых `.gitignore`-правил нет.

## Документация

Уже есть [карта документов](README.md), короткое [текущее состояние](project-overview.md), один [roadmap](research-roadmap.md), [Daily AI](ai-research-assistant/README.md) и его [текущий итог](ai-research-assistant/implementation-report.md).

Шесть полных прежних версий сохранены [в истории](history/README.md), точные originals — в [manifest](../backups/docs-cleanup-20261115/manifest.json). История/evidence не чистилась вместе с кешем. Подробные runbook и fixtures остаются на прежних путях.

[Проверка документов](../backups/docs-cleanup-20261115/verification.json) подтверждает сохранность исходных копий и текущих локальных ссылок. Два отсутствовавших старых адресата отмечены как исторические разрывы, новые файлы-доказательства вместо них не создавались.

Никаких AI/provider/Refresh/translation/publication вызовов, restart, БД-тестов или миграций не было. Полный build не запускался: он пересоздал бы удалённые кеши. Следующая работа — по [продуктовой очереди](research-roadmap.md); продолжать физическую очистку ради уменьшения числа папок не требуется.
