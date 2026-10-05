import Link from "next/link";
import { notFound } from "next/navigation";
import CountryMacroDesk from "@/components/CountryMacroDesk";
import PageHeader from "@/components/PageHeader";
import EmptyArchive from "@/components/EmptyArchive";
import { countries } from "@/data/countries";
import { getCoverageDashboard } from "@/lib/coverage.server";
import type { CountryCoverage, CoverageState } from "@/lib/coverage";

export const dynamic = "force-dynamic";

function statusLabel(status: CoverageState) {
  if (status === "LIVE") return "LIVE DATA";
  if (status === "DELAYED") return "DELAYED DATA";
  if (status === "PARTIAL") return "PARTIAL DATA";
  return "COVERAGE GAP";
}

function deskDescription(status: CoverageState) {
  if (status === "LIVE") return undefined;
  if (status === "PARTIAL" || status === "DELAYED") {
    return "Available observations are shown with their original period and vintage. This desk is not yet a complete current macro assessment.";
  }
  return "A country profile exists, but it will not be presented as current until every displayed series passes source and freshness validation.";
}

function coverageNote(coverage: CountryCoverage) {
  const gaps = coverage.metrics.filter((metric) => metric.status !== "LIVE").map((metric) => metric.label);
  return `${coverage.liveMetricCount}/6 metrics meet the live source, cadence and freshness rules. ${gaps.join(" · ")} ${gaps.length === 1 ? "requires" : "require"} attention.`;
}

export function generateStaticParams() {
  return countries.map((country) => ({ country: country.iso2.toLowerCase() }));
}

export default async function CountryMacroPage({ params }: { params: Promise<{ country: string }> }) {
  const { country: slug } = await params;
  const country = countries.find((item) => item.iso2.toLowerCase() === slug.toLowerCase());

  if (!country) notFound();

  const dashboard = await getCoverageDashboard();
  const coverage = dashboard.countries.find((item) => item.iso2 === country.iso2);
  const status = coverage?.status ?? "MISSING";

  return (
    <section className="page-shell">
      <Link href="/macro" className="back-link">← MACRO COUNTRY REGISTRY</Link>
      <PageHeader
        number={country.iso2}
        eyebrow={`${country.name.toUpperCase()} · ${statusLabel(status)}`}
        title={country.name}
        description={deskDescription(status)}
      />
      <section className="country-facts">
        <div className="country-fact-compact"><p>CAPITAL</p><strong>{country.capital}</strong></div>
        <div className="country-fact-compact"><p>CURRENCY</p><strong>{country.currency}</strong></div>
        <div><p>CENTRAL BANK</p><a href={country.centralBankUrl} target="_blank" rel="noreferrer">{country.centralBank} ↗</a></div>
        <div><p>ECONOMIC DRIVERS</p><strong>{country.economicDrivers.join(" · ")}</strong></div>
      </section>
      <div className="mt-10">
        {status === "MISSING" ? (
          <EmptyArchive
            label="LIVE DATA NOT PUBLISHED"
            detail="The UI and data model are ready. The next step is an official-source connector and a freshness check for every series."
          />
        ) : (
          <>
            {coverage && status !== "LIVE" && <section className="data-notice"><p>{status} COVERAGE</p><span>{coverageNote(coverage)} <Link href="/macro/coverage">Open coverage detail →</Link></span></section>}
            <CountryMacroDesk key={country.iso2} country={country.iso2} />
          </>
        )}
      </div>
    </section>
  );
}
