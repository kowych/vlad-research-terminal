# Monthly journal prototype — 2026-10-22

> Historical first iteration. The [2026-10-23 UX review](notebook-ux-review-2026-10-23.md) supersedes the first-stop equality, UTC input/month boundaries, visible global idea numbering and isolated green/cream styling described below. Current native picker Cancel acceptance remains pending.

Owner-approved scope: extend the existing isolated notebook and its documentation only. Production routes, APIs, schema, records, Positions, attachments, provider runtime and Brain are unchanged. The earlier mandatory draft→publish proposal is superseded. Journal-first is the current priority; no news, forecasts, model reviews or Brain connector work.

## Open and try

[Interactive monthly journal](http://127.0.0.1:3130/prototype/notebook?screen=trade&month=2026-10). A foreground review preview is intentionally retained for the owner; it is not a scheduler or collector. If stopped, start from any local Terminal:

```sh
node /Users/vladmuklanovich/Desktop/vlad-research-terminal/app/prototype/notebook/preview.mjs --port 3130
```

The launcher refuses an occupied port, uses a new source copy, and does not load/copy/inherit application env or private state. It starts only a loopback Next preview, with no database and disabled acquisition/owner writes/AI. OS isolation permits only3130, denying both DB ports, working3000, Brain and private state. Application pages/APIs return403 in this preview; only the notebook/static assets are available. Fonts are local test fixtures. Ctrl+C in the launching Terminal stops only this review preview. The retained current wrapper/listener PIDs and copy path are in the evidence. No service or schedule was installed.

**Demo boundaries:** fictional EURUSD records and schematic charts; no real Daily integration or provider data. State and selected images live only in React memory in this journal view. Reloading/leaving/resetting clears them; monthly buttons retain canonical state. No localStorage, SQL, upload or production-save request. The route keeps its existing development-only404 guard outside development. Existing Feed/Reading samples and visual shell remain; the former non-saving trade screen is extended into the journal. Before-source copies are retained for rollback.

Eight scenarios:

1. Open `EURUSD · October 2026` (default notebook screen).
2. **New idea**: thought, direction, entry/cancellation conditions; cancellation price can be absent while observing. Idea time is explicit UTC.
3. Choose several PNG/JPEG/WebP files, drop files or paste an image into the focused area. Preview/remove before adding.12 images/record and8MB/file in this demo. **Add demo chart** needs no local files; **Try demo drop** sends a synthetic File drop through the same handler.
4. **Record first entry**: Flag/BnR/TPF, time, price, first stop matching the recorded idea cancellation level, multiple targets, optional screenshots and frozen Daily fixture. If the idea has no numerical level, record it as an idea follow-up first; the original absent level remains in history.
5. **Add follow-up**: dated text/images, attach to the idea or a specific entry, move stop, revise targets, record partial/full closes. Percentages explicitly refer to original entry size. The original entry/targets/stop are retained; current values derive from events.
6. **Record another entry** under the same idea. Its stop is manual and blank initially; no repeat-entry stop rule is inferred. Pattern and Daily evidence belong to that entry.
7. The second seeded idea is cancelled before entry. Or create an idea and choose **Cancel before entry** in its follow-up. This creates zero entries/executions and no win/loss classification.
8. **Continue in November** and return via **Original · October2026**. One idea and the same entry IDs appear through month references, without copying. Statistics are not implemented.

Daily fixture controls distinguish signal+explanation, no signal, missing explanation and unavailable snapshot. Existing entries hold copied evidence and do not change when the selector changes. A selected fixture newer than an entry time is explicitly unavailable for that retrospective entry; current Daily is never substituted. These are synthetic contract demonstrations, not live or historical-provider acceptance. Daily's actual explanation logic was not modified. NZD/USD remains unconfirmed.

## Verified scope

[Machine-readable manifest and every changed file](journal-prototype-evidence-2026-10-22/manifest.json).14 model contracts, scoped ESLint, complete TypeScript check and diff checks pass. Browser checks exercised1365×900,390×844 and360×780: create idea, real multiple-file chooser, remove before save, image clipboard paste, first Flag entry, image follow-ups, stop/target events, partial/final closes, rejected over-close with draft retained, repeated BnR, identical IDs across months, retrospective TPF with missing Daily, cancellation, modal keyboard/focus and no horizontal overflow. A clean reload reports no new browser console errors. Development HMR exposed a date-preview update issue; input/blur synchronization was fixed and rechecked.

File-drop handling/decoding was checked through the explicit demo File-drop event. A native drag gesture from the browser test driver did not establish a successful drop; macOS Finder→browser dragging remains a manual acceptance limit. File chooser and image clipboard were verified in the actual browser. No claim of persistence/recovery after leaving the demo, live Daily accuracy, trading performance, production access policy or full device/browser coverage.

[Desktop](journal-prototype-evidence-2026-10-22/desktop-overview.jpg) · [Mobile](journal-prototype-evidence-2026-10-22/mobile-overview.jpg) · [Entry/Daily](journal-prototype-evidence-2026-10-22/mobile-daily.jpg).

## Existing Positions versus required production model

| Concern | Verified existing implementation | Production gap / proposed minimum |
|---|---|---|
| Monthly post / idea | `position_dashboards` is one record per dashboard with one `content` JSON and waiting/active/completed status (`035`, later instrument-label migration038). | Canonical monthly post by instrument+month, canonical idea, and a month↔idea reference. Origin/history stay with the idea. No year/quarter/week screen hierarchy. |
| Several entries / patterns | `DashboardContent` has one optional entry price/direction and no pattern or entry entity (`lib/positions/contracts.ts`). | Entry IDs under an idea; enum Flag/BnR/TPF; occurred/recorded times, original price/stop/targets. A dashboard alone cannot represent this faithfully. |
| Execution history | `position_revisions` preserves edited dashboard JSON; `updateDashboard` supports edit/capture/follow-up. | Typed dated stop/target/execution events and partial closes associated with one entry. Retain originals and later corrections, without inventing winrate/RR rules. |
| Follow-ups | `position_follow_ups`: dashboard_id,title,note,created_at. No entry link or separate occurred time. | Idea/entry-scoped events with explicit occurrence/recording provenance and chronological reading. |
| Images | `position_attachments` references only dashboard_id. `attachFile` accepts one binary per request with version check and8MB bound; formats PNG/JPEG/SVG/drawio/XML, **not WebP**. | Batch selection/paste/drop UX, validation, media tied to the exact idea/entry/follow-up, safe publication access. Existing attachments do not prove these relationships or get imported automatically. |
| Daily | `position_context_snapshots` is dashboard-scoped; creation for recognized instruments captures `currentInstrumentContext`/`resolveTrackerContext`. It can pin a retained version, but has no entry timestamp binding (`repository.server.ts:31,45`, `context-contract.ts`). | Immutable entry-scoped available-at context or explicit missing marker. For retrospective entry, never use a later/current version. Freeze the currently available explanation as-is; no Daily redesign or new acquisition. |
| Access / preservation | Existing owner sessions, origin checks, idempotent commands, version conflicts, shared PG and retained context can be reused. `app/positions/page.tsx` lists records without an owner read gate; owner controls writes. | New publication/read policy cannot be inferred from existing write authentication. New journal records may be immediately public; no compulsory draft stage. Existing Positions/media/Brain are never automatically republished. |

Proposed entity groups, **not an implemented schema**: monthly posts; ideas plus post memberships; entries; dated idea/entry events and executions; entry Daily snapshots; media plus exact entity links. Keep these in the existing PostgreSQL/application, reuse auth/transaction/catalog/context conventions. Preserve legacy Positions unchanged; no duplicate trade store, blanket JSON conversion or mass import. The old assessment's “thin form over Positions” is insufficient for the newly agreed relationships. New APIs and a small additive migration need their own review after prototype approval.

The prototype deliberately uses whole canonical idea history in each month view. Production can show the month's additions plus an expandable original/history; entries must still be counted by unique entry/execution identity and occurrence date, never by number of monthly appearances. The demo refuses inserting an earlier attempt ahead of an existing original; this is a conservative demo guard, not an agreed policy for production corrections.

## Minimum production slice and decisions

After approval, implement **one EURUSD monthly journal end to end**: owner adds an idea/images, records entries/events with pinned/missing Daily, reopens the same records, and reads an explicitly public/private monthly post. Reuse existing shared infrastructure; introduce only the necessary normalized identities/relations and publication boundary. Keep old Positions/tools/data reachable and unchanged. No compulsory draft workflow, performance metrics, new provider/model work or Brain search.

Concrete decisions before production writes:

1. Approve this monthly reading/modal editing direction. Recommend next month's view show its own additions plus expandable original history; choose whether to retain the demo's entire timeline by default.
2. Approve the additive journal entities/write API and explicit visibility for new records/media (immediate public is allowed); no automatic old Positions/media import. Review the exact schema and rollback before applying it.
3. Confirm execution input units: original-size percentages as demonstrated versus explicit quantity/unit. Preserve unknown size/fees as unknown, not zero. Metrics/formulas and repeat-entry stop policy remain deferred.
4. Recommend UTC storage with Europe/Warsaw input/display in production (demo is explicitly UTC). Capture all relevant already-retained Daily signal/explanation fields with their version/availability, show missing states, and make journal saving possible with an explicit missing snapshot. Do not run the whole collection/model flow or improve the explanation engine here.

No technical blocker prevents prototype review. Directly wiring the current dashboard API to this model would lose entry/media/context relationships; that is a production modeling task requiring approval, not a reason to restart the foundation work.

## Accepted technical closure / bounded backlog

The owner accepted provider extraction, bounded offline worker, separate test instance/entrypoint guards and isolated HTTP. Prior mandatory checks were already complete and were not repeated here. The existing key remains; live Twelve Data is unverified and unauthorized, with unknown actual budget and known uncontrolled old copies. None blocks journal/prototype work.

Process check: former test launcher PIDs4824/5024/5713/6012 are absent; their3117 previews are stopped. PID71811 still runs Next from the operational Research folder on3000. Previous news/context changes occurred there while its existing automatic loop was enabled; the isolated fixture and current review processes disable it. Individual historical writes cannot all be attributed from retained snapshots. No working process, schedule or setting was changed. Current review3130 is intentionally retained for the requested UI review; model/check processes have ended. No SQL was executed in this task.

| Deferred work | Risk / why it may become necessary | Trigger / boundary |
|---|---|---|
| Bounded live TD acceptance | Provider/cost/error behavior is only offline-verified; old copied key activity remains uncontrolled. | Only fresh allowance plus explicit one-credit permission. No rotation requirement, coordinator or general refresh. |
| Journal migration/access design | Wrong entity links, silent history edits or unintended legacy publication would lose provenance/privacy. | Narrow production journal implementation after approval; reviewed additive SQL/backup/rollback. No migration baseline now. |
| Retained Daily capture/read cost | Current Position creation resolves the full context; historical availability must be checked per entry, and absence must not fabricate evidence. | Implement entry snapshot boundary in the approved journal slice; do not refactor Daily explanations/models. |
| Migration ledger/baseline | Schema drift matters on future deployment/upgrade; baseline itself can be risky. | Separate reviewed work before broader environment migration, not automatic journal prerequisite. |
| Worker packaging / CI / fresh environment | Runtime source/TypeScript/assets and clean-host bootstrap are not fully portable/CI-verified. | Real deployment/release requirement; preserve current tested local runtime. No new processes or dependencies now. |
| Test artifacts/restore retention | Old schemas/reports/volumes can consume disk; absence of a reference is not deletion proof. | Separate retention/usage decision. Preserve all current history, sources, backups and WIP. |

Brain remains separate Obsidian knowledge. A future opt-in, attributed/versioned lookup is deferred and not implemented. Rollback this prototype only against recorded before/after hashes and preserved original source copies; do not reset the dirty worktree or delete new evidence/data. Stop only this review wrapper if needed. No commit/push, production migration/write, secret change, source deletion or Brain edit.
