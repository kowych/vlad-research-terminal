import {readSourceAudit} from '@/lib/research/source-audit.server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 if(new URL(request.url).search)return Response.json({error:'No query parameters supported.'},{status:400});
 try{return Response.json(await readSourceAudit(),{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({error:'Source status unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
