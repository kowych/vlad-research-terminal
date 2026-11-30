// Detached owner-triggered pipeline. No server registration or read imports it.
import './macro-worker-env.mjs';
import {moduleUrl} from './server-module-loader.mjs';
const [id,language='ru',...extra]=process.argv.slice(2);
if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id??'')||extra.length||!['ru','en'].includes(language))throw Error('Invalid Daily job');
process.env.RESEARCH_DAILY_MANUAL='1';
process.env.RESEARCH_DAILY_JOB_ID=id;
try{const {runManualDailyRefresh}=await import(moduleUrl(new URL('../lib/fx-tracker/manual-refresh.server.ts',import.meta.url)));await runManualDailyRefresh(id,language);}
catch{console.error('Daily refresh stopped; last saved results retained.');process.exitCode=1;}
finally{await globalThis.macroPool?.end();}
