# Daily and economic calendar — current read-only inspection

9 November 2026. Inspected working localhost GET `/api/calendar`, GET `/api/calendar/refresh`, read-only operational DB and relevant source matching active `backups/public-domain-verification-20261109/runtime`. No Refresh, ingestion, AI, upload or application changes.

## Saved calendar works

- Last successful source check9November14:33:55UTC /15:33:55Warsaw. Current8–15November and next15–22November provider weeks are saved. Calendar health succeeded, no source/results error; hourly cooldown expired. Anonymous status `enabled:false` reflects missing owner authorization and does not prove owner refresh disabled.
- Calendar API returned669 saved events in its ±35day read window, no unread cursor. Coverage partial denotes weekly export/timing/reference-period/results completeness limits, not a failed latest check.
-10November13:30UTC /14:30Warsaw: USD **CPI m/m**, High, forecast0.3%, previous0.6%; **Core CPI m/m**, High, forecast0.2%, previous0.3%; actuals null. No USD CPI y/y event for that date was returned in the inspected window; do not claim a complete set of CPI series.
- Official BLS schedule independently confirms October2026 CPI release10November08:30 Eastern: https://www.bls.gov/schedule/news_release/cpi.htm .

## What the user sees

- Macro embeds the shared economic calendar. Defaults: current week, Market Moving (Medium+High), all currencies. Only today's date starts expanded; tomorrow must be expanded. Day mode filters tomorrow out. Times rendered Europe/Warsaw; source time estimate label retained.
- Calendar UI polls saved DB data every60seconds (3seconds while refresh running). Polling is not a source acquisition. Owner can use dedicated calendar Refresh; Daily Refresh independently runs the calendar current+next-week collector with existing hourly cooldown. Latest Daily attempt9November14:31:38–14:33:59UTC was partial overall, but calendar stage complete.

## Why there is no upcoming CPI reminder on Daily

1. Old `assessDailyRisk` collects relevant retained red events over72hours (clamped Friday21Warsaw), but `visibleDailyRisk` then filters the Daily presentation to today's Warsaw date. Tomorrow's CPI is hidden even if the retained risk packet includes it.
2. SMA owner mode passes `ownerPanel:true`: headline risk badge/event are hidden. Old risk text, if present and state skip, is inside Details → Previous Daily history, separate from main SMA20 output.
3. Daily's saved legacy display is from2November00:15:43UTC, with EUR/USD risk events empty and horizon ending5November. The9November SMA/calendar refresh did not replace that old legacy risk packet. Reading/reloading Daily calls `readSavedDailySnapshot`; it does not recompute current calendar risk from fresh calendar data.

Thus acquisition is working, but no current upcoming-events/reminder feature exists in the main owner SMA view. Fresh calendar data alone cannot make a tomorrow warning appear there. SMA H4 bias/D1 context remain independent of economic events. No CPI push/email reminder is wired into this inspected Daily flow.

## Implementation follow-up — 9 November19:04Warsaw

The inspection above is retained as historical diagnosis. The approved reminder is now deployed separately from legacy Daily risk: [implementation/working acceptance](daily-calendar-reminder-verification-2026-11-09.md). New build `YcLlH9MJIHeR3Z6NiTNlw`; current shared saved calendar used once per board. Actual working collapsed cards show tomorrow14:30USD CPI/Core on11USD instruments and no reminder on6nonUSD. No new Refresh/acquisition or source-data modification.
