import Link from "next/link";
import type { CoverageDashboardResponse, CoverageState } from "@/lib/coverage";

const states: CoverageState[] = ["LIVE", "PARTIAL", "DELAYED", "MISSING"];

export default function CoverageSummary({ dashboard }: { dashboard: CoverageDashboardResponse }) {
  const metrics = dashboard.countries.flatMap((country) => country.metrics);
  const counts = Object.fromEntries(states.map((state) => [state, metrics.filter((metric) => metric.status === state).length])) as Record<CoverageState, number>;
  const fullyCovered = dashboard.countries.filter((country) => country.status === "LIVE").length;

  return <section className="coverage-summary" aria-labelledby="coverage-summary-heading">
    <div className="section-label">
      <span>DATA QUALITY</span>
      <h2 id="coverage-summary-heading">COVERAGE STATUS</h2>
      <Link href="/macro/coverage">OPEN COVERAGE TOOL →</Link>
    </div>
    <div className="coverage-summary-grid">
      <div><strong>{counts.LIVE}</strong><span>OF {metrics.length} METRICS LIVE</span></div>
      <div><strong>{fullyCovered}</strong><span>OF {dashboard.countries.length} DESKS COMPLETE</span></div>
      <div><strong>{counts.PARTIAL + counts.DELAYED}</strong><span>METRICS NEED REVIEW</span></div>
      <div><strong>{counts.MISSING}</strong><span>CONNECTORS MISSING</span></div>
    </div>
    <p>Country labels and globe states use these same source, cadence and freshness rules. Full provenance and news-source health live in the coverage tool.</p>
  </section>;
}
