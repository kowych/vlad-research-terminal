# Public Journal monthly board — acceptance and publication

**Published and externally accepted, 9 November 2026,16:41:32 Europe/Warsaw.**

[Public Journal](https://muklanovich-research.pages.dev/journal/), version **`journal-board-2026-11-09T15-37-18-294Z`**, request52. [Publication receipt](../backups/public-journal-board-20261109/publication-result.json), [external HTTP proof](../backups/public-journal-board-20261109/external-http.json), [recovery](../backups/public-journal-board-20261109/RECOVERY.md).

## Applied behavior

- Old instrument/summary list replaced with **Observing → Open → Closed** month board. Actual common `JournalIdeaBoard` and `OwnerMonthlyOverview.module.css` supply the same cards, typography, count alignment, three desktop columns/thin vertical rules and stacked mobile order. Shared component now accepts only the ideas/group-count display subset; no owner API or broader owner data export was added.
- Same current title reader (`AuthorCopy`/`authorText`) selects original or revision-bound saved translation. Missing/stale handling unchanged; no translation creation from reads/switching language.
- Shared pure `journalBoardGroup` uses existing `execution().remaining` and `observation()` and is reused by idea status presentation. Open remainder wins over completion; full close alone does not complete observation; deleted entries are outside active arrays. Bounded owner SQL remains as before; real reader parity verified for all10 published monthly cards.
- Exact instrument/month/idea-id+anchor links and return month preserved; old direct instrument/history/review routes still use unchanged read-only `MonthlyJournal`, viewer, activity and Details. Prev/Next switches month and resets page. A static page displays at most50 cards, full-month group totals retained; stable save-date/id order, malformed/foreign offsets reset, following pages never labelled as empty sections.
- Only already allowlisted public views/memberships are eligible; IDs deduplicated across views. Public card projection explicitly constructs title/direction/save date/count/result fields; it does not spread stored/owner aggregates. Monetary risk, account, removed-entry history and private ideas are excluded.
- Actual stored `position_dashboards.updated_at` is added as optional `journal.savedAt` metadata only for IDs already admitted by existing public membership/visibility rules. One scoped query, no owner DTO/API. Older snapshots without it omit the date instead of inventing one. Shared date formatter uses Warsaw and day/month/year.
- R calculation/model unchanged. Public month totals use only permitted public close contributions and existing `sumRecordedR`/`ideaRecordedResult`, unique by idea/event across memberships; unknown remains null, explicit0 remains0, no percentage reweighting or private/global owner aggregate.

## Verification

| Check | Actual evidence |
|---|---|
| Focused projection/group tests |4 PASS: completed-with-remainder, full close watching, cancellation/resume, removed/multiple entries, execution rounding, month eligibility, duplicates, translation missing/stale/current, privacy, exact return URLs, tied-date64-card pagination, Warsaw R/null/zero |
| Existing public compatibility |13 PASS: R5/author-reader/snapshot/publication preservation |
| Real isolated export |guarded55432 PASS; actual existing public/hidden month and record visibility, media consent/revocation, privacy, known-time export; new assertions verify actual save timestamp and no private-ID timestamp |
| Runtime reader comparison |read-only5432: October2 cards =1Observing/1Open/0Closed; November8 cards =3/0/5. Group, save date, counts and Closed R match working owner reader for the permitted IDs |
| Finished preview |one own hidden IAB pass: EN/dark1440, RU/light1440, RU/light390 and EN/dark390; no overflow, same desktop baseline/1px dividers, mobile order;2px keyboard focus, Enter exact idea focuses author heading; actual images/viewer/Escape, completion/review and return to November preserved |
| Types/lint/build |public-scoped standalone TypeScript/scoped ESLint PASS; final offline public webpack/static build PASS, no owner full build |
| Actual external site |live1440 board has three columns at x80/506.66/933.33, groups3/0/5, two1px dividers; exact EUR/JPY opens with updates/review and heading focus, return retains November. External Journal HTML and snapshot HTTP200/byte-exact candidate |

[Desktop EN](public-journal-board-evidence-2026-11-09/desktop-en-dark.png), [desktop RU](public-journal-board-evidence-2026-11-09/desktop-ru-light.png), [mobile RU](public-journal-board-evidence-2026-11-09/mobile-ru-light.png), [mobile EN/focus](public-journal-board-evidence-2026-11-09/mobile-en-dark.png), [actual public page](public-journal-board-evidence-2026-11-09/public-live.png). Preview and owned tab closed, viewport override reset; owner's active tab untouched. Preview request log has0 `/api/` requests.

Initial new-test fixtures omitted `initialTargets`, which existing execution requires; fixtures corrected and all4 passed. A read-only browser diagnostic tried unsupported `performance` access; replaced by DOM-only measurement plus actual preview HTTP log, without changing application code. No unverified claim of a broader app audit.

## Publication and preservation

Existing saved-content exporter, read-only repeatable-read transaction, public membership/media allowlists and uploader/lock reused. Prepared input at16:36:29Warsaw from saved data only; current owner/public version had already advanced to request52 since the earlier manual-R task, and was read afresh. No historical assumption of request49 reused.

Snapshot digest **`f499144aa3f3cb31342c8bc29595ab1a8b54c07b886ae1992566b5169d4ad743`**. Deep comparison against the previously published52 snapshot proves all content identical after excluding only snapshot preparation timestamp and added safe save-date map: ideas, translations, images, history/activity, reviews, R and other sections preserved. Author dates not rewritten.

Static build ran in a separate coherent source copy, with outbound network denied, no DB/API credentials and offline existing font fixtures. No `public:build`, translation preparation/backfill or orchestration. **One actual upload,0AI/translation/provider/Refresh calls.** Standard publication metadata/archive advanced; other18 protected data groups, env, sessions and translation/cache ledger match before/after. No working Journal writes or fixtures published. No budgets, trading rules, visibility, enqueue, static permission policies, Daily or Macro changes; no Git operations/dependency installation.

For future ordinary publication, installed only seven reviewed public/shared presentation source files into the active permanent runtime under the publication lock, retaining originals/hashes/pointer. Other2624 runtime sources verified byte-exact. Owner compiled build **`-3ts4NtIHWkgVVtlWNiKY`**, same listener59734, actual HTTP manifest unchanged; no owner rebuild/restart was needed. Shared component change is type-only; shared status logic preserves compiled behavior. Existing publication after Save remains operational with the new public composition. Previous complete external artifact and local runtime build/files remain recoverable.

## Limits

The public site remains a saved allowed snapshot, not a live owner view; private records/months can legitimately produce different counts. Pages show up to50 cards from the existing static snapshot, not a new server API; offsets are stable within one published snapshot. Missing historical save-date metadata remains absent until a normal saved-content export includes it. Missing/stale translations remain honest existing fallback; no new translations were commissioned. No new functionality or further stage started.
