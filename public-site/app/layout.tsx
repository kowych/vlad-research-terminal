import {Geist,Geist_Mono} from 'next/font/google';
import Navbar from '@/components/Navbar';import Footer from '@/components/Footer';import LanguageProvider from '@/components/LanguageProvider';
import './public.css';
import {snapshot} from '../server';
const sans=Geist({variable:'--font-geist-sans',subsets:['latin']});
const mono=Geist_Mono({variable:'--font-geist-mono',subsets:['latin']});
export const metadata={title:{default:'Muklanovich Research',template:'%s — Muklanovich Research'},description:'A public portfolio snapshot of my financial research workspace.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en" className={`${sans.variable} ${mono.variable}`}><body><LanguageProvider initial="en" restorePreference><Navbar/><main>{children}</main><Footer showResearch={snapshot().research.length>0}/></LanguageProvider></body></html>;}
