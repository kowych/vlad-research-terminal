import {resolveInstrument} from '@/lib/market/catalog';
import {latestSavedContextId,readContextVersion,instrumentContext} from '@/lib/market/context.server';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{instrument:string}>}){
 const {instrument:slug}=await params;const instrument=resolveInstrument(slug);if(!instrument)return Response.json({message:'Instrument not found'},{status:404});
 try{const id=new URL(request.url).searchParams.get('context')??await latestSavedContextId();if(id){const retained=await readContextVersion(id);if(!retained)return Response.json({message:'Context not found'},{status:404});return Response.json(instrumentContext(instrument.id,retained.payload.snapshot,retained.payload.analysis,retained.manifest,retained,retained.asOf,retained.payload.calendarReasons?.[instrument.id],retained.payload.dailyRisk?.[instrument.id],retained.payload.h1Watch?.[instrument.id],retained.payload.priceLocation?.rows.find(r=>r.instrumentId===instrument.id),retained.payload.currencyBias?.[instrument.id]),{headers:{'Cache-Control':'no-store'}});}return Response.json({message:'No saved context'},{status:404});}catch{return Response.json({message:'Instrument context unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
