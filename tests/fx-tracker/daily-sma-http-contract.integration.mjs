import '../_support/database-test.mjs';
import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const runtimeRoot=process.env.SMA_RUNTIME_UNDER_TEST??process.cwd();
const {moduleUrl}=await import(pathToFileURL(runtimeRoot+'/scripts/server-module-loader.mjs'));
const db=await createCurrentTestDatabase();globalThis.macroPool=db.pool;
const load=name=>import(moduleUrl(pathToFileURL(runtimeRoot+'/lib/fx-tracker/'+name+'.ts')));
const {collectDailySma,updateDailySma,readDailySma}=await load('daily-sma.server'),{visibleSmaFrame}=await load('daily-sma'),{SMA_SOURCES}=await load('daily-sma-inputs');
async function acquire(keys,mode='up'){
 const job=randomUUID();await db.pool.query("insert into fx_tracker_refresh_jobs(id,status) values($1,'running')",[job]);
 const result=await new Promise((resolve,reject)=>{const p=spawn(process.env.FX_TRACKER_PYTHON||'.venv/bin/python',['-B','tests/fx-tracker/sma-acquisition-fixture.py',JSON.stringify(keys),mode],{env:{...process.env,DATABASE_URL:db.url,RESEARCH_DAILY_JOB_ID:job},stdio:['ignore','pipe','pipe']});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.once('error',reject);p.once('close',code=>{try{assert.equal(code,0,err);resolve(JSON.parse(out));}catch(e){reject(e);}});});
 await db.pool.query("update fx_tracker_refresh_jobs set status='partial',finished_at=clock_timestamp() where id=$1",[job]);return {job,...result,keys};
}
try{
 const gap=await acquire(['btc-usd:H4'],'gap');assert.equal(gap.inputs[0].status,'received');let board=await collectDailySma(new Date().toISOString());assert.equal(board['btc-usd'].attempt.H4.status,'unavailable');assert.match(board['btc-usd'].attempt.H4.reason,/Gap/);
 const thin=await acquire(['eth-usd:H4'],'thin');assert.equal(thin.inputs[0].status,'received');board=await collectDailySma(new Date().toISOString());assert.equal(board['eth-usd'].attempt.H4.status,'unavailable');assert.match(board['eth-usd'].attempt.H4.reason,/20/);
 const xauGap=await acquire(['xau-usd:H4'],'xau-weekend-gap');assert.equal(xauGap.inputs[0].status,'received');let xauCheck=await collectDailySma(new Date().toISOString());assert.equal(xauCheck['xau-usd'].attempt.H4.status,'unavailable');assert.match(xauCheck['xau-usd'].attempt.H4.reason,/Gap/);
 const xauWindow=await acquire(['xau-usd:H4'],'xau-weekend');
 assert.equal(xauWindow.inputs[0].status,'received');
 const xauReceipt=(await db.pool.query("select payload from fx_tracker_cache where key=$1",[xauWindow.inputs[0].receiptKey])).rows[0].payload;
 assert.equal(xauReceipt.request.outputsize,150);assert(xauReceipt.members[0].closedCount>=21);
 await updateDailySma(xauWindow.job,xauWindow.inputs,xauWindow.keys);board=await readDailySma();
 assert.equal(board['xau-usd'].attempt.H4.status,'available','weekend raw slots must leave a continuous independent H4 window');assert.equal(board['xau-usd'].accepted.H4.cross.direction,'up');
 const keys=SMA_SOURCES.flatMap(s=>Object.keys(s.series).map(tf=>s.id+':'+tf));const good=await acquire(keys);assert.equal(good.status,'succeeded');assert.equal(good.fixtureRequests,4);assert.equal(good.fixtureCredits,20);assert.equal(good.fixtureReservedCredits,20);
 await updateDailySma(good.job,good.inputs,keys);board=await readDailySma();assert.equal(Object.keys(board).length,17);assert.equal(Object.values(board).filter(s=>s.attempt.dataStatus==='updated').length,17);
 for(const id of ['eur-usd','xau-usd','btc-usd','eth-usd'])assert.equal(visibleSmaFrame(board[id],'H4').bias,'Long');
 const oldD1=structuredClone(board['xau-usd'].accepted.D1);
 const xauPartial=await acquire(['xau-usd:H4','xau-usd:D1'],'missing-zone');await updateDailySma(xauPartial.job,xauPartial.inputs,xauPartial.keys);board=await readDailySma();
 assert.equal(board['xau-usd'].attempt.dataStatus,'partial');assert.equal(board['xau-usd'].attempt.H4.status,'available');assert.equal(board['xau-usd'].attempt.D1.status,'unavailable');

 const cryptoD1=await acquire(['btc-usd:D1','eth-usd:D1'],'crypto-null-zone');assert.equal(cryptoD1.status,'succeeded');
 await updateDailySma(cryptoD1.job,cryptoD1.inputs,cryptoD1.keys);board=await readDailySma();for(const id of ['btc-usd','eth-usd'])assert.equal(visibleSmaFrame(board[id],'D1').status,'available');
 const profileReceipts=(await db.pool.query("select payload from fx_tracker_cache where key like $1 and key like '%:final'",['daily:sma20:receipt:'+good.job+':%'])).rows.flatMap(r=>r.payload.members).filter(m=>['btc-usd','eth-usd'].includes(m.instrumentId)&&m.timeframe==='D1');assert.equal(profileReceipts.length,2);assert(profileReceipts.every(m=>m.timezoneBasis==='source-profile'&&m.exchangeTimezoneState==='absent'&&m.sourceTimeProfile==='td-crypto-utc-24x7-v1'));
 const nullReceipts=(await db.pool.query("select payload from fx_tracker_cache where key like $1 and key like '%:final'",['daily:sma20:receipt:'+cryptoD1.job+':%'])).rows.flatMap(r=>r.payload.members);assert(nullReceipts.every(m=>m.exchangeTimezoneState==='null'&&m.timezoneBasis==='source-profile'));
 const old=structuredClone(board['btc-usd'].accepted);
 const receiptRows=(await db.pool.query("select key,md5(payload::text) digest from fx_tracker_cache where key like $1 order by key",['daily:sma20:receipt:'+good.job+':%'])).rows;assert(receiptRows.length>4);
 const receipts=(await db.pool.query("select payload from fx_tracker_cache where key like $1 and key like '%:final'",['daily:sma20:receipt:'+good.job+':%'])).rows.map(r=>r.payload);assert.equal(receipts.length,4);assert.equal(receipts.flatMap(r=>r.transport).filter(e=>e.event==='reserved').reduce((n,e)=>n+e.reservedCredits,0),20);assert(receipts.every(r=>r.transport.some(e=>e.bodySha256&&e.reportedCreditsUsed!==null)));assert(receipts.flatMap(r=>r.members).every(m=>m.profile==='td-sma-time-v1'));
 const partial=await acquire(['btc-usd:H4','eth-usd:H4'],'btc-failed');assert.deepEqual(partial.inputs.map(r=>r.status),['failed','received']);assert.match(partial.inputs[0].reason,/td-provider-member-code/);await updateDailySma(partial.job,partial.inputs,partial.keys);board=await readDailySma();assert.deepEqual(board['btc-usd'].accepted,old);assert(board['btc-usd'].attempt.sourceErrors.some(r=>r.includes('receipt daily:sma20:receipt:')));
 for(const [mode,key,code]of [['wrong-symbol','btc-usd:H4','metadata-symbol'],['wrong-interval','btc-usd:H4','metadata-interval'],['malformed-meta','btc-usd:H4','shape-meta'],['unknown-status','btc-usd:H4','shape-status'],['wrong-zone','btc-usd:D1','time-exchange_timezone'],['wrong-zone','xau-usd:D1','time-exchange_timezone'],['missing-zone','xau-usd:D1','time-exchange_timezone'],['offset','btc-usd:H4','time-datetime-offset'],['global-error','btc-usd:H4','provider-global-403'],['http-error','btc-usd:H4','td-http-403'],['bad-json','btc-usd:H4','transport-or-json']]){
  const before=(await db.pool.query('select count(*)::int n from market_interval_bar_revisions')).rows[0].n,result=await acquire([key],mode);assert.equal(result.inputs[0].status,'failed',mode);assert(result.inputs[0].reason.includes(code),mode+': '+result.inputs[0].reason);assert.equal((await db.pool.query('select count(*)::int n from market_interval_bar_revisions')).rows[0].n,before,mode);await updateDailySma(result.job,result.inputs,result.keys);board=await readDailySma();assert.deepEqual(board['btc-usd'].accepted,old,mode);assert.deepEqual(board['xau-usd'].accepted.D1,oldD1,mode);
 }
 const missing=await acquire(['btc-usd:H4','eth-usd:H4'],'missing-member');assert.deepEqual(missing.inputs.map(r=>r.status),['failed','received']);assert.match(missing.inputs[0].reason,/shape-member/);
 const limited=await acquire(['btc-usd:H4','eth-usd:H4'],'btc-429');assert.equal(limited.fixtureRequests,1);assert.equal(limited.fixtureReservedCredits,2);assert.deepEqual(limited.inputs.map(r=>r.status),['failed','received']);assert.match(limited.inputs[0].reason,/429/);
 const single=await acquire(['eur-usd:H4']);assert.equal(single.inputs[0].status,'received');assert.equal(single.fixtureRequests,1);assert.equal(single.fixtureReservedCredits,1);
 const future=await acquire(['btc-usd:H4'],'future');assert.equal(future.inputs[0].status,'received');assert.equal((await db.pool.query('select count(*)::int n from market_interval_bar_revisions where bar_end>clock_timestamp()')).rows[0].n,0,'forming/future never stored as closed');
 const replacement=await acquire(['btc-usd:H4'],'down');await updateDailySma(replacement.job,replacement.inputs,replacement.keys);board=await readDailySma();assert.equal(visibleSmaFrame(board['btc-usd'],'H4').bias,'Short');assert.notDeepEqual(board['btc-usd'].accepted.H4,old.H4);
 assert.deepEqual((await db.pool.query("select key,md5(payload::text) digest from fx_tracker_cache where key like $1 order by key",['daily:sma20:receipt:'+good.job+':%'])).rows,receiptRows);
 const receiptText=(await db.pool.query("select string_agg(payload::text,'') text from fx_tracker_cache where transport='sma-input-diagnostic'")).rows[0].text;assert(!/fixture-private-key|SECRET|Authorization|apikey|https:\/\//.test(receiptText));
 assert.deepEqual((await db.pool.query('select (select count(*)::int from fundamental_agent_responses) ai,(select count(*)::int from fundamental_ai_budget_events) budget')).rows[0],{ai:0,budget:0});
 console.log(JSON.stringify({schema:db.schema,runtimeSource:runtimeRoot,checks:['real request_td + low-level HTTP fixture → GET parser → collector CLI/job/lock → real isolated durable quota → archive trigger → common SMA','documented single/batch success, member403, global/HTTP errors, each metadata/shape/time failure','D1 UTC profile, FX Sydney grid, crypto weekend, gaps/thin windows/forming/future','immutable safe receipts; reserved vs reported headers; no secrets','failed inputs preserve exact accepted; successful new source replaces; no real provider/AI/budget events'],wireProvenance:'documented shape with synthetic candles, not captured data'}));
}finally{await db.close();}
