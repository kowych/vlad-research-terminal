import type {DailyAiEntry,DailyAiSnapshot} from './daily-ai';
export type DailyEvidenceIssue={path:string;predicates:string[];original:string};
// Targeted contradictions against explicit host facts, not open-ended semantic
// validation. Unknown phrasings are NOT proof of factual correctness.
export function dailyEvidenceIssues(e:DailyAiEntry,host:DailyAiSnapshot['instruments'][string]){
 const texts:[string,string][]=[['thesis',e.thesis],['scenarioNote',e.scenarioNote??''],...(['reasons','contradictions','risks','reconsider'] as const).flatMap(k=>e[k].map((t,i)=>[k+'.'+i,t] as [string,string])),...e.poi.map(p=>['poi.'+p.levelId,p.explanation] as [string,string])],issues:DailyEvidenceIssue[]=[];
 for(const[path,text]of texts){const predicates:string[]=[];
  for(const sentence of text.split(/[;!?\n]|\.(?!\d)/)){
   if(/structure/i.test(sentence)&&!/(?:unavailable|unknown|missing)/i.test(sentence)){
    const matches=[...sentence.matchAll(/\b(H4|D1)\b(?:(?!\b(?:H4|D1)\b)[^,;]){0,65}?structure(?:(?!\b(?:H4|D1)\b)[^,;]){0,35}?\b(up|down|mixed)\b/gi)];
    for(const m of matches){const tf=m[1].toUpperCase() as 'H4'|'D1',saved=host.zoneContext?.[tf].structure;if(saved&&saved!=='unknown'&&saved!==m[2].toLowerCase())predicates.push('contradicts-saved-'+tf+'-structure');}
   }
  }
  if(/structure/i.test(text+' '+e.thesis))for(const m of text.matchAll(/\b(H4|D1)\b (?:is |remains )?mixed\b/gi)){
   const tf=m[1].toUpperCase() as 'H4'|'D1',saved=host.zoneContext?.[tf].structure;if(saved&&saved!=='unknown'&&saved!=='mixed')predicates.push('contradicts-saved-'+tf+'-structure');
  }
  const id=path.startsWith('poi.')?path.slice(4):path==='scenarioNote'?e.scenario?.zoneId:null,z=id?host.levels.find(z=>z.id===id):null;
  if(z&&'low'in z&&z.retestedAt&&/\bno retest (?:is )?(?:yet )?(?:observed|recorded)|retest (?:is )?not (?:yet )?(?:observed|recorded)/i.test(text))predicates.push('denies-saved-retest');
  if(e.scenario&&text.split(/[;.!?]/).some(clause=>/cancel.{0,30}(?:scenario|plan)|(?:scenario|plan).{0,30}cancel/i.test(clause)&&['H4','D1'].some(tf=>clause.includes(tf)&&tf!==e.scenario!.invalidation.timeframe)))predicates.push('conflicting-scenario-cancellation-timeframe');
  if(predicates.length)issues.push({path,predicates:[...new Set(predicates)],original:text});
 }
 return issues;
}
export function dailyEvidenceView(e:DailyAiEntry,ru:boolean){
 const invalid=new Set(e.evidenceIssues?.map(i=>i.path)??[]);if(!invalid.size)return e;const get=(p:string,s:string)=>invalid.has(p)?(ru?'Это поле недоступно: противоречие сохранённым данным.':'This field is unavailable: it contradicts saved data.'):s;
 return {...e,thesis:get('thesis',e.thesis),scenarioNote:get('scenarioNote',e.scenarioNote??''),reasons:e.reasons.map((s,i)=>get('reasons.'+i,s)),contradictions:e.contradictions.map((s,i)=>get('contradictions.'+i,s)),risks:e.risks.map((s,i)=>get('risks.'+i,s)),reconsider:e.reconsider.map((s,i)=>get('reconsider.'+i,s)),poi:e.poi.map(p=>({...p,explanation:get('poi.'+p.levelId,p.explanation)}))};
}
