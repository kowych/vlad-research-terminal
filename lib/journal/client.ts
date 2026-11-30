import {sameImages,samePattern,type Idea} from './model';
function images<T extends {images:Idea['images']}>(value:T){return {...value,images:value.images.map(i=>({id:i.id,name:i.name,url:'',...(i.publication?{publish:i.publication.approved}:{})}))};}
const fields=(i:Idea)=>images({title:i.title,thought:i.thought,marketIntent:i.marketIntent??'',marketProgress:i.marketProgress??'',entryConditions:i.entryConditions,invalidation:i.invalidation,direction:i.direction,at:i.at,invalidationLevel:i.invalidationLevel,sourceLanguage:i.sourceLanguage,images:i.images,isPublic:i.isPublic});
export function journalDelta(previous:Idea|undefined,next:Idea){
 if(!previous)return {action:'create',input:{...fields(next),id:next.id},newImages:next.images};
 if(next.followUps.length===previous.followUps.length&&JSON.stringify(next.observation)!==JSON.stringify(previous.observation))return {action:next.observation?.state==='completed'?'observation-complete':'observation-resume',input:next.observation?.state==='completed'?{completionId:next.observation.completionId}:{},newImages:[]};
 if(next.review&&next.review.revision!==previous.review?.revision)return {action:'review-save',input:{completionId:next.review.completionId,expected:next.review.expected,happened:next.review.happened,next:next.review.next,sourceLanguage:next.review.sourceLanguage},newImages:[]};
 if(next.review&&JSON.stringify(next.review.translation)!==JSON.stringify(previous.review?.translation))return {action:'translation',input:{id:'review',fields:next.review.translation!.fields,sourceRevision:next.review.translation!.sourceRevision},newImages:[]};
 if(new Set(next.entries.map(e=>e.id)).size!==next.entries.length||new Set(next.followUps.map(e=>e.id)).size!==next.followUps.length)throw Error('This record is already saved. Your draft is retained; compare it with the saved record before discarding it or starting another.');
 const removed=previous.entries.find(e=>!next.entries.some(n=>n.id===e.id));if(removed)return {action:'entry-delete',input:{id:removed.id},newImages:[]};
 const restored=next.entries.find(e=>!previous.entries.some(p=>p.id===e.id)&&previous.removedEntries?.some(r=>r.entry.id===e.id));if(restored)return {action:'entry-restore',input:{id:restored.id},newImages:[]};
 const corrected=next.entries.find(e=>(e.corrections?.length??0)>(previous.entries.find(p=>p.id===e.id)?.corrections?.length??0));if(corrected)return {action:'entry-edit',input:images({id:corrected.id,at:corrected.at,pattern:corrected.pattern,sourceLanguage:corrected.sourceLanguage,accountId:corrected.accountId,risk:corrected.risk,price:corrected.price,initialStop:corrected.initialStop,initialTargets:corrected.initialTargets,confidence:corrected.confidence??null,expectedRR:corrected.expectedRR,images:corrected.images}),newImages:corrected.images};
 const addedEntry=next.entries.find(e=>!previous.entries.some(p=>p.id===e.id));if(addedEntry){const e=addedEntry;return {action:'entry',input:images({id:e.id,at:e.at,sourceLanguage:e.sourceLanguage,pattern:e.pattern,accountId:e.accountId,risk:e.risk,price:e.price,initialStop:e.initialStop,initialTargets:e.initialTargets,confidence:e.confidence??null,expectedRR:e.expectedRR,images:e.images}),newImages:e.images};}
 const addedEvent=next.followUps.find(e=>!previous.followUps.some(p=>p.id===e.id));if(addedEvent){const f=addedEvent;return {action:'followup',input:images({id:f.id,at:f.at,sourceLanguage:f.sourceLanguage,entryId:f.entryId,note:f.note,change:f.change,images:f.images}),newImages:f.images};}
 const closeEdit=next.followUps.find(f=>{const old=previous.followUps.find(p=>p.id===f.id);return f.change.kind==='close'&&old?.change.kind==='close'&&(f.at!==old.at||f.change.resultR!==old.change.resultR);});if(closeEdit&&closeEdit.change.kind==='close')return {action:'close-edit',input:{id:closeEdit.id,at:closeEdit.at,resultR:closeEdit.change.resultR??null},newImages:[]};
 const continued=next.months.find(m=>!previous.months.includes(m));if(continued)return {action:'continue',input:{month:continued},newImages:[]};
 for(const target of [next,...next.entries,...next.followUps]){const old=target.id===previous.id?previous:[...previous.entries,...previous.followUps].find(r=>r.id===target.id)!;if(JSON.stringify(target.translation)!==JSON.stringify(old.translation))return {action:'translation',input:{id:target.id,fields:target.translation!.fields,sourceRevision:target.translation!.sourceRevision},newImages:[]};}
 // A consent-only edit is an aggregate command, not a new author-text revision.
 for(const target of [next,...next.entries,...next.followUps]){
  const old=target.id===previous.id?previous:[...previous.entries,...previous.followUps].find(r=>r.id===target.id)!;
  const sameFiles=target.images.length===old.images.length&&target.images.every((i,n)=>i.id===old.images[n].id&&i.name===old.images[n].name&&i.url===old.images[n].url);
  const sameText=target.id===next.id?['title','thought','marketIntent','marketProgress','entryConditions','invalidation','at','direction','invalidationLevel','sourceLanguage','isPublic'].every(k=>(target as unknown as Record<string,unknown>)[k]===(old as unknown as Record<string,unknown>)[k]):'pattern' in target&&'pattern' in old?samePattern(target.pattern,old.pattern)&&target.sourceLanguage===old.sourceLanguage:'note' in target&&'note' in old&&target.note===old.note&&target.sourceLanguage===old.sourceLanguage;
  if(sameFiles&&sameText&&!sameImages(target.images,old.images))return {action:'image-publication',input:images({id:target.id,images:target.images}),newImages:[]};
 }
 const pattern=next.entries.find(e=>{const old=previous.entries.find(p=>p.id===e.id)!;return !samePattern(e.pattern,old.pattern)||e.sourceLanguage!==old.sourceLanguage||!sameImages(e.images,old.images);});if(pattern)return {action:'pattern',input:images({id:pattern.id,pattern:pattern.pattern,sourceLanguage:pattern.sourceLanguage,images:pattern.images}),newImages:pattern.images};
 const event=next.followUps.find(e=>{const old=previous.followUps.find(p=>p.id===e.id)!;return e.note!==old.note||!sameImages(e.images,old.images)||e.sourceLanguage!==old.sourceLanguage;});if(event)return {action:'followup-edit',input:images({id:event.id,note:event.note,sourceLanguage:event.sourceLanguage,images:event.images}),newImages:event.images};
 return {action:'edit',input:fields(next),newImages:next.images};
}

