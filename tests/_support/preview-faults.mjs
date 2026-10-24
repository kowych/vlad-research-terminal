// Opt-in local browser acceptance only. Never imported by application/runtime code.
import './preview-database.mjs';
import http from 'node:http';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const control=process.env.JOURNAL_FAULT_FILE;
assert(control?.startsWith('/tmp/research-functional-repairs-'));
const emit=http.Server.prototype.emit;
http.Server.prototype.emit=function(event,...args){
 if(event==='request'){
  const [request,response]=args;let fault;
  try{fault=JSON.parse(readFileSync(control,'utf8'));}catch{/* No fault requested. */}
  if(fault?.remaining>0&&request.url===fault.path){
   writeFileSync(control,JSON.stringify({...fault,remaining:fault.remaining-1}),{mode:0o600});
   if(fault.mode==='500'){response.writeHead(500,{'Content-Type':'application/json','Cache-Control':'no-store'});response.end(JSON.stringify({message:'Fixture HTTP 500. Your draft is retained.'}));return true;}
   if(fault.mode==='disconnect'){request.socket.destroy();return true;}
   if(fault.mode==='delay'){setTimeout(()=>emit.call(this,event,...args),Math.min(fault.ms??1000,30000));return true;}
  }
 }
 return emit.call(this,event,...args);
};
