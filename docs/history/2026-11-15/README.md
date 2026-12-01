# Исторический снимок — 15 ноября 2026

Этот документ сохранён перед упорядочиванием документации. Датированные статусы и разрешения относятся к своим задачам и не являются текущим заданием.

Актуальный документ: [README.md](../../../README.md). Исходная побайтовая копия: [original](../../../backups/docs-cleanup-20261115/originals/README.md). SHA-256: `d5d2ec9150bcd3ceae6b6b44ad0fcc9a432ef9cf0946845609048bed215e4f8e`.

Текст сохранён; относительные Markdown-ссылки адаптированы к архивному расположению. Пути в командах/коде по-прежнему относятся к исходному проекту.

---

# Muklanovich Research

Test isolation and bounded provider acceptance: [current runbook](../../bounded-worker-test-db.md). Tests use the separate PostgreSQL on55432 via `node scripts/test-db.mjs run npm run check`. Live Twelve Data remains blocked pending explicit one-credit permission.

Local research terminal: Daily, Macro, Positions and Research. PostgreSQL stores source revisions, context, reviewed analyses and position history. Current architecture and decisions: [project overview](../../project-overview.md).

Brain remains a separate Obsidian knowledge vault. The provider runtime/configuration/quota state now belong to Research; fixed old sidecar imports and offline datasets are optional explicit inputs. Research does not search or index the vault's notes. Selective knowledge use remains a separate approval-gated change. [Verified links, proposed knowledge contract and maintenance boundaries](../../brain-research-boundary.md).

## Run

```bash
npm ci
docker compose up -d postgres
cp .env.local.example .env.local
python3 -m venv .venv
.venv/bin/pip install -r ingestion/requirements.txt
npm run dev
```

Configure server-only `DATABASE_URL`. Cached startup does not require Brain/provider credentials. Twelve Data collection currently fails closed because account allowance is unknown; [private configuration, retained-key bounded activation and rollback](../../twelvedata-runtime.md). Apply pending SQL migrations before using their features; session plans require `database/migrations/066_session_plans.sql`. Keep existing data and source archives. Owner setup: `npm run owner:setup`.

## Updates

With `FX_TRACKER_REFRESH_ENABLED=1` in development, or with `FX_TRACKER_LOCAL_MODE=1` on the local production server, the backend checks every minute:

- **Calendar:** acquire only when the current Warsaw week has no complete FF export. Reopening a page does not acquire it again. Existing locks, cooldowns and failure backoff apply.
- **News:** acquire only due configured feeds, normally every 15 minutes. Conditional HTTP requests retain unchanged sources. MARKET MOVING still requires reviewed evidence and an asset link; collection is not editorial approval.

The loop runs while the Node server and computer are awake. It starts with the server and does not depend on a browser tab. `AUTO_DATA_REFRESH_ENABLED=0` disables it. GET, polling and background collection never call paid analysis models.

Manual controls remain available:

```bash
npm run calendar:refresh
npm run news:refresh
npm run macro:refresh
npm run poi:refresh
```

The calendar is a retained weekly schedule, not verified live timing. Daily checks week/currency/window coverage and known red events. Release values and primary latest-release verification remain separate. The five macro fields per currency provide context; currency scores currently use monetary policy. A price bias is not entry permission.

## Session and journal

After owner login, Daily has a collapsed session plan: loss limit in R, trade count and last entry time in Warsaw. Blank limits remain unknown. The server retains every plan version and pins the available version when a position becomes active.

Completed Positions can record on-plan/off-plan, a broken rule, next action and optional result in R. Weekly process totals distinguish unreviewed trades and unknown outcomes. These are self-reported records; there is no broker enforcement or discipline score. Existing position context captures and revisions remain.

## Research

Research articles use `lib/content.ts`. Data/source contracts, model prompts and methodology live in `docs/`. Daily has separate explicit commands: Refresh Data collects prices/D1/H4 screening only; Update analysis reviews retained inputs within the shared budget. The full macro/policy collection command remains available separately. Background collection cannot spend that budget. Daily streams its shell and shares a public snapshot cache (up to60 seconds, bounded by source/analysis deadlines). Heavy reconstruction runs in one worker thread; new inputs, withdrawals and contract/proof expiry invalidate the cache. Owner session data remains per-request. Archives retain original timestamps. An unchanged reviewed HTF thesis can renew across H4 candles within the bounded H4 quote cadence; obsolete H4 prose is omitted. D1/fundamental changes and unavailable sources still require review.

## Verify

```bash
npm run check
npm run check:fast
```

The full gate requires an explicit `TEST_DATABASE_URL` for a local `research_test` or `research_test_<suffix>` database; it never falls back to the operational `DATABASE_URL`. It checks lint/types, domain and Python tests, isolated PostgreSQL cases, refresh lifecycle and an isolated production build. It disables automatic collection and uses fixture providers. The bootstrap command `check:db:init` uses the same target guard before SQL initialization. Fast mode excludes SQL/lifecycle/build and removes inherited database URLs from child environments. [Operations](../../operations.md) · [Staged technical foundation plan](../../technical-foundation-plan.md).
