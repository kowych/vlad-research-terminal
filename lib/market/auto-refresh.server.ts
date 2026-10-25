import 'server-only';
// All shared Daily inputs are owner-triggered. Keep these entrypoints inert for
// older imports/HMR; no startup tick, timer or collector may run from them.
const state=globalThis as unknown as {researchAutoRefresh?:{timer:ReturnType<typeof setInterval>;running:boolean}};
export function autoRefreshEnabled(_env:NodeJS.ProcessEnv=process.env){void _env;return false;}
export async function automaticDataCycle(_deps?:unknown){void _deps;return [];}
export function startAutomaticDataRefresh(){
 if(state.researchAutoRefresh)clearInterval(state.researchAutoRefresh.timer);
 state.researchAutoRefresh=undefined;
}
startAutomaticDataRefresh();
