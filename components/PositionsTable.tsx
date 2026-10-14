"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import Link from 'next/link';
import {useEffect,useState} from 'react';
import {positionQuotes,priceReturn,formatPrice,type PositionQuote} from '@/lib/positions/performance';
import type {QuoteBook} from '@/lib/market/prices';
import styles from './Positions.module.css';
export type PositionRow={id:string;slug:string;instrumentId:string|null;instrument:string;title:string;direction:string;entryPrice?:string;status:string};
export default function PositionsTable({rows,initialQuotes}:{rows:PositionRow[];initialQuotes:Record<string,PositionQuote>}){
 const {t}=useLanguage();
 const [quotes,setQuotes]=useState(initialQuotes),[unavailable,setUnavailable]=useState(false);
 const needsQuotes=rows.some(r=>r.status==='active'&&r.instrumentId);
 useEffect(()=>{if(!needsQuotes)return;let disposed=false;let timer:ReturnType<typeof setTimeout>;let abort:AbortController;
  async function poll(){abort=new AbortController();try{const r=await fetch('/api/market/prices',{cache:'no-store',signal:abort.signal});if(!r.ok)throw Error();const snapshot:QuoteBook=await r.json();if(!disposed){setQuotes(positionQuotes(snapshot));setUnavailable(false);}}catch{if(!disposed)setUnavailable(true);}finally{if(!disposed)timer=setTimeout(poll,60000);}}
  void poll();return ()=>{disposed=true;clearTimeout(timer);abort?.abort();};
 },[needsQuotes]);
 return <><p className={styles.tableNote}><I18nText>{"Running profit · price return before fees"}</I18nText><I18nText>{unavailable?' · Latest quote check unavailable':''}</I18nText></p><div className={styles.positionTable}><div className={styles.tableHead} aria-hidden="true"><span><I18nText>{"Position"}</I18nText></span><span><I18nText>{"Entry"}</I18nText></span><span><I18nText>{"Latest"}</I18nText></span><span><I18nText>{"Running profit"}</I18nText></span><span><I18nText>{"Status"}</I18nText></span></div>{rows.map(row=>{
  const quote=row.instrumentId?quotes[row.instrumentId]:undefined;const result=row.status==='active'?priceReturn(row.entryPrice,row.direction,quote):null;
  const stale=quote&&(quote.quality!=='fresh'||unavailable);
  return <article className={styles.positionRow} key={row.id}><div className={styles.positionName}><Link href={`/positions/${row.slug}`}><I18nText>{row.instrument}</I18nText></Link>{row.title!==row.instrument&&<small><I18nText>{row.title}</I18nText></small>}<small><I18nText>{row.direction||'Undecided'}</I18nText></small></div><div data-label="Entry"><I18nText>{row.entryPrice?formatPrice(Number(row.entryPrice)):'—'}</I18nText></div><div data-label="Latest">{row.status==='active'&&quote?<><span title={t(`${quote.provider} · ${quote.date}`)}><I18nText>{formatPrice(quote.price)}</I18nText></span><small><I18nText>{stale?'Stale · ':''}</I18nText><I18nText>{"D1 "}</I18nText><I18nText>{quote.date}</I18nText></small></>:'—'}</div><div data-label="Running profit" className={result?result.percent>0?styles.profitPositive:result.percent<0?styles.profitNegative:undefined:undefined}>{result?<><strong><I18nText>{result.percent>0?'+':''}</I18nText><I18nText>{result.percent.toFixed(2)}</I18nText><I18nText>{"%"}</I18nText></strong><small><I18nText>{result.change>0?'+':''}</I18nText><I18nText>{formatPrice(result.change)}</I18nText><I18nText>{stale?' · cached':''}</I18nText></small></>:<><span><I18nText>{"—"}</I18nText></span>{row.status==='active'&&<small><I18nText>{!row.entryPrice?'Add entry price':!['LONG','SHORT'].includes(row.direction)?'Set Long / Short':!quote?'Quote unavailable':''}</I18nText></small>}</>}</div><div className={styles.positionStatus} data-label="Status"><I18nText>{row.status}</I18nText></div></article>;
 })}</div></>;
}
