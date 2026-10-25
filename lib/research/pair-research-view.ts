import type {PairResearch} from './pair-research';
// Display the reviewed price thesis. A rate score or missing H4 trigger cannot replace it.
export function researchView(research:PairResearch|undefined,lang:'en'|'ru',asOf?:string){
 const expiry=(research as PairResearch&{validUntil?:string}|undefined)?.validUntil;
 const current=!!research?.current&&(!asOf||!expiry||Number.isFinite(Date.parse(asOf))&&Date.parse(asOf)<Date.parse(expiry));
 if(!research)return {current:false,direction:'unknown',label:'Unavailable',reason:lang==='ru'?'Принятого анализа пока нет.':'No accepted analysis yet.',previous:false};
 const a=research.analysis;
 const codes=a.claimCodes?.summary??[];
 const sameSide=['above','below'].find(side=>codes.includes('price-'+side+'-ma')&&codes.includes('d1-'+side+'-ma'));
 const summary=sameSide?(lang==='ru'?`Цена и закрытый D1 ${sameSide==='above'?'выше':'ниже'} MA20.`:`Price and closed D1 are ${sameSide} MA20.`):compactResearchReason(a.summary[lang],a.id,lang);
 const opposed=(a.priceBias==='long'&&a.monetary==='short')||(a.priceBias==='short'&&a.monetary==='long');
 const counter=a.claimCodes&&a.counter?.[lang]?compactResearchReason(a.counter[lang],a.id,lang):'';
 return {current,direction:a.priceBias,label:({long:'Long',short:'Short',neutral:'Neutral',unknown:'Unavailable'})[a.priceBias],
  reason:(!current?(lang==='ru'?'Сохранённый анализ · устарел. ':'Saved analysis · stale. '):'')+summary+(counter?' '+counter:opposed?(lang==='ru'?' Ставки против.':' Rates oppose this bias.') :''),previous:!research.current};
}

function compactResearchReason(text:string,pairId:string,lang:'en'|'ru'){
 const colon=text.indexOf(':'),prefix=colon<0?'':text.slice(0,colon),symbol=pairId.toUpperCase().replace('-', '/');
 // Remove a repeated direction heading, without changing the reviewed claim.
 let reason=colon>=0&&(prefix.includes(symbol)||prefix.startsWith('Сигнал по цене'))?text.slice(colon+1).trim():text;
 if(lang==='ru')for(const [native,translated] of [['остаётся long','сохраняется в пользу роста'],['bullish engulfing','бычье поглощение'],['bearish engulfing','медвежье поглощение'],['short-уклон','нисходящий уклон'],['long-уклон','восходящий уклон'],['short-сценарий','сценарий снижения'],['остаётся short','остаётся нисходящим'],['в short','вниз'],['уклон long','восходящий уклон'],['D1 short','D1 направлен вниз'],['D1 trend','тренд D1'],['short поддержан','снижение поддержано'],['doji','доджи'],['strong bearish body','сильная медвежья свеча'],['shooting star','падающая звезда'],['D1 structure','структура D1'],['bearish','медвежья'],['monetary support','поддержка по ставкам']])reason=reason.replaceAll(native,translated);
 if(lang==='ru')reason=reason.replace(/\blong\b/g,'лонг').replace(/\bshort\b/g,'шорт');
 return reason.charAt(0).toUpperCase()+reason.slice(1);
}
