import type {DailyBias} from '@/lib/market/daily-bias';
import I18nText from './I18nText';
import styles from './DailyPairBias.module.css';
const direction={long:'Long',short:'Short',neutral:'Neutral'};
const technical={aligned:'Aligned',pullback:'Pullback',conflict:'Conflict',range:'Range',mixed:'Mixed',unknown:'Unavailable'};
export default function DailyPairBias({bias,candle}:{bias:DailyBias;candle?:string}) {
 return <section className={styles.bias} aria-label="Pair bias">
  <p className={styles.result}><strong data-direction={bias.direction??'unknown'}><I18nText>{bias.direction?direction[bias.direction]:'Unavailable'}</I18nText></strong><span>·</span><strong><I18nText>{bias.grade??(bias.state==='avoid'?'Avoid':'Wait')}</I18nText></strong></p>
  {bias.direction!=='neutral'&&<p className={styles.layers}><span>D1 · <I18nText>{technical[bias.layers.technical]}</I18nText></span><span>H4 · <I18nText>{candle??'Unavailable'}</I18nText></span></p>}
  {bias.state!=='ready'&&<p className={styles.reason}><I18nText>{bias.reason}</I18nText></p>}
 </section>;
}
