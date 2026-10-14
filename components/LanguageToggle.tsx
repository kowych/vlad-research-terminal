'use client';
import {useLanguage} from './LanguageProvider';
export default function LanguageToggle(){
 const {locale,setLocale,t}=useLanguage();
 return <div className="language-toggle" role="group" aria-label={t('Language')}>
  <button type="button" lang="en" aria-label="English" aria-pressed={locale==='en'} onClick={()=>setLocale('en')}>ENG</button>
  <button type="button" lang="ru" aria-label="Русский" aria-pressed={locale==='ru'} onClick={()=>setLocale('ru')}>RU</button>
 </div>;
}
