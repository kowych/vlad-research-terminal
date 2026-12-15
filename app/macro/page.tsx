import {Suspense} from 'react';
import I18nText from '@/components/I18nText';
import MacroSection from '@/components/MacroSection';
import {readNewsContext} from '@/lib/news/context.server';
import {newsCoverage} from '@/lib/news/context';
import {riskTapeEvent} from '@/lib/news/decision';
import CurrencyRankings from '@/components/CurrencyRankings';
import {readMonetaryBoard} from '@/lib/research/monetary-support.server';
import PageHeader from "@/components/PageHeader";
import GlobalMacroCalendar from "@/components/GlobalMacroCalendar";
import MacroGlobe from "@/components/MacroGlobe";
import GlobalRiskTape from "@/components/GlobalRiskTape";
import {isOwner} from '@/lib/positions/owner.server';

export const metadata = { title: "Macro" };
export const dynamic = "force-dynamic";

function PanelLoading(){return <p className="evidence-empty" role="status"><I18nText>LOADING</I18nText></p>;}
async function MacroRankings(){
 let board;try{board=await readMonetaryBoard();}catch{return <p className="evidence-empty" role="status"><I18nText>UNAVAILABLE</I18nText></p>;}
 return <CurrencyRankings board={board} embedded/>;
}
async function MacroNews(){
 const owner=await isOwner();
 let news;try{news=await readNewsContext();}catch{return <GlobalRiskTape embedded owner={owner}/>;}
 const generatedAt=new Date().toISOString();
 const tape={generatedAt,events:(news?.payload.events??[]).map(riskTapeEvent),newsVersionId:news?.id??null,newsCoverage:newsCoverage(news,generatedAt)};
 return <GlobalRiskTape initial={tape} embedded owner={owner}/>;
}
export default function MacroPage() {
  return <section className="page-shell macro-page">
    <PageHeader title="Macro"/>
    <MacroSection id="macro-globe" title="MACRO GLOBE" initiallyOpen><MacroGlobe embedded/></MacroSection>
    <MacroSection id="economic-calendar" title="ECONOMIC CALENDAR"><Suspense fallback={<PanelLoading/>}><GlobalMacroCalendar embedded/></Suspense></MacroSection>
    <MacroSection id="currency-rankings" title="CURRENCY RANKINGS"><Suspense fallback={<PanelLoading/>}><MacroRankings/></Suspense></MacroSection>
    <MacroSection id="world-news" title="WORLD NEWS"><Suspense fallback={<PanelLoading/>}><MacroNews/></Suspense></MacroSection>
  </section>;
}
