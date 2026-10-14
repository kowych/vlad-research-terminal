import {selectedNewsVersion, newsReadFailure, NewsReadError} from '@/lib/news/read.server';
import {isUuid} from '@/lib/news/developments';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, {params}: {params: Promise<{id: string}>}) {
 try {
  const {id} = await params;
  if (!isUuid(id)) throw new NewsReadError(404, 'Unknown event.');
  const version = await selectedNewsVersion(new URL(request.url).searchParams.get('publication') ?? undefined);
  const occurrence = version?.payload.developments?.occurrences.find(e => e.id === id);
  if (!occurrence) throw new NewsReadError(404, 'Event is not available in this publication.');
  return Response.json({publicationId:version!.id,asOf:version!.asOf,occurrence}, {headers:{'Cache-Control':'no-store'}});
 } catch (error) {return newsReadFailure(error);}
}
