'use client';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {LANGUAGE_COOKIE,language,translate,type Language} from '@/lib/i18n';
type Value={locale:Language;setLocale:(locale:Language)=>void;t:(text?:string)=>string|undefined;controlHost:HTMLElement|null;setControlHost:(host:HTMLElement|null)=>void};
const Context=createContext<Value>({locale:'en',setLocale:()=>{},t:(text)=>text,controlHost:null,setControlHost:()=>{}});
export const useLanguage=()=>useContext(Context);
export default function LanguageProvider({initial,children,restorePreference=false}:{initial:Language;children:ReactNode;restorePreference?:boolean}){
 const [locale,setLocale]=useState(initial);
 const [controlHost,setControlHost]=useState<HTMLElement|null>(null);
 useEffect(()=>{if(!restorePreference)return;const frame=requestAnimationFrame(()=>{try{setLocale(language(window.localStorage.getItem(LANGUAGE_COOKIE)));}catch{/* Optional local preference. */}});return()=>cancelAnimationFrame(frame);},[restorePreference]);
 useEffect(()=>{document.documentElement.lang=locale;},[locale]);
 useEffect(()=>{
  const changed=(event:StorageEvent)=>{if(event.key===LANGUAGE_COOKIE&&event.newValue)setLocale(language(event.newValue));};
  window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);
 },[]);
 function change(next:Language){
  const selected=language(next);
  try{document.cookie=`${LANGUAGE_COOKIE}=${selected}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol==='https:'?'; Secure':''}`;}catch{/* Session selection still works when cookies are blocked. */}
  try{window.localStorage.setItem(LANGUAGE_COOKIE,selected);}catch{/* Optional cross-tab preference storage. */}
  setLocale(selected);
 }
 return <Context.Provider value={{locale,setLocale:change,controlHost,setControlHost,t:(text)=>text===undefined?undefined:translate(text,locale)}}>{children}</Context.Provider>;
}
