'use client';
import type {CurrencyBias} from '@/lib/market/currency-bias';
import {useLanguage} from './LanguageProvider';
import Link from 'next/link';
import styles from './CurrencyPairBias.module.css';
export default function CurrencyPairBias({bias,detailed=false}:{bias?:CurrencyBias;detailed?:boolean}){
 const {t,locale}=useLanguage();
 const number=new Intl.NumberFormat(locale==='ru'?'ru-RU':'en-GB',{minimumFractionDigits:1,maximumFractionDigits:1});
 if(!bias||!['available','calculated'].includes(bias.status)||!bias.base||!bias.quote)return null;
 if(detailed)return <section className={styles.section} aria-label={t('Currency strength')} data-currency-comparison>
  <Link className={styles.heading} href="/macro#currency-rankings">{t('Currency strength')} ↗</Link>
  <p className={styles.scores}><span>{bias.base.currency} <strong>{number.format(bias.base.score)}</strong></span><span>{bias.quote.currency} <strong>{number.format(bias.quote.score)}</strong></span></p>
 </section>;
 return <p className={styles.inline} data-currency-bias={bias.alignment}>
  <Link href="/macro#currency-rankings">{t(bias.policy===null?'Rate scores':'Policy bias')}</Link>{': '}
  {bias.policy!==null&&<><strong>{t(bias.policy==='long'?'Long':bias.policy==='short'?'Short':'Neutral')}</strong>{' · '}</>}{bias.base.currency} {number.format(bias.base.score)}{' / '}{bias.quote.currency} {number.format(bias.quote.score)}
  {bias.alignment==='conflict'&&<> · {t('Conflict')}</>}
 </p>;
}
