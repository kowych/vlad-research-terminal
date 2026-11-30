import {countries} from '@/data/countries';
import {countryDevelopments} from '@/lib/news/developments';
import {newsCoverage} from '@/lib/news/context';
import {NewsReadError, selectedNewsVersion, newsReadFailure} from '@/lib/news/read.server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, {params}: {params: Promise<{country: string}>}) {
 try {
  const country = (await params).country.toUpperCase();
  if (!countries.some(c => c.iso2 === country)) throw new NewsReadError(404, 'Unknown country.');
  const version = await selectedNewsVersion(new URL(request.url).searchParams.get('publication') ?? undefined);
  const now=new Date().toISOString();
  return Response.json(countryDevelopments(version,country,newsCoverage(version,now),now), {headers:{'Cache-Control':'no-store'}});
 } catch (error) {return newsReadFailure(error);}
}
