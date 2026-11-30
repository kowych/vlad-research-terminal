import {isOwner} from '@/lib/positions/owner.server';
import {readDailySmaForDaily} from '@/lib/fx-tracker/daily-sma.server';
export const dynamic='force-dynamic';
const headers={'cache-control':'private, no-store','vary':'Cookie'};
export async function GET(){if(!await isOwner())return Response.json({error:'Owner access required'},{status:403,headers});try{return Response.json(await readDailySmaForDaily(),{headers});}catch{return Response.json({error:'Saved SMA20 unavailable'},{status:503,headers});}}
