
import I18nText from "@/components/I18nText";
import Link from "next/link";
import CoverageDashboard from "@/components/CoverageDashboard";
import NewsCoverageMatrix from "@/components/NewsCoverageMatrix";
import PageHeader from "@/components/PageHeader";
import { getCoverageDashboard } from "@/lib/coverage.server";
import { getNewsCoverage } from "@/lib/newsCoverage.server";

export const metadata = { title: "Coverage · Macro" };
export const dynamic = "force-dynamic";

export default async function MacroCoveragePage() {
  const [coverage, newsCoverage] = await Promise.all([getCoverageDashboard(), getNewsCoverage()]);

  return <section className="page-shell coverage-page">
    <Link href="/macro" className="back-link"><I18nText>{"← MACRO"}</I18nText></Link>
    <PageHeader
      number="04 / DATA"
      eyebrow="SOURCE · CADENCE · FRESHNESS"
      title="Coverage"
      description="One operational view of what is current, what is only a structural baseline and which source layers still need work."
    />
    <CoverageDashboard dashboard={coverage} />
    <NewsCoverageMatrix coverage={newsCoverage} />
  </section>;
}
