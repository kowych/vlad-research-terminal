# USD/CHF publication: main-domain delivery restored and verified

**Completed and externally accepted,9November17:16Europe/Warsaw.** The main domain now serves exact snapshot53 and its Journal HTML; USD/CHF is in **Open/Entries1**, and its actual idea shows **Position open** and the saved entry. Confirmation metadata was advanced to53 only at17:17:23Warsaw after the main digest matched. Earlier failed readbacks below remain historical evidence.

Working local build **`2Q0FbYwUEvFPC2bJUMGMb`**, permanent runtime `backups/public-domain-verification-20261109/runtime`, cutover17:08:33Warsaw. Actual HTTP manifest/source fingerprints matched; previous complete build `-3ts4NtIHWkgVVtlWNiKY` retained. [Recovery](../backups/public-domain-verification-20261109/RECOVERY.md).

## Confirmed cause boundary

Fresh Cloudflare API checks confirm project `muklanovich-research`, production branch main, latest **and canonical** deployment **`c499d0f2-775f-4ce7-b1e2-e9d2925117cb`**, successful Production/main. No Functions/custom domain is configured; only `muklanovich-research.pages.dev`. Thus this is not an incorrectly selected preview branch, an unsaved entry, missing export or incorrect Open classification.

| Witness | Actual result |
|---|---|
| Working public USD/CHF `9ad268fd-b3c0-41fd-ae72-32cc6445e59d` |one entry, no closes; unchanged |
| Saved53 and immutable `/snapshot.json` |SHA256 `4a29b97d6584ba674ddb1673c870a81e616e9c1da47797928bb327cb620d2ad6`, prepared15:47:51.996UTC, one USD/CHF entry |
| Main `/snapshot.json` |SHA256 `f499144aa3f3cb31342c8bc29595ab1a8b54c07b886ae1992566b5169d4ad743`, prior52/prepared15:36:29.845UTC, no entry |
| Immutable Journal HTML |SHA256 `8d5abc0412bd362fbdc7a9b2a6398052c089a04c2bf9f0d792e9077a7d741825`, exact local53 artifact |
| Main Journal HTML |SHA256 `415964703dddcd9eadc592787614db09feb6b830d5e4dcab2d2a895151c94979`, old52 |

The mismatch persists with independent no-cache/no-store HTTP requests, a distinct query, Range request, and a separate background browser tab. Captured Cloudflare Ray IDs include `a57dffa60bd04e6e-WAW`, `a57e16310d8b2f9d-WAW`, `a57e1633fb23fc49-WAW`. This is a **confirmed disagreement between Cloudflare's canonical control-plane state and actual main-domain delivery**. The internal Cloudflare mechanism causing the stale delivery is **not established** by accessible API evidence; do not label it a proven specific cache rule, browser cache, global outage or propagation deadline.

[API snapshot](../backups/public-domain-verification-20261109/cloudflare-before.json), [initial HTTP](../backups/public-domain-verification-20261109/http-before.json), [cache-independent probes](../backups/public-domain-verification-20261109/cache-checks.json), [HTML comparison](../backups/public-domain-verification-20261109/journal-html-check.json). Official status had no relevant unresolved Pages/Workers/WAW incident at the check; absence of an incident does not prove that this project is healthy.

## Production reactivation and eventual verification — no upload

Existing Pages authorization and PostgreSQL publication lock used; no concurrent jobs interrupted. Before acting, request53, candidate digest, immutable content, canonical/latest IDs and previous52 content were rechecked.

