export function pairFixture(id='gbp-usd',symbol='GBP/USD'){
 const cutoff='2026-10-20T12:00:00Z',codes=symbol.split('/'),ids=Array.from({length:20},(_,i)=>id+'-d1-'+i);
 const fact=(id,kind,data,sourceIds=['native'])=>({id,kind,knownAt:cutoff,sourceIds,data});
 const facts=codes.flatMap((currency,i)=>[
  fact('rates:'+currency,'monetary',{currency,score:7,unroundedScore:7,policyRate:3.75,change6m:0}),
  ...['policy-rate','inflation-yoy','core-inflation-yoy','gdp-qoq','unemployment-rate'].map(field=>fact('macro:'+currency+':'+field,'macro',{currency,field,value:i,freshness:'current',period:'2026-09-01'})),
  fact('policy-coverage:'+currency,'policy-coverage',{currency,status:'retained-excerpts'})
 ]);
 facts.push(fact('price:'+id,'price',{price:1.3,marketCurrent:true,acquiredAt:cutoff,currentPriceRelativeToClosedD1Ma20:'above'}));
 facts.push(fact('structure:'+id,'technical',{status:'current',ma20:1.28,maSlope:-.001,efficiency:.18,trend:'neutral',priceSide:'long',ma20Window:{period:20,timeframe:'D1',type:'SMA',from:'2026-09-21T00:00:00Z',through:'2026-10-20T00:00:00Z',lastClose:1.29,barIds:ids},candle:{id:id+'-h4',end:cutoff,direction:'neutral',pattern:'No trigger'}},[...ids,id+'-h4']));
 facts.push(fact('comparison:'+id,'comparison',{monetary:'neutral',base:codes[0],quote:codes[1],rawGap:0},['base-rate','quote-rate']));
 facts.push(fact('limits:'+id,'coverage',{missing:['full-fundamentals']},[]));
 return {claimContract:'pair-claims-v1',dataStandard:'fx-pair-data-v2',monetaryMethod:'monetary-support-v5',version:'pair-research-v4',horizon:'20-sessions',cutoff,contextId:'synthetic-context',facts,pairs:[{id,symbol,marketCurrent:true,allowedPriceBias:['long','short','neutral','unknown'],monetary:'neutral',entry:'wait',evidenceIds:facts.map(f=>f.id),missing:['full-fundamentals']}],previous:[]};
}
export const candidate=(id='gbp-usd')=>({pairs:[{id,priceBias:'long',monetary:'neutral',summary:{claimIds:['price-above-ma']},counter:{claimIds:['ma-falling']},invalidationCode:'d1-turns-bearish'}]});
export const review=(decision='accept',id='gbp-usd')=>({pairs:[{id,warnings:[],reason:'Fixture review of cited facts.',evidenceIds:['structure:'+id,'comparison:'+id],issues:decision==='accept'?[]:['unsupported']}]});
