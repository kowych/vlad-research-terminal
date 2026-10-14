
import I18nText from "@/components/I18nText";
import Link from "next/link";
import type { CoverageDashboardResponse, CoverageState } from "@/lib/coverage";

const states: CoverageState[] = ["LIVE", "PARTIAL", "DELAYED", "MISSING"];

export default function CoverageSummary({ dashboard }: { dashboard: CoverageDashboardResponse }) {
  const metrics = dashboard.countries.flatMap((country) => country.metrics);
  const counts = Object.fromEntries(states.map((state) => [state, metrics.filter((metric) => metric.status === state).length])) as Record<CoverageState, number>;
  const fullyCovered = dashboard.countries.filter((country) => country.status === "LIVE").length;

  return <section className="coverage-summary" aria-labelledby="coverage-summary-heading">
    <div className="section-label">
      <span><I18nText>{"DATA QUALITY"}</I18nText></span>
      <h2 id="coverage-summary-heading"><I18nText>{"COVERAGE STATUS"}</I18nText></h2>
      <Link href="/macro/coverage"><I18nText>{"OPEN COVERAGE TOOL →"}</I18nText></Link>
    </div>
    <div className="coverage-summary-grid">
      <div><strong><I18nText>{counts.LIVE}</I18nText></strong><span><I18nText>{"OF "}</I18nText><I18nText>{metrics.length}</I18nText><I18nText>{" METRICS LIVE"}</I18nText></span></div>
      <div><strong><I18nText>{fullyCovered}</I18nText></strong><span><I18nText>{"OF "}</I18nText><I18nText>{dashboard.countries.length}</I18nText><I18nText>{" DESKS COMPLETE"}</I18nText></span></div>
      <div><strong><I18nText>{counts.PARTIAL + counts.DELAYED}</I18nText></strong><span><I18nText>{"METRICS NEED REVIEW"}</I18nText></span></div>
      <div><strong><I18nText>{counts.MISSING}</I18nText></strong><span><I18nText>{"CONNECTORS MISSING"}</I18nText></span></div>
    </div>
    <p><I18nText>{"Country labels and globe states use these same source, cadence and freshness rules. Full provenance and news-source health live in the coverage tool."}</I18nText></p>
  </section>;
}
