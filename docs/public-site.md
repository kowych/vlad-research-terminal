# Public static portfolio

**Owner decision — 6 November 2026:** use automatic publication after successful saves affecting public Journal content through the existing enqueue/build/upload path. A separate Publish click is not required. Dollar position/risk/result amounts remain private. Keep existing image permissions, budgets and saved/published status distinction; this decision requests no new workflow or bulk historical publication.

The local Research app, PostgreSQL, owner login and collection/AI remain on the Mac. The public site is a separate Next static export in `public-site/`, reusing the shared styling, About, globe, Daily/calendar views and readonly Journal. No public API or database is deployed.

## Local preview

From the repository root:

```sh
RESEARCH_PUBLIC_DEPLOY=0 npm run public:build
npm run public:preview
```

Open <http://127.0.0.1:3180/>. The preview serves the last complete artifact referenced by `var/public-site/current.json`; a failed candidate does not replace it. Preparation reads an internally consistent readonly DB snapshot. Export/build diagnostics stay local under `var/public-site/`, outside the uploaded directory. No market collector, Daily Refresh or analysis is run by these commands. Snapshot preparation can translate new/changed published author text within the separate $1/UTC-month budget; a current saved EN version makes no new request. Pending translation is awaited; terminal translation failure uses the labelled original-language fallback.

## What is public

- Current explicitly published Journal ideas, entries, follow-ups and author summaries, through the existing public R projection. Drafts, private USD/account fields, revisions, translation history and saved market/provider context are excluded. Real attachments require owner consent in the existing Journal screenshot editor. The server saves the decision for that attachment and exact SHA256 in current Journal JSONB; new uploads/replacements default to denied. The unchanged `public-site/media-allowlist.json` only grandfathers the original three reviewed files when no explicit decision exists. Denial overrides a legacy grant. The editor shows exclusion reasons; consent is not pixel redaction.
- About and explicitly public authored research/notes. Research stays absent from homepage/header navigation; its direct archive remains available.
- Dated BIS/ECB policy rates plus the existing ECB MRO and reference-FX series, through an exact series/unit/country allowlist. Saved FX values are canonical USD-per-local-currency crosses, not executable vendor quotes. Additional ECB history is bounded to the last saved observation in each of240 months; original dates and known-time vintage cutoffs remain. Attribution/source links are included. Country geography uses the existing Natural Earth/Wikidata assets. Other source families are not admitted by blanket permission.
- Clearly marked synthetic demonstrations: Daily/calendar/news use the fixed17 June2024 12:00UTC reference time; Snapshot preparation is dated separately. Daily uses the existing view/expiry/screening rules at its demo reference time, with a finite13:00UTC assessment deadline; this never changes the working Daily clock or criteria. Six Macro chart examples describe one fictional economy shared by every country, not the selected country's statistics. These are not live market data, collected news, actual AI reviews or the owner's trades. The synthetic Journal example and its navigation links were removed at the owner’s request; Journal now shows only published author records. The original illustrative SVG remains for the independent synthetic market Context.

Twelve Data, Yahoo, Forex Factory data, third-party news text/evidence and derived live AI analysis are not exported. Omitting them does not remove Macro or Journal. No new source or redistribution permission is inferred from AI processing.

The public analysis-policy allowlist reflects `monetary-support-v5`: USD, EUR, GBP, JPY, AUD, CAD, CHF and PLN. NZD/USD, EUR/NZD and AUD/NZD display an explicit analysis pause in the synthetic Daily/Context; no synthetic accepted review is created for them. This does not exclude attributed NZ Macro policy history or published author Journal records. Restoring automatic NZD analysis requires a separately approved methodology change after stable source recovery.

## Cloudflare Pages — active production

Permanent CV URL: <https://muklanovich-research.pages.dev/>. First production upload was confirmed on2026-10-27 at22:51:47 Europe/Warsaw (21:51:47UTC), deployment `044e08be-542d-4d54-8078-9e67c94c5258`, immutable deployment URL <https://044e08be.muklanovich-research.pages.dev/>. The owner authorized creation of this exact Pages Direct Upload project and first upload. It uses static Pages hosting; no paid product, custom domain, Functions, Worker runtime or extra account was configured.

The local private `.env.local` enables `RESEARCH_PUBLIC_DEPLOY=1` and `CLOUDFLARE_PAGES_PROJECT=muklanovich-research`. The uploader pins the already tested Wrangler4.154.0 CLI; no project dependency is added. Wrangler OAuth stays in the existing local credential store. Other env values, the working DB and owner sessions are preserved. The current CLI redirects creation of a new project toward Workers unless explicitly kept on Pages: the first attempt stopped before creation; the supported `pages project create ... --force` created the owner-requested Pages project. The project now exists, so subsequent uploads use normal `wrangler pages deploy` without that flag. Do not recreate the project.

## What triggers publication

