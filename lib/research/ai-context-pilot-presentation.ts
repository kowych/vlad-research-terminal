import type {Fact} from './ai-context-pilot';
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'?v as Record<string,unknown>:{};
const text=(v:unknown)=>v===null||v===undefined?'—':String(v);
export const pilotSourceId=(stateId:string,factId:string)=>'source-'+stateId+'-'+factId;
export function pilotFactLabel(f:Fact,ru:boolean){
 const d=f.data,p=obj(f.referencePeriod),s=obj(d.schedule),r=obj(d.result),ccy=f.currencies.join('/');
 const period=text(p.period_label??(p.start&&p.end?text(p.start)+' – '+text(p.end):p.start??p.end??p.sourceListedAt));
 if(f.type==='daily-price-context'){const fib=obj(d.fibonacci),down=obj(fib.down),up=obj(fib.up),support=obj(d.supportBelow);return {title:text(d.pair).toUpperCase().replace('-','/')+' · H4 · Fibonacci0.5 / FVG / S/R',detail:'0.5 ↓ '+text(down.value)+' · 0.5 ↑ '+text(up.value)+' · '+(ru?'Поддержка ниже: ':'Support below: ')+text(support.status)+' · '+(Array.isArray(d.fvgZones)?d.fvgZones.map(z=>{const v=obj(z);return text(v.kind)+' '+text(v.low)+'–'+text(v.high);}).join(' | '):'')};}
 if(f.type==='daily-zone-context'){const h=obj(p.H4),d1=obj(p.D1);return {title:text(d.pair).toUpperCase().replace('-','/')+' · '+(ru?'Зоны D1/H4':'D1/H4 zones'),detail:['H4: '+text(h.count)+' · '+text(h.from)+' – '+text(h.through),'D1: '+text(d1.count)+' · '+text(d1.from)+' – '+text(d1.through)].join(' | ')};}
 if(f.type.startsWith('price-'))return {title:text(d.pair).toUpperCase().replace('-','/')+' · '+text(d.timeframe??f.type.slice(6)),detail:(ru?'Закрытие: ':'Close: ')+text(d.close)+' · SMA20: '+text(d.sma20)};
 if(f.type==='release')return {title:ccy+' · '+text(s.title??d.title),detail:period+' · '+(ru?'Факт: ':'Actual: ')+text(r.actual_text??d.actual)+' '+text(r.unit??d.unit)};
 if(f.type==='macro')return {title:ccy+' · '+text(d.concept??d.field),detail:text(d.value)+' '+text(d.unit)+' · '+period};
 if(f.type==='forward')return {title:ccy+' · '+text(d.benchmark)+' · '+(ru?'Форвард':'Forward'),detail:text(d.forwardPercent)+'% · '+period};
 return {title:(ccy?ccy+' · ':'')+text(d.title??d.concept??f.type),detail:f.type==='calendar-upcoming'?period+' · '+text(d.forecast):f.publisher+' · '+f.readExtent};
}
export function pilotFactDates(f:Fact,ru:boolean){
 const p=obj(f.referencePeriod),dates:{role:string;value:string}[]=[];
 if(p.closeAt)dates.push({role:ru?'Закрытие свечи':'Candle close',value:text(p.closeAt)});
 else if(f.observedAt)dates.push({role:ru?'Наблюдение':'Observed',value:f.observedAt});
 if(p.sourceListedAt)dates.push({role:ru?'Время по календарю (не проверено)':'Calendar time (unverified)',value:text(p.sourceListedAt)});
 dates.push({role:ru?'Публикация':'Published',value:f.sourcePublishedAt??(ru?'неизвестно':'unknown')},{role:ru?'Доступно в архиве':'Available in archive',value:f.availableAt??(ru?'неизвестно':'unknown')});
 if(f.checkedAt)dates.push({role:ru?'Проверено':'Checked',value:f.checkedAt});
 return dates;
}

export function dailyZoneRange(low:number,high:number){const short=(n:number)=>n.toFixed(8).replace(/0+$/,'').replace(/\.$/,'')||'0';let a=short(low),b=short(high);if(a===b&&low!==high){a=Number(low.toPrecision(15)).toString();b=Number(high.toPrecision(15)).toString();}return a+'–'+b;}
export function dailyZoneLabel(kind:string,role:string,ru:boolean){return kind.startsWith('fvg-')?'H4 FVG · '+(kind==='fvg-down'?(ru?'медвежий':'bearish'):(ru?'бычий':'bullish')):kind.endsWith('-ob')?(ru?'Ордерблок':'Order block'):role==='support'?(ru?'Поддержка':'Support'):(ru?'Сопротивление':'Resistance');}

export function shortRoomMessage(status:string,ru:boolean){return status==='found'?null:ru?'В доступном окне нет данных о ближайшей исторической поддержке ниже цены; пространство для снижения не оценено':'The available window has no data on the nearest historical support below price; downside room has not been assessed';}
