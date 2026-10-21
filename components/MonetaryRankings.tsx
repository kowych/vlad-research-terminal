'use client';
import Link from 'next/link';
import {useLanguage} from './LanguageProvider';
import type {MonetaryBoard} from '@/lib/research/monetary-support.server';
import styles from './CurrencyRankings.module.css';

export default function MonetaryRankings({board}:{board:MonetaryBoard}){
 const {t,locale}=useLanguage();
 const n=(value:number,digits=1)=>new Intl.NumberFormat(locale==='ru'?'ru-RU':'en-GB',{maximumFractionDigits:digits,minimumFractionDigits:digits}).format(value);
 const monthlyChanges=new Map(board.monthlyTrend?.rows.map(row=>[row.currency,row.scoreChange]));
 const showHistory=board.rows.some(row=>row.scoreChange!==null);
 const sorted=[...board.rows].sort((a,b)=>b.unroundedScore-a.unroundedScore||a.currency.localeCompare(b.currency));
 if(board.status==='pending')return <p className={styles.empty} role="status">{t('Source data unavailable')}</p>;
 return <div className={styles.table} data-history={showHistory?'true':'false'}>
  <div className={styles.columns}><span>{t('Currency')}</span><span>{t('Score')}</span>{showHistory?<><span>Δ 1m</span><span>Δ 6m</span></>:null}<span>{t('Rate')}</span></div>
  {sorted.map(r=><details key={r.currency} className={styles.row}>
   <summary><span>{r.currency}</span><strong>{n(r.score)}</strong>{showHistory?<><span>{monthlyChanges.has(r.currency)?`${monthlyChanges.get(r.currency)!>0?'+':''}${n(monthlyChanges.get(r.currency)!)}`:'—'}</span><span>{r.scoreChange===null?'—':`${r.scoreChange>0?'+':''}${n(r.scoreChange)}`}</span></>:null}<span>{n(r.rate,3)}%</span></summary>
   <div className={styles.source}><Link href={'/macro/economies/'+r.economy}>{t('Economy')} →</Link><a href={r.sourceUrl} target="_blank" rel="noreferrer">{r.source==='bis-policy-rates'?'BIS':r.source==='reserve-bank-australia-data'?'RBA':r.source==='reserve-bank-new-zealand-data'?'RBNZ':'ECB'}</a><time>{r.period}</time></div>
  </details>)}
 </div>;
}
