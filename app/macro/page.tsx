import PageHeader from "@/components/PageHeader";
import CoverageSummary from "@/components/CoverageSummary";
import GlobalMacroCalendar from "@/components/GlobalMacroCalendar";
import MacroGlobe from "@/components/MacroGlobe";
import GlobalRiskTape from "@/components/GlobalRiskTape";
import { getCoverageDashboard } from "@/lib/coverage.server";

export const metadata = { title: "Macro" };
export const dynamic = "force-dynamic";

export default async function MacroPage() {
  const coverage = await getCoverageDashboard();

  return <section className="page-shell">
    <PageHeader
      number="04"
      eyebrow="MACRO COUNTRY REGISTRY"
      title="Macro"
      description="The initial coverage universe is a deliberately small set of economies that matter to the active macro framework."
    />
    <MacroGlobe coverage={coverage.countries.map(({ iso2, status, liveMetricCount }) => ({ iso2, status, liveMetricCount }))} />
    <GlobalRiskTape />
    <GlobalMacroCalendar />
    <CoverageSummary dashboard={coverage} />
  </section>;
}
