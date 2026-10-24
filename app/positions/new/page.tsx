import {redirect} from 'next/navigation';
import {journalInstrument} from '@/lib/journal/instruments';
export default async function NewPosition({searchParams}:{searchParams:Promise<{instrument?:string}>}){const p=await searchParams;const i=journalInstrument(p.instrument??'eur-usd');redirect('/journal'+(i?'?instrument='+encodeURIComponent(i.id):''));}
