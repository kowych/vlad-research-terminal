import {readFile,writeFile,copyFile,open} from 'node:fs/promises';
import {spawn,execFileSync} from 'node:child_process';
import {randomBytes,scryptSync} from 'node:crypto';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),e='/tmp/research-journal-ui-2026-10-24',old=JSON.parse(await readFile(e+'/http-result.json','utf8'));
assert.equal(old.origin,'http://127.0.0.1:3137');assert.match(old.schema,/^market_http_[a-f0-9]{32}$/);
for(let i=0;i<50;i++){try{await fetch(old.origin+'/api/journal');}catch{break;}await wait(100);}
const files=['tsconfig.json','components/PositionEditor.tsx','components/PositionActions.tsx','components/OwnerAccess.tsx','components/journal/MonthlyJournal.tsx','components/journal/JournalImages.tsx','components/journal/MemoryLeaveDialog.tsx','components/journal/useMemoryGuard.ts','components/journal/JournalAccess.tsx','app/journal/page.tsx','app/owner/page.tsx','app/positions/page.tsx','app/positions/[slug]/page.tsx','lib/positions/repository.server.ts','lib/positions/public.ts','lib/positions/return-to.ts','lib/journal/client.ts','lib/journal/repository.server.ts'];
for(const file of files)await copyFile(path.join(root,file),path.join(old.work,'app',file));
const salt=randomBytes(16),hash=`scrypt$${salt.toString('hex')}$${scryptSync('Journal isolated fixture only',salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024}).toString('hex')}`;
const env={...process.env,NODE_ENV:'development',MARKET_FIXTURE_SCHEMA:old.schema,MARKET_FIXTURE_PORT:'3137',MARKET_FIXTURE_TRACE:path.join(old.work,'server-database.jsonl'),NODE_OPTIONS:'--import='+path.join(root,'tests/_support/preview-faults.mjs'),JOURNAL_FAULT_FILE:'/tmp/research-functional-repairs-ui-2026-10-24/fault.json',NEXT_FONT_GOOGLE_MOCKED_RESPONSES:path.join(old.work,'fonts.cjs'),AUTO_DATA_REFRESH_ENABLED:'0',FX_TRACKER_REFRESH_ENABLED:'0',POSITIONS_WRITES_ENABLED:'1',OWNER_ORIGIN:old.origin,OWNER_PASSWORD_HASH:hash,TWELVEDATA_API_KEY:'',OPENAI_API_KEY:'',TWELVEDATA_STATE_DIR:path.join(old.work,'blocked-provider-state')};
await writeFile('/tmp/research-functional-repairs-ui-2026-10-24/fault.json','{}');const log=await open(e+'/restarted-server.log','a',0o600);
const child=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port','3137'],{cwd:path.join(old.work,'app'),env,detached:true,stdio:['ignore',log.fd,log.fd]});await log.close();
try{for(let i=0;i<100;i++){assert.equal(child.exitCode,null);try{if((await fetch(old.origin+'/api/journal?instrument=eur-usd&month=2026-11')).status===200)break;}catch{}await wait(300);}
 await writeFile(e+'/restart-runtime.json',JSON.stringify({runnerPid:process.pid,serverPid:child.pid,schema:old.schema,work:old.work,origin:old.origin,sourceFiles:files},null,2));console.log('Restarted owned preview3137 on the same isolated schema; production instance untouched.');
 await new Promise(resolve=>{process.once('SIGTERM',resolve);process.once('SIGINT',resolve);});
}finally{if(child.exitCode===null)process.kill(-child.pid,'SIGTERM');await Promise.race([once(child,'exit'),wait(5000)]);}
