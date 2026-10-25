// Detached owner-triggered pipeline. No server registration or read imports it.
import './macro-worker-env.mjs';
import {moduleUrl} from './server-module-loader.mjs';
const [id,...extra]=process.argv.slice(2);
if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id??'')||extra.length)throw Error('Invalid Daily job');
process.env.RESEARCH_DAILY_MANUAL='1';
try{const {runManualDailyRefresh}=await import(moduleUrl(new URL('../lib/fx-tracker/manual-refresh.server.ts',import.meta.url)));await runManualDailyRefresh(id);}
catch{console.error('Daily refresh stopped; last saved results retained.');process.exitCode=1;}
finally{await globalThis.macroPool?.end();}
