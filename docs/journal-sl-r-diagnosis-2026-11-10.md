# USD/CHF SL missing from recorded R — 10 November 2026

Read-only operational DB investigation; no trading writes, application changes, publication, providers or AI. Relevant model/results/owner overview/form sources match active `backups/daily-calendar-reminder-20261109/runtime`.

## Confirmed records

- USD/CHF idea `9ad268fd-b3c0-41fd-ae72-32cc6445e59d`, entry `18b0a1c2-5842-4afb-8efd-250f10960dd8`, LONG, entry0.82127, initialStop0.81723. Close event `75e59ae5-b8bd-4a4f-922e-e400400beb91`,10November12:22UTC /13:22Warsaw,100%, price0.81743, reason `stop-loss`, **resultR:null**, no close corrections.
- EUR/USD idea `24f1ae72-66b7-49a3-bc0e-82a87caff64e`, close event `a489c3e5-f4b4-46fa-9001-c7399fa52931`,10November12:17UTC /13:17Warsaw,100%, reason `manual`, **resultR:-0.25**.
- Both observations remain uncompleted (`observation:null`); closing an entry is independent from ending an observation. This does not prevent monthly recorded close R from being counted.

## Cause

Existing agreed accounting is explicit manual close-event R contributions. Form reason SL/TP does not populate optional R. Blank saves null; model preserves null; idea result remains unknown and monthly SQL counts it as missing rather than zero. EUR/USD is counted because its R is explicitly recorded. The aggregate is behaving as implemented; the user's expected SL shortcut is absent from the form.

SL does not establish exact realized -1R for moved stops, partial exits, fees or fill differences. Here the recorded fill differs from initial stop, so neither prices nor reason alone establish exact -1R. User has now identified this trade's intended journal result as -1R; a builder can record that explicitly through the existing versioned correction path, preserving original null and dates.

## Narrow builder scope

Add an editable suggested -1R when the owner explicitly selects SL for a whole original entry with no preceding closes or stop moves. Save confirms the suggested manual amount; do not infer it inside readers/SQL or backfill historical SL globally. Partial/moved-stop cases remain manual, and existing manual input including0 must not be overwritten on reason changes. A visible value must match the submitted command; explicit clearing retains unknown semantics. Retain expectedRR as separate field.

Correct only the identified USD/CHF event to the user's -1R through existing versioned command with current-version conflict guard. Preserve event identity, execution price/percent/reason/date, initial risk, history, attachments and EUR/USD -0.25. These two close contributions sum to -1.25R; verify actual month total with any other saved contributions rather than assuming they are the only records. Preserve original-month event membership and ordinary safe publication behavior. Minimal profile/integration checks, apply approved runtime slice; no fixture writes to5432 or incidental AI/provider/Refresh work.

## Implementation follow-up — 10November13:41Warsaw

The diagnosis above is historical. Latest owner-approved behavior deployed: full original-entry SL suggests editable−1, including moved stops where the owner replaces it manually; no price inference or automatic historical assignment. Identified USD/CHF close corrected7→8/null retained; EUR/USD−0.25 untouched. [Acceptance/report](journal-sl-r-verification-2026-11-10.md).
