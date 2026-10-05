"use client";
import { useEffect, useSyncExternalStore } from "react";
type Theme = "light" | "dark";
const key = "muklanovich-theme";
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
 const theme=useSyncExternalStore(subscribe,readTheme,serverTheme);
 useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;},[theme]);
 function toggleTheme(){
  const next=theme==='dark'?'light':'dark';memoryTheme=next;
  try{window.localStorage.setItem(key,next);}catch{document.documentElement.dataset.theme=next;document.documentElement.style.colorScheme=next;}
  window.dispatchEvent(new Event('research-theme'));
 }
 return <button type="button" onClick={toggleTheme} className="theme-toggle" aria-label="Toggle colour theme"><span aria-hidden="true">{theme==='dark'?'☀':'◐'}</span><span className="hidden sm:inline">THEME</span></button>;
}