export class JournalConflict extends Error {}
// Shared command transport for the page editor and existing aggregate editors.
// Request keys survive ambiguous failures; only a confirmed success removes one.
export async function saveJournalCommand(raw:Record<string,unknown>,newImages:Idea['images'],requests:Map<string,string>,endpoint='/api/journal/ideas'):Promise<{idea:Idea;version:number}>{
 const signature=JSON.stringify(raw)+JSON.stringify(newImages.filter(i=>i.url.startsWith('data:')));
 let requestKey=requests.get(signature);if(!requestKey){requestKey=crypto.randomUUID();requests.set(signature,requestKey);}
 const body=new FormData();body.set('command',JSON.stringify({...raw,requestKey}));let total=0;
 for(const image of newImages){if(!image.url.startsWith('data:'))continue;const blob=await(await fetch(image.url)).blob();total+=blob.size;if(total>24*1024*1024)throw Error('Up to 24 MB of screenshots per save. Your draft is retained.');body.append('image:'+image.id,blob,image.name);}
 const response=await fetch(endpoint,{method:'POST',body}),result=await response.json();
 if(!response.ok)throw response.status===409&&raw.ideaId?new JournalConflict(result.message):Error(result.message??'Save failed. Your draft is retained.');
 requests.delete(signature);return result;
}
export function reconcileMonth(current:Idea[],incoming:Idea[],month:string){
 const received=new Set(incoming.map(i=>i.id));
 const merged=new Map(current.filter(i=>!i.months.includes(month)||received.has(i.id)).map(i=>[i.id,i]));
 for(const idea of incoming)merged.set(idea.id,idea);
 return [...merged.values()];
}
export function latestRequest(){let version=0;return {begin:()=>++version,current:(value:number)=>version===value};}

export function reconcileDraftImages(local:Idea['images'],initialIds:string[],latest:Idea['images']){
 const merged=new Map(local.map(i=>[i.id,i]));
 for(const image of latest)if(!initialIds.includes(image.id)&&!merged.has(image.id))merged.set(image.id,image);
 return [...merged.values()];
}

// Native anchor changes also emit popstate. They must not reload the current month.
export function journalHistoryChange(current:{instrumentId:string;month:string},target:{instrumentId:string;month:string},hash:string){
 return {reload:current.instrumentId!==target.instrumentId||current.month!==target.month,ideaId:hash.startsWith('#idea-')?hash.slice(6):undefined};
}
