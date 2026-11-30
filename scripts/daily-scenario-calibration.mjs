// Read-only calibration artifact for the existing local markup preview.
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {moduleUrl} from './server-module-loader.mjs';
const root=process.cwd(),req=createRequire(import.meta.url);
const args=process.argv.slice(2),index=args.indexOf('--out');
assert(args.includes('--read-working')&&index>=0&&args[index+1],'Usage: node scripts/daily-scenario-calibration.mjs --read-working --out /tmp/research-strategy/view');
const output=path.resolve(args[index+1]);assert(output.startsWith('/tmp/')||output.startsWith('/private/tmp/'),'Calibration output must stay in a local temporary preview, outside public export');
req('@next/env').loadEnvConfig(root,false,{info(){},error(){}});
const source=new URL(process.env.DATABASE_URL);assert.equal(source.port,'5432');assert.equal(source.pathname,'/muklanovich_research');
const db=new(req('pg').Client)({connectionString:source.href,options:'-c default_transaction_read_only=on -c statement_timeout=30000'});
const api=await import(moduleUrl(new URL('../lib/research/daily-scenario-detectors.ts',import.meta.url)));
const {closedPoiBar}=await import(moduleUrl(new URL('../lib/market/price-location.ts',import.meta.url)));
const stamp=Date.parse,ids=['eur-usd','usd-jpy'],asOf=new Date().toISOString();let rows,health;
await db.connect();try{
 await db.query('begin isolation level repeatable read read only');
 rows=(await db.query(`select v.id::text,v.input_revision_id::text "inputId",v.series_slug series,v.bar_start::text start,v.bar_end::text "end",v.open,v.high,v.low,v.close,r.available_at::text "availableAt",r.generated_at::text "collectedAt" from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id where v.series_slug=any($1::text[]) and r.available_at<=$2 and r.generated_at<=$2 and v.bar_start<=$2 and v.bar_start>=$2::timestamptz-interval '3 years 7 days' order by v.series_slug,v.bar_start,r.generated_at,r.available_at,r.id`,[ids.map(id=>id+'.twelvedata.poi.h4.v1'),asOf])).rows.map(b=>({...b,...Object.fromEntries(['start','end','availableAt','collectedAt'].map(k=>[k,new Date(b[k]).toISOString()]))}));
 health=(await db.query(`select cache_key key,available_at::text available,generated_at::text generated,jsonb_array_length(coalesce(payload->'rejected','[]'::jsonb))::int rejected from market_input_revisions where cache_key=any($1::text[]) and available_at<=$2 and generated_at<=$2 order by generated_at desc,available_at desc,id desc`,[ids.flatMap(id=>['poi:'+id+':H4','poi:'+id+':H4:history']),asOf])).rows;
 await db.query('rollback');
}finally{await db.end();}
let actualPrefixChecks=0;
const bundle={version:api.DETECTOR_VERSION,asOf,source:'Сохранённые H4 Twelve Data — без обращения к поставщику',session:'D1: six native H4 intervals, 07:00 Australia/Sydney; DST; not verified against TradingView/broker D1',variants:api.CALIBRATION_VARIANTS,evidence:{},instruments:[]};
const efficiency=(bars,n)=>{const c=bars.slice(-n-1);if(c.length!==n+1)return null;const net=c.at(-1).close-c[0].close,path=c.slice(1).reduce((s,b,i)=>s+Math.abs(b.close-c[i].close),0);return {net,er:path?Math.abs(net)/path:0};};
for(const id of ids){
 const revisions=rows.filter(b=>b.series===id+'.twelvedata.poi.h4.v1'),full=api.scenarioSeries(revisions,asOf),d=full.D1,h=full.H4.filter(b=>closedPoiBar(b,'H4',asOf));
 const candidates=d.slice(Math.max(61,d.length-252)).map(b=>{
  const daily=d.filter(x=>x.end<=b.end),hourly=h.filter(x=>x.end<=b.end),short=efficiency(daily,30),long=efficiency(daily,60),lower=efficiency(hourly,12);
  return {through:b.end,short,long,lower};
 }).filter(x=>x.short&&x.long&&x.lower);
 assert(candidates.length,'Insufficient retained history for '+id);
 const trend=[...candidates].sort((a,b)=>b.short.er-a.short.er||b.through.localeCompare(a.through))[0];
 const separated=candidates.filter(x=>Math.abs(stamp(x.through)-stamp(trend.through))>45*86400000);
 const range=[...(separated.length?separated:candidates)].sort((a,b)=>a.short.er-b.short.er||b.through.localeCompare(a.through))[0];
 const opposing=candidates.filter(x=>x.long.net*x.lower.net<0);
 const pullback=[...opposing].sort((a,b)=>b.long.er*b.lower.er-a.long.er*a.lower.er||b.through.localeCompare(a.through))[0];
 const samples=[{id:'direction',label:'Направленное движение',...trend,selection:'Максимальный D1 ER30 среди последних252 пригодных дневных срезов'},...(pullback?[{id:'pullback',label:'Различие движений / откат',...pullback,selection:'Противоположные изменения за60 D1 /12 H4; наибольшее произведение их эффективностей. Это не подтверждение коррекции/разворота.'}]:[]),{id:'range',label:'Диапазон / слабое чистое движение',...range,selection:'Минимальный D1 ER30, отдельно от направленного примера; описательная выборка, не торговый фильтр'},{id:'latest',label:'Последний сохранённый срез',through:d.at(-1).end,selection:'Последний полный исследовательский день Sydney'}];
 const last=d.at(-1).end;
 const boundaries=[];
 for(const tf of ['H4','D1']){
  const result=api.detectScenario({instrumentId:id,timeframe:tf,bars:full[tf],lifecycleBars:full.H4,priceThrough:last,knowledgeCutoff:asOf,variant:api.CALIBRATION_VARIANTS[1]});
  const recent=result.zones.filter(z=>stamp(z.formation.formedAt)>stamp(last)-365*86400000);
  const extras=recent.filter(z=>z.formation.movementAtr<1||z.formation.bodyFraction!==null&&z.formation.bodyFraction<.6);
  const nearest=[...extras].sort((a,b)=>Math.abs(a.formation.movementAtr-1)-Math.abs(b.formation.movementAtr-1)||b.formation.formedAt.localeCompare(a.formation.formedAt))[0];
  if(nearest){const f=nearest.formation,confirmed=full[tf].findIndex(b=>b.end===f.confirmedAt),through=full[tf][Math.min(full[tf].length-1,confirmed+(tf==='H4'?16:8))].end;
   boundaries.push({id:'boundary-'+tf,label:'Пограничный '+tf,through,selection:'Есть в B, но отсутствует в A; движение/ATR ближе всего к1 среди примеров последних365 дней',focusId:f.id,focus:{tf,kind:f.kind,movementAtr:f.movementAtr,bodyFraction:f.bodyFraction,formedAt:f.formedAt,low:f.low,high:f.high}});
  }
 }
 samples.push(...boundaries);
 const views=[];
 for(const sample of samples)for(const mode of ['retrospective','known']){
  const knowledge=mode==='known'?sample.through:asOf;
  const selected=api.scenarioSeries(revisions,knowledge),results={};
  const currentHealth=['poi:'+id+':H4','poi:'+id+':H4:history'].map(key=>health.find(r=>r.key===key&&stamp(r.available)<=stamp(knowledge)&&stamp(r.generated)<=stamp(knowledge)));
  const qualityIssues=currentHealth.filter(r=>r?.rejected>0).map(r=>'source-quarantine: '+r.rejected+' rejected rows in '+r.key);

  for(const tf of ['H4','D1']){
   const result=api.detectScenario({instrumentId:id,timeframe:tf,bars:selected[tf],lifecycleBars:selected.H4,priceThrough:sample.through,knowledgeCutoff:knowledge,qualityIssues,variant:api.CALIBRATION_VARIANTS[0]});
   const other=api.detectScenario({instrumentId:id,timeframe:tf,bars:selected[tf],lifecycleBars:selected.H4,priceThrough:sample.through,knowledgeCutoff:knowledge,qualityIssues,variant:api.CALIBRATION_VARIANTS[1]});
   for(const z of result.zones){const common=other.zones.find(p=>p.formation.id===z.formation.id);assert(common,'A must be a subset of B');assert.deepEqual(common.formation,z.formation);}
   const prefixBar=result.bars.at(-20);
   if(mode==='retrospective'&&prefixBar){
    const prefix=api.detectScenario({instrumentId:id,timeframe:tf,bars:selected[tf],lifecycleBars:selected.H4,priceThrough:prefixBar.end,knowledgeCutoff:knowledge,qualityIssues,variant:api.CALIBRATION_VARIANTS[0]});
    for(const z of prefix.zones){const later=result.zones.find(p=>p.formation.id===z.formation.id);assert(later);assert.deepEqual(later.formation,z.formation,'Future bars changed a confirmed historical formation');if(z.lifecycle.firstObservedTouch)assert.deepEqual(later.lifecycle.firstObservedTouch,z.lifecycle.firstObservedTouch);}
    actualPrefixChecks++;
   }
   const display=full[tf].filter(b=>closedPoiBar(b,tf,asOf)&&b.end<=sample.through).slice(-(tf==='H4'?80:60));
   const min=display[0]?.start??sample.through;
   const compact=r=>{
    const keep=new Set([...r.structure.highs,...r.structure.lows].map(x=>x.id));
    const visible=r.zones.filter(z=>z.formation.formedAt>=min||keep.has(z.formation.id));
    for(const b of [...r.bars,...visible.flatMap(z=>z.formation.evidence)])bundle.evidence[b.id]=b;
    return {structure:r.structure,issues:r.issues,allCount:r.zones.length,zones:visible.map(z=>({...z,formation:{...z.formation,evidence:z.formation.evidence.map(b=>b.id)}}))};
   };
   const closed=result.bars.filter(b=>b.start>=min);
   const knownIds=new Set(closed.map(b=>b.id));
   for(const b of display)bundle.evidence[b.id]=b;
   results[tf]={displayIds:display.map(b=>b.id),knownIds:[...knownIds],A:compact(result),B:compact(other)};
  }
  views.push({sample:sample.id,mode,priceThrough:sample.through,knowledgeCutoff:knowledge,results});
 }
 bundle.instruments.push({id,revisionRows:revisions.length,closedH4:h.length,reconstructedD1:d.length,samples,views,boundaries:boundaries.map(x=>x.focus)});
 console.log(JSON.stringify({instrument:id,revisions:revisions.length,h4:h.length,d1:d.length,samples:samples.map(s=>({id:s.id,through:s.through,er30:s.short?.er,d1Net60:s.long?.net,h4Net12:s.lower?.net})),boundaries:boundaries.map(x=>x.focus)}));
}
await mkdir(output,{recursive:true});
await writeFile(path.join(output,'calibration-data.json'),JSON.stringify(bundle));
await writeFile(path.join(output,'index.html'),await readFile('scripts/daily-scenario-calibration.html','utf8'));
console.log(JSON.stringify({output,asOf,readOnly:true,actualPrefixChecks,providerRequests:0,aiCalls:0}));
