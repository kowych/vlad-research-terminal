'use client';
import {useState} from 'react';
import {useLanguage} from './LanguageProvider';
import {SCENARIO_RESULT_VERSION,scenarioDisplayStatus} from '@/lib/research/daily-scenario-status';
import {visibleScenario,scenarioProse,scenarioNumber,ownerObservation,scenarioLevelBounds} from '@/lib/research/daily-scenario-presentation';
import styles from './DailyScenarioPreview.module.css';
import type {ScenarioModelInput} from '@/lib/research/daily-scenario-model-input';
import type {ScenarioPacket} from '@/lib/research/daily-scenario-packet';
import type {ScenarioPilotState,scenarioPilotPlan} from '@/lib/research/daily-scenario-pilot';
import type {DailyStageResult} from '@/lib/fx-tracker/daily-publication';
export type PilotPreview={retainedResult?:{valid:boolean;issues:string[]};latestRefresh?:{jobId:string;finishedAt:string|null;scenario:DailyStageResult|null}|null;analysisOriginJobId?:string|null;displayInput?:ScenarioModelInput;reevaluation?:{version:string;accepted:false;results:{id:string;readyForVerifier:boolean;issues:string[];maximumVerifierMicrousd?:number}[]}|null;sample?:'current'|'historical';preflightBlockers?:string[];pilot?:(ScenarioPilotState&{stale:boolean;staleReasons?:string[]})|null;preparation?:(ReturnType<typeof scenarioPilotPlan>&{sizeAudit?:unknown})|null};
const arrow=(s:string)=>({up:'↑',down:'↓',mixed:'↔',insufficient:'?',unavailable:'—'}[s]??'?');
function CopyLevel({value,label}:{value:string;label:string}){
 const {locale}=useLanguage(),ru=locale==='ru',[copied,setCopied]=useState(false),[failed,setFailed]=useState(false);
 return <button type="button" className={styles.copy} aria-label={(ru?'Копировать ':'Copy ')+label+' '+value} onClick={async()=>{try{await navigator.clipboard.writeText(value);setCopied(true);setFailed(false);}catch{setFailed(true);setCopied(false);}}}>{failed?(ru?'Не скопировано':'Copy failed'):copied?(ru?'Скопировано':'Copied'):(ru?'Копировать':'Copy')}</button>;
}
export default function DailyScenarioPilot({packet,lastRefreshAt}:{packet:ScenarioPacket&PilotPreview;lastRefreshAt?:string|null}){
 const {locale}=useLanguage(),ru=locale==='ru',input=packet.displayInput??packet.modelInput,view=ownerObservation(packet.pilot,input,packet.retainedResult?.valid===true),at=packet.latestRefresh?.finishedAt??lastRefreshAt;
 const kind=(value:string)=>({'fvg-up':ru?'Бычья FVG':'Bullish FVG','fvg-down':ru?'Медвежья FVG':'Bearish FVG','swing-high':ru?'Swing-максимум':'Swing high','swing-low':ru?'Swing-минимум':'Swing low'}[value]??value);
 return <div className={styles.observation} data-owner-observation>
  <p className={styles.signal} data-observation-signal={view.signal??'unavailable'}>{view.signal??(ru?'Анализ недоступен':'Analysis unavailable')}</p>
  {view.signal&&(view.zones.length?<ul className={styles.zones}>{view.zones.map(z=>{const level=scenarioLevelBounds(z.low,z.high),label=z.timeframe+' · '+kind(z.kind);return <li key={z.key}><span className={styles.zoneLabel}>{label}</span><span className={styles.zoneLevel} title={level.collapsed?(ru?'Границы совпадают после округления':'Bounds coincide after rounding'):undefined}>{level.text}</span><CopyLevel value={level.text} label={label}/></li>;})}</ul>:<p className={styles.empty}>{ru?'Зоны наблюдения не сохранены':'No observation zones saved'}</p>)}
  <p className={styles.refresh}>{ru?'Последний Refresh':'Last Refresh'}: {at&&Number.isFinite(Date.parse(at))?<time dateTime={at}>{new Date(at).toLocaleString(ru?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})} · Europe/Warsaw</time>:(ru?'время не сохранено':'time unavailable')}</p>
 </div>;
}

