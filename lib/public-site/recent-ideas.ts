import type {PublicSnapshot} from './snapshot';
import type {Idea} from '../journal/model';
import {validMonth} from '../journal/model';
import {journalInstrument} from '../journal/instruments';
export type RecentIdea={idea:Pick<Idea,'id'|'title'|'at'|'direction'|'sourceLanguage'|'revision'|'translation'>;instrument:string;href:string};
// Only already-allowlisted views are eligible. No DB or author translation work.
export function recentIdeas(snapshot:Pick<PublicSnapshot,'journal'>):RecentIdea[]{
 const byId=new Map<string,{idea:Idea;instrumentId:string;months:Set<string>}>();
 for(const [key,view] of Object.entries(snapshot.journal.views)){
  const [instrumentId,month,...extra]=key.split('|');if(extra.length||!journalInstrument(instrumentId)||!validMonth(month))continue;
  for(const idea of view.ideas){
   if(idea.isPublic===false||!idea.months.includes(month)||!Number.isFinite(Date.parse(idea.at)))continue;
   const current=byId.get(idea.id);if(current&&current.instrumentId!==instrumentId)continue;
   if(current){current.months.add(month);if((idea.revision??1)>(current.idea.revision??1))current.idea=idea;}
   else byId.set(idea.id,{idea,instrumentId,months:new Set([month])});
  }
 }
 return [...byId.values()].sort((a,b)=>Date.parse(b.idea.at)-Date.parse(a.idea.at)||a.idea.id.localeCompare(b.idea.id)).slice(0,3).map(({idea,instrumentId,months})=>{
  const month=months.has(idea.originMonth)?idea.originMonth:[...months].sort().at(-1)!;
  const params=new URLSearchParams({instrument:instrumentId,month,idea:idea.id});return {idea:{id:idea.id,title:idea.title,at:idea.at,direction:idea.direction,sourceLanguage:idea.sourceLanguage,revision:idea.revision,...(idea.translation?{translation:{...idea.translation,fields:{title:idea.translation.fields.title}}}:{})},instrument:journalInstrument(instrumentId)!.label,href:'/journal?'+params+'#idea-'+encodeURIComponent(idea.id)};
 });
}
