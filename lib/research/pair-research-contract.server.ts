import 'server-only';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import config from '@/data/fundamental-ai-config.json';
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const files=['lib/research/pair-research-contract.server.ts','lib/research/pair-packet.server.ts','lib/research/pair-research-fingerprint.ts','lib/research/pair-data-standard.ts','lib/research/pair-claims.ts','lib/research/fundamental-pair-study.mjs','lib/research/pair-research.ts','lib/research/pair-research.server.ts','lib/research/pair-research-queue.ts','lib/research/daily-universe.ts','lib/research/currency-research-facts.ts','lib/research/release-readiness.ts','lib/research/currency-policy-context.ts','lib/research/currency-policy-context.server.ts','lib/research/fundamental-ai.ts','lib/market/daily-bias.ts','lib/market/daily-risk.ts','lib/calendar/schedule.ts','lib/calendar/view.ts','lib/market/price-location.ts','lib/market/price-location.server.ts','lib/fx-tracker/calculations.js','lib/market/utc-session.ts','lib/market/fx-session-clock.mjs','data/price-location.json','data/currency-policy-publishers.json','data/fundamental-ai-config.json','data/market-catalog.json','data/monetary-support-v5.json','data/monetary-economies.json','data/daily-bias-v3.json','lib/market/currency-bias.ts','lib/research/monetary-support.server.ts','lib/research/monetary-expectations.ts','lib/research/rate-expectations.ts','lib/research/rate-expectations.server.ts'];
export async function activeResearchContract(){
 const prompts={analyst:await readFile('docs/prompts/pair-analyst-v2.md','utf8'),verifier:await readFile('docs/prompts/pair-verifier-v2.md','utf8')};
 const methodologyHash=hash(await Promise.all([...files,'lib/research/review-headroom.ts','lib/news/context.ts'].map(async path=>[path,hash(await readFile(path,'utf8'))])));
 return {methodologyHash,prompts,hash:hash({methodologyHash,prompts,model:config.model,reasoning:'low',contract:'pair-research-v4'})};
}
