import contract from '../../data/news-energy-contract.json';
export type EnergyExposure={instrument:'wti-crude';mechanism:'supply-risk'|'products-access'|'energy-truce'|'refining-operations';scope:'direct'|'indirect';reason:string};
export function energyContract(value:unknown,channel:string|null,phase:string){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const item=value as Record<string,unknown>;
 if(Object.keys(item).sort().join(',')!=='instrument,mechanism,reason,scope'||item.instrument!=='wti-crude'||typeof item.reason!=='string'||!item.reason.trim()||item.reason.length>350)return null;
 const rule=contract.mechanisms.find(rule=>rule.id===item.mechanism);
 return rule&&rule.channels.includes(channel??'')&&rule.phases.includes(phase)&&rule.scopes.includes(String(item.scope))?rule:null;
}
