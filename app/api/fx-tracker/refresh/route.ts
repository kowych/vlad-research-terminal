import {ownerRefreshAllowed} from '@/lib/fx-tracker/refresh-owner.server';
import {readDailyUpdateState} from '@/lib/fx-tracker/daily-publication.server';
import { latestRefreshJob, startRefreshJob } from "@/lib/fx-tracker/repository.server";
import {latestPairResearchStatus} from '@/lib/research/pair-research-store.server';
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET() {
  try { return Response.json({ job: await latestRefreshJob(), research: await latestPairResearchStatus(),update:await readDailyUpdateState() }, { headers }); }
  catch { return Response.json({ status: "unavailable", message: "Refresh status is unavailable." }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  if (!await ownerRefreshAllowed(request)) {
    return Response.json({ message: "Refresh is disabled or the request is not authorised." }, { status: 403, headers });
  }
  if (!process.env.DATABASE_URL) return Response.json({ message: "Refresh worker is not configured." }, { status: 503, headers });
  const scope=new URL(request.url).searchParams.get('scope');
  if(scope!==null)return Response.json({message:'Use the full owner Refresh without a partial scope.'},{status:400,headers});
  try {
    const result = await startRefreshJob({fullUpdate:true});
    return Response.json(result, { status: result.job?.status === "failed" ? 503 : 202, headers });
  } catch { return Response.json({ message: "Refresh could not be queued." }, { status: 503, headers }); }
}
