"use client";
import Link from 'next/link';
import I18nText from '@/components/I18nText';
import s from './MonthlyJournal.module.css';
import {useSearchParams} from 'next/navigation';
import OwnerAccess from '@/components/OwnerAccess';
import {ownerReturnTo} from '@/lib/positions/return-to';
export default function JournalAccess({owner,instrumentId,month}:{owner:boolean;instrumentId?:string;month:string}){
 const params=useSearchParams(),target=new URLSearchParams(params.toString());
 if(!target.has('month'))target.set('month',month);if(instrumentId&&!target.has('instrument'))target.set('instrument',instrumentId);
 const returnTo=ownerReturnTo('/journal?'+target);
 return <div className={s.accessLinks}>{owner&&<Link href={"/journal/archive?returnTo="+encodeURIComponent(returnTo)}><I18nText>Archive</I18nText></Link>}{owner?<Link href={'/owner?next='+encodeURIComponent(returnTo)}><I18nText>Owner access</I18nText></Link>:<OwnerAccess returnTo={returnTo}/>}</div>;
}
