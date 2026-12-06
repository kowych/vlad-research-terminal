import {Geist,Geist_Mono} from 'next/font/google';
import Navbar from '@/components/Navbar';import SkipLink from '@/components/SkipLink';import Footer from '@/components/Footer';import LanguageProvider from '@/components/LanguageProvider';
import './public.css';
import {snapshot} from '../server';
import {themeScript} from '@/lib/theme';
const sans=Geist({variable:'--font-geist-sans',subsets:['latin']});
const mono=Geist_Mono({variable:'--font-geist-mono',subsets:['latin']});
const description='A personal project by Uladzislau Muklanovich: market data saved with source dates, an AI review checked against simple rules, and a journal of trading ideas.';
export const metadata={metadataBase:new URL('https://muklanovich-research.pages.dev'),title:{default:'Muklanovich Research',template:'%s — Muklanovich Research'},description,openGraph:{type:'website',siteName:'Muklanovich Research',title:'Muklanovich Research — from scattered market data to a reviewed decision',description,images:[{url:'/og.png',width:1200,height:630,alt:'Muklanovich Research: from scattered market data to a reviewed decision'}]},twitter:{card:'summary_large_image',images:['/og.png']}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:themeScript}}/></head><body><LanguageProvider initial="en" restorePreference><SkipLink/><Navbar demoDaily/><main id="main">{children}</main><Footer showResearch={snapshot().research.length>0} demoDaily/></LanguageProvider></body></html>;}
