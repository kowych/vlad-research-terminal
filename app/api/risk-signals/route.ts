import {decisionNews} from '@/lib/news/decision';
import {readNewsContext} from '@/lib/news/context.server';
import {newsCoverage} from '@/lib/news/context';
import type {RiskTapeResponse} from '@/lib/macro';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(){const version=await readNewsContext();return Response.json({generatedAt:new Date().toISOString(),events:(version?.payload.events??[]).map(event=>({...event,decision:decisionNews(event)})),newsVersionId:version?.id??null,newsCoverage:newsCoverage(version,new Date().toISOString())} satisfies RiskTapeResponse,{headers:{'Cache-Control':'no-store'}});}
