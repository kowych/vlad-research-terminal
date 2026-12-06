"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import { useEffect, useSyncExternalStore } from "react";
import { THEME_KEY as key } from "@/lib/theme";
type Theme = "light" | "dark";
let memoryTheme:Theme|null=null;
function readTheme():Theme {
 if(memoryTheme)return memoryTheme;
 try {const saved=window.localStorage.getItem(key);if(saved==='dark'||saved==='light')return saved;}catch{}
 return window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';
}
function subscribe(onChange:()=>void) {
 const storageChanged=()=>{memoryTheme=null;onChange();};
 window.addEventListener('storage',storageChanged);
 window.addEventListener('research-theme',onChange);
 const media=window.matchMedia('(prefers-color-scheme: light)');media.addEventListener('change',onChange);
 return ()=>{window.removeEventListener('storage',storageChanged);window.removeEventListener('research-theme',onChange);media.removeEventListener('change',onChange);};
}
const serverTheme=():Theme=>'dark';
export default function ThemeToggle() {
 const {t}=useLanguage();
 const theme=useSyncExternalStore(subscribe,readTheme,serverTheme);
 useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;},[theme]);
 function toggleTheme(){
  const next=theme==='dark'?'light':'dark';memoryTheme=next;
  try{window.localStorage.setItem(key,next);}catch{document.documentElement.dataset.theme=next;document.documentElement.style.colorScheme=next;}
  window.dispatchEvent(new Event('research-theme'));
 }
 return <button type="button" onClick={toggleTheme} className="theme-toggle" aria-label={t("Toggle colour theme")}><span aria-hidden="true"><I18nText>{theme==='dark'?'☀':'◐'}</I18nText></span><span className="hidden sm:inline"><I18nText>{"THEME"}</I18nText></span></button>;
}