export function ScenarioAnalysisDetails({packet}:{packet:ScenarioPacket&PilotPreview}){
 const {locale}=useLanguage(),ru=locale==='ru',t=(en:string,r:string)=>ru?r:en,s=packet.pilot,result=visibleScenario(s),c=result?.candidate;
 const prose=(text:string)=>scenarioProse(text,packet.displayInput??packet.modelInput,ru);
 const status=scenarioDisplayStatus(s?.attempt.status);
 const date=(at:string)=>new Date(at).toLocaleString(ru?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const refresh=packet.latestRefresh,stage=refresh?.scenario;
 const separate=refresh&&packet.analysisOriginJobId===refresh.jobId&&stage?.status==='skipped';
 const refreshStatus=stage?.status==='skipped'?t('scenario skipped · no active authorization','scenario пропущен · нет активного разрешения'):stage?.status==='complete'||stage?.status==='rejected'?t('scenario executed','scenario выполнен'):stage?.status==='blocked'?t('scenario blocked','scenario заблокирован'):stage?.status==='failed'?t('scenario failed','ошибка scenario'):stage?.status==='partial'?t('scenario incomplete','scenario не завершён'):t('scenario not yet run','scenario ещё не выполнен');
 const state=(tf:'D1'|'H4')=>c?.[tf]??(packet.timeframes[tf].status==='usable'?packet.timeframes[tf].structure.state:'unavailable');
 const reasons=s?.attempt.reason??[],identity=status==='rejected'&&reasons.some(v=>/pair\/base\/quote\/cutoff|result\.(?:pair|base|quote|cutoff)/.test(v));
 const unsupported=status==='rejected'&&reasons.some(v=>/unsupported (?:number|date|time|period)/.test(v)),legacyNumeric=status==='rejected'&&reasons.some(v=>v.includes('numbers/levels'));
 const verifier=s?.attempt.stage==='verifier'||s?.attempt.status==='verifier-rejected';
 const ready=packet.reevaluation?.version===SCENARIO_RESULT_VERSION&&packet.reevaluation.results.some(r=>r.id==='latest:'+packet.pair&&r.readyForVerifier);
 const failure=ready?t('Fact checks passed · verifier not run','Проверки фактов пройдены · verifier не выполнен'):unsupported?t('Analysis rejected: value lacks cited evidence','Анализ отклонён: значение не подтверждено указанными evidence'):legacyNumeric?t('Saved rejection under the previous contract','Сохранённый отказ предыдущего контракта'):identity?t('Analysis rejected: pair/time mismatch','Анализ отклонён: несовпадение пары или времени'):status==='rejected'?verifier?t('Verifier rejected the analysis','Verifier отклонил анализ'):t('Analysis rejected by validation','Анализ отклонён проверкой'):status==='input-blocked'?t('Analysis unavailable: insufficient usable inputs','Анализ недоступен: недостаточно пригодных данных'):status==='error'?(verifier?t('Verifier response invalid · analysis not verified','Ошибка ответа verifier · анализ не проверен'):t('Analysis error: request did not complete','Ошибка анализа: запрос не завершён')):status==='run-blocked'?t('Analysis not run: execution limit','Анализ не запущен: ограничение запуска'):status==='running'?t('Analysis running','Анализ выполняется'):t('No verified analysis saved','Проверенного анализа пока нет');
 return <div data-scenario-pilot data-outcome={c?.outcome??status}>
  {refresh&&<p role="status" data-scenario-refresh={stage?.status??'pending'}>{t('Latest Refresh','Последний Refresh')}{refresh.finishedAt&&<> · {date(refresh.finishedAt)} Warsaw</>}: {refreshStatus}{separate&&<>. {t('Separate analysis of these saved inputs','Отдельная проверка этих сохранённых inputs')}</>}</p>}
  <p><strong>D1 {arrow(state('D1'))} · H4 {arrow(state('H4'))}</strong>{c&&<> · {t('Verified','Проверено')}</>}{s?.stale&&<> · <strong data-scenario-stale>{t('outdated inputs','устаревшие inputs')}</strong></>}</p>
  {c?<div data-pilot-result>
   <p>{c.outcome==='skip'&&<strong>Skip · </strong>}{prose(ru?c.scenario.ru:c.scenario.en)}</p>
   {c.zones.map(note=>{const z=result?.zoneValues.find(z=>z.id===note.id);return z?<p key={note.id}>{t('Zone','Зона')}: {z.timeframe} · {t({'swing-high':'swing high','swing-low':'swing low','fvg-up':'bullish FVG','fvg-down':'bearish FVG'}[z.kind]??z.kind,{'swing-high':'максимум','swing-low':'минимум','fvg-up':'бычья FVG','fvg-down':'медвежья FVG'}[z.kind]??z.kind)} · {scenarioNumber(z.low)}{z.high!==z.low?'–'+scenarioNumber(z.high):''} · {prose(ru?note.ru:note.en)}</p>:null;})}
   <p>{t('Background / risk','Фон / риск')}: {prose(ru?c.factor.ru:c.factor.en)}</p>
   {s&&s.attempt.requestId!==result?.requestId&&<p role="status">{t('Latest attempt: ','Последняя попытка: ')}{failure}</p>}
 </div>:<p role="status">{ready&&t('Saved response: ','Сохранённый ответ: ')}{failure}{status==='rejected'&&verifier&&s?.attempt.verdict?.decision==='reject'&&<>: {ru?s.attempt.verdict.errors[0]?.ru:s.attempt.verdict.errors[0]?.en}</>}</p>}
  <small>{t('Analysis cutoff','Срез анализа')}: {date(c?result!.cutoff:s?.attempt.cutoff??packet.cutoff)} Warsaw{(c?result!.sample:packet.sample)==='historical'&&<> · {t('historical','исторический')}</>}</small>
  {packet.retainedResult?.valid&&<p>{t('Saved zones reflect this analysis cutoff. A later Refresh does not recheck them.','Сохранённые зоны относятся к этому срезу анализа. Более поздний Refresh не означает их повторной проверки.')}</p>}
 </div>;
}

export function ScenarioTechnicalDetails({packet}:{packet:ScenarioPacket&PilotPreview}){
 const {locale}=useLanguage(),ru=locale==='ru',p=packet.preparation;
 return <div>
  <p>{ru?'Только чтение. Каждый платный повтор — отдельный явный ручной запрос в пределах бюджета.':'Read-only. Each paid repeat requires a separate explicit manual request within budget.'}</p>
  <p><code>node scripts/daily-scenario-pilot.mjs --quote --pair {packet.pair} --sample {packet.sample??'historical'}</code></p>
  {packet.retainedResult&&!packet.retainedResult.valid&&<p role="status">{ru?'Сохранённый результат недоступен: ':'Saved result unavailable: '}{packet.retainedResult.issues.join('; ')}</p>}
  {packet.reevaluation&&<><p>{ru?'Переоценка сохранённых ответов: не verdict verifier.':'Saved-response reassessment: not a verifier verdict.'}</p><pre>{JSON.stringify(packet.reevaluation,null,2)}</pre></>}
  {!!packet.preflightBlockers?.length&&<p>{packet.preflightBlockers.join('; ')}</p>}
  {packet.pilot?.attempt.qualityReview?.map((n,i)=><p key={i}>{ru?n.ru:n.en}</p>)}
  {packet.pilot?.attempt.roles?.map((role,i)=>{const c=role.candidate as {scenario?:{ru?:string;en?:string};factor?:{ru?:string;en?:string}}|undefined;return <div key={i}><h4>{role.role} · {role.status} · {role.elapsedMs}ms</h4><p>{role.usage?.input_tokens??'—'} input / {role.usage?.output_tokens??'—'} output tokens</p>{c?.scenario&&<><strong>{['verified-scenario','verified-skip'].includes(packet.pilot?.attempt.status??'')?(ru?'Сохранённый кандидат':'Saved candidate'):(ru?'Кандидат не принят':'Candidate not accepted')}</strong><p>{ru?c.scenario.ru:c.scenario.en}</p><p>{ru?c.factor?.ru:c.factor?.en}</p></>}</div>;})}
  {packet.pilot&&<pre>{JSON.stringify(packet.pilot,null,2)}</pre>}
  {p&&<><p>{p.model} · {p.reasoning} · analyst {p.analyst.maximumOutputTokens} / verifier {p.verifier.maximumOutputTokens} output tokens · ≤${(p.totalMaximumMicrousd/1e6).toFixed(5)} / pair</p><h4>Analyst prompt</h4><pre>{p.prompts.analyst}</pre><h4>Verifier prompt</h4><pre>{p.prompts.verifier}</pre><pre>{JSON.stringify({...p,prompts:undefined},null,2)}</pre></>}
  <pre>{JSON.stringify({...packet,pilot:undefined,preparation:undefined},null,2)}</pre>
 </div>;
}
