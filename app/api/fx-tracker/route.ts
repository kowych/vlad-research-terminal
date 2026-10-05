import { readTrackerSnapshot } from "@/lib/fx-tracker/repository.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try { return Response.json(await readTrackerSnapshot(), { headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ status: "unavailable", message: "Tracker cache is unavailable. Check database configuration and migration 029." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
