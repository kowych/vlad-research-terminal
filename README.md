# Muklanovich Research

Local research terminal: Daily, Macro, Positions and Research. PostgreSQL stores source revisions, context, reviewed analyses and position history. Current architecture and decisions: [project overview](docs/project-overview.md).

## Run

```bash
npm ci
docker compose up -d postgres
cp .env.local.example .env.local
python3 -m venv .venv
.venv/bin/pip install -r ingestion/requirements.txt
npm run dev
```

Configure server-only `DATABASE_URL`. Apply pending SQL migrations before using their features; session plans require `database/migrations/066_session_plans.sql`. Keep existing data and source archives. Owner setup: `npm run owner:setup`.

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

Research articles use `lib/content.ts`. Data/source contracts, model prompts and methodology live in `docs/`. Pair analysis runs only after explicit full Refresh Data, within the configured shared budget. Background collection cannot spend that budget. Older reviewed conclusions retain their original timestamp.

## Verify

```bash
npm run check
npm run check:fast
```

The full gate checks lint/types, domain and Python tests, isolated PostgreSQL cases, refresh lifecycle and an isolated production build. It disables automatic collection and uses fixture providers. Fast mode excludes SQL/lifecycle/build. [Operations](docs/operations.md).
