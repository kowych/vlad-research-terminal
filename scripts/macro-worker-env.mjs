// Shared explicit-worker setup; keep existing credentials in memory only.
import {createRequire} from 'node:module';
import path from 'node:path';
const nextEnv=createRequire(import.meta.url)('@next/env'),logger={info(){},error(){}};
if(process.env.RESEARCH_TEST_ISOLATED!=='1'){
nextEnv.loadEnvConfig(process.cwd(),false,logger);
if(!process.env.FRED_API_KEY){
 const primary={...process.env};
 const key=nextEnv.loadEnvConfig(path.resolve('ingestion'),false,logger,true).combinedEnv.FRED_API_KEY;
 for(const name of Object.keys(process.env))if(!Object.hasOwn(primary,name))delete process.env[name];
 Object.assign(process.env,primary);
 if(key)process.env.FRED_API_KEY=key;
}
}
process.env.RESEARCH_NODE_BINARY=process.execPath;
