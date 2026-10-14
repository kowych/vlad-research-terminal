"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";
import type {Language} from '@/lib/i18n';

import { useEffect, useMemo, useState } from "react";
import type { MacroDesk, MacroPoint, MacroSeries } from "@/lib/macro";
import { topMetrics, type MetricDefinition } from "@/data/metrics";

function formatValue(value: number, unit: string,locale:Language) {
  const format=(digits:number)=>value.toLocaleString(locale==='ru'?'ru-RU':'en-GB',{minimumFractionDigits:digits,maximumFractionDigits:digits,useGrouping:unit==='bn USD'});
  if (unit === "percent" || unit === "percent per annum") return `${format(2)}%`;
  if (unit === "index") return format(1);
  if (unit === "USD per local currency") return `$${format(value < 0.01 ? 6 : 4)}`;
  if (unit === "local currency per USD") return format(value >= 100 ? 2 : 4);
  if (unit === "bn USD") return `$${format(0)}${locale==='ru'?' млрд':'bn'}`;
  if (unit.includes("billions")) return `${value.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${unit.replace("billions of ", "bn ")}`;
  return value.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

function formatDate(value: string) { return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase(); }

function Sparkline({ points }: { points: MacroPoint[] }) {
 const {t}=useLanguage();
  if (points.length < 2) return null;
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const range = high - low || 1;
  const firstDate = Date.parse(`${points[0].date}T00:00:00Z`);
  const lastDate = Date.parse(`${points.at(-1)?.date}T00:00:00Z`);
  const dateRange = lastDate - firstDate || 1;
  const xFor = (value: string) => ((Date.parse(`${value}T00:00:00Z`) - firstDate) / dateRange) * 100;
  const path = points.map((point, index) => `${index === 0 || point.segment!==points[index-1].segment ? "M" : "L"}${xFor(point.date)} ${30 - ((point.value - low) / range) * 26}`).join(" ");
  const startYear = new Date(firstDate).getUTCFullYear();
  const endYear = new Date(lastDate).getUTCFullYear();
  const yearStep = endYear - startYear >= 10 ? 5 : 1;
  const firstTick = Math.ceil(startYear / yearStep) * yearStep;
  const ticks = Array.from({ length: Math.max(0, Math.floor(endYear / yearStep) - Math.ceil(startYear / yearStep) + 1) }, (_, index) => firstTick + index * yearStep)
    .filter((year) => {
      const tickAt = Date.UTC(year, 0, 1);
      return tickAt >= firstDate && tickAt <= lastDate;
    });
  const axisTicks=dateRange<370*86400000
    ? [0,.5,1].map(fraction=>({at:firstDate+dateRange*fraction,label:new Date(firstDate+dateRange*fraction).toLocaleDateString('en-GB',{month:'short',day:'2-digit',...(startYear!==endYear?{year:'2-digit' as const}:{}),timeZone:'UTC'})}))
    : ticks.map(year=>({at:Date.UTC(year,0,1),label:String(year)}));
  return <div className="macro-chart-wrap" role="img" aria-label={t(`Historical trend from ${startYear} to ${endYear}`)}>
    <svg viewBox="0 0 100 36" preserveAspectRatio="none" className="macro-chart" aria-hidden="true">
      <path className="macro-chart-axis" d="M0 32H100" />
      <path className="macro-chart-line" d={path} />
      {axisTicks.map((tick) => {
        const x = ((tick.at - firstDate) / dateRange) * 100;
        return <path key={tick.at} className="macro-chart-tick" d={`M${x} 32V35`} />;
      })}
    </svg>
    <div className="macro-axis-labels" aria-hidden="true">{axisTicks.map((tick, index) => {
      const x = ((tick.at - firstDate) / dateRange) * 100;
      const edgeClass = index === 0 ? "macro-axis-label is-first" : index === axisTicks.length - 1 ? "macro-axis-label is-last" : "macro-axis-label";
      return <span key={tick.at} className={edgeClass} style={{ left: `${x}%` }}><I18nText>{tick.label}</I18nText></span>;
    })}</div>
  </div>;
}

function metricLabel(definition: MetricDefinition, country: string) {
  if (definition.key === "fx-usd" && country === "US") return "USD INDEX · BROAD";
  if (definition.key === "fx-usd" && country === "CA") return "USD / CAD";
  if (definition.key === "fx-usd" && country === "PL") return "USD / PLN";
  if (definition.key === "fx-usd" && country === "CH") return "USD / CHF";
  if (definition.key === "fx-usd" && country === "JP") return "USD / JPY";
  return definition.label;
}

function SeriesCard({ definition, series, country }: { definition: MetricDefinition; series?: MacroSeries; country: string }) {
 const {t,locale}=useLanguage();
  const label = series?.fxQuote?.label ?? metricLabel(definition, country);
  const usesUsdBaseFxQuote = !series?.fxQuote && definition.key === "fx-usd" && ["CA", "PL", "CH", "JP"].includes(country);
  const [range, setRange] = useState<20 | 5 | 1>(20);
  const visiblePoints = useMemo(() => {
    const points = series?.points ?? [];
    const latest = points.at(-1);
    if (!latest) return [];
    const cutoff = new Date(`${latest.date}T00:00:00Z`);
    cutoff.setUTCFullYear(cutoff.getUTCFullYear() - range);
    return points.filter((point) => Date.parse(`${point.date}T00:00:00Z`) >= cutoff.getTime());
  }, [range, series?.points]);
  if (!series) return <article className="live-series-card pending-series-card"><div className="series-heading"><p><I18nText>{label}</I18nText></p><h2><I18nText>{"—"}</I18nText></h2></div><div className="series-pending"><p><I18nText>{"NO DATA"}</I18nText></p><span><I18nText>{definition.connectorHint}</I18nText></span></div></article>;
  const isInflation = ["cpi", "core-cpi", "inflation-cpi-annual"].includes(series.slug);
  const displayUnit = usesUsdBaseFxQuote ? "local currency per USD" : series.unit;
  const displayLatest = usesUsdBaseFxQuote ? 1 / series.latest.value : series.latest.value;
  const displayPoints = usesUsdBaseFxQuote ? visiblePoints.map((point) => ({ ...point, value: 1 / point.value })) : visiblePoints;
  return <article className="live-series-card" data-series={series.slug}>
    <div className="series-heading"><p><I18nText>{label}</I18nText></p><h2><I18nText>{isInflation ? series.change !== undefined ? formatValue(series.change,'percent',locale) : "—" : formatValue(displayLatest, displayUnit,locale)}</I18nText></h2></div>
    <dl className="series-meta">
      <div><dt><I18nText>{series.fxQuote?"D1 PRICE DATE":series.referenceBasis==="effective-date"?"EFFECTIVE FROM":"PERIOD"}</I18nText></dt><dd><I18nText>{series.fxQuote?new Date(`${series.latest.date}T12:00:00Z`).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}):series.frequency==="annual"?series.latest.date.slice(0,4):series.frequency==="quarterly"?`Q${Math.floor((Number(series.latest.date.slice(5,7))-1)/3)+1} ${series.latest.date.slice(0,4)}`:series.frequency==="daily"?new Date(`${series.latest.date}T12:00:00Z`).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}):formatDate(series.latest.date)}</I18nText></dd></div>
      <div><dt><I18nText>{"SOURCE"}</I18nText></dt><dd title={t(series.sourceName)}><I18nText>{series.sourceName.replace("Reserve Bank of Australia Statistical Tables", "RBA").replace("European Central Bank", "ECB").replace("Federal Reserve Economic Data", "FRED").replace("World Bank World Development Indicators", "World Bank").replace("Eurostat Data API", "Eurostat").replace("Twelve Data daily OHLC", "Twelve Data · D1")}</I18nText></dd></div>
    </dl>
    <details className="macro-source-details"><summary><I18nText>{series.freshness.replace("ANNUAL BASELINE", "ANNUAL REFERENCE")}</I18nText></summary><p><I18nText>{series.name}</I18nText></p>{isInflation&&series.change===undefined&&<p><I18nText>{"Yearly comparison unavailable."}</I18nText></p>}<p><I18nText>{series.health?.reason ?? (series.fxQuote ? "Shared Daily market quote." : "Saved observations.")}</I18nText></p>{series.health?.collectionStatus==="failed"&&<p><I18nText>{series.health.collectionReason}</I18nText></p>}<p><I18nText>{"Checked: "}</I18nText><I18nText>{series.health?.checkedAt ? new Date(series.health.checkedAt).toLocaleString("en-GB", {timeZone:"Europe/Warsaw"}) : series.fxQuote?.updatedAt ? new Date(series.fxQuote.updatedAt).toLocaleString("en-GB", {timeZone:"Europe/Warsaw"}) : "Unknown"}</I18nText></p>{series.health?.sourceUpdatedAt&&<p><I18nText>{"Source update: "}</I18nText><I18nText>{series.health.sourceUpdatedAt}</I18nText></p>}</details>
    <div className="series-chart"><div className="series-chart-controls" aria-label={t(`${label} chart range`)}>{([20, 5, 1] as const).map((years) => <button type="button" key={years} className={range === years ? "is-active" : ""} aria-pressed={range===years} onClick={() => setRange(years)}><I18nText>{years}</I18nText><I18nText>{"Y"}</I18nText></button>)}</div><Sparkline points={displayPoints} />{series.fxQuote?.historySource&&<p className="series-source-note"><I18nText>{"History: "}</I18nText><I18nText>{series.fxQuote.historySource}</I18nText><I18nText>{" · Daily from "}</I18nText><I18nText>{series.fxQuote.dailyFrom}</I18nText></p>}</div>
  </article>;
}

