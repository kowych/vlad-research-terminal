# Existing notebook: product assessment — 2026-10-22

Assessment only, from current source. No UI edit, new prototype, publication or migration. Reuse the existing notebook visual direction and Positions backend. This is not new browser/mobile usability or performance acceptance.

| Priority | Already implemented | Missing for real use |
|---|---|---|
| Own-post feed | `app/prototype/notebook/NotebookPrototype.tsx`: three fictional samples, search/category filter, links, responsive CSS. | Persistent owner posts and publication lifecycle; current production `lib/content.ts` has empty `researchPosts`/`dailyNotes` arrays. |
| Post reading | Same prototype: long-form layout, section navigation, chart illustration, thought→trade link carrying a sample ID. | Real stored body/images, stable URLs, safe rendering, draft/private access. Production `app/research/[slug]/page.tsx` renders only thesis/catalysts/invalidation from the empty array. |
| Trade entry | Prototype: instrument/direction/status, reason, optional risk/entry/invalidation, local8MB image preview, completed reflection/result, sample thought link. | Saving/reopening, failed-save recovery, real image upload and validated post relation. Prototype submit changes local preview state only; reload clears it. |
| Thought→trade→reflection | Existing Positions stores dashboards, immutable revisions, context captures, follow-ups, image bytes, idempotent commands and conflict checks; structured review/result already exist. | No persistent post ID/revision relationship. Prototype free-text reflection differs from existing structured review; reuse a follow-up/notes for prose. |

The prototype is development-only (`page.tsx` returns404 outside development), uses no saved Positions and performs no publication/database request. Its design can guide the actual screens without rebuilding them from zero.

Existing production write path: `components/PositionEditor.tsx` → `/api/positions` / `[slug]` → `lib/positions/repository.server.ts`; contracts already accept waiting/active/completed, direction, reason/thesis, optional risk/price, attachments and reflection. Owner access/sessions/same-origin protection can be reused for authoring. Preserve existing records/revisions instead of creating a second trade store. `content/research/from-research-to-a-trade-plan.md` is an existing draft, not a published post; no runtime Markdown importer was found in current app/scripts.

Minimum complete implementation, **proposed for separate approval**:

1. One small post persistence/repository module in the existing PostgreSQL, with stable ID/slug, title/body, draft/published state and dates; retain the version/snapshot linked to a trade. No second CMS, identity system or database. Preserve the Markdown draft; import only deliberately.
2. A simple owner editor: title, body, optional chart; save draft→reopen→preview→publish. Safe rendering and image validation, clear save errors. Wire the existing feed/reading design to this same source, with draft privacy enforced server-side.
3. Connect a simplified notebook trade form to existing Positions create/update/attachment APIs; use the existing waiting/active/completed meanings. Chart and reason first, optional fields collapsed. Keep revisions/idempotency/conflict handling and expose retry after a failed upload without creating duplicate trades.
4. Add one optional validated post link retaining the original post version/snapshot; show reciprocal links and reuse the existing follow-up/reflection record. This does not require a general knowledge graph.

One current coupling needs an explicit implementation choice: creating a recognized-instrument Position always captures `currentInstrumentContext`, which calls `resolveTrackerContext` (`repository.server.ts:31,45`, `lib/market/context.server.ts:73`). Thus fast manual trade entry still runs the full retained-context resolver inside creation. Measure it on fixtures; decide whether an already saved context can be pinned or context capture should be optional. No new collection is needed for recording a trade.

Before implementation approve only: adapting this design/routes, which posts/trades/charts are public versus private, minimum editor/body format, and whether saved context capture is optional. No full navigation rewrite or new provider/model work is necessary for this slice. Product acceptance: owner saves/reopens a draft, publishes/reads it, records/reopens a linked trade with chart, and adds a reflection; authorization, failed saves, narrow/mobile layout and latency checked on the isolated instance.
