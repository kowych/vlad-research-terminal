import {execution,observation,type Idea,type IdeaReview,type Observation} from './model';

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

// One visual frame per completion and its review. Intervening dated records stay
// in order inside that frame; no event dates or stored relationships are moved.
export function journalTimelineGroups(idea:Idea){
 const items=journalTimeline(idea),groups:{id:string;framed:boolean;items:JournalTimelineItem[]}[]=[];
 for(let i=0;i<items.length;i++){
  const item=items[i],completionId=item.kind==='activity'&&item.activity.kind==='observation'&&item.activity.observation.state==='completed'?item.activity.observation.completionId:item.kind==='followup'&&item.event.change.kind==='cancel'?item.event.id:null;
  const end=completionId?items.findIndex((next,n)=>n>i&&next.kind==='activity'&&next.activity.kind==='review'&&next.activity.review.completionId===completionId):-1;
  groups.push({id:item.id,framed:!!completionId||item.kind==='activity',items:items.slice(i,end<0?i+1:end+1)});if(end>=0)i=end;
 }
 return groups;
}
