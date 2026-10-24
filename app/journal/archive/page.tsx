import {ownerReturnTo} from '@/lib/positions/return-to';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import PageHeader from '@/components/PageHeader';
import I18nText from '@/components/I18nText';
import {isOwner} from '@/lib/positions/owner.server';
import {listDashboards} from '@/lib/positions/repository.server';
import styles from '@/components/Positions.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Journal archive',robots:{index:false,follow:false}};
export default async function Archive({searchParams}:{searchParams:Promise<{returnTo?:string}>}){
 const params=await searchParams,returnTo=ownerReturnTo(params.returnTo);
 if(!await isOwner())redirect('/owner?next='+encodeURIComponent('/journal/archive?returnTo='+encodeURIComponent(returnTo)));
 const rows=await listDashboards('all',true).catch(()=>null);
 return <section className="page-shell"><Link href={returnTo}><I18nText>← Trading journal</I18nText></Link><PageHeader title="Archive"/><p className={styles.muted}><I18nText>Earlier records and their history. Owner only.</I18nText></p>{rows?rows.length?rows.map(d=><article key={d.id} className={styles.row}><Link href={'/positions/'+d.slug+'?journal='+encodeURIComponent(returnTo)}>{d.content.title}</Link><span>{d.instrument_label}</span></article>):<p><I18nText>No archived records.</I18nText></p>:<p role="alert"><I18nText>Archive unavailable. Saved records are retained.</I18nText></p>}</section>;
}
