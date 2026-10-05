import { getNewsCoverage } from "@/lib/newsCoverage.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await getNewsCoverage(), { headers: { "Cache-Control": "no-store" } });
}
