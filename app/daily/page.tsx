import {Suspense} from 'react';
import SessionPlan from '@/components/SessionPlan';
import {isOwner} from '@/lib/positions/owner.server';
import {readSessionPlan} from '@/lib/positions/session.server';
import {readDailySnapshot} from '@/lib/fx-tracker/daily-read.server';
import I18nText from '@/components/I18nText';
import FxTracker from '@/components/FxTracker';
export const metadata={title:'Daily · FX Tracker'};
export const dynamic='force-dynamic';
async function OwnerPlan(){const plan=await isOwner()?await readSessionPlan().catch(()=>null):null;return plan?<SessionPlan key={plan.day} initial={plan}/>:null;}
async function Markets(){
 const snapshot=await readDailySnapshot().then(r=>r.snapshot).catch(()=>null);
 return <FxTracker initialSnapshot={snapshot} refreshEnabled={process.env.FX_TRACKER_REFRESH_ENABLED==='1'&&(process.env.NODE_ENV==='development'||process.env.FX_TRACKER_LOCAL_MODE==='1')}/>;
}
export default function DailyPage(){
 return <section className="page-shell"><header className="fx-page-heading"><h1><I18nText>{'FX Tracker'}</I18nText></h1></header><Suspense fallback={null}><OwnerPlan/></Suspense><Suspense fallback={<p role="status"><I18nText>{'Loading…'}</I18nText></p>}><Markets/></Suspense></section>;
}
