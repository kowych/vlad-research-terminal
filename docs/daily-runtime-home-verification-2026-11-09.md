# Daily Refresh runtime paths + Home/About/header —9ноября2026

**Применено локально и публично.** [Рабочая Home](http://localhost:3000/) · [рабочий Daily](http://localhost:3000/daily) · [публичный About](https://muklanovich-research.pages.dev/about/). Реальный Refresh не запускался.

## Точная причина Daily Refresh

Предыдущий listener53739 обслуживал build`cNyqfBwYm-xuGIrnLjkEo` с cwd`backups/r5-public-about-20261109/runtime`. Preflight выбирал `.venv/bin/python -B ingestion/provider_quota.py status`. Выбранный Python исправен: **3.13.14**, sys.executable/sys.prefix находятся в том же runtime; script существует. Ошибка не была отсутствием Python или скрипта и не доказана как проблема cwd.

`provider_config.ROOT` привязан к установленному runtime, поэтому default state — `runtime/var/providers/twelvedata`. Этот каталог **отсутствовал (ENOENT)**: перенос сборки исключал var, постоянный state обратно не был подключён. Настоящий общий state остаётся в `/Users/vladmuklanovich/Desktop/vlad-research-terminal/var/providers/twelvedata` (directory0700, credits.json/lock/key0600), доступен тому же пользователю. Ключ не выводился и не копировался.

Контроль: тот же runtime Python/cwd/script без override дал exit1 и безопасный отказ quota CLI; с единственным TWELVEDATA_STATE_DIR, указывающим на существующий canonical state, дал exit0/configurationReady=true/collectionBlocked=false/standing manual allowance. Ledger SHA и lock inode совпали до/после. Это прямое доказательство отсутствующей binding, а не предположение по старым path-проблемам. [Диагностика](../backups/daily-runtime-home-20261109/quota-diagnosis.json).

**Исправление:** сначала в уже работающем R5-runtime создана только ссылка `var/providers/twelvedata` на существующий общий каталог. Затем такая же binding включена в новый runtime. Никакого независимого ledger, initialize, копирования credits/key, reset, grant/claim, изменения лимитов или отключения preflight. Env-файлы не менялись. Все старые/новые workers через этот путь используют тот же credits.lock/inode и существующий ledger.

Реальная функция `manualRefreshBlockers()` из точного runtime проверена до и после restart под OS deny network: **[]**; ledger и lock неизменны. Python/script/cwd остаются версией выбранного runtime, не непроверенным root WIP. Новый controlled launch явно записан в deployment receipt: NODE_ENVproduction, FX_TRACKER_PYTHON/TWELVEDATA_STATE_DIR overrides не заданы, поэтому используется обычный runtime-local Python и symlink. Попытка прочитать окружение старого titled Next process через ps не дала переменных; null в том probe не использован как доказательство отсутствия live env. [Binding](../backups/daily-runtime-home-20261109/quota-binding.json), [preflight после исправления](../backups/daily-runtime-home-20261109/current-preflight-fixed.json).

Это подтверждение **локального preflight**, не успешной реальной загрузки/свежего баланса Twelve Data. Standing800/UTCday,41/job,8/min сохраняются; не утверждается whole-account exclusivity.

## Изменения интерфейса

- Home `/` больше не делает owner redirect в Journal; существующая композиция Home сохранена для owner/guest. Логотип уже вёл на `/`, он сохранён. Обычный login без next/default OwnerAccess/небезопасный next ведут Home. Явный безопасный next/исторический month+instrument+hash сохраняется. Back label на owner page соответствует Home/Daily/Positions/Journal. Public R5 Home не откатывалась.
- About сохраняет дизайн R5, имя, RU/EN, contacts и Journal CTA. Добавлен короткий двухссылочный Daily/Macro блок: working Daily SMA20/H4 crossings/refresh time; Macro saved indicators/source dates/country context/calendar. Отдельно объяснены public DEMO/snapshot, без обещаний live data.
- Header: только scoped padding/dimensions/контраст языковых и theme controls. Видимая рамка32px вместо прежней44px; desktop hitbox36px, mobile hitbox44px. Text12px и focus2px сохранены, inactive text теперь контрастнее в обеих темах. Navbar layout/menu/clock не переделывались.
- Session Plan удалён только с Daily: import, OwnerPlan query/mount и пустая Suspense-wrapper убраны. SessionPlan component/API/history остаются для сохранности данных. SMA20/bias/crossings/Refresh time/Details не менялись.

## Фактическое применение

Local build **`QLI_yF4S3eY3C84K-_piT`** из `backups/daily-runtime-home-20261109/runtime`, restart **9ноября09:54:38Europe/Warsaw**, listener56328/parent56297.9 согласованных исходных файлов поверх прежнего runtime,2621 остальных fingerprints точны, всего2630; root dirty checkout не развёрнут целиком. Shared-state symlink — отдельный runtime-file binding, не новый source/provider ledger. [Deployment](../backups/daily-runtime-home-20261109/deployment.json).

Public version **`daily-home-2026-11-09T08-50-33-639Z`**, опубликована **9ноября09:55:25Europe/Warsaw**, один upload существующим R5 uploader под existing lock/inherited parent; ни public builder orchestration, ни AI/backfill не запускались. Точный разрешённый input49 повторно использован без нового exporter/DB acquisition; snapshot SHA`1211e88144448f0b0260b1a53b8646dc8494c92c1d31c4f3e1a6499171c6e7d7` и подготовка8ноября22:22Warsaw сохранены. [Publication receipt](../backups/daily-runtime-home-20261109/publication-result.json).

External Home/About/snapshot HTTP200 и SHA совпали с готовым артефактом. На внешнем About реально виден новый блок/компактный header, RU390 без overflow; logo→R5 Home по-прежнему показывает Journal CTA/три реальные идеи. Sources/DEMO/attribution/старые даты не переписывались. [External proof](../backups/daily-runtime-home-20261109/external-after.json).

## Проверки

- Offline runtime-quota regression **1PASS**: missing state fail-closed; ссылка на существующий isolated state возвращает preflight[]; сохранены137 fixture charged credits/ledger bytes/lock inode. Отказ actual startRefreshJob при fake SQL выполняет только SELECT, не создаёт job/попытку/worker. Сеть полностью запрещена. [Лог](daily-runtime-home-evidence-2026-11-09/quota-test.log).
- Focused pure/render/route tests **15PASS**: current/missing/stale author text, safe recent links/duplicate handling, AboutRU/EN, local Home composition, default/safe/unsafe next, прежние Journal guards. Старые ожидания fallback/ownerRoot обновлены адресно по новому решению; старый57idea preview не поднимался заново.
- Минимальный guarded55432 HTTP-preview без fixture ideas: настоящий login создаёт только тестовую owner session; признанный owner GET `/`200, guest200, login return `/`, exact next+anchor preserved, unsafe next→Home, logo`/`, expired owner API403. Before/after jobs/cache/ideas/session_plans остаются0. Ни Save/Delete/Refresh, ни внешних workers. [HTTP proof](daily-runtime-home-evidence-2026-11-09/guarded-home-http.json).
- Один целевой own hidden IAB проход About/header desktop1440/mobile390/320, RU/EN/light/dark, keyboard2px focus, readable controls/hit targets/no overflow; R5Home preserved. Затем короткая внешняя приёмка новых About/header. Отдельный Daily/SessionPlan browser audit не проводился: source route removal+types/build/HTTP достаточны. Активная вкладка владельца не использовалась; viewport сброшен, собственная вкладка закрыта. [UI proof](daily-runtime-home-evidence-2026-11-09/ui.json), [опубликованный вид](daily-runtime-home-evidence-2026-11-09/published-about-header.png).
- Scoped ESLint и standalone owner/public TypeScript PASS, финальные owner/public webpack builds PASS. В промежуточном incremental owner build был внутренний Webpack WasmHash null-length отказ. Failed candidate .next сохранён в next-failed-contrast; свежая сборка того же candidate без изменения кода/config/dependencies прошла. Действующий build при отказе не заменялся; причинность cache/concurrency не объявляется доказанной.
- Рабочий HTTP smoke: root200/Home, `/owner` default Home, About новый блок, Daily200 без SessionPlan/OwnerPlan, новый build manifest точен. Exact runtime preflight[]; realRefreshCalls0/providerCalls0/ledger+lock unchanged. [Smoke](../backups/daily-runtime-home-20261109/working-smoke.json).

## Сохранность и границы

18 protected controls/env/sessions до/после совпали; стандартный public:publication/его архивирование учитываются отдельно. Quota ledger byte hash и lock inode прежние. История Daily/SMA и timestamps сохранены: последняя записанная попытка **5ноября20:02:32–20:05:02Warsaw, partial**, lastSuccessfulAt **29октября23:37:44Warsaw**. Исправление preflight не записало фиктивное завершение и не переписало время Refresh.

Нет реальных Refresh/provider/AI/backfill, production test Save/Delete, изменений бюджетов, схемы, Journal-модели, USD-проекции или Git. Один разрешённый публичный upload; тестовая owner session только guarded55432.6старых EN→RU остаются без backfill. Реальную загрузку после нажатия Refresh владелец ещё должен подтвердить сам; агент её не запускал. Предыдущий runtime/public artifact и env/data сохранены; [возврат](../backups/daily-runtime-home-20261109/RECOVERY.md). Shared quota binding сохранять и при rollback, не трогать target. Новые этапы не начаты.
