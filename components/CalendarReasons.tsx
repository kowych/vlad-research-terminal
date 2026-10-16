
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import {calendarReasonText,type CalendarReasons as Evidence} from '@/lib/market/calendar-reasons';
export default function CalendarReasons({evidence,asOf,news,showStatus=true}:{evidence?:Evidence;asOf:string;news?:import('@/lib/news/context').NewsReasons;showStatus?:boolean}){
 if(!evidence)return null; // Older retained contexts keep their original scope.
 return <>{evidence.items.length>0&&<ul aria-label="Calendar reasons">{evidence.items.map(e=><li key={e.occurrenceId}><Link href={`/calendar/${e.occurrenceId}?asOf=${encodeURIComponent(asOf)}`}><I18nText>{e.title}</I18nText></Link><I18nText>{" — "}</I18nText><I18nText>{calendarReasonText(e)}</I18nText>{news?.items.filter(n=>n.editorial?.calendarOccurrenceId===e.occurrenceId).map(n=><span key={n.id}><I18nText>{" · "}</I18nText><I18nText>{n.editorial?.brief??n.editorial?.reason}</I18nText>{news.versionId&&<><I18nText>{" · "}</I18nText><Link href={`/macro/news/${news.versionId}#event-${n.id}`}><I18nText>{"News evidence"}</I18nText></Link></>}</span>)}</li>)}</ul>}{showStatus&&(evidence.coverage==='missing'?<p><I18nText>{"Calendar evidence unavailable."}</I18nText></p>:evidence.coverage==='stale'?<p><I18nText>{"Calendar evidence is stale."}</I18nText></p>:evidence.coverage==='truncated'?<p><I18nText>{"Calendar coverage is truncated."}</I18nText></p>:null)}{showStatus&&evidence.truncated&&evidence.coverage!=='truncated'&&<p><I18nText>{"Showing up to three priority releases."}</I18nText></p>}</>;
}
