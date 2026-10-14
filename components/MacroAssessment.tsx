
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import type {MacroVersion} from '@/lib/market/macro-regime';
import styles from './MacroAssessment.module.css';
export function MacroAssessmentLinks({versions=[]}:{versions?:MacroVersion[]}){
 return <div className={styles.links}>{versions.length?versions.map(v=><p key={v.id}><Link href={`/macro/${v.country.toLowerCase()}/assessments/${v.id}`}><I18nText>{v.country}</I18nText><I18nText>{" · "}</I18nText><I18nText>{v.payload.label}</I18nText><I18nText>{" →"}</I18nText></Link></p>):<p><I18nText>{"No published macro context."}</I18nText></p>}</div>;
}
export default function MacroAssessment({version}:{version?:MacroVersion|null}){
 if(!version)return <section className={styles.summary}><p className={styles.eyebrow}><I18nText>{"MACRO CONTEXT"}</I18nText></p><h2><I18nText>{"Not assessed"}</I18nText></h2><p className={styles.meta}><I18nText>{"Comparable evidence and reviewed rules have not been published for this country."}</I18nText></p></section>;
 const {payload}=version;
 return <section className={styles.summary}><p className={styles.eyebrow}><I18nText>{"DESCRIPTIVE MACRO CONTEXT · "}</I18nText><I18nText>{payload.status.toUpperCase()}</I18nText></p><h2><I18nText>{payload.label}</I18nText></h2><div className={styles.dimensions}>{payload.dimensions.map(d=><article key={d.key}><h3><I18nText>{d.label}</I18nText></h3><strong><I18nText>{d.status==='available'?d.state:d.status==='stale'?'Outdated inputs':'Insufficient evidence'}</I18nText></strong><p><I18nText>{d.period??'No reference period'}</I18nText><I18nText>{d.latest!==null?` · ${d.latest.toFixed(2)}%`:''}</I18nText><I18nText>{d.change!==null?` · ${d.change>0?'+':''}${d.change.toFixed(2)} pp / 3M`:''}</I18nText></p></article>)}</div><p className={styles.meta}><I18nText>{"Saved as of "}</I18nText><I18nText>{new Date(version.asOf).toLocaleString('en-GB',{timeZone:'Europe/Warsaw',dateStyle:'medium',timeStyle:'short'})}</I18nText><I18nText>{" Warsaw · no FX direction inferred."}</I18nText></p><Link className={styles.link} href={`/macro/${version.country.toLowerCase()}/assessments/${version.id}`}><I18nText>{"Evidence, rules & history →"}</I18nText></Link></section>;
}
