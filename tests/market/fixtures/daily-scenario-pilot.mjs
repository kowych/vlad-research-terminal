import {randomUUID} from 'node:crypto';
// Deliberately synthetic prose for transport tests / labelled owner preview.
// This is not a model's interpretation of the saved market.
const p=(ru,en,factIds)=>({ru,en,factIds});
export function syntheticScenario(packet,input){
 const states={};for(const tf of ['D1','H4'])states[tf]=packet.timeframes[tf].status==='usable'?packet.timeframes[tf].structure.state:'unavailable';
 const word={up:'восходящая',down:'нисходящая',mixed:'смешанная',insufficient:'неопределённая',unavailable:'недоступен'};
 const ids=['D1','H4'].map(tf=>(states[tf]==='unavailable'?'coverage:':'structure:')+tf);
 const both=states.D1!=='unavailable'&&states.H4!=='unavailable',opposing=both&&states.D1!==states.H4;
 return {pair:input.pair,base:input.base,quote:input.quote,cutoff:input.cutoff,D1:states.D1,H4:states.H4,outcome:'scenario',skipBasis:'none',
 scenario:p('D1 — '+word[states.D1]+'. H4 — '+word[states.H4]+'. '+(opposing?'Различие структур пока не подтверждает разворот.':'Сохранённая структура задаёт контекст, но не разрешение на вход.'),
 'D1 is '+states.D1+'. H4 is '+states.H4+'. '+(opposing?'The structural difference does not yet confirm a reversal.':'The saved structure gives context, not trade permission.'),ids),
 zones:input.zones.slice(0,1).map(z=>({id:z.id,ru:Object.values(z.data.positions??{})[0]==='above'?'Верхняя зона — ориентир сопротивления для наблюдения.':'Нижняя зона — ориентир поддержки для наблюдения.',en:Object.values(z.data.positions??{})[0]==='above'?'The upper zone is a resistance reference to observe.':'The lower zone is a support reference to observe.'})),factor:p('Календарный риск неизвестен; неполное покрытие не означает отсутствие событий.','Calendar risk is unknown; incomplete coverage does not mean no events.',['coverage:calendar'])};
}
export const syntheticVerdict=()=>({decision:'accept',errors:[]});
export function scenarioTransport(packet,{mutateAnalyst,mutateVerifier,onCall}={}){
 return async(_url,options)=>{
  const body=JSON.parse(options.body),payload=JSON.parse(body.input[0].content[0].text),role=body.instructions.includes('separate factual verifier')?'verifier':'analyst';
  let result=role==='analyst'?syntheticScenario(packet,payload):syntheticVerdict();
  result=(role==='analyst'?mutateAnalyst?.(result):mutateVerifier?.(result))??result;await onCall?.(role,body,payload);
  return Response.json({id:'fixture-'+randomUUID(),status:'completed',model:body.model,usage:{input_tokens:300,output_tokens:200},output:[{content:[{type:'output_text',text:JSON.stringify(result)}]}]});
 };
}
// Explicit complete reason chain for transport regressions. It is a stub,
// never an assertion that a real verifier judged these words.
export function syntheticRejection({section='scenario',kind='content',temporalScope='not-applicable',claim={ru:'Сохранённый тезис кандидата',en:'The saved candidate assertion'},fact={ru:'В пакете передана только структура',en:'Only structure is supplied in the packet'},ru='Тезис не выделяет проверяемое различие между сценариями',en='The claim identifies no testable distinction between scenarios',factIds=['structure:D1'],zoneIds=[]}={}){
 void claim;return {decision:'reject',errors:[{section,kind,temporalScope,fact,ru,en,factIds,zoneIds}]};
}

// Deliberate false implication used as an independently authored review oracle.
export function conditionalCounterexample(row){
 const candidate=structuredClone(row.attempt.rawCandidate),highs=row.input.facts.find(f=>f.id==='structure:H4').data.highs;
 const prior=highs.at(-2),latest=highs.at(-1);
 candidate.scenario={ru:`Закрытие выше ${latest.price} обязано остаться ниже ${prior.price}`,en:`A close above ${latest.price} must remain below ${prior.price}`,factIds:['structure:D1','structure:H4',latest.swingId,prior.swingId]};
 const verdict={decision:'reject',errors:[{section:'scenario',kind:'fact',temporalScope:'conditional',fact:{ru:`Нижняя граница ${latest.price} ниже прежнего максимума ${prior.price}`,en:`The lower bound ${latest.price} is below the prior high ${prior.price}`},ru:'Указанная нижняя граница не устанавливает верхнюю границу будущего закрытия',en:'The stated lower bound imposes no upper bound on the future close',factIds:[latest.swingId,prior.swingId],zoneIds:[]}]};
 return {candidate,verdict};
}
