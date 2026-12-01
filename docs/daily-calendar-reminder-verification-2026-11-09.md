# Daily — upcoming saved-calendar reminder, 2026-11-09

## Result: deployed and working-runtime accepted

[Daily](http://localhost:3000/daily), build **`YcLlH9MJIHeR3Z6NiTNlw`**, permanent runtime `backups/daily-calendar-reminder-20261109/runtime`. Cutover **19:04:39 Europe/Warsaw**. Actual HTTP build manifest matched the new build; listener75271/parent75238 and cwd recorded in [deployment receipt](../backups/daily-calendar-reminder-20261109/deployment.json). The2635-file candidate manifest matched, including the six approved application files; unrelated runtime source bytes retained.

## Implemented

Collapsed cards now show the nearest upcoming **High** calendar occurrence for the instrument's existing currency exposures. Today/tomorrow and HH:mm use **Europe/Warsaw**. Every High event qualifies, independently of the old red-news list or retained Daily risk packet. No SMA20, H4 bias, D1, cross, list/filter or historical risk changes.

Same-time/same-currency CPI/Core CPI are one reminder retaining both exact saved titles/measures. Different releases remain separate; additional groups show `ещё N`/`+N more`. Both links lead to the existing `/macro#economic-calendar`, with prefetch disabled; no new panel. No matching events means no element.

One board-level reader calls existing **GET `/api/calendar`** initially/every60seconds/on focus/visible resume and after an existing Refresh finishes. Card disclosure does not fetch calendar. This reads the common saved calendar only, never acquires provider data. Public/static DEMO disables this new reader. Failures preserve prior loaded data and show the existing compact calendar diagnostic; no failed read is represented as an empty successful calendar. Partial/unloaded coverage remains explicit.

One board-level deadline follows the next release or Warsaw midnight; event disappears at its scheduled instant, date labels advance without reopening the page. Existing clock/visibility polling handles background suspension. Source timing remains labelled in the tooltip as saved FF timing/not independently verified; this change does not certify new live data.

Source: `components/FxTracker.tsx`, `components/FxTracker.module.css`, `components/DailyCalendarReminder.tsx`, `components/useDailyCalendar.ts`, `lib/fx-tracker/daily-calendar.ts`, `lib/i18n-ru.ts`. New profile regression file: `tests/fx-tracker/daily-calendar.test.mjs`.

## Verification

- **13 profile tests PASS**: existing Warsaw calendar tests plus9 focused helper/SSR/hook cases. Currency mapping; arbitrary High outside the red list; Medium/Low/Holiday exclusion; Warsaw today/tomorrow/day3; exact release expiry; midnight and23/25-hour DST days; CPI grouping/deduplication; other simultaneous events/extra count; malformed response; RU/EN compact render; one shared HTTP reader; last-data/error retention; disabled public reader; abort cleanup. [Log](../backups/daily-calendar-reminder-20261109/profile.log).
- Standalone TypeScript, scoped ESLint and final isolated production build **PASS**. A preliminary hook-ref lint finding was corrected to a stable reducer reload before the final build; the earlier packaging output is retained separately and was not deployed. No repeated full application test suite.
- **One connected isolated UI pass**, own hidden tab: saved real calendar/SMA inputs, actual candidate components, RU/EN at1440px and390px, no horizontal overflow; all17 collapsed cards; expand/collapse EUR/USD did not increase calendar requests (2before/2after); keyboard Enter opens existing calendar; expanding10November shows both High CPI rows at14:30. No DB/provider credentials or external network in preview, local GET fixtures only, POST unavailable. [Receipt](../backups/daily-calendar-reminder-20261109/preview-ui.json).
- **Working localhost acceptance**: new build HTTP manifest and actual browser `/daily`;17 collapsed cards,11 USD reminders and6 non-USD empty; no overflow1440. This was an independent guest tab; owner session untouched. Owner SMA composition was checked in isolated preview with exact saved SMA data, not through the owner's active tab. [Working DOM receipt](../backups/daily-calendar-reminder-20261109/working-ui.json).
- Saved real shared API:669 events, latest source check9November15:33:55Warsaw. **10November14:30Warsaw CPI m/m + Core CPI m/m** retained as High. Eleven instruments with USD: EUR/USD, GBP/USD, NZD/USD, AUD/USD, USD/CAD, USD/PLN, USD/JPY, USD/CHF, XAU/USD, BTC/USD, ETH/USD. Six without USD: EUR/JPY, EUR/CHF, EUR/CAD, EUR/NZD, AUD/NZD, AUD/JPY; none displays this event. [Exact matrix](../backups/daily-calendar-reminder-20261109/real-data-matrix.json).

### Images

[RU desktop](daily-calendar-reminder-evidence-2026-11-09/desktop-ru.png), [EN desktop](daily-calendar-reminder-evidence-2026-11-09/desktop-en.png), [RU mobile](daily-calendar-reminder-evidence-2026-11-09/mobile-ru.png), [EN mobile](daily-calendar-reminder-evidence-2026-11-09/mobile-en.png).

![Working Daily](daily-calendar-reminder-evidence-2026-11-09/working-reminders.png)

## Preservation / recovery / limits

Working DB identity verified **muklanovich_research/5432**, read-only connection. Before/after25 protected table/cache/input groups match exactly, including seven calendar groups, original Daily/SMA/history, Journal/Positions, owner sessions, AI budget records and env hashes. No active jobs, workers, publication/translation lock at cutover; none interrupted. Canonical Twelve Data ledger binding and publication pointer retained. **0 Refresh/provider/AI/upload/Git operations**, no trading/test writes, no public rebuild/publication. Standard read-only API polling is not acquisition.

Previous complete runtime/build **`2Q0FbYwUEvFPC2bJUMGMb`** retained. [Recovery procedure](../backups/daily-calendar-reminder-20261109/RECOVERY.md): verify no jobs, stop only verified current listener, restart previous runtime; never rewind DB/env/sessions/ledger. Candidate and source hashes in the task backup.

Real midnight/release is covered with controlled clocks, not by waiting until the next day. Calendar remains saved source data with existing coverage/timing limitations. No next stage started.
