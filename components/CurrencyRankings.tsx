import I18nText from './I18nText';
import MonetaryRankings from './MonetaryRankings';
import type {MonetaryBoard} from '@/lib/research/monetary-support.server';
import styles from './CurrencyRankings.module.css';

export default function CurrencyRankings({board,embedded=false}:{board:MonetaryBoard;embedded?:boolean}){
 return <section id={embedded?undefined:"currency-rankings"} className={styles.section} aria-label="Currency rankings">
  {embedded?null:<h2>CURRENCY RANKINGS</h2>}
  <p className={styles.methodNote}><I18nText>Fixed universe: USD, EUR, GBP, JPY, AUD, CAD, CHF, PLN. NZD temporarily excluded.</I18nText></p>
  <MonetaryRankings board={board}/>
 </section>;
}
