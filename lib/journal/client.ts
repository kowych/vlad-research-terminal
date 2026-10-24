import {sameImages,samePattern,type Idea} from './model';
function images<T extends {images:Idea['images']}>(value:T){return {...value,images:value.images.map(i=>({id:i.id,name:i.name,url:''}))};}
const fields=(i:Idea)=>images({title:i.title,thought:i.thought,entryConditions:i.entryConditions,invalidation:i.invalidation,direction:i.direction,at:i.at,invalidationLevel:i.invalidationLevel,sourceLanguage:i.sourceLanguage,images:i.images,isPublic:i.isPublic});
export function journalDelta(previous:Idea|undefined,next:Idea){
 if(!previous)return {action:'create',input:{...fields(next),id:next.id},newImages:next.images};
 if(new Set(next.entries.map(e=>e.id)).size!==next.entries.length||new Set(next.followUps.map(e=>e.id)).size!==next.followUps.length)throw Error('This record is already saved. Your draft is retained; compare it with the saved record before discarding it or starting another.');
 const addedEntry=next.entries.find(e=>!previous.entries.some(p=>p.id===e.id));if(addedEntry){const e=addedEntry;return {action:'entry',input:images({id:e.id,at:e.at,sourceLanguage:e.sourceLanguage,pattern:e.pattern,accountId:e.accountId,risk:e.risk,price:e.price,initialStop:e.initialStop,initialTargets:e.initialTargets,images:e.images}),newImages:e.images};}
 const addedEvent=next.followUps.find(e=>!previous.followUps.some(p=>p.id===e.id));if(addedEvent){const f=addedEvent;return {action:'followup',input:images({id:f.id,at:f.at,sourceLanguage:f.sourceLanguage,entryId:f.entryId,note:f.note,change:f.change,images:f.images}),newImages:f.images};}
 const continued=next.months.find(m=>!previous.months.includes(m));if(continued)return {action:'continue',input:{month:continued},newImages:[]};
 for(const target of [next,...next.entries,...next.followUps]){const old=target.id===previous.id?previous:[...previous.entries,...previous.followUps].find(r=>r.id===target.id)!;if(JSON.stringify(target.translation)!==JSON.stringify(old.translation))return {action:'translation',input:{id:target.id,fields:target.translation!.fields,sourceRevision:target.translation!.sourceRevision},newImages:[]};}
 const pattern=next.entries.find(e=>{const old=previous.entries.find(p=>p.id===e.id)!;return !samePattern(e.pattern,old.pattern)||e.sourceLanguage!==old.sourceLanguage;});if(pattern)return {action:'pattern',input:{id:pattern.id,pattern:pattern.pattern,sourceLanguage:pattern.sourceLanguage},newImages:[]};
 const event=next.followUps.find(e=>{const old=previous.followUps.find(p=>p.id===e.id)!;return e.note!==old.note||!sameImages(e.images,old.images)||e.sourceLanguage!==old.sourceLanguage;});if(event)return {action:'followup-edit',input:images({id:event.id,note:event.note,sourceLanguage:event.sourceLanguage,images:event.images}),newImages:event.images};
 return {action:'edit',input:fields(next),newImages:next.images};
}

export class JournalConflict extends Error {}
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
