# Notebook pass 3: RU/EN, pattern, memory warning and accounts — 2026-10-23

Implemented only in the isolated development notebook. Existing design and entry flow are retained; initial focus is again title / pattern / record type. No production API/schema/data, Brain, credentials, acquisition, AI, dependency, commit or push change.

[Prototype](http://127.0.0.1:3130/prototype/notebook?screen=trade&month=2026-10) · [Production proposal for approval](journal-persistence-plan-2026-10-23.md) · [File/preservation ledger](notebook-pass3-evidence-2026-10-23/manifest.json)

## Corrections

- RU/EN previously covered only part of the sample, quietly substituted Russian under EN, omitted missing-state labels in titles and had no language control in the editor. Descriptions, entry/cancellation conditions, custom names, follow-ups/reflections and earlier revisions now share one explicit contract.
- Missing/stale translation shows its state and **Show RU/EN original**. No original is silently returned as a translation. English originals remain originals. English interface language is independent; mixed author content is preserved verbatim.
- Editors state which original is edited and offer RU/EN read previews without replacing source fields. Language changes preserve text, images and account/risk. Source edits invalidate prior translation; no-op saves do not create fake revisions. Prior originals/translations remain in history.
- Demo translations are prewritten fixtures bound to exact source fields/revisions. Arbitrary new text receives no invented translation. No translation service is connected.
- One Pattern combobox offers Flag/BnR/TPF and custom text. Typing “Flag” stays custom; selecting “Flag · standard” explicitly makes it standard. Extra label removed. Pattern revisions preserve account/risk/price/stop/Daily. A browser-found reopening bug after Escape was fixed.
- Each entry selects Prop demo (%) or Personal demo (USD), with optional entered risk. Switching account clears old risk. No base amount, conversion, sizing, balance, broker or statistics. One idea demonstrates both account types. Close share remains tied to one entry’s original volume.
- Added/edited records and meaningful drafts/images keep the warning active after Add. Read-only editor opens and safe language/month changes are clean. Image reading is guarded before closing the editor.
- Internal links and supported same-document Back use one in-page confirmation; cancel retains state. Confirmed leave avoids duplicate native prompting. Reload/close use standard beforeunload. Reset only discards the synthetic in-view demo.

## Browser acceptance

Passed through the UI:
- All prepared idea fields, custom name and reflection switch RU/EN; EN contains no automatic Russian author spans.
- Create a bilingual demo; edit/reopen each author field; preserve long mixed text/numbers/whitespace; mark EN stale while retaining originals. Explicit Show original reveals a labelled original.
- Unknown Russian text has four missing-EN states without fallback. An English/mixed original has missing-RU state and explicit original access; original language survives reopen.
- Custom pattern create/edit/reopen, typed Flag staying custom, explicit standard choice, Escape closing only choices, reopening choices by click.
- Prop0.5% and personal75USD entries under one idea. Account switch clears risk; draft account/risk/custom pattern survive language/reopen. Close40% leaves60% only on entry2. Commentary edits preserve execution.
- Safe month/language switches preserve entry IDs without warning. Draft-only Back produces one confirmation; Stay retains draft. Leave after Add produces one confirmation; Stay retains record; accepted leave reaches Feed without a second prompt. Unchanged edit + language does not mark data dirty.
- At390×844, page width/scroll width both390; dialog client/scroll widths both354. Account/risk survives mobile language change. Clean untouched reload has no new error logs.
- Synthetic browser state was archived as QA evidence, then reset; no real records were imported.

## Native warning boundary

The code requests the browser warning with preventDefault/returnValue only while memory data is at risk. Generic wording belongs to the browser. User interaction is required; OS termination, especially mobile app-manager closure, may skip the event. Warning is not persistence. See [MDN beforeunload](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event).

In the in-app browser, dirty reload attempts returned without discarding the draft, but the automation dialog API did not expose the native prompt. Native Cancel wording/buttons and actual tab-close cancellation are **not visually certified**. Manual check: create draft, reload → Cancel; Add a record, reload → Cancel; close tab → Cancel. Verify the same data remains. Internal leave/Back and cancellation were fully checked. History guarding uses the Navigation API where available; older unsupported hosts need manual same-document Back acceptance.

The earlier native image-picker Cancel/Finder-drag boundary remains; this pass does not re-certify those OS actions.

## Verification and preservation

32 offline contracts cover source/translation revisions, protected number/term fixtures, standard/custom distinction, risk units, per-entry close isolation, initial parameters, dates/DST, Daily/media ownership and warning cancellation/cleanup/no-double-confirm. Scoped ESLint, repository TypeScript and diff checks pass; no historical full gate/build/CI claim.

Before-images/hashes are retained. Production source outside notebook and captured Brain files remain unchanged; Git HEAD/indexes are preserved. No SQL was issued. Existing working news activity is not a whole-database unchanged assertion. Existing sandboxed3130 preview remains; working3000 and both PostgreSQL instances are untouched.

## Files / rollback

Four existing prototype files changed: MonthlyJournal.tsx, MonthlyJournal.module.css, journal-model.ts and journal-model.test.mjs. Five local modules isolate content, pattern and loss guarding: AuthorContent.tsx, PatternPicker.tsx, memory-guard.ts, useMemoryGuard.ts, MemoryLeaveDialog.tsx. Existing CSS prefix and production design files remain unchanged.

Documentation: this review, approval-only persistence proposal, checkpoint and evidence directory. The manifest lists every project file and purpose.

Before restoring, compare current content with the recorded after-hash to protect newer work. Restore only four before-images; new modules may remain unused as history. Sync only the owned review copy if needed. Keep evidence and existing work/data. No Git reset/clean, Brain operation or database rollback is needed.
