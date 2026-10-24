// Test-only Next preload. Validate the actual server connection before any application SQL.
import './database-test.mjs';
import assert from 'node:assert/strict';
import {appendFileSync} from 'node:fs';
import net from 'node:net';
import dns from 'node:dns';
import pg from 'pg';
const schema=process.env.MARKET_FIXTURE_SCHEMA,port=Number(process.env.MARKET_FIXTURE_PORT);
assert.match(schema??'',/^market_http_[a-f0-9]{32}$/);assert(Number.isInteger(port)&&port>1024&&port!==3000&&port!==5432);
const url=new URL(process.env.TEST_DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;
const connect=pg.Client.prototype.connect;
async function identity(client){
 assert.equal(client.connectionParameters.options,'-c search_path='+schema+',public');
 const {rows:[row]}=await client.query('select current_database() database,current_user role,current_schema() schema,inet_server_port() port,(select instance_id::text from test_identity.instance) instance');
 assert.equal(row.database,'research_test');assert.equal(row.role,'research_test_runner');assert.equal(row.schema,schema);assert.equal(row.instance,process.env.TEST_INSTANCE_ID);
 appendFileSync(process.env.MARKET_FIXTURE_TRACE,JSON.stringify(row)+'\n',{mode:0o600});
}
pg.Client.prototype.connect=function(callback){
 if(callback)return connect.call(this,error=>{if(error)return callback(error);identity(this).then(()=>callback(null),async()=>{await this.end();callback(Error('Preview fixture identity refused'));});});
 return connect.call(this).then(()=>identity(this)).catch(async()=>{await this.end();throw Error('Preview fixture identity refused');});
};
// Defense in depth; the acceptance process also runs under an OS network/Brain deny profile.
const local=host=>['127.0.0.1','localhost','::1'].includes(host);
const socketConnect=net.Socket.prototype.connect;
net.Socket.prototype.connect=function(...args){
 const first=Array.isArray(args[0])?args[0]:args,options=typeof first[0]==='object'?first[0]:{port:first[0],host:typeof first[1]==='string'?first[1]:'localhost'};
 if(!options.path&&(!local(options.host??'localhost')||![55432,port].includes(Number(options.port))))throw Error('Preview outbound acquisition denied');
 return socketConnect.apply(this,args);
};
const lookup=dns.lookup;dns.lookup=function(host,...args){if(!local(host))throw Error('Preview external DNS denied');return lookup.call(this,host,...args);};

for(const target of [{host:'api.twelvedata.com',port:443},{host:'127.0.0.1',port:5432},{host:'127.0.0.1',port:3000}]){const socket=new net.Socket();try{assert.throws(()=>socket.connect(target),/Preview outbound acquisition denied/);}finally{socket.destroy();}}
assert.throws(()=>dns.lookup('api.twelvedata.com',()=>{}),/Preview external DNS denied/);
