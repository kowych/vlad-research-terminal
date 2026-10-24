import {query} from '@/lib/database';
import {isOwner} from '@/lib/positions/owner.server';
import {uuid} from '@/lib/positions/contracts';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 if(!await isOwner())return new Response('Not found',{status:404,headers:{'Cache-Control':'private, no-store'}});
 const {id}=await params;if(!uuid(id))return new Response('Not found',{status:404});
 try{const file=(await query<{filename:string;mime_type:string;bytes:Buffer}>("select a.filename,a.mime_type,a.bytes from position_attachments a join position_dashboards d on d.id=a.dashboard_id where d.content->>'kind' is distinct from 'journal-idea-v1' and a.id=$1 and d.owner_key='local-owner'",[id])).rows[0];if(!file)return new Response('Not found',{status:404});
 const download=new URL(request.url).searchParams.has('download')||file.mime_type==='application/octet-stream';
 return new Response(new Uint8Array(file.bytes),{headers:{'Content-Type':file.mime_type,'Content-Disposition':`${download?'attachment':'inline'}; filename="${file.filename}"`,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",'Cache-Control':'private, no-store'}});
 }catch{return new Response('Unavailable',{status:503});}
}
