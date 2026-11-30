import type {ScenarioModelInput} from './daily-scenario-model-input';
// Lexical value checking, not an interpretation of the surrounding claim.
// Verifier must still check which value is asserted, its role and certainty.
const months=[['january','января'],['february','февраля'],['march','марта'],['april','апреля'],['may','мая'],['june','июня'],['july','июля'],['august','августа'],['september','сентября'],['october','октября'],['november','ноября'],['december','декабря']];
const monthNames=months.flat().join('|');
type Values={numbers:{value:number;price:boolean}[];dates:Set<string>;periods:Set<string>;times:Set<string>;instants:Set<number>};
function references(input:ScenarioModelInput,factIds:string[],zoneIds:string[]):Values{
 const out:Values={numbers:[],dates:new Set(),periods:new Set(),times:new Set(),instants:new Set()};
 const date=(text:string)=>{const d=new Date(text);if(!/^\d{4}-\d{2}-\d{2}/.test(text)||!Number.isFinite(+d))return;const iso=d.toISOString();out.dates.add(iso.slice(0,10));if(text.includes('T')){out.instants.add(+d);out.times.add('UTC:'+iso.slice(11,16));out.times.add('Warsaw:'+new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d));}};
 const visit=(v:unknown,price=false)=>{if(typeof v==='number'&&Number.isFinite(v))out.numbers.push({value:v,price});else if(typeof v==='string'){
  if(/^\d{4}-\d{2}-\d{2}/.test(v))date(v);else if(/^\d{4}-\d{2}$/.test(v))out.periods.add(v);
 }else if(Array.isArray(v))v.forEach(x=>visit(x,price));else if(v&&typeof v==='object')for(const[k,x]of Object.entries(v)){if(['sourceRef','barId','swingId'].includes(k))continue;visit(x,price||['price','low','high'].includes(k));}};
 // A zone's host-computed comparisons explicitly cite the dated closes.
 // Resolve those dependencies, not every fact elsewhere in the package.
 const comparisonIds=input.zones.filter(z=>zoneIds.includes(z.id)).flatMap(z=>Object.keys((z.data as {positions?:Record<string,string>}).positions??{}));
 for(const f of input.facts.filter(f=>factIds.includes(f.id)||comparisonIds.includes(f.id))){
  if(f.kind==='calendar'&&Array.isArray(f.data)){date(String(f.data[3]));for(const x of f.data.slice(5,8)){if(x!==null&&x!==''&&Number.isFinite(parseFloat(String(x).replace(',','.'))))out.numbers.push({value:parseFloat(String(x).replace(',','.')),price:false});}}
  else if(f.kind==='news'){const d=f.data as {title:string;excerpt:string;publishedAt:string};visit(d);for(const m of (d.title+' '+d.excerpt).matchAll(/(?<![\d])[-+]?\d+(?:[.,]\d+)?/gu))out.numbers.push({value:Number(m[0].replace(',','.')),price:false});}
  else visit(f.data,['price','close','structure'].includes(f.kind));
 }
 for(const b of input.bars??[])if(factIds.includes(b[0])){for(const value of b.slice(3,7) as number[])out.numbers.push({value,price:true});date(b[1]);date(b[2]);}
 for(const tf of Object.values(input.timeframes??{}))for(const s of tf.swings)if(factIds.includes(s.id))visit(s);
 for(const z of input.zones.filter(z=>zoneIds.includes(z.id)))visit(z.data);
 return out;
}
// Decimal nearest rounding of the supplied numeric representation, including
// scientific notation. Do not infer precision from currency names or scale.
function roundedValue(value:number,dp:number){
 const [mantissa,exponent='0']=Math.abs(value).toString().toLowerCase().split('e'),fraction=mantissa.split('.')[1]?.length??0;
 const coefficient=BigInt(mantissa.replace('.','')),shift=Number(exponent)-fraction+dp;
 const rounded=shift>=0?coefficient*BigInt(10)**BigInt(shift):(()=>{const divisor=BigInt(10)**BigInt(-shift);return coefficient/divisor+(coefficient%divisor*BigInt(2)>=divisor?BigInt(1):BigInt(0));})();
 return Number((value<0?'-':'')+rounded.toString()+'e-'+dp);
}
export function scenarioValueIssues(text:string,input:ScenarioModelInput,factIds:string[],zoneIds:string[]=[]){
 const refs=references(input,factIds,zoneIds),issues:string[]=[];
 const referenceIds=[...input.facts.map(f=>f.id),...(input.bars??[]).map(b=>b[0]),...Object.values(input.timeframes??{}).flatMap(t=>t.swings.map(s=>s.id)),...input.zones.map(z=>z.id),...(input.sources??[]).map(s=>s.id)];
 const known=new Map(referenceIds.map(id=>[id.toLowerCase(),id]));
 const allowed=new Set([...factIds,...zoneIds,...input.zones.filter(z=>zoneIds.includes(z.id)).flatMap(z=>Object.keys((z.data as {positions?:Record<string,string>}).positions??{})),...(input.sources??[]).map(s=>s.id)]);
 const prefixes=[...new Set(referenceIds.map(id=>/^([A-Za-z_]+)\d+$/.exec(id)?.[1]).filter((v):v is string=>!!v))];
 const bare=prefixes.length?'|(?:'+prefixes.join('|')+')\\d+':'';
 const token=new RegExp('(?<![\\p{L}\\p{N}_:.-])(?:[A-Za-z_][\\w-]*(?::[\\w.-]+)+'+bare+')(?![\\p{L}\\p{N}_:.-])','giu');
 // Mask only exact, supplied, cited references. Unknown/suffixed IDs never
 // hide digits from the independent numeric check.
 let rest=text.replace(token,raw=>{const id=known.get(raw.replace(/[.]$/,'').toLowerCase());if(!id){issues.push('unknown reference '+raw);return raw;}if(!allowed.has(id)){issues.push('uncited reference '+raw);return raw;}return ' ';});
 rest=rest.replace(/[\p{Dash_Punctuation}−]/gu,'-').replace(/\b(?:D1|H4|ATR14)\b/gi,' ');
 const pad=(v:string)=>v.padStart(2,'0'),checkDate=(day:string)=>{if(!refs.dates.has(day))issues.push('unsupported date '+day);return ' ';};
 // Complete dates are matched before free numbers. ISO instants require an
 // equivalent source instant, including time; a future scheduled event may be
 // known at cutoff, whereas a future bar is rejected by input validation.
 rest=rest.replace(/\b\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?/g,m=>{if(m.includes('T')){const d=new Date(m);if(!Number.isFinite(+d)||!refs.instants.has(+d))issues.push('unsupported timestamp '+m);return ' ';}return checkDate(m);});
 rest=rest.replace(/\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/g,(_,d,m,y)=>checkDate(y+'-'+pad(m)+'-'+pad(d)));
 rest=rest.replace(/\b\d{4}-\d{2}\b/g,m=>{if(!refs.periods.has(m)&&![...refs.dates].some(d=>d.startsWith(m)))issues.push('unsupported period '+m);return ' ';});

 // Consume shared-month date ranges before matching individual dates or prices.
 const rangeDate=(first:string,last:string,name:string,year?:string)=>{
  const month=months.findIndex(v=>v.includes(name.toLowerCase()))+1,from=Number(first),through=Number(last);
  const years=[...new Set([...refs.dates].map(d=>d.slice(0,4)))].filter(y=>!year||y===year);
  if(from<1||through<from||through>31||!years.some(y=>Array.from({length:through-from+1},(_,i)=>y+'-'+pad(String(month))+'-'+pad(String(from+i))).every(d=>refs.dates.has(d))))issues.push('unsupported date range '+first+'-'+last+' '+name+(year?' '+year:''));
  return ' ';
 };
 rest=rest.replace(new RegExp('\\b(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s+('+monthNames+')(?:,?\\s+(20\\d{2}))?','giu'),(_,first,last,name,year)=>rangeDate(first,last,name,year));
 rest=rest.replace(new RegExp('('+monthNames+')\\s+(\\d{1,2})\\s*-\\s*(\\d{1,2})(?:,?\\s+(20\\d{2}))?','giu'),(_,name,first,last,year)=>rangeDate(first,last,name,year));
 const named=new RegExp('(?:\\b(\\d{1,2})\\s+('+monthNames+')|\\b('+monthNames+')\\s+(\\d{1,2})(?!\\d))(?:,?\\s+(20\\d{2}))?','giu');
 rest=rest.replace(named,(_,d,m,en,ed,y)=>{const month=months.findIndex(v=>v.includes(String(m??en).toLowerCase()))+1,day=pad(String(d??ed)),suffix=pad(String(month))+'-'+day;const matches=[...refs.dates].filter(v=>v.endsWith(suffix)&&(!y||v.startsWith(y+'-')));if(!matches.length)issues.push('unsupported named date '+(y??'')+'-'+suffix);return ' ';});
 const periodName=new RegExp('('+monthNames+')\\s+(20\\d{2})','giu');rest=rest.replace(periodName,(_,m,y)=>{const key=y+'-'+pad(String(months.findIndex(v=>v.includes(m.toLowerCase()))+1));if(!refs.periods.has(key)&&![...refs.dates].some(d=>d.startsWith(key)))issues.push('unsupported period '+key);return ' ';});
 rest=rest.replace(/\b(\d{1,2}):(\d{2})(?:\s*(Z|UTC|Warsaw|Europe\/Warsaw))?/gi,(_,h,m,zone)=>{const t=pad(h)+':'+m,key=zone&&/warsaw/i.test(zone)?'Warsaw:':'UTC:';if(zone?!refs.times.has(key+t):![...refs.times].some(v=>v.endsWith(':'+t)))issues.push('unsupported time '+t);return ' ';});
 rest=rest.replace(/(?<=\d)-(?=\d)/g,' ');
 const minPriceDecimals=Number.isInteger(input.priceDecimals)&&input.priceDecimals>=0&&input.priceDecimals<=12?input.priceDecimals:null;
 for(const match of rest.matchAll(/(?<![\d])[-+]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)*|[.,]\d+)(?:[eE][-+]?\d+)?/gu)){
  const precision=(v:string)=>{const [mantissa,exp]=v.toLowerCase().split('e');return Math.max(0,(mantissa.split(/[.,]/)[1]?.length??0)-Number(exp??0));};
  const lexeme=match[0].replace(/[ \u00a0\u202f]/g,''),options:{n:number;dp:number}[]=[];
  if(lexeme.includes(',')&&lexeme.includes('.')){const comma=lexeme.lastIndexOf(',')>lexeme.lastIndexOf('.'),decimal=comma?',':'.',group=comma?'.':',';const v=lexeme.split(group).join('').replace(decimal,'.');options.push({n:Number(v),dp:precision(v)});}
  else{options.push({n:Number(lexeme.replace(',','.')),dp:precision(lexeme)});if(/^[-+]?\d{1,3}(?:[.,]\d{3})+$/.test(lexeme))options.push({n:Number(lexeme.replace(/[.,]/g,'')),dp:0});}
  const supported=options.some(({n,dp})=>Number.isFinite(n)&&refs.numbers.some(r=>(n!==0||r.value===0)&&(Math.abs(r.value-n)<=Number.EPSILON*8*Math.max(Number.MIN_VALUE,Math.abs(r.value),Math.abs(n))||(dp>0||r.price&&minPriceDecimals===0)&&(n!==0||r.value===0)&&(!r.price||minPriceDecimals!==null&&dp>=minPriceDecimals)&&roundedValue(r.value,Math.min(dp,12))===n)));
  if(!supported)issues.push('unsupported number '+lexeme);
 }

 return [...new Set(issues)];
}
