import 'server-only';
import {readNewsContext, readNewsVersion} from './context.server';
import {isUuid} from './developments';

export class NewsReadError extends Error {
 constructor(public status: number, message: string) {super(message);}
}
export async function selectedNewsVersion(publication?: string) {
 if (!publication) return readNewsContext();
 if (!isUuid(publication)) throw new NewsReadError(400, 'Invalid publication identifier.');
 const version = await readNewsVersion(publication);
 if (!version || Date.parse(version.publishedAt) > Date.now()) throw new NewsReadError(404, 'Retained publication unavailable.');
 return version;
}
export function newsReadFailure(error: unknown) {
 return Response.json({message: error instanceof NewsReadError ? error.message : 'Saved developments are temporarily unavailable.'},
  {status: error instanceof NewsReadError ? error.status : 503, headers: {'Cache-Control':'no-store'}});
}
