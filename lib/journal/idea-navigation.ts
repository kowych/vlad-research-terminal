import {type Idea} from './model';
import {monthlyOverviewReturn} from './overview-navigation';
import {uuid} from '../positions/contracts';
export function journalIdeaSelection(query:string|null,hash:string){
 const value=query??(hash.startsWith('#idea-')?hash.slice(6):null);
 return {requested:value!==null,id:uuid(value)?value.toLowerCase():null};
}
export function journalIdeasForView(ideas:Idea[],month:string,selection:ReturnType<typeof journalIdeaSelection>){
 return ideas.filter(i=>i.months.includes(month)&&(!selection.requested||i.id===selection.id));
}
export function journalIdeaHref(instrument:string,month:string,id:string,overview:string){
 const p=new URLSearchParams({instrument,month,idea:id,overview:monthlyOverviewReturn(overview,month)});
 return '/journal?'+p+'#idea-'+id;
}