1. A single request to reassert the already canonical53 via the documented [Pages rollback API](https://developers.cloudflare.com/api/resources/pages/subresources/projects/subresources/deployments/methods/rollback/) returned400/8000039: current production cannot be its own rollback target. No change.
2. One explicit [supported production switching sequence](https://developers.cloudflare.com/pages/configuration/rollbacks/)52→53 returned200 for both targets.53 remained canonical. Main-domain digest still52 after immediate and later bounded checks.

Receipts: [rejected reassertion](../backups/public-domain-verification-20261109/reactivation.json), [switch sequence](../backups/public-domain-verification-20261109/rebind.json). **0 uploads/new deployments.** No cache policy changed/disabled, no speculative further mutation/repeated upload. The first-party [build-cache purge](https://developers.cloudflare.com/api/resources/pages/subresources/projects/methods/purge_build_cache/) clears build artifacts, not this Pages delivery mismatch; it was not used as a fake CDN repair. Pages' service Worker is Cloudflare-managed and is not exposed as an account Worker through the existing Workers read API; no unsupported edits were attempted. Existing expired OAuth token was refreshed through Wrangler without expanding permissions.

**Final outcome:** the main domain first returned exact53 at17:15:43Warsaw; Journal HTML matched53 at17:16:22. The actual main-domain browser then showed2Observing/1Open/5Closed, USD/CHF Entries1, and the real open entry inside the idea. The supported52→53 reactivation was followed by delayed reconciliation of delivery; available evidence cannot isolate its effect from natural propagation of the original deployment. Do not claim a proven internal cache rule or that rollback took effect immediately. No external blocker remains. No support message/new service was sent/created. [Final snapshot](../backups/public-domain-verification-20261109/final-main.json), [final HTML](../backups/public-domain-verification-20261109/final-journal.json), [main-domain UI proof](../backups/public-domain-verification-20261109/final-browser.json).

## Application fix deployed

Changed only `lib/public-site/verify.mjs` (new), `artifact.mjs`, `snapshot.ts`, `publication.server.ts`, `scripts/public-site-deploy.mjs`, `scripts/public-site-build.mjs`, `components/PublicPublicationStatus.tsx`. No grouping, trading persistence/model, R, public-content/export policy or budget change.

- After uploader exit0, **the exact main-domain `/snapshot.json`** must match the candidate SHA256. Immutable URLs do not count as the witness. Redirects are rejected.
- Bounded readback only: at most6 GETs, each timeout≤5s, delays≤2s, total readback≤40s. It stops on the first match; no upload retry is introduced. Parent child timeout230s accommodates the existing180s uploader plus bounded readback/termination.
- Before and after each GET, newer publication requests supersede the candidate. A different newer snapshot is not recorded as failure of that older attempt. Guarded DB saves prevent a late older result from overwriting a newer request/state. Existing lock/coalescing/exit75 drain behavior retained.
- Mismatch/unavailable address saves `verification-failed`; it does **not** advance `publishedRevision`/`lastPublishedAt` or erase `confirmedPublication`. A success stores explicit digest/revision/time/current and previous confirmed metadata. Parent builder preserves the child's concrete readback failure instead of replacing it with generic upload failure.
- Owner status distinguishes upload from main-domain confirmation, shows a specific truthful verification failure, and retains the last confirmed publication information. Guest status API remains403.

## Reconciliation of the old false success

The original unverified published53 claim is saved in [legacy claim](../backups/public-domain-verification-20261109/legacy-publication-claim.json) and existing cache revision archives. Actual previous52 was established from the earlier successful external HTTP digest/UI receipt; its metadata was restored as the **last confirmed** publication, without deleting upload53 history.

The new verifier was then run once against already-uploaded53, **without upload/build/AI**:6 main-domain reads all returned52. The **intermediate** owner state at17:09 was:

- attempted request53;
- status `failed`, reason `verification-failed`, confirmation `mismatch`;
- confirmed revision52, confirmed at16:41:32Warsaw;
- expected53 and observed52 digests retained.

[Initial failed reconciliation](../backups/public-domain-verification-20261109/reconciliation.json), [intermediate working reader](../backups/public-domain-verification-20261109/working-smoke.json). This was not a market/trading error and did not change the entry or observation.

After actual main HTML/snapshot and UI acceptance, a separate bounded confirmation-only invocation returned an exact match on its first GET, with0 uploads/AI calls. **Current state is published/confirmed53**, digest `4a29b97d6584ba674ddb1673c870a81e616e9c1da47797928bb327cb620d2ad6`, confirmed17:17:23Warsaw; `previousConfirmedPublication` explicitly retains52/digest/time. Original upload53 had finished16:48:23Warsaw; that historical claim and the later failed check were retained, not overwritten as if they had already proved delivery. [Final confirmation](../backups/public-domain-verification-20261109/confirmation-after-propagation.json), [final working reader](../backups/public-domain-verification-20261109/working-confirmed.json).

## Checks

- **15 pure/profile tests PASS**, including upload0/stale main, exact match, network/HTTP failure, newer request before/during GET, guarded-write supersession, stop after propagation; existing export/privacy/failure preservation tests retained.
- **guarded55432 existing real worker-chain acceptance PASS** with only external build/upload/HTTP boundaries mocked: translation-ready snapshot→uploader→main readback→metadata, overlapping requests, late upload request, no automatic failed retry. Added real parent/child regression proves a stale external snapshot after successful fake upload leaves precise `verification-failed` and previous confirmed state.
- **guarded55432 delete-only acceptance PASS**: purge/no-AI path, lock/supersession and failed upload behavior retained. No production trading fixtures.
- Scoped ESLint, standalone TypeScript and final isolated production build PASS. A packaging copy initially omitted existing Python bytecode referenced by the source manifest; copied those original files into the isolated candidate, then manifest/build passed without changing the working Python/environment or code.
- Working new build actual HTTP manifest matched; forced read-only owner reader first showed failed53/confirmed52, then correctly published53/previous confirmed52 after exact external match; guest publication endpoint403. Actual working USD/CHF entry remains intact; static snapshot excludes risk/account/privateUsd.
- Initial own background browser comparison: main month showed USD/CHF Observing/Entries0, exact main idea had no entry; immutable53 showed Open/Entries1. [Main old view](public-domain-evidence-2026-11-09/main-old.png), [immutable correct view](public-domain-evidence-2026-11-09/deployment53-open.png), [DOM proof](../backups/public-domain-verification-20261109/browser-comparison.json). These first screenshots remain **failure evidence**. After the HTTP domain switch, one short final main-domain acceptance showed USD/CHF in Open, Entries1 and Position open with the actual recorded entry. [Successful main-domain screenshot](public-domain-evidence-2026-11-09/main-confirmed53.png). Owner's active tab untouched, owned tabs closed; no viewport/theme changes.

18 protected data/env/session controls compared before/after, excluding only standard publication metadata/archive changes; no entry/history/private USD, AI/translation ledger, quotas, schedules or source data edits. No providers, Refresh, AI/backfill, upload, dependency installation, migrations or Git operations. Public snapshot53/artifact are byte-preserved. Previous complete runtime/env/sessions/data/artifacts retained.


## Remaining limitation

The exact internal Cloudflare delivery/cache propagation mechanism is not exposed by the available API; only the production-state/delivery lag is proven. The standard production switch plus eventual main-domain reconciliation recovered this occurrence without new upload or data changes. Future lag exceeding the bounded readback window will be reported as unconfirmed, not silently retried or labelled successful. No new schedules, broad cache disabling or publication infrastructure were introduced.
