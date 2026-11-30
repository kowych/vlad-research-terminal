// Local files only. Used by the detached worker and before a runtime cutover.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
export const DAILY_SMA_RUNTIME_CONTRACT='td-sma-wire-v3-xau-ecb-world';
export class DailySmaRuntimeError extends Error {
 constructor(field,expected,observed){
  super(`Daily SMA runtime mismatch: ${field}; expected ${expected}; observed ${observed}`);
  this.detail={layer:'runtime',field,expected,observed};
 }
}
// Configuration readiness only: no DB writes, provider probes or quota changes.
export function inspectDailySmaCoverage(scope,catalog,sources){
 const fail=code=>{throw new DailySmaRuntimeError('coverage','unique known Daily IDs and matching native source identities',code);};
 if(!Array.isArray(scope?.instrumentIds)||!scope.instrumentIds.length||scope.instrumentIds.some(id=>typeof id!=='string'||!/^[-a-z0-9]+$/.test(id))||new Set(scope.instrumentIds).size!==scope.instrumentIds.length)fail('invalid-or-duplicate-scope');
 if(!Array.isArray(catalog?.instruments)||!Array.isArray(catalog?.series)||!Array.isArray(sources?.instruments))fail('invalid-catalog-or-sources');
 const instruments=new Map(catalog.instruments.map(i=>[i.id,i])),series=new Map(catalog.series.map(s=>[s.id,s])),bySource=new Map(sources.instruments.map(s=>[s.id,s]));
 if(instruments.size!==catalog.instruments.length||series.size!==catalog.series.length||bySource.size!==sources.instruments.length)fail('duplicate-catalog-or-source-id');
 const declared=new Set(sources.instruments.flatMap(s=>Object.keys(s.series??{}).map(tf=>s.id+':'+tf))),deferred=sources.deferredInputs??{};
 if(!deferred||Array.isArray(deferred)||typeof deferred!=='object'||Object.entries(deferred).some(([key,reason])=>!declared.has(key)||typeof reason!=='string'||!reason.trim()))fail('invalid-deferred-input');
 const inputs=[];
 for(const id of scope.instrumentIds){
  const instrument=instruments.get(id),source=bySource.get(id);
  if(!instrument||!source||!source.series?.H4)fail('missing-instrument-or-h4-source');
  if(({fx:'fx',crypto:'crypto',metal:'commodity'})[source.kind]!==instrument.assetClass||source.symbol!==instrument.label)fail('source-instrument-mismatch');
  for(const [tf,slug] of Object.entries(source.series)){
   const definition=series.get(slug),session=source.kind==='crypto'?'crypto-utc-24x7-v1':id==='xau-usd'&&tf==='D1'?'td-xau-sydney-day-v1':'twelve-data-utc-provider-v1';
   if(!['H4','D1'].includes(tf)||source.kind==='fx'&&tf!=='H4'||!definition||definition.instrumentId!==id||definition.providerId!=='twelve-data'||definition.providerSymbol!==source.symbol||definition.timeframe!==tf||definition.sessionId!==session||definition.unit!==(instrument.quoteCurrency??instrument.unit)||definition.kind!=='provider-ohlc')fail('native-series-identity-mismatch');
   const key=id+':'+tf;if(!Object.hasOwn(deferred,key))inputs.push(key);
  }
 }
 const ids=new Set(scope.instrumentIds);
 return {instruments:scope.instrumentIds.length,activeInputs:inputs.length,inputKeys:inputs,deferredInputs:Object.keys(deferred).filter(key=>ids.has(key.split(':')[0])),journalOnlyFx:catalog.instruments.filter(i=>i.assetClass==='fx'&&i.baseCurrency&&i.quoteCurrency&&!ids.has(i.id)).map(i=>({id:i.id,hasNativeH4:catalog.series.some(s=>s.instrumentId===i.id&&s.timeframe==='H4'&&s.providerId==='twelve-data'),hasSmaSource:bySource.has(i.id)}))};
}
export async function checkDailySmaRuntime(root=process.cwd()){
 let manifest;
 try{manifest=JSON.parse(await readFile(path.join(root,'data/daily-sma-runtime.json'),'utf8'));}
 catch{throw new DailySmaRuntimeError('manifest',DAILY_SMA_RUNTIME_CONTRACT,'missing-or-invalid');}
 if(manifest.contract!==DAILY_SMA_RUNTIME_CONTRACT)throw new DailySmaRuntimeError('contract',DAILY_SMA_RUNTIME_CONTRACT,'unsupported');
 const required=['ingestion/daily_sma.py','ingestion/twelve_data.py','ingestion/price_location.py','ingestion/provider_quota.py','ingestion/provider_config.py','data/market-catalog.json','data/daily-sma-sources.json','data/daily-scope.json','lib/fx-tracker/manual-refresh.server.ts','lib/fx-tracker/daily-sma.server.ts','lib/fx-tracker/daily-sma.ts','scripts/daily-full-worker.mjs','scripts/check-daily-sma-runtime.mjs','components/DailySma.tsx','ingestion/macro_adapters.py','ingestion/macro_refresh.py','ingestion/news_countries.py','ingestion/news_selection.py','ingestion/classify_news.py'];
 if(!manifest.files||required.some(f=>!Object.hasOwn(manifest.files,f)))throw new DailySmaRuntimeError('files','complete SMA acquisition slice','incomplete');
 for(const [file,expected] of Object.entries(manifest.files)){
  if(!/^[\w./-]+$/.test(file)||file.startsWith('/')||file.split('/').includes('..')||!/^[a-f0-9]{64}$/.test(expected))throw new DailySmaRuntimeError('manifest-entry','relative file and SHA256','invalid');
  let observed;
  try{observed=createHash('sha256').update(await readFile(path.join(root,file))).digest('hex');}
  catch{throw new DailySmaRuntimeError(file,expected,'missing');}
  if(observed!==expected)throw new DailySmaRuntimeError(file,expected,observed);
 }
 const [scope,catalog,sources]=await Promise.all(['data/daily-scope.json','data/market-catalog.json','data/daily-sma-sources.json'].map(async file=>JSON.parse(await readFile(path.join(root,file),'utf8'))));
 return {contract:manifest.contract,files:Object.keys(manifest.files).length,matched:true,coverage:inspectDailySmaCoverage(scope,catalog,sources)};
}
if(process.argv[1]?.endsWith('/check-daily-sma-runtime.mjs')){
 try{if(process.argv.length>3)throw Error('Use check-daily-sma-runtime.mjs [runtime-directory]');console.log(JSON.stringify(await checkDailySmaRuntime(process.argv[2]??process.cwd())));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
