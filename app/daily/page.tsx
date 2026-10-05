import FxTracker from "@/components/FxTracker";
import { readTrackerSnapshot } from "@/lib/fx-tracker/repository.server";
export const metadata = { title: "Daily · FX Tracker" };
export const dynamic = "force-dynamic";
export default async function DailyPage() {
 const snapshot = await readTrackerSnapshot().catch(() => null);
 return <section className="page-shell"><header className="fx-page-heading"><p className="fx-eyebrow">02 / DAILY</p><h1>FX Tracker</h1><p>Daily structure, volatility and catalysts across the markets.</p></header><FxTracker initialSnapshot={snapshot} refreshEnabled={process.env.FX_TRACKER_REFRESH_ENABLED === "1" && (process.env.NODE_ENV === "development" || process.env.FX_TRACKER_LOCAL_MODE === "1")} /></section>;
}
