import {redirect} from 'next/navigation';
import Link from 'next/link';
import I18nText from '@/components/I18nText';
import {JournalIdeaEditor} from '@/components/journal/MonthlyJournal';
import {isOwner} from '@/lib/positions/owner.server';
import {journalMonth,validMonth} from '@/lib/journal/model';
import {journalInstrument} from '@/lib/journal/instruments';
import {monthlyOverviewReturn,newJournalIdeaHref} from '@/lib/journal/overview-navigation';
import s from '@/components/journal/MonthlyJournal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'New idea',robots:{index:false,follow:false}};
export default async function NewJournalIdea({searchParams}:{searchParams:Promise<{month?:string;instrument?:string;overview?:string}>}){
 const p=await searchParams,month=p.month??journalMonth(new Date().toISOString()),instrument=p.instrument?journalInstrument(p.instrument):null;
 if(!validMonth(month)||(p.instrument&&!instrument))return <section className={'page-shell '+s.journalShell}><h1><I18nText>Choose a valid instrument and month.</I18nText></h1><Link href="/journal"><I18nText>Trading journal</I18nText></Link></section>;
 const back=monthlyOverviewReturn(p.overview??null,month);
 if(!await isOwner())redirect('/owner?'+new URLSearchParams({next:newJournalIdeaHref(month,instrument?.id??'',back)}));
 return <section className={'page-shell '+s.journalShell}><JournalIdeaEditor month={month} instrumentId={instrument?.id??''} returnTo={back} writable={process.env.POSITIONS_WRITES_ENABLED!=='0'}/></section>;
}
