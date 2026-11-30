export const SCENARIO_RESULT_VERSION='daily-scenario-review-v7-code-positions';
// Client-safe presentation only. Verification and persistence stay server-side.
export type ScenarioDisplayStatus='verified-scenario'|'verified-skip'|'input-blocked'|'rejected'|'error'|'running'|'run-blocked'|'not-evaluated';
export function scenarioDisplayStatus(status?:string):ScenarioDisplayStatus{
 if(status==='verified-scenario'||status==='verified-skip'||status==='input-blocked'||status==='rejected'||status==='error'||status==='running')return status;
 if(status==='analyst-rejected'||status==='verifier-rejected')return 'rejected';
 if(status==='failed')return 'error';if(status==='expired')return 'input-blocked';if(status==='blocked')return 'run-blocked';return 'not-evaluated';
}
const labels:Record<ScenarioDisplayStatus,[string,string]>={
 'verified-scenario':['Verified scenario · observation only','Проверенный сценарий · только наблюдение'],
 'verified-skip':['Verified Skip · no suitable scenario','Проверенный Skip · подходящего сценария нет'],
 'input-blocked':['Input-blocked · insufficient usable data','Input-blocked · недостаточно пригодных данных'],
 'rejected':['Analysis rejected · not a market Skip','Анализ отклонён · это не рыночный Skip'],
 'error':['Analysis error · not a market Skip','Ошибка анализа · это не рыночный Skip'],
 'running':['Analysis running','Анализ выполняется'],
 'run-blocked':['Run blocked · not a market Skip','Запуск заблокирован · это не рыночный Skip'],
 'not-evaluated':['No verified scenario/Skip','Нет проверенного сценария/Skip']
};
export const scenarioStatusLabel=(status:ScenarioDisplayStatus,ru:boolean)=>labels[status][ru?1:0];
