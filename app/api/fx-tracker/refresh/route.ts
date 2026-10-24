import { refreshAllowed } from "@/lib/fx-tracker/refresh-access";
import { latestRefreshJob, startRefreshJob } from "@/lib/fx-tracker/repository.server";
import {latestPairResearchStatus} from '@/lib/research/pair-research-store.server';
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET() {
  try { return Response.json({ job: await latestRefreshJob(), research: await latestPairResearchStatus() }, { headers }); }
  catch { return Response.json({ status: "unavailable", message: "Refresh status is unavailable." }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  if (!refreshAllowed(request, { enabled: process.env.FX_TRACKER_REFRESH_ENABLED === "1", development: process.env.NODE_ENV === "development", localMode: process.env.FX_TRACKER_LOCAL_MODE === "1", token: process.env.FX_TRACKER_REFRESH_TOKEN })) {
    return Response.json({ message: "Refresh is disabled or the request is not authorised." }, { status: 403, headers });
  }
  if (!process.env.FX_TRACKER_VAULT_PATH || !process.env.DATABASE_URL) return Response.json({ message: "Refresh worker is not configured." }, { status: 503, headers });
  const scope=new URL(request.url).searchParams.get('scope');
  if(scope!==null&&!['prices','h1','poi','all','daily','analysis'].includes(scope))return Response.json({message:'Invalid refresh scope.'},{status:400,headers});
  try {
    const result = await startRefreshJob({dailyData:scope==='daily',analysisOnly:scope==='analysis',pricesOnly:scope==='prices',h1Only:scope==='h1',poiOnly:scope==='poi',allData:scope==='all'});
    return Response.json(result, { status: result.job?.status === "failed" ? 503 : 202, headers });
  } catch { return Response.json({ message: "Refresh could not be queued." }, { status: 503, headers }); }
}
