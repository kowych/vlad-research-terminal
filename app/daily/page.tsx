import {Suspense} from 'react';
import {isOwner} from '@/lib/positions/owner.server';
import {readDailySnapshotForPage} from '@/lib/fx-tracker/daily-read.server';
import I18nText from '@/components/I18nText';
import {readDailyUpdateState} from '@/lib/fx-tracker/daily-publication.server';
import FxTracker from '@/components/FxTracker';
import {readDailySmaForDaily} from '@/lib/fx-tracker/daily-sma.server';
export const metadata={title:'Daily · FX Tracker'};
export const dynamic='force-dynamic';
async function Markets(){
 const [result,owner,update]=await Promise.all([readDailySnapshotForPage().catch(()=>null),isOwner(),readDailyUpdateState()]);
 const sma=owner?await readDailySmaForDaily().catch(()=>({})):{};
 return <FxTracker maMode={owner} initialSma={sma} initialSnapshot={result?.snapshot??null} initialNow={new Date().toISOString()} initialRevalidating={result?.revalidating??false} initialUpdate={update} refreshEnabled={owner&&process.env.FX_TRACKER_REFRESH_ENABLED==='1'&&(process.env.NODE_ENV==='development'||process.env.FX_TRACKER_LOCAL_MODE==='1')}/>;
}
export default function DailyPage(){
 return <section className="page-shell"><header className="fx-page-heading"><h1><I18nText>{'FX Tracker'}</I18nText></h1></header><Suspense fallback={<p role="status" className="loading-reserve"><I18nText>{'Loading…'}</I18nText></p>}><Markets/></Suspense></section>;
}
