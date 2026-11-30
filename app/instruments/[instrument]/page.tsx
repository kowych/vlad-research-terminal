import {isDailyPairPaused,NZD_ANALYSIS_PAUSED,DAILY_MONETARY_METHOD} from '@/lib/research/daily-universe';
import {journalInstrument} from '@/lib/journal/instruments';
import PriceLocationPanel from '@/components/PriceLocation';
import CurrencyPairBias from '@/components/CurrencyPairBias';
import I18nText from '@/components/I18nText';
import Link from 'next/link';
import CalendarReasons from '@/components/CalendarReasons';
import {formatPrice} from '@/lib/positions/performance';
import PageHeader from '@/components/PageHeader';
import {CALENDAR_ZONE} from '@/lib/calendar/view';
import {notFound} from 'next/navigation';
import {resolveInstrument} from '@/lib/market/catalog';
import {latestSavedContextId,readContextVersion,instrumentContext} from '@/lib/market/context.server';
import {stateLabel,technicalReasons} from '@/lib/fx-tracker/presentation';
import styles from '@/components/InstrumentContext.module.css';

export const dynamic='force-dynamic';
export const metadata={title:'Instrument context'};

export default async function Instrument({params,searchParams}:{params:Promise<{instrument:string}>;searchParams:Promise<{context?:string}>}){
 const {instrument:slug}=await params;
 const instrument=resolveInstrument(slug);if(!instrument)notFound();
 const {context:id}=await searchParams;
 let retained;
 try{
  const contextId=id??await latestSavedContextId();
  retained=await readContextVersion(contextId);
 }catch{
  return <section className="page-shell"><h1>{instrument.label}</h1><p><I18nText>Instrument context unavailable. Saved dashboards remain accessible.</I18nText></p><Link href="/journal"><I18nText>Trading Journal</I18nText></Link></section>;
 }
 if(!retained)notFound();
 const context=instrumentContext(instrument.id,retained.payload.snapshot,retained.payload.analysis,retained.manifest,retained,retained.asOf,retained.payload.calendarReasons?.[instrument.id],retained.payload.dailyRisk?.[instrument.id],retained.payload.h1Watch?.[instrument.id],retained.payload.priceLocation?.rows.find(r=>r.instrumentId===instrument.id),retained.payload.currencyBias?.[instrument.id],retained.payload.dailyBias?.[instrument.id]);
 const card=context.card,paused=isDailyPairPaused(instrument.id),historicalPolicy=!!context.currencyBias?.base&&!!context.currencyBias?.quote&&(paused||context.currencyBias.methodVersion!==DAILY_MONETARY_METHOD);
 const displayPrice=(value:number)=>instrument.assetClass==='fx'?value.toFixed(instrument.quoteCurrency==='JPY'?3:5):formatPrice(value);
 const technical=card?.verdict.split('\n')[0].replace('Bias - ','');
 const events=context.calendarReasons?.items??[];
 return <article className={`page-shell ${styles.page}`}>
  <Link className={styles.back} href="/daily"><I18nText>← Daily</I18nText></Link>
  <div className={styles.hero}>
   <PageHeader number="02 / DAILY" title={instrument.label} showDivider={false}/>
   <div className={styles.actions}>
    {id&&<Link href={`/instruments/${instrument.id}`}><I18nText>Current context</I18nText></Link>}
    <Link href={journalInstrument(instrument.id)?`/journal?instrument=${instrument.id}`:'/journal'}><I18nText>{journalInstrument(instrument.id)?'Record in journal →':'Open Trading Journal'}</I18nText></Link>
    <a href={`/api/instruments/${instrument.id}/evidence?context=${retained.id}`}><I18nText>Export evidence</I18nText></a>
   </div>
  </div>
  <p className={styles.meta}><time dateTime={retained.asOf}>{new Date(retained.asOf).toLocaleString('en-GB',{timeZone:CALENDAR_ZONE,dateStyle:'medium',timeStyle:'short'})}</time><I18nText> Warsaw</I18nText></p>
  {paused&&<p role="status" data-analysis-paused="nzd-policy"><I18nText>{NZD_ANALYSIS_PAUSED}</I18nText></p>}
  {context.priceLocation&&<PriceLocationPanel data={{rules:retained.payload.priceLocation?.rules??'price-location-v1',asOf:retained.asOf,nearAtr:.25,rows:[context.priceLocation]}} now={retained.asOf} contextId={retained.id} compact/>}
  {card&&<div className={styles.metrics}>
   <div><span><I18nText>Latest price</I18nText></span><strong>{displayPrice(context.priceLocation?.price??card.latest.c)}</strong></div>
   <div><span><I18nText>Market state</I18nText></span><strong><I18nText>{stateLabel(card.state)}</I18nText></strong></div>
   <div><span><I18nText>Technical bias</I18nText></span><strong><I18nText>{technical??'Unavailable'}</I18nText></strong></div>
   <div><span>ATR14</span><strong>{displayPrice(card.atr14)}</strong></div>
  </div>}
  <div className={styles.policy}>{historicalPolicy?<details><summary><I18nText>Historical analysis</I18nText>{' · '}{context.currencyBias?.methodVersion}</summary><CurrencyPairBias bias={context.currencyBias}/></details>:<CurrencyPairBias bias={context.currencyBias}/>}</div>
  <div className={styles.grid}>
   {card&&<section><h2><I18nText>Reasons</I18nText></h2><ul>{technicalReasons(card.verdict).map((reason,i)=><li key={i}><I18nText>{reason}</I18nText></li>)}</ul></section>}
   {events.length>0&&<section><h2><I18nText>Economic calendar</I18nText></h2><CalendarReasons evidence={context.calendarReasons} asOf={retained.asOf} showStatus={false}/></section>}
  </div>
 </article>;
}
