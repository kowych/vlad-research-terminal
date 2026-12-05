import type {PublicSnapshot} from './snapshot';
import type {OwnerJournalPage,OwnerJournalIdea} from '../journal/contracts';
import {journalInstrument} from '../journal/instruments';
import {journalMonth,validMonth,type Idea} from '../journal/model';
import {journalBoardGroup} from '../journal/presentation';
import {ideaRecordedResult,sumRecordedR} from '../journal/results';
import {monthlyOverviewHref} from '../journal/overview-navigation';

export function publicJournalMonthHref(month:string,offset=0){return monthlyOverviewHref(month,'','',offset?String(offset):'');}
// Reads only the existing allowlisted static input. No owner API, DB or translator.
export function publicJournalPage(data:Pick<PublicSnapshot,'asOf'|'journal'>,month:string,after:string|null=null):OwnerJournalPage{
 const records=new Map<string,{idea:Idea;instrumentId:string;months:Set<string>}>();
 for(const [key,view] of Object.entries(data.journal.views)){
  const [instrumentId,m,...extra]=key.split('|');
  if(extra.length||!validMonth(m)||!journalInstrument(instrumentId))continue;
  for(const idea of view.ideas){
   if(idea.isPublic===false||!idea.months.includes(m))continue;
   const old=records.get(idea.id);
   if(old){if(old.instrumentId!==instrumentId)continue;old.months.add(m);if((idea.revision??1)>(old.idea.revision??1))old.idea=idea;}
   else records.set(idea.id,{idea,instrumentId,months:new Set([m])});
  }
 }
 const rows:OwnerJournalIdea[]=[],values:number[]=[];let missing=0;
 for(const {idea,instrumentId,months} of records.values()){
  // Contributions use public close events only, deduplicated across memberships.
  const entries=new Set(idea.entries.map(e=>e.id)),seen=new Set<string>();
  for(const f of idea.followUps){
   if(f.change.kind!=='close'||!f.entryId||!entries.has(f.entryId)||seen.has(f.id))continue;
   seen.add(f.id);if(journalMonth(f.at)!==month)continue;
   if(typeof f.change.resultPct==='number'&&Number.isFinite(f.change.resultPct))values.push(f.change.resultPct);else missing++;
  }
  if(!months.has(month))continue;
  const stamp=data.journal.savedAt?.[idea.id],savedAt=stamp&&Number.isFinite(Date.parse(stamp))?stamp:null;
  rows.push({id:idea.id,instrumentId,title:idea.title,excerpt:'',sourceLanguage:idea.sourceLanguage??'ru',revision:idea.revision,
   ...(idea.translation?{translation:{sourceRevision:idea.translation.sourceRevision,targetLanguage:idea.translation.targetLanguage,fields:{title:idea.translation.fields.title}}}:{}),
   direction:idea.direction,at:idea.at,savedAt,group:journalBoardGroup(idea),entryCount:idea.entries.length,updateCount:idea.followUps.length,resultR:ideaRecordedResult(idea)});
 }
 rows.sort((a,b)=>(b.savedAt??b.at).localeCompare(a.savedAt??a.at)||b.id.localeCompare(a.id));
 const requested=after&&/^[1-9]\d{0,7}$/.test(after)?Number(after):0,offset=requested%50===0&&requested<rows.length?requested:0;
 const groupTotals={observing:0,open:0,closed:0};for(const row of rows)groupTotals[row.group]++;
 return {month,filter:'',q:'',asOf:data.asOf,total:rows.length,groupTotals,instruments:[...new Set(rows.map(i=>i.instrumentId))].sort(),ideas:rows.slice(offset,offset+50),next:offset+50<rows.length?String(offset+50):null,monthResult:{known:values.length,missing,resultR:values.length?sumRecordedR(values):null}};
}

// Every public idea once (latest revision), with its instrument: the input of the public deal line.
export function publicJournalIdeas(journal:PublicSnapshot['journal']):{idea:Idea;instrumentId:string}[]{
 const rows=new Map<string,{idea:Idea;instrumentId:string}>();
 for(const [key,view] of Object.entries(journal.views)){
  const [instrumentId,m,...extra]=key.split('|');
  if(extra.length||!validMonth(m)||!journalInstrument(instrumentId))continue;
  for(const idea of view.ideas){
   if(idea.isPublic===false)continue;
   const old=rows.get(idea.id);
   if(old&&old.instrumentId!==instrumentId)continue;
   if(!old||(idea.revision??1)>(old.idea.revision??1))rows.set(idea.id,{idea,instrumentId});
  }
 }
 return [...rows.values()];
}
