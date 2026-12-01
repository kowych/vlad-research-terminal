import {moduleUrl,sourceUrl} from './runtime.mjs';
import {smaBars} from '../fx-tracker/sma-fixture.mjs';
const load=f=>import(moduleUrl(sourceUrl('lib/research/'+f+'.ts')));
export const core=await load('ai-context-pilot');
export const sources=await load('ai-context-pilot-sources.server');
const {calculateDailySma}=await import(moduleUrl(sourceUrl('lib/fx-tracker/daily-sma.ts')));
export function packet(cutoff='2026-11-10T20:00:01.000Z'){
 const p=sources.emptyPilotPacket(cutoff),bars=smaBars(Array.from({length:150},(_,i)=>1+i/10000),cutoff),board={};
 for(const pair of p.scope)board[pair]=calculateDailySma(pair,bars,[],true,cutoff);
 sources.projectPilotPrices(p,board);return p;
}
export function result(p,{root=null,zero=false,question=false}={}){
 const pair=p.scope.find(id=>p.coverage.find(c=>c.pair===id).dataEligibility!=='excluded'),h4=p.coverage.find(c=>c.pair===pair)?.h4;
 const block=(interpretation,factIds=[])=>({interpretation,factIds,gaps:[]});
 const candidates=!zero&&pair?[{pair,direction:'base-up',horizonDays:7,thesis:'Synthetic observation hypothesis, not a live forecast.',macro:block('Macro is unavailable; no unsupported CPI or policy claim.'),price:block('Closed H4 is above SMA20; D1 is independent.',[h4]),news:block('No relevant item in the supplied archive; this does not prove absence of geopolitical risk.'),contradictions:['Missing macro and limited news coverage.'],risks:['Upcoming events require manual checking.'],alternative:'Base can weaken if subsequent closed H4 contradicts the initial bias.',reconsider:['Review after the next closed H4 or a relevant official release.'],reviewBy:new Date(Date.parse(p.evidenceCutoff)+86400000).toISOString(),factIds:[h4]}]:[];
 return {summary:zero?'No suitable candidates in the supplied context.':'One synthetic candidate for UI/acceptance only.',candidates,coverage:p.scope.map(id=>({pair:id,disposition:candidates.some(c=>c.pair===id)?'candidate':'not-selected',reason:p.coverage.find(c=>c.pair===id).reasons.join('; ')||'Not selected in this synthetic review.'})),sharedRisks:['The pairs share USD/JPY drivers; no position sizing is performed.'],answer:question?'The revision uses the frozen facts only; the new statement in the question remains an unverified owner claim.':null,revision:{changed:question,reason:question?'Reconsidered after the owner question, without new verified evidence.':'Initial review.',revisionOf:question?root:null}};
}
export function response(payload,extra={}){return new Response(JSON.stringify({id:'resp_mock',model:'gpt-6-luna',status:'completed',usage:{input_tokens:1200,output_tokens:700},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(payload)}]}],...extra}),{headers:{'content-type':'application/json'}});}
// Test transports decode the actual wire contract before producing a mock
// answer; they never mistake compressed input for an absent packet.
export function modelInput(body){return JSON.parse((typeof body==='string'?JSON.parse(body):body).input[0].content[0].text);}
export function reply(p,root){return {answer:'Synthetic short answer from saved rates and nearest PPI; no new facts.',factIds:p.facts.filter(f=>['forward','calendar-upcoming','price-H4'].includes(f.type)).slice(0,4).map(f=>f.id),revision:{changed:true,reason:'Synthetic interpretation revised; original review remains unchanged.',revisionOf:root}};}
