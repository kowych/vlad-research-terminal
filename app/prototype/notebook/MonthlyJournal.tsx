 'use client';
import Journal from '@/components/journal/MonthlyJournal';
import {seedIdeas} from './journal-model';
export default function MonthlyJournal({initialMonth='2026-10'}:{initialMonth?:string}){return <Journal demo owner initialMonth={initialMonth} instrumentId="eur-usd" initial={{journal:null,ideas:seedIdeas(),versions:{}}}/>;}
