import {query} from '@/lib/database';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const url=new URL(request.url),id=url.searchParams.get('run'),pair=url.searchParams.get('pair');
 if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id??'')||!pair||!/^[a-z-]{3,20}$/.test(pair))return Response.json({message:'Invalid research reference'},{status:400});
 try{const row=(await query(`select id::text,context_id::text,packet,prompts,model,analyst,verifier,accepted,invocations,finished_at from daily_pair_research_runs where id=$1 and status in ('reviewed','partial')`,[id])).rows[0];
 if((await query('select 1 from daily_pair_research_withdrawals where run_id=$1 and pair_id=$2',[id,pair])).rows.length)return Response.json({message:'Analysis withdrawn'},{status:410});
 if(!row||!row.accepted.some((p:{id:string})=>p.id===pair))return Response.json({message:'Research not found'},{status:404});
 return Response.json(row,{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({message:'Research unavailable'},{status:503});}
}
