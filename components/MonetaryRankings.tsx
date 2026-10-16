'use client';
import Link from 'next/link';
import {useLanguage} from './LanguageProvider';
import type {MonetaryBoard} from '@/lib/research/monetary-support.server';
import styles from './CurrencyRankings.module.css';

export default function MonetaryRankings({board}:{board:MonetaryBoard}){
 const {t,locale}=useLanguage();
 const n=(value:number,digits=1)=>new Intl.NumberFormat(locale==='ru'?'ru-RU':'en-GB',{maximumFractionDigits:digits,minimumFractionDigits:digits}).format(value);
 const sorted=[...board.rows].sort((a,b)=>b.unroundedScore-a.unroundedScore||a.currency.localeCompare(b.currency));
 if(board.status!=='reviewed')return <p className={styles.empty}>{t('Review required')}</p>;
 return <div className={styles.table}>
  <div className={styles.columns}><span>{t('Currency')}</span><span>{t('Score')}</span><span>Δ 6m</span><span>{t('Rate')}</span></div>
  {sorted.map(r=><details key={r.currency} className={styles.row}>
   <summary><span>{r.currency}</span><strong>{n(r.score)}</strong><span>{r.scoreChange>0?'+':''}{n(r.scoreChange)}</span><span>{n(r.rate,3)}%</span></summary>
   <div className={styles.source}><Link href={'/macro/economies/'+r.economy}>{t('Economy')} →</Link><a href={r.sourceUrl} target="_blank" rel="noreferrer">{r.source==='bis-policy-rates'?'BIS':'ECB'}</a><time>{r.period}</time><span>Δ 6m: {r.change>0?'+':''}{n(r.change,3)} {t('pp')}</span></div>
  </details>)}
 </div>;
}
