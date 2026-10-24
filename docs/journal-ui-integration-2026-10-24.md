# Trading Journal product integration — 2026-10-24

The owner approved this bounded production UI pass after the functional repairs. The storage contract, migration 067, public projection and existing data remain unchanged. This is the real persisted `/journal`, not a replacement prototype. No next stage starts automatically.

## Routes and primary workflow

- [Working Trading Journal](http://localhost:3000/journal?instrument=eur-usd&month=2026-10): global navigation, footer, home and FX instrument links now lead here. One primary **New idea** action is beside the pair/month context and visible on mobile. An idea save also creates its monthly membership through the existing API. Empty-month creation remains a secondary action.
- `/positions`, `/positions/new` and `/positions/[slug]` retain their URLs, records, forms, evidence and history. They are explicitly labelled **Legacy Positions**; the old create form is under Legacy tools, rather than the main CTA. No automatic redirect, inferred merge, import or publication. Unsupported/non-FX instrument links retain the legacy compatibility route.
- The development-only notebook is explicitly **Demo journal**, retains memory-only behaviour and links to the saved product. It shares the upper language control. Feed/Reading remain demonstration content, not a second publishing system.

## Audit 8–11: implemented scenarios

| Requested scenario | Result and evidence |
|---|---|
|Section integration and compatibility|One product route in global navigation; old list/detail/create retained. Isolated browser list/detail and existing Positions integration pass.|
|One RU/EN control|The existing LanguageProvider controls service copy and preferred reading. No independent Journal/editor toggle. Selection survives reload. With a native modal open, the same control is portalled into its upper layer; there is still exactly one control and one preference.|
|Header, sticky rail and anchors|ResizeObserver publishes the actual navbar height. Rail and idea anchors share `--sticky-offset`. At 1440: header 71.39 px, idea 88.90 px, rail 88.98 px. At 1024: header 120.59 px, idea 138.38 px, rail 138.18 px. A browser-discovered cause was also fixed: native hash popstate previously reloaded the month and scrolled to the top. Same-context hash navigation now keeps the month; direct owner links scroll after data mounts.|
|Links, typography, layout, mobile create|Legacy/owner links have explicit spacing and 44 px targets, fitting one line at 360 px. Only idea numbers use mono; titles use the body family. PageHeader, page-shell and existing tokens/controls are reused. New idea ends at 590.75 px from the page top at 360×780 and390×844. No final horizontal overflow at 360,390,1024 or1440.|

The original audit did not establish a horizontal-overflow regression. This pass introduced and then corrected a narrow-navbar overflow during implementation; that is not reclassified as an original defect. Intermediate failed anchor measurements are retained and marked before-fix in `browser-checks.json`.

## Author content and preservation

Service strings and authored text have separate rendering boundaries. Author text/custom pattern values never enter the service dictionary. Missing/stale translations stay explicit, with local Show original and original-language labels. Editing a viewing preference never changes sourceLanguage, source revision or text. Original vs manual translation editing remains explicit; no AI translation.

Browser acceptance covered Russian idea/title/conditions, long mixed RU/EN text and trading numbers; manual English idea and custom-pattern translations; changing preferred language inside an open editor; save/reload/edit/reopen; stale EN after an original change; an EN-original follow-up under RU with missing-RU and explicit Show original. Images, fields and sourceLanguage survived preference changes and editor Cancel/reopen. Existing historical revisions remain available.

The private synthetic browser record has two entries (prop/personal), private USD risks, custom/standard patterns, one 40% close and explicitly recorded 0.6R. One canonical idea is referenced in October and November. Its original revision 3 and translation source revision 2 remain deliberately stale. No exact money or statistics are inferred. Retained Daily is resolved by the existing known-time server path; no current replacement or acquisition was introduced.

## Controls and references

Three behavioural references were applied, without viewing/copying Pro implementation code:

1. [Affect combobox](https://www.affectui.com/components/combobox): searchable standard choices plus explicit custom creation, active keyboard option, Arrow/Enter/Escape/Tab. Typing a standard-looking name remains custom unless the standard option is explicitly selected. Canonical option values are independent of translated labels.
2. [Affect dropzone](https://www.affectui.com/components/dropzone): independent reading/error/retry/remove states. Valid files survive a failed sibling. Failed File objects remain with the in-view draft through Cancel/reopen; save requires retry/removal. Actual server upload remains an atomic part of record save, without invented per-file HTTP progress. Each displayed image has loading/error/retry. Images are never stored in localStorage.
3. [Affect comment thread](https://www.affectui.com/components/comment-thread): compact chronological follow-ups with native expandable details and existing edit/history actions.

Screenshot zoom/pan reuses installed **react-zoom-pan-pinch 4.2.0**, MIT, React 19-compatible peer range. Viewer loads via next/dynamic only when opened, with previous/next, numbered navigation, zoom/reset/fullscreen control, nested Escape/focus return and reduced-motion-safe durations. The measured library chunk is 45,856bytes /13,874 gzip bytes; this is the library chunk, not a total route-size claim. Existing license notices and lockfile remain unchanged. Yet Another React Lightbox was considered and not added; the existing dependency covers this slice. No new dependency, headless UI system, toast package, paid service or external storage.

## Additional verification findings fixed within this pass

- Translated LONG/SHORT option text could become its submitted value. Explicit canonical values and a regression test prevent this.
- Navbar did not fit the new long label at 1024 px. The responsive navigation switches to a compact menu below 1280 px; measured offsets follow its actual height.
- Same-month anchor popstate caused a full month reload/top reset. A pure history decision plus browser direct/anchor/Back/Forward acceptance now cover it.
- The pre-existing owner form could submit a native GET before hydration. This was reproduced only with a synthetic test password, not real credentials. It now has a POST-only native fallback and disabled controls until hydration, using explicit server/client readiness snapshots. SSR HTML and the hydrated login/returnTo were verified. Authentication policy and actual credentials are unchanged.

## Verification

- **55 Node regression contracts pass**: canonical journal/model/privacy/conflict/history tests, prototype contracts, translated-option/author-content/owner-POST tests and the anchor-history regression.
- Full repository **TypeScript passes**, with the two previously approved archive exclusions unchanged. **Scoped ESLint passes**, including every changed TS/TSX/JS source.
- Existing **Positions integration passes** on protected test PostgreSQL55432. Its legacy records, owner-only writes, history, attachments, conflict/idempotency, contexts and journal-kind exclusions remain covered.
- Real isolated **HTTP/PostgreSQL acceptance passes**, including 067 on a new retained test schema, owner/origin denial, public projections/files/revisions, atomic image failure, concurrency/idempotency, historical Daily and restart. No working migration was run.
- Browser-only writes targeted owned preview 3137, the constrained test role and retained UUID schema. OS rules deny working ports, Brain, provider state and external acquisition. Recorded actual server connections all match the protected test identity/schema. Runtime app/components/lib source matches the checkout exactly (Finder metadata excluded).
- Browser scenarios: desktop1440×960 and1024×900; mobile390×844 and360×780; long RU/EN, empty/loaded/HTTP500/image-error states, custom and standard pattern keyboard selection, two accounts, follow-up close, translations/stale/original, Cancel/reopen, month/pair/Back/Forward/returnTo, internal leave cancellation and confirmed leave, nested screenshot viewer, Arrow/zoom/Escape and per-image retry. Current clean navigation has no console errors.
- After a real owned application restart, the same private browser idea, both entries, two-month identity and both exact image SHA256 hashes remain. Owner HTTP gets the bytes; guest gets 404. Anonymous writes get 403 and public API omits the private idea and structured USD/account fields. Safe SSR owner markup cannot put a password into a native GET URL.
- **Production build passes** in an independent copied source tree, with no database/configuration secrets, OS-denied network/Brain and a local font fixture. This is not a live external-font fetch or CI/full historical gate claim.

### Screenshots

All screenshots contain only isolated synthetic test content.

- [Desktop1440 overview](journal-ui-integration-evidence-2026-10-24/desktop1440-top.png)
- [Desktop1024 overview](journal-ui-integration-evidence-2026-10-24/desktop1024-top.png)
- [Desktop1440 reading/anchor](journal-ui-integration-evidence-2026-10-24/desktop1440-reading-final.png)
- [Desktop1024 anchor](journal-ui-integration-evidence-2026-10-24/desktop1024-anchor-final.png)
- [Mobile390 overview](journal-ui-integration-evidence-2026-10-24/mobile390-top-final.png)
- [Mobile360 overview](journal-ui-integration-evidence-2026-10-24/mobile360-top-final.png)
- [Mobile390 entry editor](journal-ui-integration-evidence-2026-10-24/mobile390-entry.png)
- [Mobile360 stale translation](journal-ui-integration-evidence-2026-10-24/mobile360-stale.png)
- [Mobile360 image viewer](journal-ui-integration-evidence-2026-10-24/mobile360-viewer.png)
- [Image error and retry](journal-ui-integration-evidence-2026-10-24/image-error-retry.png)
- [Expanded follow-up](journal-ui-integration-evidence-2026-10-24/desktop-followup-expanded.png)

## Bounds and rollback

Native beforeunload/picker confirmation buttons, OS fullscreen acceptance, physical-device pinch/Finder dragging, Safari/Firefox and older-engine fallback were not fully automated. The browser owns the native unload text; no arbitrary wording is promised. Current two-tab browser conflict was not repeated in this UI pass: server 409/rebase contracts pass, and the earlier functional browser evidence remains preserved. Offline screenshots/build use font fixtures/fallbacks; actual external font delivery is not claimed. R remains manually recorded.

Working PostgreSQL was not used by this task: no fixture write, migration, mutating GET, import or publication. This does not claim a global unchanged database while unrelated existing background activity may continue. No Brain/provider/AI/schedule/credential change, dependency install, baseline edit, commit or push. Existing preview 3134 and all old unfinished files/evidence remain.

[Complete touched-file/preservation ledger](journal-ui-integration-evidence-2026-10-24/manifest.json) includes exact before-images as .txt. A proposed UI rollback must restore only this pass's source changes, preserving the already repaired guest projections, optimistic locking, dirty guards and guarded journal-kind readers. Do not run older unpatched Positions readers against 067. No data rollback or migration rollback is required or performed.
