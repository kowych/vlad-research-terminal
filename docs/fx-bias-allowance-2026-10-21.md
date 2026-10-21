# Daily allowance completion — 2026-10-21

Owner authorized a total$0.50 ceiling for today. The standing config stays$0.25/day UTC and$0.25/run. The dated grant applies only to pair research, counts the shared spend ledger and expires at2026-10-22T00:00UTC. No scheduler, model, pricing, prompt or analysis-method change.

`fundamental-budget.server.ts` reads the dated grant at preflight and inside the existing locked reservation. Missing, malformed, future, expired or mismatched grants cannot raise the limit. Reservations retain the authorization. Unknown usage still holds its full bound. [Authorization](../reports/fx-bias-allowance-2026-10-21/authorization.json).

At2026-10-21T16:34:05.699Z,14/14 pairs are current. Today's actual spend:$0.313197; held:$0.000000; remaining:$0.186803. Extension-task spend:$0.116000. [Exact runs/states](../reports/fx-bias-allowance-2026-10-21/live-status.json).

| Pair | Price thesis | Scope |
|---|---|---|
| eur-usd | short | price-and-monetary |
| gbp-usd | long | price-and-monetary |
| nzd-usd | short | price-only |
| aud-usd | long | price-only |
| usd-cad | neutral | price-and-monetary |
| usd-pln | neutral | price-and-monetary |
| usd-jpy | long | price-and-monetary |
| usd-chf | short | price-and-monetary |
| eur-jpy | short | price-and-monetary |
| eur-chf | short | price-and-monetary |
| eur-cad | short | price-and-monetary |
| eur-nzd | short | price-only |
| aud-nzd | short | price-only |
| aud-jpy | long | price-only |

AUD/NZD passed a fresh single-pair schema. A later seven-pair chain retained its analyst output but failed at the verifier stage; nothing from that chain published. Five valid rows were reviewed in smaller subsets; two invalid rows were recalculated separately. USD/PLN required a fresh individual review after an ambiguous rejection. Failed/partial records remain retained. No review issue was manually cleared and no runtime auto-retry loop was added. [Recovery](../reports/fx-bias-allowance-2026-10-21/recovery.json).

Verification:403 Node tests and the fast Python suites pass; shared-budget SQL concurrency/immutability/unknown-usage checks pass. Targeted UTC and Warsaw-midnight tests prove expiry. The previous full production gate is retained; it was not rerun for this allowance change. Runtime API returns200 with14 current rows. GET creates no AI event; unchanged refresh reuses14 results at$0. Permanent config is byte-identical; next-day effective limit is$0.25. [Proof](../reports/fx-bias-allowance-2026-10-21/verification.json).

Coverage is unchanged:45 macro slots,11 valid latest-release proofs; AUD/NZD remain limited where release checks are overdue. Current analysis is not proof of predictive edge.

The earlier repair status artifact was refreshed during preflight. Its manifest records both hashes and the status-only revision; source/model archives were not edited. [Revision](../reports/fx-bias-allowance-2026-10-21/repair-status-refresh.json).

Files and purposes:[migration ledger](fx-tracker-migration.md#dated-daily-allowance-and-14-pair-completion--2026-10-21). No permanent budget/key change, Position write, delete/move/rename, commit/push or remote deployment.
