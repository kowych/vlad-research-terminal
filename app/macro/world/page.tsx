
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import {countries} from '@/data/countries';
import {readWorldNews} from '@/lib/news/world.server';
import WorldNewsTopics from '@/components/WorldNewsTopics';
import PageHeader from '@/components/PageHeader';
import styles from '@/components/NewsTimeline.module.css';
export const dynamic='force-dynamic';export const metadata={title:'World context'};
export default async function WorldPage({searchParams}:{searchParams:Promise<{country?:string;q?:string;period?:string}>}){
 const params=await searchParams;
 const country=countries.some(c=>c.iso2===params.country?.toUpperCase())?params.country!.toUpperCase():'';
 const period=['day','week','month','retained'].includes(params.period??'')?params.period!:'week';
 const search=(params.q??'').slice(0,120);
 const data=await readWorldNews({country,period,search});
 return <section className="page-shell"><Link href="/macro"><I18nText>{"← Macro"}</I18nText></Link>
  <PageHeader number="04" eyebrow="WORLD CONTEXT" title="World context" description="Retained world reporting for context and future briefings. Asset impact is unconfirmed unless separately assessed."/>
  <form className={styles.filters} action="/macro/world"><label><I18nText>{"Country "}</I18nText><select name="country" defaultValue={country} className={styles.button}><option value=""><I18nText>{"All countries"}</I18nText></option>{countries.map(c=><option key={c.iso2} value={c.iso2}><I18nText>{c.name}</I18nText></option>)}</select></label><label><I18nText>{"Period "}</I18nText><select name="period" defaultValue={period} className={styles.button}>{['day','week','month','retained'].map(p=><option key={p} value={p}><I18nText>{p==='retained'?'Retained (45 days)':p}</I18nText></option>)}</select></label><label><I18nText>{"Search "}</I18nText><input className={styles.button} name="q" defaultValue={search} maxLength={120}/></label><button className={styles.button}><I18nText>{"Apply"}</I18nText></button></form>
  <p className={styles.meta}><I18nText>{`${data.topics.length} TOPICS`}</I18nText><I18nText>{" · Saved evidence as of "}</I18nText><I18nText>{new Date(data.asOf).toLocaleString('en-GB',{timeZone:'Europe/Warsaw'})}</I18nText><I18nText>{" Warsaw"}</I18nText></p>
  <p className={styles.notice}><I18nText>{"Country labels identify places mentioned in reporting, not financial exposure. Grouped reports share a topic, not necessarily one event. No AI briefing has been generated."}</I18nText></p>
  {data.truncated&&<p className={styles.notice}><I18nText>{"Showing the latest 300 reports. Narrow the country or search to inspect more."}</I18nText></p>}
  <h2 className="sr-only"><I18nText>{"Topics"}</I18nText></h2>
  <WorldNewsTopics topics={data.topics}/>
  {!data.topics.length&&<p className={styles.empty}><I18nText>{"No retained reports match these filters. This does not establish that nothing happened."}</I18nText></p>}
 </section>;
}