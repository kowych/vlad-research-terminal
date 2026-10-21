import {weeklyProcess} from '@/lib/positions/session.server';

import I18nText from "@/components/I18nText";
import Link from 'next/link';
import PositionsTable from '@/components/PositionsTable';
import {positionQuotes} from '@/lib/positions/performance';
import {readMarketPrices} from '@/lib/market/prices.server';
import OwnerAccess from '@/components/OwnerAccess';
import {positionsEnabled} from '@/lib/positions/access.server';
import {isOwner} from '@/lib/positions/owner.server';
import PageHeader from '@/components/PageHeader';
import {listDashboards} from '@/lib/positions/repository.server';
import {STATUSES} from '@/lib/positions/contracts';
import styles from '@/components/Positions.module.css';
export const dynamic='force-dynamic';export const metadata={title:'Positions'};
export default async function Positions({searchParams}:{searchParams:Promise<{status?:string}>}) {
 const owner=await isOwner(),editable=await positionsEnabled();const process=owner?await weeklyProcess().catch(()=>null):null;const {status='all'}=await searchParams;let rows;try{rows=await listDashboards(status);}catch{return <section className="page-shell"><h1><I18nText>{"Positions unavailable"}</I18nText></h1><p><I18nText>{"Saved dashboards are retained. Check the connection or filter."}</I18nText></p><Link href="/positions"><I18nText>{"Retry"}</I18nText></Link></section>;}
 let quotes={};if(rows.some(d=>d.status==='active'&&d.instrument_slug))try{quotes=positionQuotes(await readMarketPrices());}catch{/* Saved positions remain visible when price storage is unavailable. */}
 return <section className={`page-shell ${styles.positionsPage}`}><div className={styles.header}><PageHeader title="Positions" description="Positions, evidence and follow-ups." showDivider={false}/><div>{editable&&<Link className={styles.button} href="/positions/new"><I18nText>{"New position"}</I18nText></Link>}<OwnerAccess owner={owner}/></div></div><nav className={styles.filters} aria-label="Position status">{['all',...STATUSES].map(s=><Link key={s} href={s==='all'?'/positions':`/positions?status=${s}`} aria-current={status===s?'page':undefined}><I18nText>{s.toUpperCase()}</I18nText></Link>)}</nav>
 {process&&<p className={styles.processSummary}><span><I18nText>This week</I18nText></span><span><I18nText>Reviewed</I18nText> {process.reviewed}/{process.completed}</span><span><I18nText>Off plan</I18nText> {process.offPlan}</span>{process.netR!==null&&<span>{process.netR>0?'+':''}{process.netR}R · {process.reported}/{process.completed}</span>}{process.violations.map(v=><span key={v.violation}><I18nText>{v.violation}</I18nText> {v.count}</span>)}</p>}
 {!rows.length?<p><I18nText>{"No positions in this view."}</I18nText></p>:<PositionsTable key={JSON.stringify(quotes)} initialQuotes={quotes} rows={rows.map(d=>({id:d.id,slug:d.slug,instrumentId:d.instrument_slug,instrument:d.instrument_label,title:d.content.title,direction:d.content.direction,entryPrice:d.content.entryPrice,status:d.status}))}/>}</section>;
}
