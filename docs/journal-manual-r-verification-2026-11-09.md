# Journal: manual R without USD, exact RU pass and accounting acceptance

**Applied locally and publicly, 9 November 2026.** Working [Journal](http://localhost:3000/journal), build **`-3ts4NtIHWkgVVtlWNiKY`**, permanent runtime `backups/journal-manual-r-20261109/runtime`, cutover10:51:06 Europe/Warsaw. Actual HTTP build manifest matches. Previous complete runtime/build `backups/local-home-cleanup-20261109/runtime` / `1zL7tYcVpc0GgWy7X7wf3` retained. [Recovery](../backups/journal-manual-r-20261109/RECOVERY.md).

## Manual accounting contract

Five approved application files over the exact previous runtime: `lib/journal/model.ts`, `lib/journal/public.ts`, `components/journal/MonthlyJournal.tsx`, `lib/journal/i18n.ts`, `lib/journal/form-feedback.ts`. Remaining runtime sources preserved by2630-file manifest; unrelated dirty checkout not broadly deployed. No schema/migration change.

- New entries have a fixed initial1R independently of optional/private USD risk. Existing entries without USD or stored `riskR` accept explicitly entered/corrected close R without rewriting historical entry/risk/Daily context.
- UI and server permit manual R without USD. Explicit close-event contributions are summed once against original1R, never multiplied by close percentage. Expected RR remains its own field.
- Unknown remains null; explicit0 remains0R. Missing/unclosed entries retain existing incomplete idea behavior. Existing finite/absolute10000R bound, temporal/percent guards, version409, request-key idempotence and close correction history remain.
- Guest/static explicit allowlist exposes only normalized initial1R and approved manual outcome fields, never monetary risk/account. No R calculation from prices, historical missing-value backfill or trading record edits.

## Proportional verification

| Evidence | Outcome |
|---|---|
| Guarded55432 `followup-results.integration.mjs` |4 PASS: real commands→save→reread; existing 63-idea/pagination, multiple entries, correction/remove/restore/purge and month/DST cases retained |
| New focused no-USD cycle | expectedRR3;40% at+0.4R then60% at+1.2R gives+1.6R; correction to−1R gives−0.6R, prior+1.2 preserved |
| Warsaw cross-month |31July21:30UTC→July+0.4R;22:30UTC→August+1.2R, then−1R after correction; repeat memberships do not multiply totals |
| Legacy no-USD/no-riskR | null+explicit0 remains incomplete; correction−0.5 then0 yields valid exact outcomes, old entry/risk/Daily byte-equal; another unclosed entry restores incomplete result |
| Public/pure focused regressions |16 PASS; allowlisted export/no private values, existing publication failure preservation and R5 snapshot behavior |
| UI, one connected own hidden preview | new entry with no USD/expectedRR3→40% close→remaining60% full close→R correction→complete→month; idea+month−0.6R; immutable previousR1.2 persisted |
| Final packaging | scoped ESLint, standalone TypeScript, owner/public webpack builds PASS |
| Working read-only smoke | Home200/new manifest exact; guest owner API403; actual owner overview currentRU; six saved RU records available through working guest DTO without USD |

UI mutations used only guarded55432. [Screenshot](manual-r-evidence-2026-11-09/isolated-r-result.png), [persisted UI reread](../backups/journal-manual-r-20261109/isolated-readback.json), [profile logs](manual-r-evidence-2026-11-09/profile.log), [DB test logs](manual-r-evidence-2026-11-09/database.log). The extra readback initially referenced a nonexistent diagnostic field `closedPercent`; corrected to existing `execution.closed`, then passed. An earlier fixture needed explicit current-month continuation for a second entry: existing membership guard preserved, not weakened. No repeat full browser matrix; owner active tab untouched; own tab closed/preview stopped.

## Six exact EN→RU records

Scope comes from the existing dry-run linked in [follow-up acceptance](journal-followup-verification-2026-11-08.md), not a new global search/backfill. Fresh source revisions/task hashes/config checked immediately before calls; all6 still missing, no skipped item. Same configured `gpt-6-luna`, output/reasoning limits unchanged. Exact guarded transport/pass, no automatic retries; source revision checked at save and previous translations preserved in history.

| Idea | Record | Source revision | Actual USD |
|---|---|---:|---:|
|`0952729f-c76b-4707-8cf8-dfcb74cfd160`|review|1|0.000069|
|same|follow-up `06eaa05b-b797-4730-983e-a82e505fbe21`|1|0.000054|
|`5ae0e3e0-32ba-447a-a95a-3c34c0efc193`|follow-up `d785f44b-308a-476e-8348-58a8b91a3061`|2|0.000088|
|`54d29db6-6abe-4f92-b0d8-6d650fbee6d6`|follow-up `07081f47-56e5-41a4-a272-9fa50a3280f1`|2|0.000050|
|`530750f0-0f15-4767-931e-5b54836382d7`|root idea|2|0.000056|
|same|review|1|0.000220|

**6 actual calls,6 created current RU translations,0 retries, confirmed total `$0.000537`; unknown cost0.** Fresh upper reserve `$0.042191`, exactly within approval. Existing monthly budget unchanged at$1; preflight remaining$0.998708, after calls$0.998171. Only these exact targets enqueued/processed. Publication lock held during pass; no indirect translation worker/backfill. Original author/trading fields unchanged after stripping only approved translation fields; expected translation audit versions/tasks/ledger saved. [Receipts](../backups/journal-manual-r-20261109/backfill-result.json). Exclusive run marker prevents accidental repeat.

Actual working owner list/record readers and HTTPDTO verified all6 source bindings/currentRU. Published RU Home now shows «Укрепление евро против иены»; exact idea, updates and full three-part review verified, EN switch restores English original. Prices/session reasoning preserved. Reads/language switches do not trigger AI.

## Public application

[Public site](https://muklanovich-research.pages.dev/) version **`manual-r-2026-11-09T09-47-49-522Z`**, published **9November10:56:22 Europe/Warsaw**, request49. Fresh allowlisted snapshot from saved DB content only, asOf10:47:37Warsaw; author dates are unchanged. Digest **`872347b15643b4f46f778395bb819dc2a64408d66834764796c2a2af58e59432`**. No fixture or private image exported.

Existing safe uploader/lock, **one actual upload**,0 publication AI/backfill/orchestration calls. First remote pre-upload check failed DNSENOTFOUND before any upload/status write; subsequent escalated network check resolved both public domain/Cloudflare and verified old digest, then the one upload succeeded. External Home/Journal/snapshot/demo SVG HTTP200 and byte-exact new candidate match, not merely a local pointer/worker start. [HTTP proof](../backups/journal-manual-r-20261109/external-acceptance.json), [publication receipt](../backups/journal-manual-r-20261109/publication-result.json), [RU page](manual-r-evidence-2026-11-09/public-ru.png).

## Preservation and limits

Post-backfill before/after controls over18 protected data groups, env and sessions match exactly (standard publication status/archive excluded); translation ledger included and unchanged across build/deploy/GET/language/publication. This baseline is explicitly **after** the6 approved translation writes, not a claim that the entire task made zero DB changes. Trading originals were checked separately against pre-translation snapshots. Working DB identity verified `muklanovich_research`/5432 with read-only access for diagnostics/export. No active jobs/workers interrupted; canonical TwelveData state binding retained unchanged. No production test Save/Delete, real Refresh/market provider, additionalAI, migration, limit change or Git operations. Publication/enqueue/visibility rules unchanged.

No further stage started. Future author edits invalidate translations through existing revision checks; this pass grants no recurring/global backfill permission. Rollback can restore prior code/runtime, not erase new history/translations or undo external publication automatically.
