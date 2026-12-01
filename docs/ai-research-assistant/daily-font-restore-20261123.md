# Исправление font artifact Daily AI — 23 ноября2026

**Применено к localhost:3000: build `BljYWSJUb51seVS0Qjt8c`, 14:13:37 Europe/Warsaw.** Calendar-expiry fix сохранён. Нет Refresh, AI/market-provider/translation/publication, миграций, MT5 activation или новых списаний.

## Исправление прежнего утверждения

Предыдущее утверждение об отсутствии визуальных изменений у build `8uAaJhUJwG2HvydiUdrhR` было **ошибочным**. Совпали UI-исходники, но build-script унаследовал MT5 preview environment, включая `NEXT_FONT_GOOGLE_MOCKED_RESPONSES`. В compiled CSS появились `fixture`/`fixture Fallback` и один произвольный WOFF2 вместо полноценного штатного набора. Проверки source/HTTP200 этого не выявили. Прежние evidence/receipts сохранены; это уточнение не выдаётся за первоначальную приёмку.

## Что изменено

- `backups/daily-ai-price-review-20261123/build.mjs` больше не читает MT5 preview configuration и не копирует его env. Явный минимальный build-env; inherited font-mock hooks отвергаются. Запрещена пересборка активного runtime на месте.
- Шрифты получены штатным `next/font/google`, без подмены CSS и без изменения `app/layout.tsx`, размеров текста, families/weights/subsets. Build-only HTTPS guard разрешал только `fonts.googleapis.com`/`fonts.gstatic.com`;26статических font-resource GET (два compiler pass), не AI/market acquisition. Обе БД недоступны сборке. Новых сервисов/зависимостей нет.
- Добавлен `scripts/check-runtime-fonts.mjs`: reject любой compiled font-family с `fixture`; проверка families/normal100–900/display/unicode ranges/fallback metrics, WOFF2 signature и SHA всех assets относительно сохранённого About-trim. Guard запускается после build и перед apply; после apply проверены отдаваемые файлы.
- Новый runtime собран **из фактически работавшего Daily-fix runtime**, без корневого dirty checkout. Все2719source/binding-файлов совпали. Производственное изменение — только скомпилированные ресурсы. MT5 source/API/migrations отсутствуют. Price-review policy/date, service, pricing/usage/ledger guards побайтово сохранены.

## Проверки ресурсов

- [Ошибочный artifact отвергнут](../../backups/daily-ai-font-restore-20261123/evidence/font-guard-red.txt): `Test font-family fixture in production artifact`.
- [Новый artifact PASS](../../backups/daily-ai-font-restore-20261123/evidence/font-artifact-check.json):13font-face declarations (11WOFF2 +2fallback), все11WOFF2 SHA совпали с `backups/about-trim-20261116/runtime`. Geist: Cyrillic-ext/Cyrillic/Vietnamese/Latin-ext/Latin; Geist Mono дополнительно symbols. Normal variable100–900, swap, fallback metrics сохранены. Латинский preload прежний; не выбирался один случайный WOFF2.
- Полный global CSS не byte-identical: изменились generated class suffixes, а Tailwind исключил два неиспользуемых utility selectors (`flex-shrink`, `border-collapse`). Прикладные CSS-исходники, размеры и содержательные правила не менялись. [Точный compiled diff](../../backups/daily-ai-font-restore-20261123/evidence/css-reference.diff).
- Next webpack/TypeScript PASS; lint нового guard PASS;3calendar/model/usage regressions против source нового кандидата PASS; composition60files/21instruments/23inputs PASS. Полный backend suite не повторялся.
- [Deployment receipt](../../backups/daily-ai-font-restore-20261123/deployment.json): served build/static manifest совпали, **11отдаваемых WOFF2 прошли SHA**, Home/Daily/Journal200, guest Daily AI403, MT5 API404.

## Адресная браузерная проверка

Только собственные IAB-вкладки. Reference51379 и candidate51380 использовали read-only5432 и запрещённый внешний transport; изменяющих кнопок не нажимали. Далее собственная вкладка actual3000. Вкладка владельца не использовалась.

До apply попарно проверены Daily с раскрытой EUR/USD, public Journal USD/CHF и навигация при1280×900/390×844, EN/RU, light/dark. Families/font-size/font-weight/line-height и размеры выборки nav/h1/card text совпали; overflow нет.15матриц сравнения вернули exact equality;16-я desktop EN/light Daily проверялась перед зависшим asset bundle, поэтому её потерянный raw result отдельно не выдаётся за сохранённый PASS.

Browser asset inventory показал реальные self-hosted Geist/Geist Mono preload resources. `document.fonts.status=loaded`, body family Geist и EN brand family Geist Mono; все ресурсы подтверждены SHA после apply. Существующие system-font overrides отдельных Daily элементов и RU mono(Menlo/Consolas/...) сохранены как в эталоне, а не заменены насильно.

После apply сохранены [реальные сравнительные метрики](../../backups/daily-ai-font-restore-20261123/evidence/served-comparison.json):3000 vs reference — desktop EN/dark Daily и Journal, RU/light Journal exact; mobile RU/light Journal loaded/no overflow. [Browser resource inventory](../../backups/daily-ai-font-restore-20261123/evidence/served-browser-assets.json), [Daily3000](../../backups/daily-ai-font-restore-20261123/evidence/served-daily-en-dark.jpg), [mobile Journal3000](../../backups/daily-ai-font-restore-20261123/evidence/served-journal-ru-mobile.jpg).

Ограничения: проверялись доступные без нового owner login saved/public views, общий root font artifact и actual3000. Отдельные private editor формы не проходили новый функциональный аудит. Выгрузка browser font bundle зависла; её не считали evidence и не повторяли. Попарные предварительные raw arrays потеряны после timeout, результаты отражены по наблюдавшимся tool responses; сохранённые post-apply metrics и screenshots доступны. Это не скрывает отсутствие первоначального browser audit у прежней ошибочной сборки.

## Данные и recovery

Read-only fingerprints таблиц/ledger/history/cache/sessions/env совпали до/после apply и после браузера. [Итоговая проверка](../../backups/daily-ai-font-restore-20261123/evidence/after-browser-readonly.json). Новые AI/market-provider calls, Refresh и списания0. Никаких миграций, публикации или Git mutations. Свои preview после проверки остановлены; рабочий listener70835 продолжает работать.

Runtime: `backups/daily-ai-font-restore-20261123/runtime`. [Source manifest](../../backups/daily-ai-font-restore-20261123/source-manifest.json), [compiled manifest](../../backups/daily-ai-font-restore-20261123/build-artifact-manifest.json), [delta](../../backups/daily-ai-font-restore-20261123/delta.json), [RECOVERY](../../backups/daily-ai-font-restore-20261123/RECOVERY.md).

Полный предыдущий `8uAaJhUJwG2HvydiUdrhR` сохранён неизменным в `backups/daily-ai-price-review-20261123/runtime`. Его аварийный возврат сохраняет calendar fix, но возвращает известную неправильную типографику. About-trim — только эталон шрифтов: его полный runtime содержит прежний calendar veto, поэтому не является штатным возвратом этого среза.

Владельцу достаточно обычного reload. Refresh ради шрифтов не требуется; следующий обычный анализ остаётся ручным действием владельца.
