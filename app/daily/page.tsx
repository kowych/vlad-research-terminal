import SessionPlan from '@/components/SessionPlan';
import {isOwner} from '@/lib/positions/owner.server';
import {readSessionPlan} from '@/lib/positions/session.server';

import I18nText from "@/components/I18nText";
import FxTracker from "@/components/FxTracker";
import { readTrackerSnapshot } from "@/lib/fx-tracker/repository.server";
export const metadata = { title: "Daily · FX Tracker" };
export const dynamic = "force-dynamic";
export default async function DailyPage() {
 const plan=await isOwner()?await readSessionPlan().catch(()=>null):null;
 const snapshot = await readTrackerSnapshot().catch(() => null);
 return <section className="page-shell"><header className="fx-page-heading"><h1><I18nText>{"FX Tracker"}</I18nText></h1></header>{plan&&<SessionPlan key={plan.day} initial={plan}/>}<FxTracker initialSnapshot={snapshot} refreshEnabled={process.env.FX_TRACKER_REFRESH_ENABLED === "1" && (process.env.NODE_ENV === "development" || process.env.FX_TRACKER_LOCAL_MODE === "1")} /></section>;
}
