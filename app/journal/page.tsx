import OwnerMonthlyOverview from '@/components/journal/OwnerMonthlyOverview';
import s from '@/components/journal/MonthlyJournal.module.css';
import I18nText from '@/components/I18nText';
import Link from 'next/link';
import JournalAccess from '@/components/journal/JournalAccess';
import Journal from '@/components/journal/MonthlyJournal';
import OwnerJournal from '@/components/journal/OwnerJournal';
import JournalOverview from '@/components/journal/JournalOverview';
import {isOwner} from '@/lib/positions/owner.server';
import {readJournal,readJournalOverview} from '@/lib/journal/repository.server';
import {journalMonth,validMonth} from '@/lib/journal/model';
import {journalInstrument} from '@/lib/journal/instruments';
import {redirect} from 'next/navigation';
import {monthlyOverviewReturn,newJournalIdeaHref} from '@/lib/journal/overview-navigation';
export const dynamic='force-dynamic';
export const metadata={title:'Trading journal',description:'Ideas, entries and dated follow-ups.'};
export default async function JournalPage({searchParams}:{searchParams:Promise<{instrument?:string;month?:string;new?:string;overview?:string}>}){
 const p=await searchParams,owner=await isOwner(),month=p.month??journalMonth(new Date().toISOString()),writable=process.env.POSITIONS_WRITES_ENABLED!=='0';
 const instrument=p.instrument?journalInstrument(p.instrument):null;
 if(!validMonth(month)||(p.instrument&&!instrument))return <section className={`page-shell ${s.journalShell}`}><h1><I18nText>Choose a valid instrument and month.</I18nText></h1><Link href="/journal"><I18nText>Trading journal</I18nText></Link></section>;
 if(owner&&p.new==='1')redirect(newJournalIdeaHref(month,instrument?.id??'',monthlyOverviewReturn(p.overview??null,month)));
 if(!instrument&&owner)return <section className={`page-shell ${s.journalShell}`}><JournalAccess owner month={month}/>{process.env.NOTION_JOURNAL_IMPORT_ENABLED==='1'&&<Link href="/journal/notion"><I18nText>Notion drafts</I18nText></Link>}<OwnerMonthlyOverview key={month} month={month} writable={writable}/></section>;
 if(!instrument){const initial=owner?null:await readJournalOverview(month,false).catch(()=>null);if(!owner&&!initial)return <section className={`page-shell ${s.journalShell}`}><h1><I18nText>Journal storage unavailable</I18nText></h1></section>;return <section className={`page-shell ${s.journalShell}`}><JournalAccess owner={owner} month={month}/><JournalOverview key={month} month={month} initial={initial} owner={owner} writable={writable}/></section>;}
 if(owner)return <section className={`page-shell ${s.journalShell}`}><JournalAccess owner instrumentId={instrument.id} month={month}/><OwnerJournal key={instrument.id+month} instrumentId={instrument.id} month={month} writable={writable} startNew={p.new==='1'}/></section>;
 const initial=await readJournal(instrument.id,month,false).catch(()=>null);
 if(!initial)return <section className={`page-shell ${s.journalShell}`}><h1><I18nText>Journal storage unavailable</I18nText></h1><p><I18nText>Saved records are retained. Try again later.</I18nText></p></section>;
 return <section className={`page-shell ${s.journalShell}`}><JournalAccess owner={false} instrumentId={instrument.id} month={month}/><Journal key={instrument.id+(owner?'-owner':'-public')} initialMonth={month} instrumentId={instrument.id} initial={initial} owner={false}/></section>;
}
