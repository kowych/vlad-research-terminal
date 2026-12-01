# Очистка тестов — 29 октября 2026

Выполнен согласованный список «Удалить»: **48 пунктов**, из них шесть test modules целиком и отдельные declarations в15 смешанных файлах. В рассмотренном наборе осталось151 module и890 declarations/groups. Это числа из статического реестра; runtime counts параметризованных tests отличаются.

251 группа «Переписать / объединить» остаётся отдельной очередью. Production-код, schema/migrations, DB data, providers/AI, runtime, budgets, schedules и публикация не менялись. Коммит/push не выполнялись.

## Что удалено

- `tests/fx-tracker/baseline.test.mjs` — файл целиком.
- `tests/fx-tracker/cache.integration.sql` — файл целиком.
- `tests/fx-tracker/daily-read-cache.test.mjs` — файл целиком.
- `tests/market/i18n.test.mjs` — файл целиком.
- `tests/market/rbnz-recovery.integration.mjs` — файл целиком.
- `tests/tooling/legacy-html.test.mjs` — файл целиком.

В смешанных файлах удалены только перечисленные ниже cases. Убраны их ненужные imports и одноразовая acceptance-ветка setup в autonomy. Из `replay.mjs` удалён больше не вызываемый legacy VM runner и его oracle checksum gate; используемые production parity, fixture checksum и scenarioInput сохранены. Оригинальный legacy source, manifest, fixtures/datasets/evidence оставлены.

В `scripts/check.mjs` удалён только запуск удалённого SQL cache test и его import readFile. В `database-entrypoints.json` удалена только ссылка на rbnz-recovery. Другие проблемы runner/schema из ревью не маскировались и не исправлялись этим этапом.

