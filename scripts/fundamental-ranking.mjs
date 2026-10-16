// Explicit retained research workflow; no paid model calls, acquisition or page-write API.
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {moduleUrl} from './server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const args=process.argv.slice(2),mode=args.shift();
const allowed={prepare:['--output'],candidate:['--run','--file'],review:['--candidate','--file'],publish:['--run']};
const options={};
if(!allowed[mode]||args.length%2)throw Error('Usage: fundamental:ranking prepare --output PATH | candidate --run UUID --file PATH | review --candidate UUID --file PATH | publish --run UUID');
for(let i=0;i<args.length;i+=2){if(!allowed[mode].includes(args[i])||options[args[i]])throw Error('Invalid or repeated option');options[args[i]]=args[i+1];}
if(allowed[mode].some(k=>!options[k]))throw Error('Missing required option');
for(const k of ['--run','--candidate'])if(options[k]&&!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(options[k]))throw Error('Invalid identity');
const api=await import(moduleUrl(new URL('../lib/research/currency-ranking.server.ts',import.meta.url)));
try {
 if(mode==='prepare'){
  const run=await api.prepareRankingRun();
  await writeFile(options['--output'],JSON.stringify(run,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log('Prepared retained run '+run.runId+'. No model called or rating published.');
 }else if(mode==='candidate'||mode==='review'){
  const raw=await readFile(options['--file'],'utf8');if(Buffer.byteLength(raw)>1024*1024)throw Error('Input exceeds limit');
  const payload=JSON.parse(raw);
  const result=mode==='candidate'?await api.recordCandidate(options['--run'],payload):await api.recordReview(options['--candidate'],payload);
  console.log(JSON.stringify(result));
 }else console.log(JSON.stringify(await api.publishRanking(options['--run'])));
}catch(error){console.error(error.message?.match(/^(Unknown|Candidate rejected|Evidence changed|Incomplete comparison|Publication withheld|Input exceeds)/)?error.message:'Ranking action failed; saved facts and history retained.');process.exitCode=1;}
finally{await globalThis.macroPool?.end();}
