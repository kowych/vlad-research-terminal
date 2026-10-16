'use client';
import type {CurrencyBias} from '@/lib/market/currency-bias';
import {useLanguage} from './LanguageProvider';
import Link from 'next/link';
export default function CurrencyPairBias({bias}:{bias?:CurrencyBias}){
 const {t,locale}=useLanguage();
 const number=new Intl.NumberFormat(locale==='ru'?'ru-RU':'en-GB',{minimumFractionDigits:1,maximumFractionDigits:1});
 if(bias?.status!=='available'||!bias.base||!bias.quote)return null;
 return <p data-currency-bias={bias.alignment}>
  <Link href="/macro#currency-rankings">{t('Policy bias')}</Link>{': '}
  <strong>{t(bias.policy==='long'?'Long':bias.policy==='short'?'Short':'Neutral')}</strong>
  {' · '}{bias.base.currency} {number.format(bias.base.score)}{' / '}{bias.quote.currency} {number.format(bias.quote.score)}
  {bias.alignment==='conflict'&&<> · {t('Conflict')}</>}
 </p>;
}
