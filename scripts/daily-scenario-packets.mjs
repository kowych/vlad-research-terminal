// Explicit read-only artifact generation; never run on page GET or Refresh.
import {createRequire} from 'node:module';
import {mkdir,rename,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {moduleUrl} from './server-module-loader.mjs';
const req=createRequire(import.meta.url),args=process.argv.slice(2),index=args.indexOf('--out');
assert(args.includes('--read-working')&&index>=0&&args[index+1],'Usage: node scripts/daily-scenario-packets.mjs --read-working --out /tmp/research-scenario-private');
const output=path.resolve(args[index+1]);assert(/^\/(?:private\/)?tmp\/research-scenario-private(?:[-/]|$)/.test(output),'Packets must remain in a private temporary directory, not the public calibration server');
req('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const source=new URL(process.env.DATABASE_URL);assert.equal(source.port,'5432');assert.equal(source.pathname,'/muklanovich_research');
const db=new(req('pg').Client)({connectionString:source.href,options:'-c default_transaction_read_only=on -c statement_timeout=30000'});
const {collectScenarioPackets}=await import(moduleUrl(new URL('../lib/research/daily-scenario-source.server.ts',import.meta.url)));
const cutIndex=args.indexOf('--cutoff'),sample=args.includes('--historical')?'historical':'current';
assert(sample!=='historical'||cutIndex>=0,'Historical sample requires --cutoff');
const cutoff=cutIndex>=0?new Date(args[cutIndex+1]).toISOString():new Date().toISOString();assert(cutIndex<0||sample==='historical','Explicit cutoff requires --historical');
let result,display;
await db.connect();try{await db.query('begin isolation level repeatable read read only');result=await collectScenarioPackets(db,cutoff);display=(await db.query("select payload from fx_tracker_cache where key='daily:manual:display' and generated_at<=$1",[cutoff])).rows[0]?.payload;await db.query('rollback');}finally{await db.end();}
await mkdir(output,{recursive:true,mode:0o700});
for(const packet of result.packets){const target=path.join(output,packet.pair+(sample==='historical'?'.historical':'')+'.json');await writeFile(target+'.tmp',JSON.stringify(packet),{mode:0o600});await rename(target+'.tmp',target);}
if(display&&sample==='current')await writeFile(path.join(output,'display.json'),JSON.stringify(display),{mode:0o600});
await writeFile(path.join(output,sample==='historical'?'world.historical.json':'world.json'),JSON.stringify(result.world),{mode:0o600});
console.log(JSON.stringify({sample,cutoff,output,readOnly:true,providerRequests:0,aiCalls:0,limitations:result.sourceLimitations,packets:result.packets.map(p=>({pair:p.pair,status:p.status,size:p.size,timeframes:Object.fromEntries(Object.entries(p.timeframes).map(([tf,v])=>[tf,{status:v.status,last:v.lastClosedAt,expected:v.expectedClosedAt,ohlc:v.ohlc.length,zones:v.zones.length,structure:v.structure.state,issues:v.issues}])),news:p.news.items.length,newsMissingLegs:p.news.missingLegs,macro:p.macro.map(m=>({currency:m.currency,missing:m.missing,stale:m.stale})),monetary:p.monetary?.status,calendarRiskKnown:p.calendar.riskKnown}))}));
