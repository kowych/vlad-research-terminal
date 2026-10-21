export async function register(){
 if(process.env.NEXT_RUNTIME==='nodejs'&&process.env.NEXT_PHASE!=='phase-production-build'){
  const {startAutomaticDataRefresh}=await import('./lib/market/auto-refresh.server');
  startAutomaticDataRefresh();
 }
}
