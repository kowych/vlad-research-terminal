// Owned isolated HTTP/UI fixture. No operational env or data is read.
import '../_support/database-test.mjs';
import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import {cp,mkdir,symlink,writeFile,open,readdir} from 'node:fs/promises';
import {createServer} from 'node:net';
import {existsSync} from 'node:fs';
import path from 'node:path';import {spawn} from 'node:child_process';
import {randomUUID,randomBytes,scryptSync} from 'node:crypto';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
async function freePort(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
const source=process.env.R4_PREVIEW_SOURCE;if(!source)throw Error('Exact runtime source required');
const root=process.cwd(),work=process.env.R2_PREVIEW_WORK??'/tmp/research-journal-board-20261108',app=path.join(work,'app'),port=await freePort(),origin='http://127.0.0.1:'+port,password='Journal board isolated fixture';
if(!work.startsWith('/tmp/research-journal-board-')||existsSync(path.join(work,'preview.json')))throw Error('Existing preview is retained. Use a new R2_PREVIEW_WORK under /tmp/research-r2- and a free preview port.');
const db=await createCurrentTestDatabase();
const {createIdea,addEntry,addFollowUp,standardPattern,completeObservation}=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)));
for(let n=0;n<58;n++){
 const instrument=n===57?'xau-usd':n===56?'gbp-usd':'eur-usd',month=n===57?'2026-10':'2026-11',id=randomUUID();
 let idea=createIdea({id,originMonth:month,title:n===0?'Возврат после импульса':n===56?'A pause after the first reaction':'Monthly note '+n,thought:n===0?('Сохраняю исходную мысль до решения о входе. Меня интересует последовательная реакция на повторное касание области. '+ 'Длинный текст проверяет чтение и сохранение контекста.\n\n').repeat(5):'An original observation, not an assumed open trade. '+n,direction:n===56?'SHORT':'LONG',at:month+'-02T08:00:00Z',entryConditions:'An independent decision before each entry.',invalidation:'Changed context.',invalidationLevel:null,images:[],sourceLanguage:n===0?'ru':'en',isPublic:true},id);
 if(n%3===0){idea=addEntry(idea,{at:month+'-02T09:00:00Z',sourceLanguage:'en',accountId:'personal',risk:{unit:'USD',value:932.17},pattern:standardPattern('BnR'),price:1.08,initialStop:1.07,initialTargets:[1.09],images:[]},'unavailable',randomUUID());if(n%2===0)idea=completeObservation(idea,randomUUID(),month+'-03T09:00:00Z');}
 if(n%3===2)idea=completeObservation(idea,randomUUID(),month+'-03T09:00:00Z');
 if(n===0)idea.translation={sourceRevision:1,targetLanguage:'en',fields:{title:'Return after the impulse',thought:'A manual observation, awaiting a clear reaction.'}};
 if(n===1)idea.translation={sourceRevision:1,targetLanguage:'ru',fields:{title:'Ожидание реакции',thought:'Наблюдаю за движением рынка.'}};

 await db.pool.query("insert into position_dashboards(id,slug,instrument_slug,instrument_label,content,status,updated_at) values($1,$2,$3,$4,$5,'waiting','2026-11-02T14:12:34.123456Z')",[id,'journal-'+id,instrument,instrument.toUpperCase().replace('-','/'),{kind:'journal-idea-v1',idea}]);
 const {rows:[m]}=await db.pool.query("insert into journal_months(instrument_slug,month) values($1,$2::date) on conflict(owner_key,instrument_slug,month) do update set instrument_slug=excluded.instrument_slug returning id",[instrument,month+'-01']);await db.pool.query('insert into journal_memberships(month_id,dashboard_id) values($1,$2)',[m.id,id]);
}
await db.pool.query("update journal_months set summary=$1 where instrument_slug='eur-usd'",[{text:'Резюме ноября остаётся отдельным авторским текстом.',sourceLanguage:'ru',revision:1,translation:{sourceRevision:1,targetLanguage:'en',revision:1,fields:{text:'The November summary remains separate authored content.'}}}]);
await mkdir(app,{recursive:true});
for(const entry of ['instrumentation.ts','app','components','lib','scripts','data','content','public','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts','public-site/media-allowlist.json'])await cp(path.join(source,entry),path.join(app,entry),{recursive:true});
await mkdir(path.join(app,'docs'),{recursive:true});await cp(path.join(source,'docs/prompts'),path.join(app,'docs/prompts'),{recursive:true});
await symlink(path.join(root,'node_modules'),path.join(app,'node_modules'));
const font=(await readdir(path.join(root,'.next/static/media'))).find(n=>n.endsWith('.woff2')),fonts=path.join(work,'fonts.cjs');
await writeFile(fonts,'module.exports=new Proxy({}, {get:()=> '+JSON.stringify('@font-face {font-family: fixture;src: url('+path.join(root,'.next/static/media',font)+');}')+'});');
const salt=randomBytes(16),hash=`scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024}).toString('hex')}`;
const env={...process.env,NODE_ENV:'development',DATABASE_URL:db.url,MARKET_FIXTURE_SCHEMA:db.schema,MARKET_FIXTURE_PORT:String(port),MARKET_FIXTURE_TRACE:path.join(work,'database-trace.jsonl'),NODE_OPTIONS:'--import='+path.join(root,'tests/_support/preview-database.mjs'),NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fonts,OWNER_ORIGIN:origin,OWNER_PASSWORD_HASH:hash,POSITIONS_WRITES_ENABLED:'1',RESEARCH_TEST_ISOLATED:'1',RESEARCH_PUBLIC_DEPLOY:'0',NEXT_TELEMETRY_DISABLED:'1',AUTO_DATA_REFRESH_ENABLED:'0',OPENAI_API_KEY:'',TWELVEDATA_API_KEY:'',FRED_API_KEY:''};
const profile=path.join(work,'preview.sb');await writeFile(profile,`(version 1)\n(allow default)\n(deny network-outbound)\n(allow network-outbound (remote ip "localhost:55432") (remote ip "localhost:${port}"))\n(deny file-read* file-write* (subpath "/Users/vladmuklanovich/Documents/Brain") (subpath "${root}/var/providers"))\n`);
await writeFile(path.join(work,'preview.json'),JSON.stringify({app,origin,password,schema:db.schema,env}),{mode:0o600});
const log=await open(path.join(work,'server.log'),'a',0o600);
const child=spawn('/usr/bin/sandbox-exec',['-f',profile,process.execPath,path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:app,env,detached:true,stdio:['ignore',log.fd,log.fd]});await log.close();child.unref();await db.close();
console.log('Isolated Journal preview starting on '+origin+'; only guarded55432; source copy and credentials retained locally.');
