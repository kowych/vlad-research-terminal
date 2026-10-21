import method from '@/data/monetary-support-v4.json';
import type {MonetaryPacket} from './monetary-support.server';
import type {RateExpectations} from './rate-expectations';
export {method as monetaryExpectationsMethod};
// The common score always uses policy levels. Available forwards remain separate evidence.
export function combineMonetaryExpectations(packet:MonetaryPacket,expectations:RateExpectations):MonetaryPacket{
 if(expectations.cutoff!==packet.cutoff)throw Error('Mismatched monetary cutoff');
 const supported=['GBP','USD','EUR','JPY'],expectationIssues:string[]=[];
 if(!supported.some(currency=>expectations.currencies[currency]?.date))return packet;
 const rows=packet.rows.map(row=>{
  const basis=row.currency==='GBP'?expectations.method:expectations.discountMethod;
  const f=expectations.currencies[row.currency],connected=supported.includes(row.currency),valid=connected&&f?.status==='calculated'&&f.date&&Number.isFinite(Date.parse(f.date))&&Date.parse(f.date)<=Date.parse(packet.cutoff)&&typeof f.forwardPercent==='number'&&Number.isFinite(f.forwardPercent)&&f.evidenceIds.length>0;
  if(connected&&!valid)expectationIssues.push(row.currency+': forward evidence unavailable');
  return {...row,expectation:valid?{startYears:basis.startYears,endYears:basis.endYears,date:f.date!,percent:f.forwardPercent!,evidenceIds:f.evidenceIds,source:f.source,benchmark:f.benchmark,methodVersion:f.methodVersion}:undefined};
 });
 return {...packet,rows,expectationIssues};
}
