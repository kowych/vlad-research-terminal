import contracts from '../../data/calendar-result-contracts.json';
export const resultContracts = contracts;
export const resultCurrencies = ['USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD'] as const;
const byIdentity = new Map(contracts.entries.map(entry => [JSON.stringify([entry.currency,entry.title]),entry]));
export function resultContract(currency:string,title:string) {
 return byIdentity.get(JSON.stringify([currency,title])) ?? null;
}
export function resultCoverage(currency?:string) {
 return resultCurrencies.filter(code=>!currency||code===currency).map(code=>({
  currency:code, entries:contracts.entries.filter(entry=>entry.currency===code),
 }));
}
