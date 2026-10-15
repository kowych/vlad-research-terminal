
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import {decisionNews} from '@/lib/news/decision';
import NewsAssetTags from './NewsAssetTags';
import {safeNewsUrl,type NewsReasons as Evidence,type NewsVersion} from '@/lib/news/context';
export default function NewsReasons({evidence,calendarIds=[]}:{evidence?:Evidence;calendarIds?:string[]}){
 if(!evidence)return null;
 const items=evidence.items.filter(e=>!e.editorial?.calendarOccurrenceId||!calendarIds.includes(e.editorial.calendarOccurrenceId));
 return <>{items.length>0&&<ul aria-label="News reasons">{items.map(e=><li key={e.id}><NewsAssetTags decision={decisionNews(e)}/>{safeNewsUrl(e.originalUrl)?<a href={safeNewsUrl(e.originalUrl)!} target="_blank" rel="noreferrer"><I18nText>{e.title}</I18nText><I18nText>{" ↗"}</I18nText></a>:e.title}<I18nText>{" — "}</I18nText><I18nText>{e.sourceName}</I18nText><I18nText>{" · "}</I18nText><I18nText>{e.verification.toLowerCase().replaceAll('_',' ')}</I18nText>{evidence.versionId&&<><I18nText>{" · "}</I18nText><Link href={`/macro/news/${evidence.versionId}#event-${e.id}`}><I18nText>{"Evidence"}</I18nText></Link></>}</li>)}</ul>}</>;
}
export function SharedHeadlines({version}:{version?:NewsVersion|null;asOf:string}){
 return <>{(version?.payload.events??[]).filter(e=>!!decisionNews(e)).slice(0,5).map(e=><div key={e.id}><NewsAssetTags decision={decisionNews(e)}/><p>{safeNewsUrl(e.originalUrl)?<a href={safeNewsUrl(e.originalUrl)!} target="_blank" rel="noreferrer"><I18nText>{e.title}</I18nText><I18nText>{" ↗"}</I18nText></a>:e.title}<small><I18nText>{" · "}</I18nText><I18nText>{e.sourceName}</I18nText></small></p></div>)}{version&&<Link href={`/macro/news/${version.id}`}><I18nText>{"Retained news evidence →"}</I18nText></Link>}</>;
}
