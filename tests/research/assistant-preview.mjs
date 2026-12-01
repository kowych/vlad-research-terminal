import '../_support/database-test.mjs';
import {createServer,request as httpRequest} from 'node:http';import {spawn} from 'node:child_process';import {readFile,writeFile,appendFile,open} from 'node:fs/promises';import pg from 'pg';
import {moduleUrl,sourceUrl,sourceRoot} from './runtime.mjs';import {packet,result,response,modelInput} from './assistant-fixture.mjs';
const root=process.cwd(),dir=root+'/backups/ai-assistant-a3-20261110',p=JSON.parse(await readFile(dir+'/preview.json')),origin='http://localhost:43291';
const pool=new pg.Pool({connectionString:p.url});globalThis.macroPool=pool;Object.assign(process.env,{DATABASE_URL:p.url,OWNER_PASSWORD_HASH:p.credential,OWNER_ORIGIN:origin});
const http=await import(moduleUrl(sourceUrl('lib/research/ai-context-pilot-http.server.ts'))),{executePilot}=await import(moduleUrl(sourceUrl('lib/research/ai-context-pilot-service.server.ts'))),{assistantBudget}=await import(moduleUrl(sourceUrl('lib/research/fundamental-budget.server.ts')));
const shared={enabled:true,dailyUsd:.25,runUsd:.25};let overview=0;const pending=new Set();
await writeFile(dir+'/preview.sb','(version 1)\n(allow default)\n(deny network-outbound)\n(allow network-outbound (remote ip "localhost:55432"))\n(allow network-outbound (remote ip "localhost:43292"))\n');
const log=await open(dir+'/preview-next.log','w',0o600),next=spawn('/usr/bin/sandbox-exec',['-f',dir+'/preview.sb',process.execPath,root+'/node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','43292'],{cwd:sourceRoot,env:{...process.env,NODE_ENV:'production',__NEXT_PROCESSED_ENV:'true',NODE_OPTIONS:'--import='+root+'/tests/_support/preview-database.mjs',MARKET_FIXTURE_SCHEMA:p.schema,MARKET_FIXTURE_PORT:'43292',MARKET_FIXTURE_TRACE:dir+'/preview-db-trace.jsonl',OWNER_PASSWORD_HASH:p.credential,OWNER_ORIGIN:origin},stdio:['ignore',log.fd,log.fd]});await log.close();
const server=createServer(async(req,res)=>{try{
 if(req.url==='/__fixture/owner'){res.writeHead(302,{'set-cookie':'mr_owner='+p.token+'; Path=/; HttpOnly; SameSite=Strict',location:'/research/assistant'});res.end();return;}
 if(req.url==='/__fixture/guest'){res.writeHead(302,{'set-cookie':'mr_owner=; Path=/; Max-Age=0',location:'/research/assistant'});res.end();return;}
 if(req.url?.startsWith('/api/research/assistant')){let chunks=[];for await(const chunk of req)chunks.push(chunk);const request=new Request(origin+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
  const enabled=()=>true;const value=req.method==='GET'?await http.assistantGET(request,enabled):await http.assistantPOST(request,{enabled,schedule:state=>{const mode=state.kind==='overview'?++overview:0;const task=new Promise(resolve=>setTimeout(resolve,4500)).then(async()=>{
   const frozen=packet();if(mode===1){frozen.coverage.forEach(c=>{c.dataEligibility='limited';c.reasons=['D1 unavailable in this synthetic preview; H4 remains usable.'];});}
   if(mode===4)frozen.coverage.forEach(c=>{c.dataEligibility='excluded';c.reasons=['H4 unavailable in this synthetic preview.'];});
   await executePilot(state,{collect:async()=>frozen,key:'sk-preview-mock-not-a-real-key',budget:async s=>assistantBudget(s.id,s.rootId,shared),transport:async(_url,options)=>{await appendFile(dir+'/mock-calls.jsonl',JSON.stringify({requestId:state.id,kind:state.kind,mode,model:'gpt-6-luna',fake:true})+'\n');if(mode===3)throw Error('synthetic-transport-lost');const input=modelInput(options.body);return response(result(input.packet,{zero:mode===2,root:input.rootId,question:state.kind==='question'}));},officialTransport:async()=>{throw Error('Real web disabled in preview');}});
  }).catch(async()=>{await appendFile(dir+'/preview-errors.log','Mock job failed\n');}).finally(()=>pending.delete(task));pending.add(task);}});res.writeHead(value.status,Object.fromEntries(value.headers));res.end(Buffer.from(await value.arrayBuffer()));return;
 }
 const proxy=httpRequest({host:'127.0.0.1',port:43292,path:req.url,method:req.method,headers:req.headers},upstream=>{res.writeHead(upstream.statusCode,upstream.headers);upstream.pipe(res);});proxy.on('error',()=>{res.writeHead(503);res.end('Preview starting');});req.pipe(proxy);
 }catch{res.writeHead(500);res.end('Test preview error');}});
server.listen(43291,'127.0.0.1',()=>console.log('Own guarded AI preview listening on 43291; all AI/web calls are mocks.'));
async function close(){server.close();await Promise.allSettled([...pending]);next.kill('SIGTERM');await pool.end();process.exit(0);}process.on('SIGTERM',close);process.on('SIGINT',close);
