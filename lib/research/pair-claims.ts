import type {Claim,Direction,PairInput,PairPacket} from './pair-research';
import {pairDataCoverage} from './pair-data-standard';
export const CLAIM_CONTRACT='pair-claims-v1';
export const CLAIM_CODES=['price-above-ma','price-below-ma','price-at-ma','d1-above-ma','d1-below-ma','d1-at-ma','ma-rising','ma-falling','ma-flat','d1-up','d1-down','d1-mixed','h4-bullish','h4-bearish','h4-neutral','rates-long','rates-short','rates-neutral','fundamentals-limited','price-unavailable'] as const;
export type ClaimCode=typeof CLAIM_CODES[number];
export type TypedClaim={claimIds:ClaimCode[]};
export type CheckedClaim=Claim&{code:ClaimCode;direction:Direction;group:'price'|'h4'|'monetary'|'limitation'};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
export function pairClaimOptions(packet:PairPacket,pair:PairInput):CheckedClaim[]{
 const cutoff=Date.parse(packet.cutoff),out:CheckedClaim[]=[];
 const fact=(id:string)=>packet.facts.find(f=>f.id===id&&pair.evidenceIds.includes(id)&&Number.isFinite(Date.parse(f.knownAt))&&Date.parse(f.knownAt)<=cutoff);
 const data=(id:string)=>{const f=fact(id);return obj(f?.data)?f.data:{};};
 const add=(code:ClaimCode,en:string,ru:string,id:string,direction:Direction,group:CheckedClaim['group'])=>{const f=fact(id);if(f&&(group==='limitation'||f.sourceIds.length))out.push({code,en,ru,evidenceIds:[id],direction,group});};
 const coverage=pairDataCoverage(pair,packet.facts,packet.cutoff),tech=data('structure:'+pair.id),price=data('price:'+pair.id);
 const priceReady=pair.marketCurrent&&!coverage.missing.some(m=>['closed-D1-state','closed-H4-candle','native-price'].includes(m))&&!coverage.stale.includes('native-price-or-closed-bars');
 if(priceReady){
  const ma=tech.ma20 as number;
  if(finite(price.price)){
   const side=price.price>ma?'above':price.price<ma?'below':'at';
   add(('price-'+side+'-ma') as ClaimCode,`Price is ${side} MA20.`,`Цена ${side==='above'?'выше':side==='below'?'ниже':'на уровне'} MA20.`,'price:'+pair.id,side==='above'?'long':side==='below'?'short':'neutral','price');
  }
  const window=tech.ma20Window as {lastClose:number};
  const side=window.lastClose>ma?'above':window.lastClose<ma?'below':'at';
  add(('d1-'+side+'-ma') as ClaimCode,`Closed D1 is ${side} MA20.`,`Закрытый D1 ${side==='above'?'выше':side==='below'?'ниже':'на уровне'} MA20.`,'structure:'+pair.id,side==='above'?'long':side==='below'?'short':'neutral','price');
  const slope=tech.maSlope as number;
  add(slope>0?'ma-rising':slope<0?'ma-falling':'ma-flat',slope>0?'MA20 is rising.':slope<0?'MA20 is falling.':'MA20 is flat.',slope>0?'MA20 растёт.':slope<0?'MA20 снижается.':'MA20 без наклона.','structure:'+pair.id,slope>0?'long':slope<0?'short':'neutral','price');
  if(['long','short','neutral'].includes(String(tech.trend)))add(tech.trend==='long'?'d1-up':tech.trend==='short'?'d1-down':'d1-mixed',tech.trend==='long'?'D1 structure points up.':tech.trend==='short'?'D1 structure points down.':'D1 structure is mixed.',tech.trend==='long'?'Структура D1 направлена вверх.':tech.trend==='short'?'Структура D1 направлена вниз.':'Структура D1 смешанная.','structure:'+pair.id,tech.trend as Direction,'price');
  const h=tech.candle as {direction?:Direction};
  if(['long','short','neutral'].includes(String(h?.direction)))add(h.direction==='long'?'h4-bullish':h.direction==='short'?'h4-bearish':'h4-neutral',h.direction==='long'?'Closed H4 has a bullish pattern.':h.direction==='short'?'Closed H4 has a bearish pattern.':'Closed H4 has no directional trigger.',h.direction==='long'?'На закрытом H4 бычий паттерн.':h.direction==='short'?'На закрытом H4 медвежий паттерн.':'На закрытом H4 нет направленного сигнала.','structure:'+pair.id,h.direction!,'h4');
 }else add('price-unavailable','Current price evidence is incomplete.','Актуальные ценовые данные неполны.','limits:'+pair.id,'unknown','limitation');
 // Rates cannot stand in for absent required fundamental evidence.
 if(coverage.status==='ready'){
  const cmp=data('comparison:'+pair.id);
  if(cmp.monetary===pair.monetary&&['long','short','neutral'].includes(pair.monetary))add(('rates-'+pair.monetary) as ClaimCode,pair.monetary==='long'?'Rates favour the base currency.':pair.monetary==='short'?'Rates favour the quote currency.':'There is no qualifying rate advantage.',pair.monetary==='long'?'Ставки в пользу базовой валюты.':pair.monetary==='short'?'Ставки в пользу котируемой валюты.':'Значимого перевеса по ставкам нет.','comparison:'+pair.id,pair.monetary,'monetary');
 }
 if(coverage.status==='partial'||pair.missing.includes('full-fundamentals'))add('fundamentals-limited','Fundamental coverage is incomplete.','Фундаментальные данные неполны.','limits:'+pair.id,'unknown','limitation');
 return out;
}
export function checkedTypedClaim(value:unknown,options:CheckedClaim[],max=2):CheckedClaim[]|null{
 if(!obj(value)||Object.keys(value).length!==1||!Array.isArray(value.claimIds)||!value.claimIds.length||value.claimIds.length>max||new Set(value.claimIds).size!==value.claimIds.length)return null;
 const selected=value.claimIds.map(id=>options.find(o=>o.code===id));
 return selected.every(Boolean)?selected as CheckedClaim[]:null;
}
export function renderTypedClaim(value:unknown,options:CheckedClaim[]):Claim{
 const selected=checkedTypedClaim(value,options);if(!selected)throw Error('Unsupported typed claim.');
 return {en:selected.map(c=>c.en).join(' '),ru:selected.map(c=>c.ru).join(' '),evidenceIds:[...new Set(selected.flatMap(c=>c.evidenceIds))]};
}
