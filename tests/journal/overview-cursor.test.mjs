import {test} from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {readOwnerJournalPage:read}=await import(moduleUrl(new URL('../../lib/journal/owner-overview.server.ts',import.meta.url)));
const scope=createHash('sha256').update(JSON.stringify(['2026-11','',''])).digest('hex');
const cursor=(change={})=>Buffer.from(JSON.stringify({scope,asOf:'2026-11-04T17:00:00.123456Z',at:'2024-02-29T12:34:56.654321Z',id:'11111111-1111-4111-8111-111111111111',...change})).toString('base64url');
test('impossible dates in either cursor timestamp fail with 400 before SQL',async()=>{
 let calls=0;const run=async()=>{calls++;throw Error('SQL must not run');};
 for(const field of ['at','asOf'])for(const date of ['2026-02-30','2025-02-29','2026-04-31','0000-01-01'])
  await assert.rejects(read({month:'2026-11',after:cursor({[field]:date+'T12:00:00.000000Z'})},run),e=>e.status===400&&e.message.startsWith('Invalid journal cursor'));
 for(const time of ['24:00:00','12:60:00','12:00:60'])await assert.rejects(read({month:'2026-11',after:cursor({at:'2024-02-29T'+time+'.000000Z'})},run),e=>e.status===400);
 assert.equal(calls,0);
});
test('valid leap day and microseconds reach SQL unchanged',async()=>{
 for(const stamps of [{asOf:'2026-11-04T17:00:00.123456Z',at:'2024-02-29T12:34:56.654321Z'},{asOf:'2024-02-29T12:34:56.654322Z',at:'2024-02-29T12:34:56.654321Z'}]){
  let calls=0;await read({month:'2026-11',after:cursor(stamps)},async(_sql,args)=>{
   calls++;assert.equal(args[4],stamps.asOf);assert.equal(args[5],stamps.at);
   return {rows:[{result:{month:'2026-11',filter:'',q:'',asOf:stamps.asOf,total:0,instruments:[],ideas:[],monthCloses:[],last:null,hasMore:false}}]};
  });assert.equal(calls,1);
 }
});
