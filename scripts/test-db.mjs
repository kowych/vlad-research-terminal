// Explicit opt-in test instance. No operational env loading, URL printing or data deletion.
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {spawn,execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkEnvironment} from './check-environment.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),dir=path.join(root,'var/test-db');
const [command,...args]=process.argv.slice(2);
async function run(exe,argv,env){
 const child=spawn(exe,argv,{cwd:root,env,stdio:'inherit'});
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>child.kill(sig));
 return await new Promise((resolve,reject)=>{child.once('error',()=>reject(Error('Test command unavailable')));child.once('exit',code=>resolve(code??1));});
}
try{
 if(command==='configure'){
  await mkdir(dir,{recursive:true,mode:0o700});
  // Exclusive creation: never replace credentials/identity of a retained volume.
  const config={schemaVersion:1,host:'127.0.0.1',port:55432,database:'research_test',user:'research_test_runner',password:randomBytes(32).toString('hex'),instanceId:randomUUID()};
  for(const [name,value] of [['client.json',JSON.stringify(config)],['admin-password',randomBytes(32).toString('hex')],['runner-password',config.password],['instance-id',config.instanceId]])await writeFile(path.join(dir,name),value+'\n',{mode:0o600,flag:'wx'});
  console.log('Private test configuration created; no database started.');
 }else if(command==='up'){
  const c=JSON.parse(await readFile(path.join(dir,'client.json'),'utf8'));
  let label,exists=false;
  try{label=execFileSync('docker',['volume','inspect','research-tests_test_pgdata','--format','{{index .Labels \"org.muklanovich.research.test-instance\"}}'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();exists=true;}
  catch(error){if(!String(error.stderr).includes('no such volume'))throw Error('Cannot verify test volume');}
  if(exists&&label!==c.instanceId)throw Error('Existing volume belongs to a different test instance');
  process.env.RESEARCH_TEST_INSTANCE_ID=c.instanceId;
  process.exitCode=await run('docker',['compose','-f','compose.test.yml','-p','research-tests','up','-d','--wait','--pull','never'],process.env);
 }else if(command==='run'&&args.length){
  const file=path.join(dir,'client.json');if((await stat(file)).mode&0o077)throw Error('Test configuration must be private');
  const c=JSON.parse(await readFile(file,'utf8'));
  const url=new URL('postgresql://127.0.0.1:55432/research_test');url.username=c.user;url.password=c.password;
  if(c.host!=='127.0.0.1'||c.port!==55432||c.database!=='research_test'||c.schemaVersion!==1)throw Error('Invalid test instance configuration');
  const env=checkEnvironment({...process.env,TEST_DATABASE_URL:url.href,TEST_INSTANCE_ID:c.instanceId});
  process.exitCode=await run(args[0],args.slice(1),env);
 }else throw Error('Usage: node scripts/test-db.mjs configure | up | run COMMAND [ARGS]');
}catch{console.error('Test setup/command refused; inspect local private configuration. No operational fallback or data reset.');process.exitCode=1;}
