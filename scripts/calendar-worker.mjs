// Load the same local server configuration without printing secrets.
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import path from 'node:path';
const require=createRequire(import.meta.url);
require('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const mode=process.argv[2];
if(!['--once'].includes(mode))throw Error('Expected --once; automatic watch is disabled');
const child=spawn(process.env.FX_TRACKER_PYTHON||path.join(process.cwd(),'.venv/bin/python'),
 [path.join(process.cwd(),'ingestion/ff_calendar_refresh.py'),mode],
 {env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},stdio:'inherit'});
child.once('error',()=>{process.stderr.write('Calendar worker could not start.\n');process.exitCode=1;});
child.once('exit',code=>{process.exitCode=code??1;});
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>child.kill(signal));
