import {resolveInstrument} from '@/lib/market/catalog';
import {currentInstrumentContext,readContextVersion,instrumentContext} from '@/lib/market/context.server';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{instrument:string}>}){
 const {instrument:slug}=await params;const instrument=resolveInstrument(slug);if(!instrument)return Response.json({message:'Instrument not found'},{status:404});
 const id=new URL(request.url).searchParams.get('context');
 try{if(id){const retained=await readContextVersion(id);if(!retained)return Response.json({message:'Context not found'},{status:404});return Response.json(instrumentContext(instrument.id,retained.payload.snapshot,retained.payload.analysis,retained.manifest,retained,retained.asOf,retained.payload.calendarReasons?.[instrument.id],retained.payload.dailyRisk?.[instrument.id],retained.payload.h1Watch?.[instrument.id],retained.payload.priceLocation?.rows.find(r=>r.instrumentId===instrument.id),retained.payload.currencyBias?.[instrument.id]),{headers:{'Cache-Control':'no-store'}});}return Response.json(await currentInstrumentContext(instrument.id),{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({message:'Instrument context unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
