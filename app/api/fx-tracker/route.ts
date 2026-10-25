import {readDailySnapshot} from "@/lib/fx-tracker/daily-read.server";
import { readTrackerSnapshot } from "@/lib/fx-tracker/repository.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request:Request) {
  try {
    if(new URL(request.url).searchParams.get('view')==='daily'){const result=await readDailySnapshot();return Response.json(result.snapshot,{headers:{'Cache-Control':'no-store','X-Daily-Cache':result.cache}});}
    return Response.json(await readTrackerSnapshot(),{headers:{'Cache-Control':'no-store'}});
  }
  catch(error) { if(error instanceof Error&&error.message.startsWith('No saved Daily snapshot'))return Response.json(null,{headers:{'Cache-Control':'no-store'}});return Response.json({ status: "unavailable", message: "Tracker cache is unavailable. Check database configuration and migration 029." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
