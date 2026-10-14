"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";
import {frequencyLabel} from '@/lib/i18n';


import { useMemo, useState } from "react";
import type { CoverageDashboardResponse, CoverageState, MetricCoverage } from "@/lib/coverage";

const states: CoverageState[] = ["LIVE", "PARTIAL", "DELAYED", "MISSING"];

function formatDate(value?: string) {
  if (!value) return "—";
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase();
}

function CoverageMetric({ metric }: { metric: MetricCoverage }) {
 const {locale}=useLanguage();
  return <article className="coverage-metric">
    <div className="coverage-metric-heading"><p><I18nText>{metric.label}</I18nText></p><span className={`coverage-status coverage-${metric.status.toLowerCase()}`}><I18nText>{metric.status}</I18nText></span></div>
    <p className="coverage-reason"><I18nText>{metric.reason}</I18nText></p>
    {metric.sourceName && <p className="coverage-provenance"><I18nText>{metric.sourceName}</I18nText><I18nText>{" · "}</I18nText><I18nText>{frequencyLabel(metric.frequency,locale)}</I18nText><I18nText>{" · PERIOD "}</I18nText><I18nText>{formatDate(metric.periodStart)}</I18nText><I18nText>{" · VINTAGE "}</I18nText><I18nText>{formatDate(metric.asOfDate)}</I18nText></p>}
  </article>;
}

export default function CoverageDashboard({ dashboard }: { dashboard: CoverageDashboardResponse }) {
 const {t}=useLanguage();
  const [stateFilter, setStateFilter] = useState<"ALL" | CoverageState>("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");

  const visibleCountries = useMemo(() => dashboard.countries.filter((country) =>
    (countryFilter === "ALL" || country.iso2 === countryFilter)
      && (stateFilter === "ALL" || country.metrics.some((metric) => metric.status === stateFilter)),
  ), [countryFilter, dashboard.countries, stateFilter]);
  const counts = useMemo(() => Object.fromEntries(states.map((state) => [state, dashboard.countries.flatMap((country) => country.metrics).filter((metric) => metric.status === state).length])) as Record<CoverageState, number>, [dashboard.countries]);

  return <section className="coverage-dashboard" aria-labelledby="coverage-heading">
    <div className="section-label"><span><I18nText>{"01 · MACRO DATA QUALITY"}</I18nText></span><h2 id="coverage-heading"><I18nText>{"SIX-METRIC COVERAGE"}</I18nText></h2><span><I18nText>{counts.LIVE}</I18nText><I18nText>{"/"}</I18nText><I18nText>{dashboard.countries.length * 6}</I18nText><I18nText>{" LIVE"}</I18nText></span></div>
    <p className="coverage-intro"><I18nText>{"LIVE means an approved source, a suitable reporting cadence and a current reference period. The dashboard exposes every lower-quality fallback instead of presenting it as current data."}</I18nText></p>
    <>
      <div className="coverage-controls">
        <div className="evidence-filters" aria-label={t("Filter coverage status")}>
          <button type="button" className={stateFilter === "ALL" ? "is-active" : ""} onClick={() => setStateFilter("ALL")}><I18nText>{"ALL"}</I18nText></button>
          {states.map((state) => <button type="button" className={stateFilter === state ? "is-active" : ""} onClick={() => setStateFilter(state)} key={state}><I18nText>{state}</I18nText><I18nText>{" · "}</I18nText><I18nText>{counts[state]}</I18nText></button>)}
        </div>
        <label className="calendar-country-filter"><I18nText>{"COUNTRY"}</I18nText><select value={countryFilter} onChange={(event) => setCountryFilter(event.target.value)}>
            <option value="ALL"><I18nText>{"ALL COUNTRIES"}</I18nText></option>
            {dashboard.countries.map((country) => <option value={country.iso2} key={country.iso2}><I18nText>{country.name.toUpperCase()}</I18nText></option>)}
          </select>
        </label>
      </div>
      <div className="coverage-country-list">
        {visibleCountries.map((country) => {
          const metrics = stateFilter === "ALL" ? country.metrics : country.metrics.filter((metric) => metric.status === stateFilter);
          return <details className="coverage-country" key={country.iso2} open={country.status === "LIVE" || country.iso2 === countryFilter}>
            <summary><span><I18nText>{country.name.toUpperCase()}</I18nText></span><span><I18nText>{country.liveMetricCount}</I18nText><I18nText>{"/6 LIVE · "}</I18nText><i className={`coverage-status coverage-${country.status.toLowerCase()}`}><I18nText>{country.status}</I18nText></i></span></summary>
            <div className="coverage-metric-list">{metrics.map((metric) => <CoverageMetric metric={metric} key={metric.key} />)}</div>
          </details>;
        })}
      </div>
      {!visibleCountries.length && <p className="evidence-empty"><I18nText>{"NO COUNTRY MATCHES THIS FILTER."}</I18nText></p>}
    </>
  </section>;
}
