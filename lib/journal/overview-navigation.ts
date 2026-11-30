import {validMonth} from './model';
export function monthlyOverviewHref(month:string,filter='',q='',after='',observation=''){
 const p=new URLSearchParams({month});if(filter)p.set('filter',filter);if(q)p.set('q',q);if(observation)p.set('observation',observation);if(after)p.set('after',after);return '/journal?'+p;
}
// Main UI is month-only. Legacy API filters stay supported, but filtered cursors
// cannot be carried into the unfiltered month/return workflow.
export function overviewState(params:Pick<URLSearchParams,'get'|'has'>,month:string){
 const legacy=params.has('filter')||params.has('q')||params.has('observation');
 const filter='',after=legacy?'':params.get('after')??'';
 return {filter,after,href:monthlyOverviewHref(month,filter,'',after)};
}
export function newJournalIdeaHref(month:string,instrument='',overview=monthlyOverviewHref(month)){
 const p=new URLSearchParams({month,overview:monthlyOverviewReturn(overview,month)});
 if(instrument)p.set('instrument',instrument);
 return '/journal/new?'+p;
}
export function monthlyOverviewReturn(value:string|null,month:string){
 if(value?.startsWith('/journal?')&&!/[\\\u0000-\u001f]/.test(value))try{const u=new URL(value,'http://journal.invalid');
  if(u.origin==='http://journal.invalid'&&u.pathname==='/journal'&&!u.searchParams.has('instrument')&&validMonth(u.searchParams.get('month')??'')&&u.searchParams.get('month')===month)
   return overviewState(u.searchParams,month).href;
 }catch{/* Preserve the selected month on an invalid return path. */}
 return monthlyOverviewHref(month);
}
