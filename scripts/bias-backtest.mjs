// Explicit offline research command. No collectors, migrations or production writes.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {loadHistory,d1Comparison,sha256,shiftDay,weekday} from '../lib/research/bias-data.mjs';
import {runReplay,signalsForDate,biasDirection,savedAvailability} from '../lib/research/bias-replay.mjs';
import {summarize,pairedAblation} from '../lib/research/bias-summary.mjs';
import {runNativeD1} from '../lib/research/bias-native.mjs';
import {renderReport,renderMarkdown,csv} from '../lib/research/bias-report.mjs';
import {calculateTracker} from '../lib/fx-tracker/calculations.js';
const root=fileURLToPath(new URL('../',import.meta.url)),require=createRequire(import.meta.url);
async function savedAudit(){
 require('@next/env').loadEnvConfig(root,false,{info(){},error(){}});const {Client}=require('pg');const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
 try{await db.connect();await db.query('begin isolation level repeatable read read only');
  const {rows}=await db.query("select id::text,as_of::text,published_at::text,manifest->'inputs' inputs,payload->'input' input,payload->'analysis'->'cards' cards from instrument_context_versions where rule_version='tracker-legacy-v1/context-v5' and published_at<=now() and as_of<=now() order by published_at");
  let comparedCards=0,mismatches=0;const evidence=[];
  for(const r of rows){const fresh=calculateTracker(r.input,new Date(r.as_of).toISOString());for(const card of r.cards){comparedCards++;const found=fresh.cards.find(c=>c.pair===card.pair);if(!found||card.verdict!==found.verdict||JSON.stringify(card.closeBias)!==JSON.stringify(found.closeBias))mismatches++;evidence.push({contextId:r.id,availableAt:savedAvailability({asOf:r.as_of,publishedAt:r.published_at,inputs:r.inputs}),pair:card.pair,bias:biasDirection(card),two:card.closeBias?.sig??null,outcomeStatus:'withheld-no-intraday-outcome-data'});}}
  await db.query('rollback');return {contexts:rows.length,comparedCards,mismatches,evidence};
 }finally{await db.end();}
}
try{
 const args=process.argv.slice(2),options={};for(let i=0;i<args.length;i++){const key=args[i];if(key==='--saved')options.saved=true;else if(['--vault','--output','--explain-date'].includes(key)&&args[i+1]&&!args[i+1].startsWith('--'))options[key.slice(2)]=args[++i];else throw Error('Usage: npm run bias:backtest -- [--vault PATH] [--output NEW_DIRECTORY] [--saved] [--explain-date YYYY-MM-DD]');}
 if(options['explain-date']&&!/^\d{4}-\d{2}-\d{2}$/.test(options['explain-date']))throw Error('Invalid explanation date');
 const config=JSON.parse(await readFile(path.join(root,'data/bias-study-v1.json'),'utf8'));
 const history=loadHistory(path.resolve(options.vault??path.join(os.homedir(),'Documents/Brain')),config);
 const output=path.resolve(options.output??path.join(root,'reports/bias',new Date().toISOString().replaceAll(':','-')+'-'+randomUUID().slice(0,8)));
 const engine=await readFile(path.join(root,'lib/fx-tracker/calculations.js'));
 const implementationHashes={};for(const file of ['data/bias-study-v1.json','lib/fx-tracker/calculations.js','lib/research/bias-data.mjs','lib/research/bias-replay.mjs','lib/research/bias-summary.mjs','lib/research/bias-report.mjs','lib/research/bias-native.mjs','scripts/bias-backtest.mjs'])implementationHashes[file]=sha256(await readFile(path.join(root,file)));
 const manifest={status:'initialised',implementationHashes,version:config.version,createdAt:new Date().toISOString(),config,sessionPolicy:'warsaw-observed-weekday-h1-v1',engineSha256:sha256(engine),sources:history.sources,quality:Object.fromEntries(Object.entries(history.series).map(([p,s])=>[p,s.stats])),nativeD1Comparison:d1Comparison(path.resolve(options.vault??path.join(os.homedir(),'Documents/Brain')),history.series),saved:null};
 // Freeze configuration and source identities before examining outcomes. Never overwrite an earlier run.
 await mkdir(path.dirname(output),{recursive:true});await mkdir(output);await writeFile(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx',mode:0o600});
 console.log('Offline replay: '+output);
 const replay=runReplay(history.series,config,{onProgress:(i,n)=>{if(i%300===0)console.log(`Replay ${i}/${n} dates`);}});
 const dates=Object.values(history.series).flatMap(s=>[...s.days.keys()]).sort(),grid=[];for(let d=dates[0];d<=dates.at(-1);d=shiftDay(d,1))if(weekday(d))grid.push(d);
 console.log('Summarising '+replay.rows.length+' matched observations');
 const summary=summarize(replay.rows,grid,config),ablation=pairedAblation(replay.rows,grid,config);
 const native=runNativeD1(path.resolve(options.vault??path.join(os.homedir(),'Documents/Brain')),config),nativeDates=native.rows.map(r=>r.date).sort(),nativeGrid=[];for(let d=nativeDates[0];d<=nativeDates.at(-1);d=shiftDay(d,1))if(weekday(d))nativeGrid.push(d);
 const nativeSummary=summarize(native.rows,nativeGrid,config);manifest.nativeClosedD1={sources:native.sources,skips:native.skips,observations:native.rows.length,policy:config.nativeClosedD1};
 const saved=options.saved?await savedAudit():null;if(saved?.mismatches)throw Error('Saved Daily replay mismatch; results withheld');
 manifest.status='complete';manifest.skips=replay.skips;manifest.candidateDates=replay.candidateDates;manifest.observations=replay.rows.length;manifest.signals=replay.signals.length;manifest.saved=saved?{contexts:saved.contexts,comparedCards:saved.comparedCards,mismatches:saved.mismatches}:null;
 const write=(name,value)=>writeFile(path.join(output,name),value,{flag:'wx',mode:0o600});
 await write('observations.csv',csv(replay.rows));await write('signals.json',JSON.stringify(replay.signals));await write('summary.json',JSON.stringify({summary,ablation,nativeSummary},null,2));
 if(saved)await write('saved-daily.json',JSON.stringify(saved,null,2));
 if(options['explain-date'])await write('explanation.json',JSON.stringify(signalsForDate(history.series,options['explain-date'],config),null,2));
 await write('observations-native-d1.csv',csv(native.rows));
 await write('report.html',renderReport({manifest,summary,ablation,saved,nativeSummary}));
 await write('report.md',renderMarkdown({manifest,summary,ablation,saved,nativeSummary}));
 await writeFile(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600});
 console.log(JSON.stringify({report:path.join(output,'report.html'),signals:replay.signals.length,observations:replay.rows.length,saved:manifest.saved,goldPrimaryAblation:ablation}));
}catch(e){console.error(e.message?.includes('Usage:')?e.message:'Backtest stopped. '+(e.message?.includes('Conflicting')?e.message:'Inspect input contracts, output directory and local database; no live data was changed.'));process.exitCode=1;}
