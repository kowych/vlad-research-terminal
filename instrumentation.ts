export async function register(){
 if(process.env.NEXT_RUNTIME==='nodejs'&&process.env.NOTION_JOURNAL_IMPORT_ENABLED==='1'){
  const {startNotionJournalImport}=await import('./lib/journal/notion-import.server');
  startNotionJournalImport();
 }
 if(process.env.NEXT_RUNTIME==='nodejs'){const {startAutomaticDataRefresh}=await import('./lib/market/auto-refresh.server');startAutomaticDataRefresh();const {recoverInterruptedDailyAi}=await import('./lib/research/daily-ai-recovery.server');await recoverInterruptedDailyAi().catch(()=>{console.error('Daily interruption recovery deferred; saved data retained.');});}
}