const DESK_REFRESH_MS = 60_000;

export default function CountryMacroDesk({ country }: { country: string }) {
  const [desk, setDesk] = useState<MacroDesk>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    let active = true;
    const controller=new AbortController();
    let pending=false;
    const refresh = async () => {
      if(pending)return;pending=true;
      try {
        const response = await fetch(`/api/macro/${country.toLowerCase()}`,{signal:controller.signal,cache:"no-store"});
        if (response.status === 404) throw new Error("No macro data.");
        if (!response.ok) throw new Error("Macro data is temporarily unavailable.");
        const nextDesk = await response.json() as MacroDesk;
        if (active) {
          setDesk(nextDesk);
          setError(undefined);
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Macro data is temporarily unavailable.");
      } finally {pending=false;}
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), DESK_REFRESH_MS);
    return () => {
      active = false;controller.abort();
      window.clearInterval(interval);
    };
  }, [country]);
  if (error&&!desk) return <p className="empty-line"><I18nText>{error.toUpperCase()}</I18nText></p>;
  if (!desk) return <p className="empty-line"><I18nText>{"LOADING MACRO DATA…"}</I18nText></p>;
  return <>{error&&<p className="empty-line"><I18nText>{"Update unavailable. Showing saved macro data."}</I18nText></p>}<div className="live-series-grid">{topMetrics.map((definition) => <SeriesCard key={definition.key} definition={definition} country={country} series={desk.series.find((series) => definition.seriesSlugs.includes(series.slug))} />)}</div></>;
}
