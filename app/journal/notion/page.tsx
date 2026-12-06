import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import I18nText from '@/components/I18nText';
import {JournalIdeaEditor} from '@/components/journal/MonthlyJournal';
import {ClearNotionDrafts,NotionContext,NotionDraftList,NotionLevels,NotionSourceLink,NotionInstrumentChoice} from '@/components/journal/NotionReview';
import {notionTargetLabel} from '@/lib/journal/i18n';
import s from '@/components/journal/MonthlyJournal.module.css';
import {journalIdeaHref} from '@/lib/journal/idea-navigation';
import {journalInstrument} from '@/lib/journal/instruments';
import {journalMonth,possibleInstants,warsawInput} from '@/lib/journal/model';
import {readNotionDraftVersions,readNotionImport,readNotionImports,readNotionSource,readUnmatchedNotionSources,notionItemResult} from '@/lib/journal/notion-import.server';
import {notionEditorText,notionStatus} from '@/lib/journal/notion-import';
import {activeJournalIdeas} from '@/lib/journal/repository.server';
import {isOwner} from '@/lib/positions/owner.server';
export const dynamic='force-dynamic';
export const metadata={title:'Notion drafts',robots:{index:false,follow:false}};
const home='/journal/notion';
// Each list row names its idea and the pair's status from the card table instead of repeating the card title.
const listRow=(markdown:string|null|undefined,draft:{instrument:string;direction:'LONG'|'SHORT'|null;thought:string})=>{
 const status=notionStatus(markdown,draft.instrument);return {ideaName:notionEditorText(draft).name,status};
};
export default async function NotionDraftsPage({searchParams}:{searchParams:Promise<{page?:string;draft?:string;source?:string;cleared?:string}>}) {
 if(process.env.NOTION_JOURNAL_IMPORT_ENABLED!=='1')notFound();
 const {page,draft,source,cleared}=await searchParams,params=new URLSearchParams(),skipped=/^\d{1,4}$/.test(cleared??'')?Number(cleared):null;if(page)params.set('page',page);if(draft)params.set('draft',draft);if(source==='1')params.set('source','1');
 if(!await isOwner())redirect('/owner?'+new URLSearchParams({next:home+(params.size?'?'+params:'')}));
 if(!page){const [rows,unmatched]=await Promise.all([readNotionImports(),readUnmatchedNotionSources()]);return <section className={`page-shell ${s.journalShell}`}><div className={`${s.journal} ${s.editorial} ${s.createPage}`}>
  <Link className={s.backLink} href="/journal">← <I18nText>Trading journal</I18nText></Link><h1 className={s.instrumentTitle}><I18nText>Notion drafts</I18nText></h1>
  {(rows.length>0||unmatched.length>0)&&process.env.POSITIONS_WRITES_ENABLED!=='0'&&<ClearNotionDrafts draftIds={rows.map(r=>r.draft.id)} sourceIds={unmatched.map(n=>n.page_id)}/>}
  {skipped!==null&&<p role="status"><I18nText>{'Skipped: '}</I18nText><I18nText>{skipped+(skipped===1?' draft':' drafts')}</I18nText>. <I18nText>{'The original notes are kept.'}</I18nText></p>}
  {rows.length?<NotionDraftList rows={rows.slice(0,50).map(r=>({page:r.page_id,sourceTitle:r.source_title,capturedAt:r.captured_at.toISOString(),draft:r.draft,idea:r.idea,...listRow(r.markdown,r.draft)}))}/>:!unmatched.length&&skipped===null&&<p><I18nText>No selected notes have been received.</I18nText></p>}
  {unmatched.length>0&&<ul className={s.importList}>{unmatched.slice(0,50).map(n=><li key={n.page_id}><Link href={home+'?'+new URLSearchParams({page:n.page_id})}><strong><I18nText>Choose an instrument</I18nText></strong><span>{n.source_title}</span></Link></li>)}</ul>}
 </div></section>;}
 const [note,full,versions]=await Promise.all([readNotionImport(page),readNotionSource(page),readNotionDraftVersions(page)]);if(!note&&!full)notFound();
 if(!draft){
  const drafts=note?.drafts??[];
  if(!full&&drafts.length===1){
   const one=drafts[0],saved=await notionItemResult(one.id);
   redirect(saved?.id&&saved.month?journalIdeaHref(saved.instrument_slug,saved.month,saved.id,''):home+'?'+new URLSearchParams({page,draft:one.id}));
  }
  const rows=(await Promise.all(drafts.map(async d=>{
   const saved=await notionItemResult(d.id);
   if(saved&&!saved.id)return null;
   if(saved&&full)return null;
   return {page,sourceTitle:full?.source_title??note!.source_title,capturedAt:note!.draftSources[d.id].capturedAt,draft:d,...listRow(versions[d.id],d),
    idea:saved?.id&&saved.month?{id:saved.id,month:saved.month,instrument_slug:saved.instrument_slug}:null};
  }))).filter(row=>row!==null);
  return <section className={`page-shell ${s.journalShell}`}><div className={`${s.journal} ${s.editorial} ${s.createPage}`}>
   <Link className={s.backLink} href={home}>← <I18nText>Notion drafts</I18nText></Link><h1 className={s.instrumentTitle}>{full?.source_title??note!.source_title}</h1>
   {rows.length?<NotionDraftList rows={rows}/>:<p><I18nText>No pending instruments for this note.</I18nText></p>}
   {full&&<>{full.skipped_at?<p><I18nText>Draft skipped</I18nText></p>:<NotionInstrumentChoice page={page} existing={drafts.map(d=>d.instrument)}/>}<div className={s.importContext}><details open={!rows.length}><summary><I18nText>Full Notion note</I18nText></summary><pre>{full.markdown}</pre></details></div></>}
  </div></section>;
 }
 const item=note?.drafts.find(d=>d.id===draft);if(!item||!note)notFound();
 const idea=await notionItemResult(item.id);
 if(idea?.id&&idea.month&&source!=='1')redirect(journalIdeaHref(idea.instrument_slug,idea.month,idea.id,''));
 const editor=notionEditorText(item,notionStatus(versions[item.id],item.instrument)),at=item.at?warsawInput(item.at):'',month=journalMonth(item.at??note.captured_at.toISOString()),instants=at?possibleInstants(at):[];
 const fields={_recordId:item.id,title:(editor.title??item.title).slice(0,160),direction:item.direction??'',at,atOffset:instants.length===2?(Math.floor(Date.parse(instants[0])/60000)===Math.floor(Date.parse(item.at!)/60000)?'+02:00':'+01:00'):'',thought:editor.thought,instrumentId:item.instrument,sourceLanguage:editor.sourceLanguage,conditions:item.trigger?.evidence??''};
 const importSource={page,id:item.id,fields,title:note.source_title,...note.draftSources[item.id],draft:editor.notices.length?{...item,issues:[...item.issues,...editor.notices]}:item,fullNote:full?.markdown,active:idea?[]:await activeJournalIdeas(item.instrument)};
 return <section className={`page-shell ${s.journalShell}`}>{idea?<div className={`${s.journal} ${s.editorial} ${s.createPage}`}>
  <Link className={s.backLink} href={home}>← <I18nText>Notion drafts</I18nText></Link><header className={s.importSavedHeader}><h1 className={s.instrumentTitle}>{journalInstrument(item.instrument)?.label}</h1><p><I18nText>{idea.id?notionTargetLabel(!!idea.followup_id,idea.is_public===true):'Private Notion source'}</I18nText></p><NotionSourceLink page={page}/>{idea.id&&idea.month?<p><Link href={journalIdeaHref(idea.instrument_slug,idea.month,idea.id,'')}><I18nText>{idea.followup_id?'Saved update':'Saved idea'}</I18nText> ↗</Link></p>:<p><I18nText>Draft skipped</I18nText></p>}</header><NotionLevels draft={item}/><NotionContext source={importSource}/>
 </div>:<JournalIdeaEditor key={item.id} month={month} instrumentId={item.instrument} returnTo={home} writable={process.env.POSITIONS_WRITES_ENABLED!=='0'} source={importSource}/>}</section>;
}
