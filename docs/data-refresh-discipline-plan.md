# Refresh and execution plan — 2026-10-21

Approved: implement the checked fixes, then compact execution records. Preserve existing architecture, history, source/publication gates and budget.

1. Calendar: backend checks stored provider-week coverage; enqueue only a missing current week, reusing lock/cooldown/backoff. Keep GET read-only. Test week rollover, Sunday/Monday, DST, empty/failed sources and concurrent calls.
2. News: backend checks due sources using existing refresh worker. Preserve independent review and MARKET MOVING gates. Review eligible current primary evidence; do not turn automatic classification into verification.
3. Daily: separate retained weekly schedule from live/release freshness. Known red events still veto; missing weeks/currencies remain incomplete. Keep HTF direction separate from execution clearance; show analysis time compactly.
4. Process: owner session plan (loss limit in R, max trades, last entry Warsaw); structured position reflection (on plan, violation, next action, optional result R). Preserve plan/position versions, existing captures and owner protections. Weekly totals distinguish unknown outcomes. No discipline score, streak, broker enforcement or invented defaults.

Acceptance: domain tests, SQL/auth/concurrency, full quality gate, live collection/zero-cost reread, browser screenshots. Update README/current project memory and per-file ledger. No paid scheduler or automatic pair-model calls.

Status: implemented and verified.418 Node/214 Python, SQL,21 lifecycle cases, owner HTTP and production build pass. Current week and19 feeds refreshed; ONS primary review published. No AI call or rewrite of user trades. Broader primary-release coverage, PLN calendar coverage and future editorial review remain explicit limits.
