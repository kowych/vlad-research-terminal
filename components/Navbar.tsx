'use client';
import {usePathname} from 'next/navigation';
import {navigationSection} from '@/lib/navigation-section';
import {useEffect,useRef} from 'react';
import I18nText from './I18nText';
import Link from 'next/link';
import LiveClock from './LiveClock';
import ThemeToggle from './ThemeToggle';
import LanguageToggle from './LanguageToggle';
import {createPortal} from 'react-dom';
import {useLanguage} from './LanguageProvider';
const links=[{href:'/daily',label:'Daily'},{href:'/macro',label:'Macro'},{href:'/journal',label:'Trading Journal'},{href:'/about',label:'About'}];
// demoDaily: the public site's Daily runs on synthetic data, so its menu item says so.
export default function Navbar({demoDaily=false}:{demoDaily?:boolean}){
 const {controlHost,t}=useLanguage();
 const items=demoDaily?links.map(l=>l.href==='/daily'?{...l,label:'Daily · demo'}:l):links;
 const current=navigationSection(usePathname());
 const nav=useRef<HTMLElement>(null),menu=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{const node=nav.current;if(!node)return;const measure=()=>document.documentElement.style.setProperty('--site-header-height',node.getBoundingClientRect().height+'px');measure();const observer=new ResizeObserver(measure);observer.observe(node);return()=>observer.disconnect();},[]);
 return <nav ref={nav} aria-label={t("Main")} className="site-navbar sticky top-0 z-50 border-b border-zinc-800 bg-[#0a0a0a]/95 backdrop-blur-sm"><div className="site-navbar-inner mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 py-4 lg:px-8">
  <Link href="/" className="site-brand shrink-0 font-mono text-xs tracking-[0.16em] sm:text-sm"><I18nText>MUKLANOVICH / RESEARCH</I18nText></Link>
  <div className="site-nav-controls flex items-center gap-2 sm:gap-4"><div className="hidden gap-5 text-xs text-zinc-400 xl:flex lg:gap-7 lg:text-sm">{items.map(link=><Link key={link.href} href={link.href} aria-current={current===link.href?"page":undefined} className="transition-colors hover:text-zinc-100"><I18nText>{link.label}</I18nText></Link>)}</div>{controlHost?createPortal(<LanguageToggle/>,controlHost):<LanguageToggle/>}{controlHost&&<span className="language-placeholder" aria-hidden="true"/>}<ThemeToggle/><span className="site-clock"><LiveClock/></span></div>
  <details ref={menu} className="site-mobile-menu xl:hidden"><summary><I18nText>Menu</I18nText></summary><div>{items.map(link=><Link key={link.href} href={link.href} aria-current={current===link.href?"page":undefined} onClick={()=>{if(menu.current)menu.current.open=false;}}><I18nText>{link.label}</I18nText></Link>)}</div></details>
 </div></nav>;
}
