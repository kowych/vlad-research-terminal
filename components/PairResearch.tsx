'use client';
import type {PairResearch as Research} from '@/lib/research/pair-research';
import {researchView} from '@/lib/research/pair-research-view';
import {useLanguage} from './LanguageProvider';
import I18nText from './I18nText';
import styles from './DailyPairBias.module.css';
export default function PairResearch({research,now}:{research?:Research;now?:string}){
 const {locale}=useLanguage(),view=researchView(research,locale==='ru'?'ru':'en',now);
 return <section className={styles.bias} aria-label={locale==='ru'?'Баяс':'Bias'} data-research-current={view.current}>
  <p className={styles.result}><strong data-direction={view.direction} title={research?new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',dateStyle:'short',timeStyle:'short'}).format(new Date(research.cutoff)):undefined}><I18nText>{view.label}</I18nText></strong>{research&&view.current&&<time className={styles.asOf} dateTime={research.cutoff}>{new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(research.cutoff))}</time>}</p>
  <p className={styles.reason}>{view.reason}</p>
 </section>;
}
