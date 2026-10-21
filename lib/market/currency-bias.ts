import biasPolicy from '@/data/daily-bias-v3.json';
import type {MonetaryBoard,MonetaryRow} from '../research/monetary-support.server';
import type {InstrumentDefinition} from './catalog';

export const CURRENCY_BIAS_RULES='currency-pair-policy-v4';
export type BiasDirection='long'|'short'|'neutral';
export type CurrencyComparison={metric:'rate'|'change6m'|'forward';base:number;quote:number;gap:number};
export type CurrencyBias={
 rules:typeof CURRENCY_BIAS_RULES; scope:'monetary-policy-only';
 status:'available'|'calculated'|'unavailable'|'not-applicable';
 publicationId:string|null; methodVersion:string;
 base:{currency:string;score:number}|null; quote:{currency:string;score:number}|null;
 comparison?:CurrencyComparison[];
 rawGap?:number|null;
 gap:number|null; policy:BiasDirection|null; technical:BiasDirection|null;
 alignment:'aligned'|'conflict'|'neutral'|'policy-only'|'technical-only'|'unassessed';
 evidenceIds:string[];
};

export function currencyDirection(gap:number):BiasDirection {
 return gap===0||Math.abs(gap)<biasPolicy.minimumScoreGap?'neutral':gap>0?'long':'short';
}

function comparison(base:MonetaryRow,quote:MonetaryRow):CurrencyComparison[]{
 const metrics:CurrencyComparison[]=[];
 const add=(metric:CurrencyComparison['metric'],a:number|undefined,b:number|undefined)=>{if(typeof a==='number'&&Number.isFinite(a)&&typeof b==='number'&&Number.isFinite(b))metrics.push({metric,base:a,quote:b,gap:Math.round((a-b)*1e6)/1e6});};
 add('rate',base.rate,quote.rate);add('change6m',base.change,quote.change);
 // Show forwards only when both sides have the same observed horizon.
 const a=base.expectation,b=quote.expectation;
 if(a&&b&&a.date===b.date&&Number.isFinite(Date.parse(a.date))&&a.startYears===b.startYears&&a.endYears===b.endYears&&a.startYears===.5&&a.endYears===.75)add('forward',a.percent,b.percent);
 return metrics;
}

// The score gap is an input comparison, not a calibrated return forecast.
// Keep arithmetic scores separate from independently reviewed direction.
export function currencyBias(instrument:InstrumentDefinition,board:MonetaryBoard,verdict?:string):CurrencyBias{
 const first=verdict?.split('\n')[0].replace('Bias - ','').toLowerCase();
 const technical:BiasDirection|null=first===undefined?null:first==='long'?'long':first==='short'?'short':'neutral';
 const applicable=instrument.assetClass==='fx'&&!!instrument.baseCurrency&&!!instrument.quoteCurrency;
 const reviewed=board.status==='reviewed'&&!!board.publicationId;
 const find=(code:string|null):MonetaryRow|undefined=>(reviewed||board.status==='calculated')?board.rows.find(r=>r.currency===code):undefined;
 const base=find(instrument.baseCurrency),quote=find(instrument.quoteCurrency);
 const ready=applicable&&!!base&&!!quote&&[base.unroundedScore,quote.unroundedScore].every(v=>Number.isFinite(v)&&v>=0&&v<=10);
 const rawGap=ready?base!.unroundedScore-quote!.unroundedScore:null;
 const gap=rawGap===null?null:Math.round(rawGap*1000)/1000;
 const policy:BiasDirection|null=!reviewed||rawGap===null?null:currencyDirection(rawGap);
 let alignment:CurrencyBias['alignment']='unassessed';
 if(policy===null){if(technical)alignment='technical-only';}
 else if(technical===null||technical==='neutral')alignment=policy==='neutral'?'neutral':'policy-only';
 else if(policy==='neutral')alignment='neutral';
 else alignment=policy===technical?'aligned':'conflict';
 return {rules:CURRENCY_BIAS_RULES,scope:'monetary-policy-only',status:!applicable?'not-applicable':ready?(reviewed?'available':'calculated'):'unavailable',
  publicationId:ready&&reviewed?board.publicationId:null,methodVersion:board.method.version,
  base:ready?{currency:base!.currency,score:base!.score}:null,quote:ready?{currency:quote!.currency,score:quote!.score}:null,
  comparison:ready?comparison(base!,quote!):undefined,
  gap,rawGap,policy,technical,alignment,evidenceIds:ready?[...new Set([...base!.evidence,...quote!.evidence].map(p=>p.id).concat(base!.expectation?.evidenceIds??[],quote!.expectation?.evidenceIds??[]))].sort():[]};
}
