"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";


import { useEffect, useMemo, useState } from "react";
import type { NewsCoverageResponse, NewsCoverageState, NewsCoverageSourceStatus } from "@/data/newsCoverage";

const REFRESH_MS = 5 * 60_000;
const states: NewsCoverageState[] = ["LIVE", "PARTIAL", "GAP"];

function sourceDetail(source: NewsCoverageSourceStatus) {
  if (source.status !== "CURRENT") return source.status;
  if (source.recordsWritten === undefined) return "CURRENT";
  return `CURRENT · ${source.recordsWritten} NEW`;
}

export default function NewsCoverageMatrix({ coverage: initialCoverage }: { coverage: NewsCoverageResponse }) {
 const {t}=useLanguage();
  const [coverage, setCoverage] = useState(initialCoverage);
  const [filter, setFilter] = useState<"ALL" | NewsCoverageState>("ALL");

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/news-coverage");
        if (!response.ok || !active) return;
        setCoverage(await response.json() as NewsCoverageResponse);
      } catch {
        // Keep the last verified server snapshot when a background refresh fails.
      }
    };
    const interval = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const counts = useMemo(() => Object.fromEntries(states.map((state) => [state, coverage.domains.filter((domain) => domain.status === state).length])) as Record<NewsCoverageState, number>, [coverage.domains]);
  const domains = useMemo(() => coverage.domains.filter((domain) => filter === "ALL" || domain.status === filter), [coverage.domains, filter]);

  return <section className="news-coverage" aria-labelledby="news-coverage-heading">
    <div className="section-label"><span><I18nText>{"02 · NEWS DATA QUALITY"}</I18nText></span><h2 id="news-coverage-heading"><I18nText>{"NEWS COVERAGE MATRIX"}</I18nText></h2><span><I18nText>{counts.LIVE}</I18nText><I18nText>{"/"}</I18nText><I18nText>{coverage.domains.length}</I18nText><I18nText>{" LIVE"}</I18nText></span></div>
    <p className="news-coverage-intro"><I18nText>{"Coverage is measured from successful source checks, not from a source list. Discovery is never sufficient evidence for a published claim; it only accelerates the route to corroboration."}</I18nText></p>
    <div className="evidence-filters" aria-label={t("Filter news coverage status")}>
      <button type="button" className={filter === "ALL" ? "is-active" : ""} onClick={() => setFilter("ALL")}><I18nText>{"ALL"}</I18nText></button>
      {states.map((state) => <button type="button" className={filter === state ? "is-active" : ""} onClick={() => setFilter(state)} key={state}><I18nText>{state}</I18nText><I18nText>{" · "}</I18nText><I18nText>{counts[state]}</I18nText></button>)}
    </div>
    <div className="news-coverage-list">
      {domains.map((domain) => <details className="news-coverage-domain" key={domain.slug} open={domain.status !== "LIVE"}>
        <summary><span><I18nText>{domain.label}</I18nText></span><i className={`news-coverage-status news-coverage-${domain.status.toLowerCase()}`}><I18nText>{domain.status}</I18nText></i></summary>
        <div className="news-coverage-detail">
          <div><p className="news-coverage-description"><I18nText>{domain.description}</I18nText></p><p className="news-coverage-reason"><I18nText>{domain.reason}</I18nText></p></div>
          <div className="news-coverage-sources">{domain.sources.length ? domain.sources.map((source) => <div key={source.slug} className={`news-coverage-source source-${source.status.toLowerCase()}`}><span><I18nText>{source.label}</I18nText><I18nText>{" · "}</I18nText><I18nText>{source.role}</I18nText></span><span><I18nText>{sourceDetail(source)}</I18nText></span></div>) : <p className="news-coverage-reason"><I18nText>{domain.missingLayer}</I18nText></p>}</div>
        </div>
      </details>)}
      {!domains.length && <p className="evidence-empty"><I18nText>{"NO COVERAGE DOMAIN MATCHES THIS FILTER."}</I18nText></p>}
    </div>
  </section>;
}
