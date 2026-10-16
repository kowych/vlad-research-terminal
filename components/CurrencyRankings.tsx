import MonetaryRankings from './MonetaryRankings';
import SectionToolbar from './SectionToolbar';
import I18nText from './I18nText';
import type {MonetaryBoard} from '@/lib/research/monetary-support.server';
import styles from './CurrencyRankings.module.css';

export default function CurrencyRankings({board}:{board:MonetaryBoard}){
 return <section id="currency-rankings" className={styles.section} aria-label="Currency rankings">
  <SectionToolbar title="CURRENCY RANKINGS" actions={<span className={styles.scope}><I18nText>Rates only</I18nText></span>}/>
  <MonetaryRankings board={board}/>
 </section>;
}
