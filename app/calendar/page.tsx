
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import {readReleaseArchive} from '@/lib/calendar/release.server';
import styles from './release.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Release archive'};
export default async function Archive({searchParams}:{searchParams:Promise<{currency?:string;before?:string}>}) {
 const {currency='USD',before}=await searchParams;
 let archive;try{archive=await readReleaseArchive(currency,before);}catch{return <section className="page-shell"><h1><I18nText>{"Release archive unavailable"}</I18nText></h1><p><I18nText>{"Check the connection and filters."}</I18nText></p><Link href="/calendar"><I18nText>{"Reset filters"}</I18nText></Link></section>;}
 return <section className={`page-shell ${styles.release}`}><nav><Link href="/macro"><I18nText>{"Macro"}</I18nText></Link><Link href="/daily"><I18nText>{"Daily"}</I18nText></Link></nav><h1><I18nText>{"Release archive"}</I18nText></h1><p className={styles.muted}><I18nText>{"Saved event archive. Numeric results are available for supported releases; other events show schedule information."}</I18nText></p><form className={styles.controls}><label><I18nText>{"Currency"}</I18nText><select name="currency" defaultValue={currency}>{['USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD','ALL'].map(c=><option key={c}><I18nText>{c}</I18nText></option>)}</select></label><label><I18nText>{"Before / known as of (ISO timestamp)"}</I18nText><input name="before" defaultValue={before??''} placeholder="2026-10-05T10:00:00Z"/></label><button><I18nText>{"Apply"}</I18nText></button></form>
 {!archive.events.length&&<p><I18nText>{"No archived events match this view."}</I18nText></p>}{archive.events.map(e=><article className={styles.record} key={e.occurrence_id}><Link href={`/calendar/${e.occurrence_id}${before?`?asOf=${encodeURIComponent(archive.asOf)}`:''}`}><strong><I18nText>{e.currency_code}</I18nText><I18nText>{" · "}</I18nText><I18nText>{e.title}</I18nText></strong></Link><p className={styles.muted}><I18nText>{new Date(e.provider_timestamp).toLocaleString('en-GB',{timeZone:'Europe/Warsaw'})}</I18nText><I18nText>{" Warsaw"}</I18nText></p></article>)}{archive.hasMore&&<p><I18nText>{"Showing the latest 100 events. Use an earlier timestamp to browse older records."}</I18nText></p>}</section>;
}
