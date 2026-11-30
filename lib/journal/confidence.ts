// Owner's manual rules. Never used for money, R, RR, eligibility or execution.
export function confidenceInput(value:unknown):number|null{
 if(value===null)return null;
 if(typeof value!=='number'||!Number.isInteger(value)||value<0||value>10)throw Error('Confidence must be an integer from 0 to 10 or null.');
 return value;
}
export type ConfidenceBand={min:number;max:number;grade:string;comment:string;commentRu:string};
export function confidenceDetails(value:unknown,rules:readonly ConfidenceBand[],language='en'){
 const score=confidenceInput(value??null);if(score===null)return null;
 const rule=rules.find(r=>score>=r.min&&score<=r.max);return rule?{score,grade:rule.grade,comment:language==='ru'?rule.commentRu:rule.comment}:null;
}
