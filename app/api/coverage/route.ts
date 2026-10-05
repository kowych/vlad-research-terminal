import { getCoverageDashboard } from "@/lib/coverage.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await getCoverageDashboard(), { headers: { "Cache-Control": "no-store" } });
}
