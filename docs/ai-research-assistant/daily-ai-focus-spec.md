# Daily AI focus through existing dots

Status: implemented, offline verified and applied2026-11-14, build `wUX49YT_wARTS07iA8UcY`; new live selection quality pending the next ordinary owner Refresh. Contract date:2026-11-14, Europe/Warsaw. See [implementation report](implementation-report.md).

## Purpose and presentation

One existing manual Refresh saves data and runs one shared analysis of the current 17 instruments. Retain every instrument's analysis, history and previous-day context. Select up to five cases worth the owner's attention over the next 3–5 calendar days.

Use only existing priority dots on pair headers. No new filter, global AI panel, tabs, badges, numerical ranks or card reordering. All cards remain available in their current order. Every dot has the same appearance. RU/EN shows the same selection; an optional translation error must not change the dots.

Reuse one ordered `highlights` array with at most five unique IDs. The first up to three are main choices; optional fourth and fifth choices are additional cases. This is internal order, not another visible classification or stored list. If only one or two cases deserve attention, return them; if none, return an empty array. There is no minimum quota. Many cards may be interesting without receiving a dot.

## Admission before comparison

For new analyses, each highlighted instrument must have:

1. A checked current card, known ID, `disposition=interesting`, and direction up/down.
2. A usable closed H4 at the saved snapshot cutoff, with existing freshness/session/data-eligibility guards satisfied.
3. A nonnull validated primary scenario using its own exact zone and source. Scenario kind, role, timeframe and cancellation must agree.
4. A saved scenario observation that is neither unavailable nor invalidated. Waiting for a future break, return or retest is permitted. No H1 confirmation or completed entry is inferred.
5. A usable thesis explaining why to watch. A known factual contradiction in the thesis or primary scenario rationale disqualifies the highlight. An unrelated optional comparison or translation error does not automatically disqualify the case.

A directional bias without a supported zone/scenario may remain in its ordinary card without a dot. Missing D1 alone, particularly for XAU, does not veto a limited H4 scenario. Optional macro/news gaps limit the claim but do not automatically veto a price-only case.

Apply admission AFTER card, POI, scenario and evidence validation. Filter only IDs proposed by the model, preserve their order and retain the original list/removal reasons in technical evidence. Never fill a removed slot or promote another card automatically. Extend existing normalization reasons to identify the actual failed condition. Keep structural handling of malformed, duplicate and unknown IDs explicit; do not fail the whole paid review merely because an optional scenario was rejected.

Saved older reviews remain readable with their original selections. No retrospective reselection. A retained review uses its saved cutoff and existing date indication; GET/reload must not recalculate priority against the current clock.

## Five qualitative comparison criteria

These are proposed attention criteria, not a validated prediction system. Do not calculate a score, fixed weights or confidence percentage.

| Criterion | Meaning | Boundaries |
| --- | --- | --- |
| Scenario clarity — primary | A supported possible reversal, early move, or HTF pullback/continuation, with a zone, observable wait and cancellation. | Unknown D1 cannot establish a global trend. An early break needs saved evidence. H4/D1 are one price channel. |
| Location now — primary | Prefer an otherwise comparable case with a relevant zone inside/near price over a remote case. | Reuse existing inside/near/far labels and thresholds. Being inside is not automatically better; overlapping opposing zones may weaken the case. Distance does not establish an arrival date. |
| Room before opposing evidence | A nearby supplied support ahead of a Short, or resistance ahead of a Long, limits the path. | Use actual saved ranges and closed price. If no relevant opposing zone is supplied, room is unknown, not unlimited. No new targets, RR, entry or distance thresholds. |
| Timeliness/change | A newly confirmed break, role flip, retest, approach to a zone or relevant supplied release may justify attention now. | A new H4 bar is not automatically a new setup. Unchanged forwards are not new widening. A maintained good scenario remains eligible without a new event. |
| Contradictions/event risk | Compare material opposing structure/macro and source-listed events that could affect the scenario. | Reuse withinWindow, timing and coverage flags. No invented consensus/surprise or assumption that no event exists. Missing macro is uncertainty, not contrary evidence. A catalyst is neither an automatic bonus nor veto. |

Give greatest importance to scenario clarity and location, then compare room, timeliness and material risk. This guides qualitative choice; it is not a rigid sorting formula. Do not require all five criteria to be positive.

## Shared drivers and history

For cases expressing the same supplied USD/other theme, compare their zones, scenario clarity and contradictions. Prefer a clearer representative when another adds no distinct observation value. Several related pairs may still be selected if each has a specific useful case. No currency quotas, correlation calculation or forced diversification. Different tickers do not prove independence.

Keep the existing previous-completed-day prior. Review selection on each owner Refresh, preserving relevant maintained cases and explaining material changes through existing change fields. Do not invent prior ranks. Losing a dot is not cancellation of a scenario or an instruction to close a position.

## Response copy and contract

Reuse existing fields and bilingual structure. For selected pairs, thesis is one or two short sentences explaining WHY THIS PAIR NOW, tied to its scenario/location and a decisive limitation when relevant. Existing reasons may include a concise relative comparison when supported by another supplied case. Do not require exhaustive comparisons or repeat five criteria in every card.

Nonselected cards retain short analysis/details without all claiming top priority. Existing host rendering remains the source of zone numbers, roles, wait conditions, cancellation and state. Do not add focus scores, redundant selection lists or per-criterion fields.

Change prompt, schema, envelope limit and normalization consistently from 0–3 to 0–5 highlights. Audit related readers, prior handling and tests for hardcoded three-item assumptions. Keep the exact 17-instrument response contract and Daily universe. Four Journal-only crosses remain Journal-only.

## Checks and application

- New responses: zero through five valid selections; directional/interesting/card/source/scenario guards; rejected optional scenario removes only that dot, with no replacement; null, invalidated, unavailable or foreign-zone scenarios cannot receive a dot; pending retest and valid H4-only XAU can.
- Old saved reviews and current selections remain readable unchanged. Both locales have identical dot IDs, card order and controls.
- Review frozen real packets for evidence supporting each proposed choice. Cover missing opposing zone versus clear path, unchanged observation versus new setup, related factors versus independence, and missing D1 versus a genuine conflict. Offline mocks establish acceptance plumbing, not new model behavior.
- Integration writes only on guarded55432. Addressed renderer/CSS checks are sufficient if the UI change only raises the possible number of dots; do not repeat a broad browser audit without a specific risk.
- Preserve current Sol medium/Standard, existing limits/ledger/no-retry behavior, one shared call, source data, S/R/OB rules, Journal confidence and new Journal pairs. No extra selection or translation call.
- Preserve the full previous runtime and apply a narrow tested candidate to the latest localhost:3000 without overwriting parallel work. No Refresh, paid experiment, provider collection, publication or Git mutation. Evaluate live content after the next ordinary owner Refresh and state that limitation honestly.
