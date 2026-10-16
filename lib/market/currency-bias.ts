import type {MonetaryBoard,MonetaryRow} from '../research/monetary-support.server';
import type {InstrumentDefinition} from './catalog';

export const CURRENCY_BIAS_RULES='currency-pair-policy-v1';
export type BiasDirection='long'|'short'|'neutral';
export type CurrencyBias={
 rules:typeof CURRENCY_BIAS_RULES; scope:'monetary-policy-only';
 status:'available'|'unavailable'|'not-applicable';
 publicationId:string|null; methodVersion:string;
 base:{currency:string;score:number}|null; quote:{currency:string;score:number}|null;
 gap:number|null; policy:BiasDirection|null; technical:BiasDirection|null;
 alignment:'aligned'|'conflict'|'neutral'|'policy-only'|'technical-only'|'unassessed';
 evidenceIds:string[];
};

// The score gap is an input comparison, not a calibrated return forecast.
// Keep the original technical engine and the independently reviewed scores separate.
export function currencyBias(instrument:InstrumentDefinition,board:MonetaryBoard,verdict?:string):CurrencyBias{
 const first=verdict?.split('\n')[0].replace('Bias - ','').toLowerCase();
 const technical:BiasDirection|null=first===undefined?null:first==='long'?'long':first==='short'?'short':'neutral';
 const applicable=instrument.assetClass==='fx'&&!!instrument.baseCurrency&&!!instrument.quoteCurrency;
 const find=(code:string|null):MonetaryRow|undefined=>board.status==='reviewed'&&board.publicationId?board.rows.find(r=>r.currency===code):undefined;
 const base=find(instrument.baseCurrency),quote=find(instrument.quoteCurrency);
 const ready=applicable&&!!base&&!!quote&&[base.unroundedScore,quote.unroundedScore].every(v=>Number.isFinite(v)&&v>=0&&v<=10);
 const rawGap=ready?base!.unroundedScore-quote!.unroundedScore:null;
 const gap=rawGap===null?null:Math.round(rawGap*1000)/1000;
 const policy:BiasDirection|null=rawGap===null?null:Math.abs(rawGap)<1e-9?'neutral':rawGap>0?'long':'short';
 let alignment:CurrencyBias['alignment']='unassessed';
 if(policy===null){if(technical)alignment='technical-only';}
 else if(technical===null||technical==='neutral')alignment=policy==='neutral'?'neutral':'policy-only';
 else if(policy==='neutral')alignment='neutral';
 else alignment=policy===technical?'aligned':'conflict';
 return {rules:CURRENCY_BIAS_RULES,scope:'monetary-policy-only',status:!applicable?'not-applicable':ready?'available':'unavailable',
  publicationId:ready?board.publicationId:null,methodVersion:board.method.version,
  base:ready?{currency:base!.currency,score:base!.score}:null,quote:ready?{currency:quote!.currency,score:quote!.score}:null,
  gap,policy,technical,alignment,evidenceIds:ready?[...new Set([...base!.evidence,...quote!.evidence].map(p=>p.id))].sort():[]};
}
