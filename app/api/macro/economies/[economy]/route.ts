import {readEconomyProfile} from '@/lib/market/economies.server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(_request: Request, context: RouteContext<'/api/macro/economies/[economy]'>) {
  const {economy} = await context.params;
  try {
    const profile = await readEconomyProfile(economy);
    return profile ? Response.json(profile,{headers:{'Cache-Control':'no-store'}}) : Response.json({error:'Unknown economy.'},{status:404});
  } catch {
    return Response.json({error:'Economy data unavailable.'},{status:503});
  }
}
