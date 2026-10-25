export async function register(){
 if(process.env.NEXT_RUNTIME==='nodejs'){const {startAutomaticDataRefresh}=await import('./lib/market/auto-refresh.server');startAutomaticDataRefresh();}
}
