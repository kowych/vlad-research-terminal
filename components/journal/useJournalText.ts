'use client';
import {useLanguage} from '@/components/LanguageProvider';
import {translate} from '@/lib/i18n';
export default function useJournalText(){const {locale}=useLanguage();return (value:string)=>translate(value,locale);}
