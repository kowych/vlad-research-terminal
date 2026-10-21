// Explicit local research; no database, network or model calls.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import path from 'node:path';
import {timingCases,verifyTimingReview,timingImpact} from '../lib/research/policy-timing-audit.mjs';
import {runHtfStudy,summarizeHtf} from '../lib/research/fundamental-htf-study.mjs';
const args=process.argv.slice(2);if(args.length!==2||args[0]!=='--output')throw Error('Usage: node scripts/policy-timing-audit.mjs --output NEW_DIRECTORY');
const output=path.resolve(args[1]),source='reports/fundamental-pairs/2026-10-17-htf-v2',hash=x=>createHash('sha256').update(x).digest('hex');
const get=async file=>JSON.parse(await readFile(file,'utf8'));
const protocol=await get(source+'/protocol.json'),completed=await get(source+'/completed.json');
for(const [file,expected] of Object.entries(completed.artifacts))if(hash(await readFile(source+'/'+file))!==expected)throw Error('Original study changed');
const inputPath=protocol.config.inputDirectory+'/inputs.json';if(hash(await readFile(inputPath))!==protocol.inputHash)throw Error('Input changed');
const input=await get(inputPath),rows=await get(source+'/observations.json'),decisions=await get(source+'/decisions.json');
const main={rows:rows.main,decisions:decisions.main},alternative={rows:rows.sensitivity,decisions:decisions.sensitivity};
const reviewPath='data/policy-timing-review-2026-10-17.json',review=await get(reviewPath),cases=timingCases(input,main,alternative),verification=verifyTimingReview(cases,review);
const replay=runHtfStudy(input,protocol.config,protocol.method,1);
// JSON retention normalizes JavaScript -0 to 0. Compare the retained representation.
const retained=value=>JSON.parse(JSON.stringify(value));
if(!isDeepStrictEqual(retained(replay.rows),alternative.rows)||!isDeepStrictEqual(retained(replay.decisions),alternative.decisions))throw Error('Completed-day replay differs');
const summary=summarizeHtf(replay.rows,protocol.config),saved=await get(source+'/summary.json');
if(!isDeepStrictEqual(retained(summary),saved.sensitivity))throw Error('Completed-day summaries differ');
await mkdir(path.dirname(output),{recursive:true});await mkdir(output);
const write=(name,value)=>writeFile(path.join(output,name),JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
await write('cases.json',cases);await write('reviewed-events.json',review);await write('summary.json',summary);
const result={status:'complete',checkedAt:new Date().toISOString(),source,inputHash:protocol.inputHash,
 changedRows:cases.changes.length,primaryChangedRows:cases.changes.filter(r=>r.period==='primary').length,affectedEntries:cases.entries.length,
 verification,impact:timingImpact(main,alternative),completedDayReplayExact:true,
 conclusion:'The 14-day lag excludes already-announced/effective policy changes in the disputed cases. The previous-completed-day reconstruction reproduces the original 1-day sensitivity; no stable incremental edge is established.',
 limits:'Only disputed event dates were verified; the whole history is still current-vintage. No same-day announcement/price timing, complete as-released archive, strategy returns or causal claim.',
 productionWrites:0,modelCalls:0,implementation:{}};
for(const file of [reviewPath,'lib/research/policy-timing-audit.mjs','scripts/policy-timing-audit.mjs','lib/research/fundamental-htf-study.mjs'])result.implementation[file]=hash(await readFile(file));
await write('audit.json',result);console.log(JSON.stringify({...result,implementation:undefined}));
