# USD/CHF: saved entry missing on the main public domain

Read-only investigation, 9 November 2026. No application changes, publication, AI, Refresh or trading writes.

## Confirmed

- Working `public.position_dashboards`: public idea `9ad268fd-b3c0-41fd-ae72-32cc6445e59d`, version5, updated15:47:51.306UTC, one entry `18b0a1c2-5842-4afb-8efd-250f10960dd8`. Entry time15:45UTC; recorded15:47:45.979UTC. No close events. Existing `journalBoardGroup` therefore returns Open.
- `public:request`53 was created15:47:51.313UTC. `public:publication` reports published53 at15:48:23.152UTC (16:48:23Warsaw). Enqueue/export/upload did run.
- Runtime artifact `backups/journal-manual-r-20261109/runtime/var/public-site/versions/2026-11-09T15-47-51-858Z-078ac78b/site/snapshot.json` contains that entry. SHA256 `4a29b97d6584ba674ddb1673c870a81e616e9c1da47797928bb327cb620d2ad6`.
- Cloudflare deployment list labels `c499d0f2-775f-4ce7-b1e2-e9d2925117cb` Production/main. Its immutable HTTPS `/snapshot.json` is byte-identical to the new artifact and contains one entry.
- Main `https://muklanovich-research.pages.dev/snapshot.json` still returns SHA256 `f499144aa3f3cb31342c8bc29595ab1a8b54c07b886ae1992566b5169d4ad743`, prepared15:36:29.845UTC, zero USD/CHF entries: the preceding board publication52. Main Journal HTML embeds the same old input. A distinct query string plus `Cache-Control: no-cache` did not change this during investigation.

## Cause boundary and remaining unknown

The divergence is between the correct new production deployment and the main public domain, not entry saving, export, visibility or Open classification. Exact Cloudflare alias/cache/propagation cause is not yet established; do not assert a preview-branch error (deployment is Production/main) or a browser-only cache issue (fresh HTTP reproduces).

An application defect is confirmed separately: `lib/public-site/artifact.mjs` marks published/advances publishedRevision after uploader exit0 without checking the main domain's snapshot digest. `scripts/public-site-deploy.mjs` does not capture/verify the actual deployed content at that domain. This allowed success53 to be reported while the main domain still served52.

## Worker scope

Recheck latest revisions/deployments before acting. Establish why the main domain lags the correct production deployment; repair the narrow actual cause. Add bounded read-only external digest verification to the existing publication flow, with honest pending/failure reporting and previous confirmed publication retained if verification fails. Do not blindly repeat uploads, change grouping, disable caches globally or introduce a new publication service. Preserve coalescing/locks and newer concurrent revisions. Cover uploader-success/external-old, success/external-match, network failure and superseding revision using offline fixtures. Apply approved source/runtime slice as needed and confirm USD/CHF Open on the main public domain from saved data without production test entries, paid calls or incidental backfill.


## Follow-up repair status — 9 November 2026

Readback/confirmation guard is deployed; the external main-domain mismatch remains unresolved. Canonical and immutable53 verified; supported52→53 switching accepted but main still52. See [repair evidence and blocker](public-domain-verification-2026-11-09.md). Earlier published53 is now explicitly unconfirmed; previous externally verified52 retained. No additional upload/AI/trading writes.


## Final external acceptance — 9 November 2026,17:16Warsaw

Main delivery reconciled to exact53 without new upload: main snapshot and Journal HTML match the saved c499d0f2 artifact; USDCHF is Open/Entries1 and its actual idea shows the recorded open entry. Confirmation53 was saved only after that proof at17:17:23Warsaw, preserving confirmed52 and prior failure history. The earlier unresolved follow-up above is historical. Standard52→53 activation was followed by eventual delivery reconciliation; precise internal CF propagation cause/causality is not known. [Final acceptance and receipts](public-domain-verification-2026-11-09.md).
