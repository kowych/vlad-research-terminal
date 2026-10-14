export type ComparisonInput = {
 actual: string; forecast: string | null; unit: string; currency: string; title: string;
 baselineSameEvent: boolean; periodVerified: boolean;
};
import {resultContract} from './result-contracts';
export {resultContract} from './result-contracts';
export function releaseComparison(input: ComparisonInput) {
 const unavailable=(reason:string)=>({available:false as const,reason,value:null,label:null});
 if(resultContract(input.currency,input.title)?.unit!==input.unit)return unavailable('This release measure is not supported for comparison.');
 if(!input.forecast||!input.baselineSameEvent)return unavailable('No matching expectation saved before the scheduled release.');
 if(!input.periodVerified)return unavailable('The reporting period has not been verified.');
 const suffix:Record<string,string>={percent:'%',thousands:'K',millions:'M',index:''};
 const pattern=new RegExp('^([+-]?\\d+(?:\\.\\d+)?)'+suffix[input.unit]+'$');
 const actual=pattern.exec(input.actual.trim()),forecast=pattern.exec(input.forecast.trim());
 if(!actual||!forecast)return unavailable('Actual and Forecast do not have compatible numeric units.');
 const value=Number((Number(actual[1])-Number(forecast[1])).toFixed(8));
 if(!Number.isFinite(value))return unavailable('Numeric comparison unavailable.');
 const labels:Record<string,string>={percent:'percentage points',thousands:'K',millions:'M',index:'index points'};
 return {available:true as const,reason:null,value,label:`${value>0?'+':''}${value} ${labels[input.unit]}`};
}
