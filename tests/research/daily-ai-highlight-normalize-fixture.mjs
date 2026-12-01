import {readFile} from 'node:fs/promises';
export const baseline=JSON.parse(await readFile('backups/daily-ai-highlight-normalize-20261112/original-before.json'));
export async function seedCorrectionFixture(db){
 for(const r of baseline.stages)await db.query('insert into fundamental_assessment_runs(id,cutoff,evidence_hash,rubric_version,packet,created_at) values($1,$2,$3,$4,$5,$6)',[r.id,r.cutoff,r.evidence_hash,'daily-ai-v1',r.packet,r.created_at]);
 for(const r of baseline.responses)await db.query("insert into fundamental_agent_responses(run_id,context_id,role,prompt_hash,payload,invocation,created_at) values($1,$2,'analyst',$3,$4,$5,$6)",[baseline.id,r.context_id,'0'.repeat(64),r.payload,r.invocation,r.created_at]);
 for(const r of baseline.ledger)await db.query('insert into fundamental_ai_budget_events(id,run_id,invocation_id,phase,reserved_microusd,actual_microusd,metadata,created_at) values($1,$2,$3,$4,$5,$6,$7,$8)',[r.id,r.run_id,r.invocation_id,r.phase,r.reserved_microusd,r.actual_microusd,r.metadata,r.created_at]);
 await db.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,$2,'Daily AI','owner-manual',$3)",[baseline.cache.key,baseline.cache.generated_at,baseline.cache.payload]);
}
