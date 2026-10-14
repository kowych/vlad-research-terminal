import { readCalendarWindow } from "@/lib/calendar/service.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
 try {return Response.json(await readCalendarWindow(),{headers:{'Cache-Control':'no-store'}});}
 catch {return Response.json({message:'Calendar is temporarily unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
