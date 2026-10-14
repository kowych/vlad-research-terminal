import {selectedNewsVersion, newsReadFailure, NewsReadError} from '@/lib/news/read.server';
import {chronological} from '@/lib/news/developments';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, {params}: {params: Promise<{slug: string}>}) {
 try {
  const {slug} = await params;
  const version = await selectedNewsVersion(new URL(request.url).searchParams.get('publication') ?? undefined);
  const caseRecord = version?.payload.developments?.cases.find(c => c.slug === slug);
  if (!caseRecord) throw new NewsReadError(404, 'Case timeline is not available in this publication.');
  return Response.json({publicationId:version!.id,asOf:version!.asOf,case:caseRecord,
   occurrences:chronological(version!.payload.developments!.occurrences.filter(e => e.caseSlugs.includes(slug)))}, {headers:{'Cache-Control':'no-store'}});
 } catch (error) {return newsReadFailure(error);}
}
