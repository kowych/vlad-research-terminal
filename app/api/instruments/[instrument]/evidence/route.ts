import {resolveInstrument} from '@/lib/market/catalog';
import {readContextVersion,instrumentContext} from '@/lib/market/context.server';import {evidencePacket} from '@/lib/market/evidence';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{instrument:string}>}){
 const {instrument:slug}=await params,definition=resolveInstrument(slug);if(!definition)return Response.json({message:'Instrument not found'},{status:404});
 const id=new URL(request.url).searchParams.get('context');if(!id)return Response.json({message:'Retained context ID required'},{status:400});
 try{const retained=await readContextVersion(id);if(!retained)return Response.json({message:'Context not found'},{status:404});
 const instrument=instrumentContext(definition.id,retained.payload.snapshot,retained.payload.analysis,retained.manifest,retained,retained.asOf,retained.payload.calendarReasons?.[definition.id],retained.payload.dailyRisk?.[definition.id],retained.payload.h1Watch?.[definition.id],retained.payload.priceLocation?.rows.find(r=>r.instrumentId===definition.id),retained.payload.currencyBias?.[definition.id]);
 return Response.json(evidencePacket(retained,instrument),{headers:{'Cache-Control':'no-store','Content-Disposition':`attachment; filename="${definition.id}-${retained.id}.json"`}});
 }catch{return Response.json({message:'Evidence unavailable'},{status:503});}
}
