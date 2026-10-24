# Notebook UX / functional review — 2026-10-23

Scope: owner-authorized corrections inside the existing isolated prototype. This is not production implementation or production acceptance.

[Open the updated journal](http://127.0.0.1:3130/prototype/notebook?screen=trade&month=2026-10) · [Changed files / preservation manifest](notebook-ux-evidence-2026-10-23/manifest.json) · [Checks](notebook-ux-evidence-2026-10-23/checks.json)

The pair/month organization is retained. EURUSD is a fixture, not a future product restriction: each instrument should own monthly posts keyed by canonical instrument ID and **Europe/Warsaw calendar month**. Ideas and entries keep canonical identity across post memberships. There is no new production schema, instrument selector or persistence in this pass.

## Findings and corrections

| Finding / reproduction | Correction | Verification and limit |
|---|---|---|
| New idea → choose file → cancel: the enclosing dialog handled every bubbling cancel event and unmounted the form. | The editor only handles cancel whose target is the dialog itself. A file-input cancel is ignored by the parent. Draft fields/images also survive explicit editor Cancel/Escape and reopening, in memory. | Two offline regression contracts exercise the actual handler and its UI wiring. Browser chooser selection/reselection, multi-file input, editor Escape/Cancel and restored text/images pass. **Native macOS picker Escape and native Cancel acceptance remain pending**; see below. |
| Parent editor / image viewer cancellation could share event handling and keyboard focus could leave the editor at its boundary. | Viewer cancel stops propagation and returns focus to its opener; the editor cycles Tab/Shift+Tab at its first/last focusable controls. | Nested viewer Escape leaves the editor open, then editor Escape restores its own opener. At 360px, reverse wrap selects Save, forward wrap selects Close. |
| Local datetime was treated as UTC; month membership used UTC slicing. | Warsaw wall time is converted to an exact ISO UTC instant via Intl round-trip; display uses Warsaw plus explicit offset. Invalid local dates/DST gaps are rejected. Repeated hours require CEST/CET selection. | Browser: 23 Oct00:14 Warsaw stores 22 Oct22:14Z; midnight/month rejection; editing round-trip. DST25 Oct02:30 +02 →00:30Z, +01 →01:30Z. Offline winter/summer, March gap and November boundary contracts pass. |
| During this review, blur of an unchanged time cleared a chosen DST offset before first submit. | Offset is reset only when the wall-time value actually changes. | Browser repeated-hour creation succeeds on the first submit; editing retains +02 and can explicitly change to +01. |
| First stop was readonly and forcibly equal to idea cancellation; missing cancellation blocked entry. | Cancellation is an optional initial prefill. The entry stop is editable and independent, including an idea without numeric cancellation. Later moves remain separate events. | Browser cancellation1.075 / first stop1.074, later second stop1.076 →1.080; cancellation and original stops retained. TPF entry without cancellation level passes. Model regression covers independence. |
| Canonical pattern had no separate personal wording. | Optional entry label alongside the unchanged Flag/BnR/TPF enum. | Russian labels retained separately for first Flag and repeated BnR; TPF also exercised. |
| Hard-coded cream/green/Georgia styling and repeated heading/column offsets differed from the product. | Journal reuses existing PageHeader and Positions form styles, shared background/foreground/surface/line/muted/Geist tokens and 80rem shell. One pair of grid variables aligns heading and story column. Metadata is brought towards the existing Positions11–14px scale. | Desktop1365: heading/story left edges both281.59375px, page width1365. Mobile390/360 has equal viewport/scroll widths; editor fits both sizes. Long Russian copy and open Daily/forms tested. Feed/Reading remain their existing study. |
| Screenshots exposed technical filenames and cropped differing proportions. | Reading/editor use accessible numbered screenshot labels, contained previews and an enlarged viewer. Filenames remain metadata only. | Browser three local PNGs (960×320,320×960,480×480), same-file reselection, removal, preview and portrait viewer. No file names shown as journal captions. Stable frame dimensions avoid image-load reflow; expanding details intentionally changes height. |
| “100% remaining” implied a known position size. | No-close entries say “No close recorded”. After explicit relative closes: “Open share:60% of original entry”, with its basis and actual-volume absence stated. | Browser40% close applies only to entry2, entry1 unchanged;61% extra close rejected without losing text. No lots/units/risk/P&L interpretation is introduced. |
| October idea03 appeared as03 even when second in November. | Visible ordinal is calculated from the current month's ordered view. Stable IDs remain internal. Continued ideas show “Continued from October2026”. | Browser October03 → November02 → return, same idea ID and both entry IDs; no copied entries. |
| Daily panel mixed fixture jargon, UTC and unclear missing states. | Compact Signal at entry / Explanation available then / Snapshot time in Warsaw, with a short Demo badge. | Browser no-signal and missing-explanation panels; model fixtures also cover historical-unavailable and retained snapshot immutability. No live Daily or fabricated real market reasoning. |
| No idea revision editing or author-content language view. | In-memory idea revisions retain prior text/images. RU original / EN switches author content separately from English controls. One clearly marked demo EN translation; missing/stale EN shows original with status. | Russian title, reasoning, conditions, cancellation, entry label and follow-ups exercised. Edit retains original revision and entry IDs. Demo EN, missing EN and stale EN after source edit verified in browser and fixtures. |

## What was actually checked

- **Browser:** create/edit Russian idea; more than1,000 characters with paragraph breaks; exact Warsaw timestamps; required fields and zero-price rejection; invalid targets; first/repeated entry; partial close; stop event; over-close retaining input; cancellation with zero entries; month continuation/return; preserved IDs; RU/EN states; screenshot chooser/reselection/multiple images, removal, nested viewer; keyboard focus and editor Escape/Cancel; desktop1365×900, mobile390×844 and360×780; no horizontal overflow; empty feed search and existing reader smoke.
- **Offline fixtures:**22 passing model/handler contracts. Scoped ESLint, repository TypeScript without incremental writes, and git diff whitespace checks pass. These do not equal the historical full project gate, production build or CI.
- Clean journal reload produced no new browser error logs. Earlier hot-reload logs are not presented as a clean-page failure.
- Local HTTP: prototype200; Positions, Positions API and Daily403. Initial shell GET was denied by the agent sandbox; the same four local read-only GETs passed after narrow execution approval.
- The review still runs on the existing isolated copied-source preview3130/listener7716. Its launcher/profile were not altered. Working3000/listener71811 and both existing PostgreSQL listeners remain; no runtime/schedule/credential change or SQL was issued by this task.
- Production source outside the notebook, Brain files and Git HEAD/index preservation are recorded in the manifest. No whole-database unchanged claim is made: the pre-existing working news loop remains outside this fixture review.

## Native picker boundary and short manual acceptance

The browser tool intercepts file choosers and permits setFiles with one or more files. It cannot cancel them; an empty setFiles request is refused. The native Codex app surface is unavailable to computer use. Pressing Escape in this intercepted environment reaches the web editor, so it is **not proof of native picker dismissal**. The fixed bubbling-cancel cause is covered offline, not falsely certified as a native OS pass.

1. Open New idea, type Russian text, attach one screenshot.
2. Open Choose images, press Escape: the **same editor must stay open**, with text and screenshot unchanged.
3. Reopen picker, click its system Cancel: expect the same result.
4. Reopen and choose the same file, then multiple files. Check previews; close/reopen the editor and check its in-view draft.

Native Finder drag was not re-certified in this pass. Fully empty monthly journal rendering is not reachable through the two seeded-month controls; empty forms, no-entry/no-image/missing-translation/Daily states and feed search are checked. No empty-month production acceptance is claimed.

## Minimal future RU → EN contract (proposal)

- Keep the exact original as an immutable author revision, including original language and authored/recorded times. Editing creates a new revision; historical text is not overwritten.
- Store English separately: entity ID, source revision ID, translated fields, translation revision, method, created time and review status. The prototype only demonstrates a subset of this contract.
- On original edit, prior English becomes stale. Show the current original until an English version for that exact revision is accepted; never silently show old English as current.
- Translation must preserve tickers, pattern enums, direction, all numbers/levels and their precision, negation, uncertainty and meaning. It must not add a trading rationale, confidence or market assertion. Compare protected tokens/structured fields and have the author review nuance.
- Content language and interface locale are independent. The existing global LanguageProvider is not repurposed to translate authored trading text.
- Start with explicit translation/review per revision. Any future AI provider, cost or automated trigger requires separate authorization. None is connected now.

## Open decisions / useful next improvements

1. Complete the native picker acceptance above.
2. Review the updated prototype before a narrow persisted per-instrument monthly slice; agree schema/access/media and month-continuation presentation first.
3. Agree actual execution volume units before introducing quantity-based calculations or statistics.

No new editor, pair catalog UI, translation automation or production refactor starts automatically.

## Files and rollback

Seven existing prototype files changed: MonthlyJournal.tsx (forms, Warsaw/editor behavior, content view), MonthlyJournal.module.css (scoped product-aligned grid/controls), JournalImages.tsx (numbered previews/viewer), journal-model.ts (timestamps, independent stop, label/revisions/translation fixtures), journal-model.test.mjs (22 contracts), NotebookPrototype.tsx and NotebookPrototype.module.css (journal-only product tokens/shell). PageHeader, Positions styles and global styles are reused unchanged.

Documentation changes: this review, current project-overview checkpoint, a supersession notice in the previous dated prototype report, and the evidence directory. The manifest lists every project file and purpose.

Exact before-images are retained in the evidence directory; the full private preservation baseline remains at /tmp/research-journal-ux-2026-10-23/baseline.json. To roll back later, first compare against manifest after-hashes to avoid overwriting newer work, then restore only these seven before-images and the relevant checkpoint text. Sync only those files into the owned preview copy or relaunch the same isolated preview after stopping its verified owned wrapper. Retain the review/evidence as history. No Git reset/clean, data restoration, Brain change or database rollback is needed.
