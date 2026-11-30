'use client';
import type {ReactNode} from 'react';
import {useLanguage} from './LanguageProvider';
import {currentSmaCross,visibleSmaFrame,smaNumber,type DailySmaState} from '@/lib/fx-tracker/daily-sma';
import styles from './DailySma.module.css';
const date=(at:string,ru:boolean)=>new Date(at).toLocaleString(ru?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function DailySmaCross({state,now}:{state?:DailySmaState;now:string}){const {locale}=useLanguage(),ru=locale==='ru',cross=currentSmaCross(state,now);if(!cross)return null;const label='H4 · SMA20 '+(cross.direction==='up'?'↑':'↓'),explanation=(ru?'Последнее закрытие H4 пересекло свою SMA20 '+(cross.direction==='up'?'вверх':'вниз')+'. Возможно изменение направления; разворот не подтверждён.':'The last H4 close crossed its own SMA20 '+cross.direction+'. Possible direction change; reversal is not confirmed.')+' '+date(cross.closedAt,ru)+' · Europe/Warsaw';return <span className={styles.cross} data-sma-cross={cross.direction} title={explanation} aria-label={label+'. '+explanation}>{label}<time dateTime={cross.closedAt}>{date(cross.closedAt,ru)} · Europe/Warsaw</time></span>;}
export default function DailySma({state,legacy}:{state?:DailySmaState;legacy?:ReactNode}){
 const {locale}=useLanguage(),ru=locale==='ru',H4=visibleSmaFrame(state,'H4'),D1=state?.instrumentId==='xau-usd'&&state.attempt.D1.status!=='available'?null:visibleSmaFrame(state,'D1'),unavailable=ru?'Анализ недоступен':'Analysis unavailable';
 const lastRefreshAt=state?.attempt.finishedAt===undefined?(H4||D1?state?.attempt.cutoff:null):state.attempt.finishedAt;
 const outcomes={updated:ru?'Данные пригодны; расчёт обновлён':'Usable data; calculation updated',partial:ru?'Один таймфрейм обновлён; другой недоступен':'One timeframe updated; the other unavailable',retained:ru?'Попытка неудачна; прежний результат сохранён, если доступен':'Attempt unsuccessful; previous result retained where available',unconfigured:ru?'Источник инструмента не настроен':'Instrument source not configured'};
 return <section className={styles.panel} data-daily-sma>
  <p className={styles.bias} data-sma-bias={H4?.bias??'unavailable'}>{H4?.bias??unavailable}</p>
  <p className={styles.context}>D1 · {D1?.bias??(ru?'недоступен':'unavailable')}</p>
  <p className={styles.refresh}>{ru?'Последний Refresh':'Last Refresh'}: {lastRefreshAt?<time dateTime={lastRefreshAt}>{date(lastRefreshAt,ru)} · Europe/Warsaw</time>:'—'}</p>
  <details data-sma-details><summary>{ru?'Подробности':'Details'}</summary>
   {lastRefreshAt&&<p>{ru?'Последняя завершённая попытка данных':'Last completed data attempt'}: <time dateTime={lastRefreshAt}>{date(lastRefreshAt,ru)} · Europe/Warsaw</time></p>}
   {state?.attempt.dataStatus&&<p data-sma-outcome={state.attempt.dataStatus}>{outcomes[state.attempt.dataStatus]}</p>}
   {state?.attempt.sourceErrors?.map((reason,i)=><p key={i}>{reason}</p>)}
   <p>{ru?'SMA20 — среднее последних 20 закрытий, включая последнее. H4 определяет bias; D1 — независимый контекст. Сохранённый расчёт не означает новую проверку после его исходного среза.':'SMA20 is the mean of the last 20 closes, including the last. H4 determines bias; D1 is independent context. A saved calculation is not a new check after its original cutoff.'}</p>
   <p>{ru?'Цены округлены для отображения до трёх знаков; сравнения и сохранённые исходные значения используют полную точность.':'Displayed prices are rounded to at most three decimals; comparisons and stored inputs use full precision.'}</p>
   {(['H4','D1'] as const).map(tf=>{const f=visibleSmaFrame(state,tf),attempt=state?.attempt[tf];return <section key={tf}><h4>{tf} · SMA20</h4>{f?<><p>{ru?'Закрытие':'Close'}: {smaNumber(f.close!)} · SMA20: {smaNumber(f.sma!)}</p><p>{ru?'Свеча закрыта':'Candle closed'}: {date(f.closeAt!,ru)} · Europe/Warsaw</p><p>{ru?'Исходный срез':'Original cutoff'}: {date(f.cutoff,ru)} · Europe/Warsaw</p><p>{ru?'Рассчитано':'Calculated'}: {date(f.calculatedAt,ru)} · Europe/Warsaw</p><p>{f.session}</p><details><summary>{ru?'20 закрытий расчёта':'20 calculation closes'}</summary><table><thead><tr><th>{ru?'Закрытие свечи':'Candle close time'}</th><th>Close</th></tr></thead><tbody>{f.bars.slice(-20).map(b=><tr key={b.id}><td>{date(b.end,ru)}</td><td>{smaNumber(b.close)}</td></tr>)}</tbody></table></details></>:<p>{unavailable}</p>}{attempt?.status==='unavailable'&&<p>{ru?'Последняя попытка':'Latest attempt'}: {attempt.reason}</p>}{!state&&<p>{ru?'Новый расчёт SMA20 ещё не сохранён.':'No new SMA20 calculation saved.'}</p>}</section>;})}
   {legacy&&<details><summary>{ru?'История прежнего Daily':'Previous Daily history'}</summary>{legacy}</details>}
  </details>
 </section>;
}
