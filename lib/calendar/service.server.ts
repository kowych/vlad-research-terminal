import "server-only";
import type {query} from "@/lib/database";
import { readFfCalendar } from './repository.server';
export type SharedCalendar = Awaited<ReturnType<typeof readCalendarWindow>>;
// Same archived source/revision selection for all views. Follow cursors before
// returning; no source can crowd out another currency behind a silent limit.
export async function readCalendarWindow(now=new Date(), run?:typeof query) {
 const from=new Date(now.getTime()-35*86400000).toISOString();
 const to=new Date(now.getTime()+35*86400000).toISOString();
 const first=await readFfCalendar({from,to,asOf:now.toISOString(),limit:500},run);
 const events=[...first.events];let cursor=first.nextCursor;let pages=1;
 while(cursor&&pages<10){const next=await readFfCalendar({from,to,asOf:first.asOf,afterId:cursor,limit:500},run);events.push(...next.events);cursor=next.nextCursor;pages++;}
 return {...first,events,hasMore:!!cursor,nextCursor:cursor};
}
