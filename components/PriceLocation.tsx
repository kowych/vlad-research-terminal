'use client';
import Link from 'next/link';
import I18nText from './I18nText';
import {useLanguage} from './LanguageProvider';
import {POI_MAX_AGE_MINUTES} from '@/lib/market/price-location';
import type {PriceLocation,PoiRow,PoiPoint} from '@/lib/market/price-location';
import styles from './PriceLocation.module.css';
const label=(p:PoiPoint)=>p.kind==='swing-high'?'D1 swing high':p.kind==='swing-low'?'D1 swing low':p.timeframe+' FVG';
const price=(v:number,symbol:string)=>v.toFixed(symbol==='XAU/USD'?2:symbol.endsWith('/JPY')?3:5);
export function currentPoiRow(row:PoiRow,now:string):PoiRow{return !row.priceAt||Date.parse(now)-Date.parse(row.priceAt)>POI_MAX_AGE_MINUTES*60000?{...row,state:row.price===null?'missing':'stale'}:row;}
export default function PriceLocationPanel({data,now,contextId,compact=false}:{data:PriceLocation;now:string;contextId:string;compact?:boolean}){
 const {t,locale}=useLanguage();const rows=data.rows.map(r=>currentPoiRow(r,now));
 const nearby=rows.filter(r=>!['missing','stale'].includes(r.state)&&r.nearest&&['inside','near'].includes(r.nearest.location)).sort((a,b)=>(a.nearest?.distanceAtr??Infinity)-(b.nearest?.distanceAtr??Infinity));
 const ordered=[...rows].sort((a,b)=>(a.nearest?.distanceAtr??Infinity)-(b.nearest?.distanceAtr??Infinity));
 const time=(v:string)=>new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(v));
 const render=(items:PoiRow[])=> <div className={styles.tableWrap}><table><thead><tr><th><I18nText>{'Instrument'}</I18nText></th><th><I18nText>{'Point of interest'}</I18nText></th><th><I18nText>{'Price location'}</I18nText></th><th><I18nText>{'Important news'}</I18nText></th></tr></thead><tbody>{items.map(row=>{const p=row.nearest,status=row.state==='missing'?'No data':row.state==='stale'?'Refresh prices':p?.location==='inside'?'Inside zone':p?.location==='near'?'Near level':p?'Far from zone':'No active points';return <tr key={row.instrumentId} data-poi-instrument={row.instrumentId} data-poi-state={row.state}><td><Link href={`/instruments/${row.instrumentId}?context=${contextId}`}>{row.symbol}</Link><small>{row.price!==null?price(row.price,row.symbol):'—'}</small><small>{row.priceAt?time(row.priceAt)+t(' Warsaw'):t('Time unknown')}</small></td><td>{p?<><strong><I18nText>{label(p)}</I18nText>{p.kind==='fvg-up'?' ↑':p.kind==='fvg-down'?' ↓':''}</strong><small>{price(p.low,row.symbol)}{p.high!==p.low?' – '+price(p.high,row.symbol):''}</small><small><I18nText>{p.fill>0?'Partly filled':p.kind.startsWith('fvg-')?'Untouched':'Untaken'}</I18nText>{p.fill>0?' · '+(p.fill>.995?'>99':Math.round(p.fill*100))+'%':''}</small></>:<span>—</span>}</td><td><strong><I18nText>{status}</I18nText></strong>{p?.distanceAtr!==null&&p?.distanceAtr!==undefined&&<small>{p.distanceAtr.toFixed(2)} ATR H4</small>}{row.state==='partial'&&<small><I18nText>{'Partial coverage'}</I18nText></small>}</td><td>{row.news?<Link href={`/calendar/${row.news.id}?asOf=${encodeURIComponent(data.asOf)}`}><I18nText>{row.news.currency+' · '+row.news.title}</I18nText><small>~{time(row.news.at)}</small></Link>:<small><I18nText>{row.newsStatus==='check'?'Check calendar':'No saved High release · 72h'}</I18nText></small>}</td></tr>;})}</tbody></table></div>;
 return <div className={styles.screen}>
  {(compact?rows:nearby).length?render(compact?rows:nearby):<p className={styles.empty}><I18nText>{rows.every(r=>r.state==='missing')?'Refresh Data to load screening.':'No fresh price near an active point.'}</I18nText></p>}
  {!compact&&<details className={styles.details}><summary><I18nText>{'All screening pairs'}</I18nText>{' · '}{rows.length}</summary>{render(ordered)}</details>}
  <details className={styles.details}><summary><I18nText>{compact?'Points and coverage':'Screening rules'}</I18nText></summary>
   {rows.map(row=><div className={styles.coverage} key={row.instrumentId}><strong>{row.symbol}</strong><span>H4: {row.coverage.h4Bars}{' · '}{row.coverage.h4From?.slice(0,10)??'—'}{' / D1: '}{row.coverage.d1Bars}{' · '}{row.coverage.d1From?.slice(0,10)??'—'}{' / W1: '}{row.coverage.weeks}</span>{row.issues.length>0&&<span><I18nText>{row.issues.includes('source-quarantine')?'Source rows quarantined':row.state==='missing'?'No data':row.state==='stale'?'Refresh prices':'Partial coverage'}</I18nText></span>}{compact&&row.points.map(p=><p key={p.id}><I18nText>{label(p)}</I18nText>{' · '}{price(p.low,row.symbol)}{p.low!==p.high?' – '+price(p.high,row.symbol):''}{' · '}<I18nText>{'Confirmed'}</I18nText>{' '}{time(p.confirmedAt)}</p>)}</div>)}
  </details>
 </div>;
}