| ID ревью | Файл | Удалённый тест / группа |
|---|---|---|
| T0001 | `app/prototype/notebook/journal-model.test.mjs` | seed: canonical entries on both account types, custom pattern and paired reflection |
| T0012 | `app/prototype/notebook/journal-model.test.mjs` | Daily stays frozen; retrospective unknown never receives a newer fixture |
| T0014 | `app/prototype/notebook/journal-model.test.mjs` | prepared EN covers every idea field and is bound to exact revision |
| T0018 | `app/prototype/notebook/journal-model.test.mjs` | English original, Russian demo and missing RU are distinct |
| T0020 | `app/prototype/notebook/journal-model.test.mjs` | prepared translations preserve numerical precision and trading terms |
| T0031 | `app/prototype/notebook/journal-model.test.mjs` | a later unavailable Daily selection cannot rewrite saved evidence |
| T0086 | `tests/calendar/view.test.mjs` | only Wednesday is open; past and future days are folded |
| T0098 | `tests/fx-tracker/adapter.test.mjs` | refresh requires explicit enablement and same-origin local development or token |
| T0102 | `tests/fx-tracker/adapter.test.mjs` | production browser refresh requires explicit local mode and matching loopback origin |
| T0103 | `tests/fx-tracker/adapter.test.mjs` | Next production normalised hostname respects direct Host, not forwarded Host |
| T0104 | `tests/fx-tracker/baseline.test.mjs` | frozen legacy parity: ${scenario.id} |
| T0105 | `tests/fx-tracker/baseline.test.mjs` | forming D1 is excluded from closed-bar count and ATR inputs |
| T0106 | `tests/fx-tracker/baseline.test.mjs` | synthetic DXY is pinned and disappears when a constituent is missing |
| T0107 | `tests/fx-tracker/baseline.test.mjs` | weekend FX excludes weekend bars while crypto retains Sunday |
| T0108 | `tests/fx-tracker/baseline.test.mjs` | quiet markets remain under All; catalysts affect Active without supplying direction |
| T0109 | `tests/fx-tracker/cache.integration.sql` | Local SQL upsert + job singleton on temporary LIKE tables |
| T0121 | `tests/fx-tracker/daily-read-cache.test.mjs` | concurrent page/API reads share one calculation and never invent a newer observed time |
| T0122 | `tests/fx-tracker/daily-read-cache.test.mjs` | source changes, proof expiry and TTL force new calculation instead of stale success |
| T0123 | `tests/fx-tracker/daily-read-cache.test.mjs` | different source generations serialize expensive work; no competing workers |
| T0124 | `tests/fx-tracker/daily-read-cache.test.mjs` | failed calculation cannot clear a source failure with a previous result; retry is possible |
| T0125 | `tests/fx-tracker/daily-read-cache.test.mjs` | background replacement keeps a valid previous same-generation result available |
| T0126 | `tests/fx-tracker/daily-read-cache.test.mjs` | cache lifetime is bounded by current HTF/native-source and calendar risk deadlines |
| T0128 | `tests/fx-tracker/daily-retained.test.mjs` | inspection does not extend expiry or promote a different source; it works across HMR prototypes |
| T0154 | `tests/fx-tracker/presentation.test.mjs` | presentation labels are plain and every classifier state is selectable |
| T0156 | `tests/fx-tracker/presentation.test.mjs` | volatility label cannot imply permission to enter |
| T0205 | `tests/journal/ui-contracts.test.mjs` | journal service copy is translated while technical symbols and timestamps retain their values |
| T0206 | `tests/journal/ui-contracts.test.mjs` | preferred reading cannot relabel an original or stale translation as an English translation |
| T0207 | `tests/journal/ui-contracts.test.mjs` | static service labels of the production journal have RU copy |
| T0349 | `tests/market/daily-scenario-detectors.test.mjs` | new calibration detector has no AI/entry/legacy detector dependency and is not used by Daily |
| T0364 | `tests/market/daily-scenario-packet.test.mjs` | pilot is opt-in dev-only, guest protected before file read, and absent from static sources |
| T0367 | `tests/market/daily-scenario-presentation.test.mjs` | lang+': clean real-result shape, Skip and technical rejection are distinct; all mocks are presentation-only |
| T0381 | `tests/market/daily-scenario-review.test.mjs` | new prompts are full files, not old claims, and historical mode is explicit |
| T0418 | `tests/market/daily-scenario-review.test.mjs` | identical packet/config/version produces identical inputs, references, reservations and host verdicts without mutation |
| T0524 | `tests/market/i18n.test.mjs` | locale validates the cookie and keeps English/original content exact |
| T0525 | `tests/market/i18n.test.mjs` | Russian labels, country fields, counts and cadence preserve their meaning |
| T0526 | `tests/market/i18n.test.mjs` | display translation leaves canonical direction, URLs and form values in handlers |
| T0576 | `tests/market/macro-series.test.mjs` | native percentage units preserve decimals on existing country cards |
| T0588 | `tests/market/news-cases.test.py` | test_same_publisher_bridge_reports_are_evidence_for_one_occurrence |
| T0589 | `tests/market/news-cases.test.py` | test_tanker_keeps_contrary_accounts_and_no_established_attacker |
| T0590 | `tests/market/news-cases.test.py` | test_same_case_does_not_merge_distinct_actions |
| T0714 | `tests/market/pair-research.test.mjs` | production prompts require typed claims, contrary evidence and independent review |
| T0814 | `tests/market/rbnz-recovery.integration.mjs` | RBNZ backoff/parser/storage recovery through direct worker calls |
| T0879 | `tests/providers/autonomy.test.py` | test_bounded_worker_calls_only_one_provider_and_saves_only_eur_usd |
| T0880 | `tests/providers/autonomy.test.py` | test_bounded_worker_transport_failure_saves_nothing_and_does_not_retry |
| T0918 | `tests/public-site/snapshot.test.mjs` | public build and shared component modes have no read-time collector/AI coupling |
| T0925 | `tests/public-site/snapshot.test.mjs` | public globe has local Cyrillic glyphs without changing the local default typeface |
| T0934 | `tests/tooling/legacy-html.test.mjs` | legacy direct HTML request fails before fetch |
| T0935 | `tests/tooling/legacy-html.test.mjs` | legacy refresh retains TD cache while checking non-TD sources without re-dating it |

## Проверка

| Проверка | До | После |
|---|---:|---:|
| Node `.test.mjs` files |83|79|
| Node pass |689|641|
| Python files |31|31|
| Python pass |238|233|
| Python DB skipped |37|37|
| Failures |0|0|

Сравнение выполнено одним offline launcher с `checkEnvironment(...,{fast:true})`: DB targets удалены, provider/AI keys пустые. External legacy SOURCE suite не запускался, Brain не читался. После последней очистки imports/setup отдельно прошли63 packet/review tests и3 autonomy tests; после удаления legacy replay helper прошли39 использующих fixtures tests. Scoped ESLint без warnings и `node --check scripts/check.mjs` проходят.

AST-сравнение подтвердило: тела всех168 оставшихся test declarations в15 смешанных файлах дословно совпадают с состоянием до удаления. Отдельная сверка manifest подтверждает удаление только одной согласованной ссылки. Scope не расширялся на ослабление оставшихся assertions, фикстуры или migration baseline.

Полный `npm run check`, PostgreSQL/HTTP integrations, production build и deploy не выполнялись. Сохраняются известные проблемы текущей test schema и устаревшего lifecycle; offline pass не является подтверждением backend acceptance.

Исходные `all-assessments.md`, `assessments.csv` и оценки описывают **снимок до очистки**; их source hashes, названия и прежние номера строк сохранены для истории. Статус выполнения48 пунктов зафиксирован здесь и в поле `cleanup` файла `summary.json`.
