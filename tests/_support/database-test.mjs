// First import in every DB test, including direct invocations; never loads application env.
import pg from 'pg';
import {checkEnvironment} from '../../scripts/check-environment.mjs';
const originalConnect=pg.Client.prototype.connect;
const env=checkEnvironment(process.env);
for(const name of Object.keys(process.env))if(name.startsWith('PG'))delete process.env[name];
Object.assign(process.env,env);
const base=new URL(env.TEST_DATABASE_URL);
function validate(parameters){
 if(parameters.host!==base.hostname.replace(/^\[|\]$/g,'')||String(parameters.port)!=='55432'||parameters.database!==decodeURIComponent(base.pathname.slice(1))
  ||parameters.user!=='research_test_runner'||parameters.replication
  ||(parameters.options&&!/^-c search_path=[a-z_][a-z0-9_]*(?:,public)?$/.test(parameters.options)))throw Error('Test connection target refused before connect');
}
async function verify(client){
 try{
  const {rows}=await client.query(`select current_database() db,current_user usr,session_user session,
   r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolreplication,r.rolbypassrls,r.rolinherit,
   exists(select 1 from pg_auth_members where member=r.oid) memberships,
   i.instance_id::text,i.purpose,pg_get_userbyid(c.relowner) owner
   from pg_roles r cross join test_identity.instance i
   join pg_class c on c.oid='test_identity.instance'::regclass where r.rolname=current_user`);
  const r=rows[0];
  if(rows.length!==1||r.db!==decodeURIComponent(base.pathname.slice(1))||r.usr!=='research_test_runner'||r.session!==r.usr
   ||r.rolsuper||r.rolcreatedb||r.rolcreaterole||r.rolreplication||r.rolbypassrls||r.rolinherit||r.memberships
   ||r.instance_id!==env.TEST_INSTANCE_ID||r.purpose!=='research-tests'||r.owner!=='research_test_owner')throw Error();
 }catch{throw Error('Test server identity or role refused before fixture mutation');}
}
pg.Client.prototype.connect=function(callback){
 try{validate(this.connectionParameters);}catch(error){if(callback){queueMicrotask(()=>callback(error));return;}return Promise.reject(error);}
 if(callback)return originalConnect.call(this,error=>{if(error)return callback(Error('Test database connection unavailable'));verify(this).then(()=>callback(null),async()=>{await this.end();callback(Error('Test server identity or role refused'));});});
 return originalConnect.call(this).then(()=>verify(this)).catch(async()=>{await this.end();throw Error('Test database connection/identity refused');});
};
// Verify now before loading test/application modules that may mutate data.
const probe=new pg.Client({connectionString:env.TEST_DATABASE_URL,connectionTimeoutMillis:5000});
try{await probe.connect();}finally{await probe.end();}
