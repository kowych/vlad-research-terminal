import {readNewsContext} from '@/lib/news/context.server';
import {newsCoverage} from '@/lib/news/context';
import {decisionNews} from '@/lib/news/decision';
import CurrencyRankings from '@/components/CurrencyRankings';
import {readMonetaryBoard} from '@/lib/research/monetary-support.server';
import PageHeader from "@/components/PageHeader";
import GlobalMacroCalendar from "@/components/GlobalMacroCalendar";
import MacroGlobe from "@/components/MacroGlobe";
import GlobalRiskTape from "@/components/GlobalRiskTape";
import { getCoverageDashboard } from "@/lib/coverage.server";

export const metadata = { title: "Macro" };
export const dynamic = "force-dynamic";

export default async function MacroPage() {
  const [coverage,news,rankings] = await Promise.all([getCoverageDashboard(),readNewsContext(),readMonetaryBoard()]);
  const generatedAt=new Date().toISOString();
  const tape={generatedAt,events:(news?.payload.events??[]).map(event=>({...event,decision:decisionNews(event)})),newsVersionId:news?.id??null,newsCoverage:newsCoverage(news,generatedAt)};

  return <section className="page-shell macro-page">
    <PageHeader
      number="04"
      title="Macro"
    />
    <MacroGlobe coverage={coverage.countries.map(({ iso2, status, liveMetricCount }) => ({ iso2, status, liveMetricCount }))} />
    <GlobalRiskTape initial={tape} />
    <GlobalMacroCalendar />
    <CurrencyRankings board={rankings} />
  </section>;
}