- **Owner Refresh:** after saving the Daily result, its existing worker requests snapshot preparation, static build and upload. Data completion and publication status remain separate. Partial data results may publish the permitted saved content with dates/limitations; they do not publish drafts or imply live/demo data are current.
- **Journal publish/update:** the original commits first. A mutation affecting currently public author content records a monotonic request in the existing JSONB cache, then launches the existing detached publication build path. Snapshot preparation awaits the exact current RU→EN tasks. Public analyses, entries, follow-ups, custom pattern text, manual EN edits, continuations and public monthly summaries participate; private draft saves create no publication request. No prices/news/macro acquisition, Daily Refresh or pair re-analysis is started by this path.
- **Journal unpublish:** the same path exports a new snapshot excluding the record. Local desired visibility changes immediately; owner status explicitly warns that the previous public version may remain until successful upload. A failed upload does not claim public removal and does not advance the last-publication date.
- **Code/About:** editing a file alone starts nothing. Keep the manual commands below. Every subsequent publication build uses the current local source tree, including shared UI/About code.

From the repository root:

```sh
npm run public:build
npm run public:deploy
```

`public:build` only prepares/activates a local artifact, even with the upload flag enabled. `public:deploy` uploads that artifact. Automatic owner Refresh/Journal requests use `public-site-build.mjs --pending`, which combines preparation and upload when enabled. `npm run build`/`npm start` still control only the local Research runtime.

## Coalescing, failures and owner status

A request counter in the existing `fx_tracker_cache` and one PostgreSQL advisory session lock cover the whole build/upload operation, including standalone manual uploads. Overlapping requests are coalesced. A snapshot invalidated during translation/export/build is rebuilt before upload; stale standalone artifacts are rejected. Requests arriving during upload are drained in order afterwards, so an older deployment cannot overwrite a newer one. Releasing the lock before the final request check prevents losing a request at worker exit. Source commits do not wait for a build/upload lock.

Failed preparation retains the previous local complete artifact. Failed upload retains the previous Cloudflare deployment and last successful publication date. Failure is terminal for that request: there is no endless automatic retry. A later explicit mutation/Refresh or the manual build/deploy commands can submit another attempt. Owner Journal displays a separate publication line, pending warning, permanent URL and concrete failure class; Daily retains its owner-only publication status in Details. `/api/publication` is owner-session protected and read-only; localhost/query tokens do not bypass it. Reloading/reading pages never starts publication. The status reports the runtime upload flag; an interrupted worker is detected by its lost lock or timeout.

## Verified first public version —2026-10-27

The pre-upload allowlist/privacy scan and asset hashes passed:276 files,8,555,181 bytes,31 attributed BIS/ECB series, one public AUD/JPY analysis with matching RU/EN and three individually approved PNGs. No test Journal scenario, owner fields, raw revisions, local URLs or excluded provider datasets were included. Live HTTPS snapshot/PNG bytes match the local artifact; home/About/Daily/Macro/country/Journal links return200 and the removed demo Journal returns404. Browser checks cover RU/EN, country navigation from the globe, drag/zoom/hover, gallery/full-size images and390px mobile without overflow. Daily/calendar/news examples remain explicitly synthetic at17 June2024 12:00UTC, separately from preparation time. No working Refresh/providers/AI were run for publication; translation spend stayed281 microusd.

## Codex Cloudflare tools —2026-10-27

The official Cloudflare skills are installed for Codex and its MCP URL is registered in `~/.codex/config.toml`. MCP OAuth is separate from Wrangler: Codex rejects the current Cloudflare callback for a missing required issuer (`iss`), which the provider advertises as supported. This check was not bypassed. The MCP account connection remains incomplete; the already authenticated Wrangler Direct Upload path does not require that MCP connection. The optional `cf` beta CLI was not installed. No site upload is enabled by installing these agent tools.

## Reviewed chart attachments —2026-10-27

The three current screenshots on the published October2026 AUD/JPY analysis were omitted because the initial SHA256 media allowlist was empty, not because the guest reader denied them or their PNG bytes were missing. Each image was visually reviewed: author chart annotations, no account balances/private USD fields, intact `created with TradingView.com` header and TradingView branding. TradingView's [policy section4](https://www.tradingview.com/policies/) expressly permits chart snapshots in analyses/publications with attribution; these exact files retain the original snapshot attribution. No cropping, pixel changes, live quote export or blanket source permission is introduced.

Approved exact current files, in their existing order:

- `d449781b-4f56-4f2d-80a2-5191eb480032.png` — AUD/JPY D1.
- `a5e08e3b-9dc1-4ce0-afe5-14487b6ba503.png` — AUD/JPY H4.
- `d4b826e0-4462-43e2-a226-306575b5542e.png` — AUD/JPY H1.

Their hashes are retained individually in `public-site/media-allowlist.json` as legacy grants only. Since28 October, new permission is set in the owner screenshot editor, bound to exact file bytes in existing JSONB; no new manual hash-list edit is required. Published month/idea, current image reference and exact target link are checked before export; private records, old revisions, explicitly denied files and changed bytes stay excluded. Copies use the existing `/media/<sha256>.png` writer. Source rows/bytes, screenshot order/names and the shared full-size viewer are unchanged.
