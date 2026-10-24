# Journal persistence: minimal production proposal — 2026-10-23

**For approval, not implemented.** Goal: create an idea with account-specific entries and images, receive server confirmation, reload, then continue without losing data. Keep the present input flow and design. No broker, balance engine, statistics, automatic translation or new provider runtime.

## One canonical idea, using the existing Positions store

Recommend extending the existing PostgreSQL/Positions aggregate. A journal idea becomes one **position_dashboards** row with an explicit new content kind and a validated journal-idea-v1 JSON contract. Monthly posts reference its ID; continuing into another month never copies entries.

This follows the existing JSON content + immutable revisions + versioned commands architecture. Typed entries/events initially live inside their idea aggregate, with stable UUIDs and strict cross-reference validation. Images remain outside JSON. This keeps the first save stage small; independent execution/statistics tables are not required for reload safety. The trade-off is that nested IDs are validated by the command service rather than SQL foreign keys. Accounts are archived, not hard-deleted. Later analytical projections can reuse the same IDs after requirements are agreed; no second canonical copy is proposed now.

```mermaid
flowchart TD
  M["Monthly post: instrument + Warsaw month"] --> L["Post–idea membership / display order"]
  L --> I["Canonical idea in Positions"]
  I --> A["Original text + author revision IDs + RU/EN versions"]
  I --> E["Entries with stable IDs"]
  C["Accounts: prop / personal"] --> E
  E --> R["Planned risk: percent OR USD"]
  E --> X["Executions: entry / partial close / full close"]
  I --> F["Follow-ups and reflections"]
  F --> E
  F --> X
  E --> D["Retained or explicitly missing Daily snapshot"]
  B["Existing attachment bytes"] --> T["Links to exact idea / entry / follow-up"]
  T --> I
  T --> E
  T --> F
```

Risk, volume and close share stay separate. Close percentages always reference the original volume of one entry. Unknown quantity, percent basis or Daily history stays unknown; no USD conversion or invented historical context.

## What is stored

| Record | Required content |
|---|---|
| Monthly post | Owner, canonical instrument, Warsaw month, visibility, idea memberships and per-month order. |
| Idea | Original thought/title/conditions/cancellation, dates, optional level, canonical IDs, original language/revision, continuation memberships. |
| Entry | Idea/account ID, exact UTC occurrence and recording timestamps, standard code or custom pattern, initial parameters, planned risk value/unit/basis (unknown allowed). Several accounts can enter the same idea. |
| Execution / follow-up | Stable event and entry IDs; occurred/recorded times; structured close/stop/target changes separately from commentary. Text corrections create revisions without changing execution facts. |
| Images | Existing binary store, MIME/hash, exact target links. No base64 screenshot storage in localStorage or the content JSON. |
| Daily | Entry-scoped link to retained context, its source/knowledge/capture times and frozen fields, or an explicit missing state. Saving never starts acquisition or a model call. |
| RU/EN | Verbatim originals with stable author revision IDs; separate language versions referencing that exact revision. Editing a different entry must not stale an unchanged idea translation. Old originals/versions remain recoverable in immutable revisions. |

## Actual database/API work

**New small relational structures:** monthly posts; post–idea memberships; owner accounts; attachment target links. Extend the existing dashboard row with a content-kind discriminator. Extend context snapshots with an optional entry UUID. Authored content, entries, executions, follow-ups and translation metadata belong to the versioned idea JSON contract in the first slice.

Reuse Positions owner session/origin protection/write switch, PostgreSQL transactions, optimistic versions, idempotency keys, immutable position_revisions, position_commands, attachment bytes/hashes and retained context. Each authored record has its own stable source revision ID inside the aggregate, independent of the aggregate command version.

The current API cannot simply receive new fields:
- lib/positions/contracts.ts accepts a legacy dashboard shape and trims text.
- database/migrations/035_positions_dashboards.sql has dashboard-scoped follow-ups/images and no monthly/account model.
- lib/positions/repository.server.ts creates current context on legacy dashboard creation. That side effect must not be reused blindly for entry-time Daily.

Add typed POST/PATCH/GET /api/journal/ideas commands/reads, monthly-membership commands and owner account reads, backed by the same canonical rows and transaction/revision machinery. Keep legacy API/DTO behavior for legacy rows. Filter journal-kind records out of legacy read routes until visibility is agreed, so an old public route cannot expose account/risk fields.

Prices/risk use validated decimal values; author text retains numerical spelling/precision. Commands send small deltas, validate entity/account ownership and revision links, then update one idea atomically. Use a journal-specific bounded JSON limit of 256KiB accommodating the existing 10,000-character Cyrillic fields; the legacy64KiB default is insufficient for four maximal fields. Keep image uploads separately bounded; preserve legacy SVG/draw.io support and add the journal PNG/JPEG/WebP path without reclassifying old files.

## Minimum implementation and acceptance, after approval

1. **Safe foundation:** agree access/public fields and this contract; retain a working DB backup and data fingerprints. Test only on the separate test PostgreSQL instance. Use a reviewed additive migration; do not activate the unresolved historical migration baseline implicitly. Existing rows default to legacy kind; no automatic import/publication of Positions or Brain.
2. **One complete slice:** create/read/edit an EURUSD monthly post/idea, an account-specific entry, exact-target images, retained/missing Daily and author versions. A second account entry, follow-up and close use the same aggregate/IDs. Shared commands reject stale versions and deduplicate a repeated request after timeout.
3. **Reload acceptance:** compare exact RU/EN text, timestamps, original parameters, image bytes/ownership and revisions after reload and process restart. Test failed/partial uploads, uncertain commit/retry and two-tab conflicts. Show server-confirmed save status only after text and required image links are confirmed; otherwise retain the warning and memory draft.

Roll back by disabling new writes/routes and returning to old application code while retaining new rows/columns/tables and backups. Do not drop data or reverse-migrate journal records. Old Positions/history must pass comparison checks before and after the approved deployment.

## Owner questions / decisions

1. For exact executions: do you record FX volume in lots, instrument units, or both? Can one entry have several partial fills? The first slice can retain unknown quantity and explicit relative closes.
2. What is the reference for prop risk percentage: initial account size, current equity, balance, or a manually chosen limit? No account amount is needed now; conversion stays absent until a basis is known.
3. Which account/risk fields may be public: type, account label, percent/USD risk? Owner-only storage/read is sufficient for initial acceptance. Public views need an explicit field policy; this does not impose a compulsory draft–publish workflow.
