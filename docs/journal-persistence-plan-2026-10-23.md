# Journal persistence — approved contract and implemented first slice

Owner decisions, 2026-10-23. This replaces the earlier approval-only proposal and its open questions. Production source is implemented. **Update2026-10-24: the owner separately approved working067; it is now applied and journal persistence is active**, after a verified fresh backup/restore and private smoke. See [working activation](journal-activation-2026-10-24.md). The original isolated acceptance remains recorded; no broader deployment/refactor is implied. Brain, provider/AI access, schedules, credentials, existing Positions/media and dirty work are protected. No commits/push.

## Accepted model and one source of truth

- Both prop and personal entries use private planned **USD** risk. No lots/units, percent risk, account balances or multi-fill engine. The initial entry is one execution; later closes/stop/target changes are dated events.
- Initial planned risk is the fixed1R base; stop changes never rewrite it. R contributions are explicitly entered by the owner per close relative to that entry’s original1R, including costs as known. No money/R is inferred from prices. Unknown risk or any unknown close contribution means no aggregate realized result. An idea cancelled before entry creates no trade or loss. No winrate/max-RR statistics.
- Default new ideas may be public immediately; owner-only visibility is also supported. Server projections expose R and public author/entry fields. Account type, USD risk and internal financial fields never enter guest DTOs. Free text and image contents remain the author’s responsibility; no automatic redaction.
- Every idea is one `position_dashboards` aggregate with `content.kind = journal-idea-v1`, versioned `position_revisions` and idempotent `position_commands`. It has stable IDs for entries/events, independent author revisions and manual RU/EN versions. Monthly membership references the same idea rather than copying it. Other supported catalog FX pairs and months2000–2100 use the same model.

```mermaid
flowchart TD
  M["Pair + Warsaw month"] --> J["Monthly membership"]
  J --> I["Canonical Positions idea"]
  I --> A["Original + source revisions + manual RU/EN revisions"]
  I --> E["Entries: private prop/personal + USD; public1R"]
  E --> X["Dated closes / stops / targets; optional recorded R"]
  I --> F["Follow-ups / reflections"]
  F --> E
  E --> D["Retained historical Daily or explicit missing"]
  B["Existing attachment byte store"] --> L["Exact idea / entry / follow-up links"]
  L --> I
  L --> E
  L --> F
```

This extends Positions, not a parallel data store. Existing dashboard DTOs cannot represent the new contract, so journal routes have a typed adapter to the same store. Legacy rows/files are neither imported nor republished. Legacy readers/writers, weekly process and file route explicitly exclude the new kind. Two account types are entry enums; a separate account-management table is unnecessary at this stage. Nested entry/event IDs are validated by the command service; they are not independent SQL foreign keys yet. Keep this deliberate trade-off until separate reporting requirements exist.

## Implemented UI and server boundary

`/journal?instrument=eur-usd&month=2026-10` reuses the prototype’s input flow and styles through shared `components/journal` / `lib/journal`; the isolated prototype is a fixture adapter. Existing feed/reading samples remain. The owner can create a month/idea, add entries and follow-ups, edit authored content/patterns, attach several images, enter manual translations and continue into later months. Initial parameters and earlier originals remain recoverable; subsequent execution changes are events. Entry price/account/risk are not silently rewritten through text editing.

- `GET /api/journal?instrument=…&month=…`: owner or allowlisted guest projection, `private, no-store`, `Vary: Cookie`.
- `POST /api/journal`: unique monthly creation, owner session/origin/write-switch required.
- `POST /api/journal/ideas`: create/edit/entry/followup/pattern/translation/continuation commands with optimistic versions and request keys. Multipart command + up to12 PNG/JPEG/WebP images,8MB each/24MB total, commit atomically with all links. Failed/uncertain saves retain the form; retry reuses its ID/key. A409 retains the draft for explicit reconciliation. An uncertain save followed by a refetch cannot silently turn an already present entry/follow-up ID into a no-op edit; the form remains for explicit reconciliation. Unbound multipart parts are rejected before SQL.
- `GET /api/journal/files/[id]`: public only for linked images of a public idea with a public membership, otherwise owner only. Unlinked/legacy/foreign/private files cannot bypass this through legacy routes, downloads or the image optimizer. Guest filenames are generic; raw owner filenames are not returned.

Private aggregates never enter server-rendered HTML/RSC, even for the owner. The owner receives a small loading shell and then fetches the authenticated `private, no-store` API after hydration; guest HTML is server-allowlisted. This avoids relying on development HTML headers: installed Next16.3.4 forcibly replaces them with `no-cache, must-revalidate`. Private read access and the existing write-disable switch are separate.

Successful server confirmation clears that form’s loss warning. Meaningful unsaved drafts/pending uploads remain protected. Safe month/language changes retain drafts. Internal leave uses one confirmation; browser unload uses standard `beforeunload`, with browser-controlled generic text and known OS/mobile limitations. No screenshot localStorage or unannounced persistent drafts.

Daily linking queries only retained `instrument_context_versions` known/published at or before the recorded entry time, including older technical cards. It freezes source/as-of/publication/capture metadata in an immutable entry link. Missing remains missing; no current-context fallback, provider, model or acquisition call.

## Exact additive migration067

[067_journal.sql](../database/migrations/067_journal.sql) is one `BEGIN`/`COMMIT` transaction, deliberately refusing an unexpected pre-existing partial schema. It adds:

1. `journal_months`: owner + canonical instrument + month uniqueness and visibility.
2. `journal_memberships`: month→canonical Positions ID; pair/owner consistency guard.
3. `journal_image_links`: exact target and attachment ownership; existing bytes stay in `position_attachments`.
4. `journal_entry_contexts`: immutable historical/missing Daily per entry.
5. Two explicit lookup indexes; three trigger functions and four triggers. One trigger is on existing `position_revisions`, rejecting updates/deletes **only for journal-kind revisions**. Legacy row behavior is unchanged.

No existing columns/records are rewritten, no table/schema/data is dropped, and no baseline is readjusted. JSON-kind discrimination avoids a column rewrite and lets the protective legacy-reader patch work even before067 is installed.

## Verification, working application and rollback

[Verification/checkpoint](journal-persistence-verification-2026-10-23.md) records actual commands, boundaries, failed-run corrections, fixture schemas, preservation hashes and screenshots. Full Node contracts, targeted real PostgreSQL/HTTP lifecycle/privacy, old Positions regression, TypeScript/ESLint and an isolated production build are the stage checks. The historical complete Python/DB/CI gate is not claimed.

**Working step approved and completed2026-10-24; retained procedure for reference:** verify schema/role compatibility and absence of partial067 objects; take and verify a backup with existing tooling; record original Positions/history/attachment fingerprints. Apply only the reviewed067 file in its transaction using server-side local connection configuration. Do not rerun bootstrap or alter the migration baseline. Compare old rows/fingerprints and do read-only route/access checks. Do not import the synthetic fixture records. The first real entry belongs to the owner’s normal workflow.

If067 fails, its transaction rolls back. To stop a deployed journal, disable writes through the existing `POSITIONS_WRITES_ENABLED=0` switch and remove/disable journal entry points while retaining its tables/rows/bytes and backups. This switch also pauses legacy Positions writes. **Retain the journal-kind exclusion and file guards when rolling application code back. An unpatched older Positions reader must never run against a DB containing journal records**, because it lacks the privacy projection. Do not reverse-migrate/drop new data, restore old snapshots over new records, or use Git reset/clean. Before restoring any source before-image, compare its current after-hash so later work is preserved.
