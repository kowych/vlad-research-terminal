import 'server-only';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {query} from '@/lib/database';
import {parseLegacyAssignment,parseSidecar,sourceRecords} from './core';
import type {CacheRecord,SourceIssue} from './types';
const specs = [
  { key: "levels", variable: "LEVELS_DATA", relative: "morning-digest/levels_data" },
  { key: "context", variable: "MARKET_CONTEXT", relative: "morning-digest/market_context" },
  { key: "dashboard", variable: "DASHBOARD_DATA", relative: "trading/projects/dashboard_data" },
];
export async function readVaultRecords(now = new Date()) {
  const root = process.env.FX_TRACKER_VAULT_PATH;
  const records: CacheRecord[] = [], issues: SourceIssue[] = [];
  if (!root || !path.isAbsolute(root)) return { records, issues: [{ source: "vault", code: "unavailable" }] as SourceIssue[] };
  for (const spec of specs) {
    const candidates: { records: CacheRecord[]; epoch: number; json: boolean }[] = [];
    let invalid = false;
    for (const extension of ["json", "js"]) {
      try {
        const source = path.join(root, `${spec.relative}.${extension}`);
        if ((await stat(source)).size > 2_000_000) throw new Error("Snapshot too large");
        const raw = await readFile(source, "utf8");
        const payload = extension === "json" ? parseSidecar(raw, spec.variable) : parseLegacyAssignment(raw, spec.variable);
        candidates.push({ records: sourceRecords(spec.variable, payload, extension === "json" ? "vault-json" : "legacy-json-assignment", now), epoch: Number(payload.generated_epoch), json: extension === "json" });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") invalid = true;
      }
    }
    if (!candidates.length) issues.push({ source: spec.key, code: invalid ? "invalid" : "missing" });
    else {
      // Compare publication times, not calendar acquisition times. JSON preserves
      // older per-feed acquisition metadata that the legacy JS does not have.
      candidates.sort((a, b) => b.epoch - a.epoch || Number(b.json) - Number(a.json));
      records.push(...candidates[0].records);
      if (invalid) issues.push({ source: spec.key, code: "invalid" });
    }
  }
  return { records, issues };
}
export async function storeRecords(records: CacheRecord[]) {
  // A repeated key must be collapsed before a single INSERT statement.
  const newest = new Map<string, CacheRecord>();
  for (const row of records) if (!newest.has(row.key) || Date.parse(row.generatedAt) >= Date.parse(newest.get(row.key)!.generatedAt)) newest.set(row.key, row);
  if (!newest.size) return;
  await query(`
    insert into fx_tracker_cache (key, generated_at, provider, transport, payload)
    select key, "generatedAt"::timestamptz, provider, transport, payload
    from jsonb_to_recordset($1::jsonb) as input(key text, "generatedAt" text, provider text, transport text, payload jsonb)
    on conflict (key) do update set generated_at = excluded.generated_at, provider = excluded.provider,
      transport = excluded.transport, payload = excluded.payload, imported_at = now()
    where excluded.generated_at > fx_tracker_cache.generated_at
      or (excluded.transport = 'vault-json' and fx_tracker_cache.transport = 'legacy-json-assignment'
        and (excluded.payload->>'sourcePublishedAt')::timestamptz >= fx_tracker_cache.generated_at)
  `, [JSON.stringify([...newest.values()])]);
}
export async function loadRecords(): Promise<CacheRecord[]> {
  const { rows } = await query<{ key: string; generated_at: Date; imported_at: Date; provider: string; transport: string; payload: Record<string, unknown> }>("select key, generated_at, imported_at, provider, transport, payload from fx_tracker_cache order by key");
  return rows.map(row => ({ key: row.key, generatedAt: row.generated_at.toISOString(), importedAt: row.imported_at.toISOString(), provider: row.provider, transport: row.transport, payload: row.payload }));
}
