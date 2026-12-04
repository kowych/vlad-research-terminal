import {authorText,execution,observation,type Entry,type FollowUp,type Idea,type IdeaReview,type Observation} from './model';
import {recordedRLabel} from './results';

export const price=(v:number)=>v.toLocaleString('en-US',{useGrouping:false,maximumFractionDigits:8});

// A read projection of existing immutable revisions, never a new storage lifecycle.
export type JournalActivity={id:string;at:string;published?:boolean}&({kind:'observation';observation:Observation}|{kind:'review';review:IdeaReview});
export type ActivityRevision={version:number;action:string;isPublic?:boolean;observation?:Observation;review?:IdeaReview};
export function journalActivity(idea:Idea,revisions:ActivityRevision[]=[]):JournalActivity[]{
 const events=new Map<string,JournalActivity>();
 function addObservation(value:Observation|undefined,published:boolean){if(!value)return;
  // Cancellation already has its own original follow-up in the timeline.
  if(value.reason==='cancelled-before-entry')return;
  const id=value.state==='completed'?'completion:'+value.completionId:'resume:'+value.at;
  events.set(id,{id,kind:'observation',at:value.at,observation:value,published});
 }
 function addReview(value:IdeaReview|undefined,published:boolean){if(!value)return;const id='review:'+value.completionId,previous=events.get(id);
  events.set(id,{id,kind:'review',at:previous?.at??value.savedAt,review:value,published});
 }
 for(const event of idea.activity??[])events.set(event.id,event);
 for(const revision of [...revisions].sort((a,b)=>a.version-b.version)){
  if(['journal:observation-complete','journal:observation-resume'].includes(revision.action))addObservation(revision.observation,revision.isPublic===true);
  // Auto-translations update text in place without moving its original event.
  if(['journal:review-save','journal:auto-translation'].includes(revision.action))addReview(revision.review,revision.isPublic===true);
 }
 addObservation(observation(idea)??undefined,idea.isPublic!==false);addReview(idea.review,idea.isPublic!==false);
 return [...events.values()].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
}
export function journalBoardGroup(idea:Idea):'observing'|'open'|'closed'{
 const position=idea.entries.some(entry=>execution(entry,idea.followUps).remaining>0);
 return position?'open':observation(idea)?.state==='completed'?'closed':'observing';
}
export function journalStatus(idea:Idea){
 const group=journalBoardGroup(idea);
 return observation(idea)?.state==='completed'?(group==='open'?'Observation ended · position open':'Observation ended'):group==='open'?'Position open':'Watching';
}
export type JournalTimelineItem={id:string;at:string}&({kind:'entry';entry:Idea['entries'][number]}|{kind:'followup';event:Idea['followUps'][number]}|{kind:'activity';activity:JournalActivity});
export function journalTimeline(idea:Idea):JournalTimelineItem[]{
 const order={entry:0,followup:1,observation:2,review:3};
 return [...idea.entries.map(entry=>({kind:'entry' as const,id:entry.id,at:entry.at,entry})),...idea.followUps.map(event=>({kind:'followup' as const,id:event.id,at:event.at,event})),...journalActivity(idea).map(activity=>({kind:'activity' as const,id:activity.id,at:activity.at,activity}))].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||(order[a.kind==='activity'?a.activity.kind:a.kind]-order[b.kind==='activity'?b.activity.kind:b.kind])||a.id.localeCompare(b.id));
}
export function journalDate(at:string,locale:'ru'|'en'){
 return new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',year:'numeric',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(at));
}

// Records tied to an entry are shown under that entry (journalEntryRecords), not at the top level.
// One visual frame per completion and its review. Intervening dated records stay
// in order inside that frame; no event dates or stored relationships are moved.
export function journalTimelineGroups(idea:Idea){
 const items=journalTimeline(idea).filter(item=>!(item.kind==='followup'&&item.event.entryId&&idea.entries.some(e=>e.id===item.event.entryId))),groups:{id:string;framed:boolean;items:JournalTimelineItem[]}[]=[];
 for(let i=0;i<items.length;i++){
  const item=items[i],completionId=item.kind==='activity'&&item.activity.kind==='observation'&&item.activity.observation.state==='completed'?item.activity.observation.completionId:item.kind==='followup'&&item.event.change.kind==='cancel'?item.event.id:null;
  const end=completionId?items.findIndex((next,n)=>n>i&&next.kind==='activity'&&next.activity.kind==='review'&&next.activity.review.completionId===completionId):-1;
  groups.push({id:item.id,framed:!!completionId||item.kind==='activity',items:items.slice(i,end<0?i+1:end+1)});if(end>=0)i=end;
 }
 return groups;
}

export function journalEntryRecords(idea:Idea,entryId:string){return journalTimeline(idea).filter(item=>item.kind==='followup'&&item.event.entryId===entryId);}
// The manually recorded contribution of one close to the entry's fixed initial 1R; null when not recorded.
export function closeR(event:FollowUp){return event.change.kind==='close'&&typeof event.change.resultR==='number'?recordedRLabel(event.change.resultR):null;}
export function eventLabel(event:FollowUp){const change=event.change;switch(change.kind){
 case 'stop':return 'Stop moved to '+price(change.value);
 case 'targets':return 'Targets revised to '+change.values.map(price).join(' / ');
 case 'close':return `${change.percent}% closed at ${price(change.price)} · ${change.reason==='stop-loss'?'SL':change.reason==='target'?'TP':'manual'}`;
 case 'cancel':return 'Cancelled before entry · no trade result';
 case 'idea-level':return 'Idea cancellation level recorded: '+price(change.value);
 default:return 'Follow-up / reflection';
}}
export function entryStatus(entry:Entry,idea:Idea,t:(value:string)=>string){
 const c=execution(entry,idea.followUps);
 return c.closed===0?t('No close recorded'):c.remaining===0?t('Fully closed'):t('Partially closed')+' · '+c.closed+'%';
}
// The one line a collapsed timeline record keeps: enough to follow the trade without opening it.
export function journalRecordPreview(item:JournalTimelineItem,idea:Idea,english:boolean,t:(value:string)=>string):string{
 if(item.kind==='entry'){
  const e=item.entry,c=execution(e,idea.followUps);
  return [t('ENTRY ').trim()+' '+(idea.entries.findIndex(x=>x.id===e.id)+1)+' / '+(e.pattern.kind==='standard'?e.pattern.code:t('Custom pattern')),
   idea.direction+' '+price(e.price),'SL '+price(e.initialStop),'TP '+e.initialTargets.map(price).join(' / '),entryStatus(e,idea,t),c.resultR===null?'':recordedRLabel(c.resultR)].filter(Boolean).join(' · ');
 }
 if(item.kind==='followup'){
  const event=item.event,note=(authorText(event,event.note,'note',english).text??event.note).trim().split('\n')[0];
  return [event.change.kind==='note'?'':t(eventLabel(event)),closeR(event)??'',note].filter(Boolean).join(' · ');
 }
 return t(item.activity.kind==='review'?'Idea review':item.activity.observation.state==='completed'?'Observation ended':'Observation resumed');
}
