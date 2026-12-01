import {nextFxH4Boundary} from '../../../lib/market/fx-session-clock.mjs';
// Synthetic reviewed context; no source requests or writes.
export function occurrence(id,currency='USD',reported='2026-10-25T10:00:00Z'){
 const e={id,revisionId:id+'-rev',knownAt:reported,previousRevisionId:null,title:'Policy decision '+id,summary:'Policy unchanged; no trade recommendation.',actionType:'decision',phase:'decision',date:{precision:'date',day:reported.slice(0,10),basis:'publisher'},reportedAt:reported,channel:'essential',state:'reported',caseSlugs:['same-topic'],countries:[currency==='JPY'?'JP':'US'],roles:[],claims:[],legacyThreadIds:[id],reviewed:true,reviewId:'review-'+id,evidence:[{articleId:id,revisionId:id+'-article',rawId:id,sourceId:id,source:'Official',sourceType:'official',url:'https://example.invalid/'+id,publishedAt:reported,retrievedAt:reported,normalizedAt:reported,knownAt:reported,title:id,summary:null,basis:'item-revision'}]};
 const event={id,occurrenceId:id,title:e.title,relevance:'MARKET_MOVING',verification:'OFFICIAL',countryIso2:e.countries,countryScopes:Object.fromEntries(e.countries.map(c=>[c,'direct'])),indicators:[],instrumentIds:[],editorial:{disposition:'essential',reviewId:e.reviewId,brief:e.summary,phase:'decision',channel:'monetary-policy',release:{currency}}};
 return {e,event};
}
export function publication(items,cutoff){return {id:'publication',asOf:cutoff,publishedAt:cutoff,payload:{rules:'fixture',health:[],truncated:false,limitations:[],events:items.map(x=>x.event),developments:{schemaVersion:1,cases:[],occurrences:items.map(x=>x.e),truncated:false,windowDays:45}}};}

export function scenarioInputs(context){
 const cutoff='2026-10-26T16:00:00.000Z',H4=14400000,iso=t=>new Date(t).toISOString();
 const rows=[];let start=nextFxH4Boundary(Date.parse('2026-03-01T00:00Z')),n=0;
 while(start+H4<=Date.parse(cutoff)){const x=100+Math.sin(n/8)*4+n/300;rows.push({id:'eur-h4-'+n,inputId:'eur-input-'+n,start:iso(start),end:iso(start+H4),open:x,high:x+1,low:x-1,close:x+.2,availableAt:iso(start+H4),collectedAt:iso(start+H4)});start=nextFxH4Boundary(start);n++;}
 const price={instrumentId:'eur-usd',seriesId:'eur-usd.saved',price:rows.at(-1).close,date:cutoff,generatedAt:cutoff,provider:'fixture',quality:'fixture',freshness:{},inputRevisionId:'quote',inputRevisionIds:['quote']};
 return {pair:'eur-usd',cutoff,revisions:rows,price,world:context.buildScenarioWorld(cutoff,null,{},null),calendar:null,macro:{},monetary:null};
}
