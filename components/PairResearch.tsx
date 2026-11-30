'use client';
import type {PairResearch as Research} from '@/lib/research/pair-research';
import {researchView} from '@/lib/research/pair-research-view';
import {useLanguage} from './LanguageProvider';
import {isDailyPairPaused,NZD_ANALYSIS_PAUSED} from '@/lib/research/daily-universe';
import I18nText from './I18nText';
import styles from './DailyPairBias.module.css';
export default function PairResearch({research,now,instrumentId}:{research?:Research;now?:string;instrumentId?:string}){
 const {locale}=useLanguage(),view=researchView(research,locale==='ru'?'ru':'en',now,instrumentId);
 if(isDailyPairPaused(instrumentId??research?.analysis.id))return <section className={styles.bias} data-research-current={false} data-analysis-paused="nzd-policy">
  <p className={styles.reason}><I18nText>{NZD_ANALYSIS_PAUSED}</I18nText></p>
  {research&&<details className={styles.reason}><summary><I18nText>Historical analysis</I18nText>{' · '}<time dateTime={research.cutoff}>{new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',dateStyle:'short',timeStyle:'short'}).format(new Date(research.cutoff))}</time></summary><p>{research.analysis.summary[locale==='ru'?'ru':'en']}</p></details>}
 </section>;
 return <section className={styles.bias} aria-label={locale==='ru'?'Баяс':'Bias'} data-research-current={view.current}>
  <p className={styles.result}><strong data-direction={view.direction} title={research?new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',dateStyle:'short',timeStyle:'short'}).format(new Date(research.cutoff)):undefined}><I18nText>{view.label}</I18nText></strong>{research&&<time className={styles.asOf} dateTime={research.cutoff}>{new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(research.cutoff))}</time>}</p>
  <p className={styles.reason}>{view.reason}</p>
  {!!view.limitations.length&&<details className={styles.reason}><summary>{locale==='ru'?'Ограничения анализа':'Analysis limitations'}</summary><ul>{view.limitations.map(text=><li key={text}>{text}</li>)}</ul></details>}
 </section>;
}
