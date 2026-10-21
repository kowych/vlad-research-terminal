import './macro-worker-env.mjs';
import {moduleUrl} from './server-module-loader.mjs';
const args=process.argv.slice(2);
if(!args.length||!['--plan','--pilot','--run','--job','--review-run','--pairs'].includes(args[0])||(['--job','--review-run'].includes(args[0])?(!/^[-\da-f]{36}$/i.test(args[1]??'')||args.length!==2):args[0]==='--pairs'?(!/^[a-z,-]+$/.test(args[1]??'')||args.length!==2):args.length!==1))throw Error('Usage: daily:research -- --plan|--pilot|--run|--job UUID');
try{
 const api=await import(moduleUrl(new URL('../lib/research/pair-research.server.ts',import.meta.url)));
 if(args[0]==='--plan'){
  const p=await api.researchPlan();
  console.log(JSON.stringify({pairs:p.packet.pairs.map(p=>({id:p.id,marketCurrent:p.marketCurrent,monetary:p.monetary,missing:p.missing})),maximumUsd:p.bounds.total/1e6,fingerprint:p.fingerprint,dailyUsd:api.pairConfig.dailyUsd}));
 }else console.log(JSON.stringify(await api.runDailyPairResearch({pilot:args[0]==='--pilot',reviewRun:args[0]==='--review-run'?args[1]:undefined,only:args[0]==='--pairs'?args[1].split(','):undefined,refreshJobId:args[0]==='--job'?args[1]:undefined})));
}catch{console.error('Pair research unavailable; retained results remain.');process.exitCode=1;}
finally{await globalThis.macroPool?.end();}
