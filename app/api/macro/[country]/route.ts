import {readFeedHealth,feedCountryCoverage} from '@/lib/news/feed-health.server';
import {readNewsContext} from '@/lib/news/context.server';
import {countryNews,newsCoverage} from '@/lib/news/context';
import {annualIndexPoints,previousYear,inflationValueKind} from '@/lib/market/macro-series';
import {readMacroVersions} from '@/lib/market/macro-regime.server';
import {readMarketPrices} from '@/lib/market/prices.server';
import {macroFxSeries} from '@/lib/market/macro-fx';
import { readCalendarWindow } from "@/lib/calendar/service.server";
import { COUNTRY_CURRENCY } from "@/lib/calendar/view";
import {readMacroRows,healthForRow,referenceBasis,type SeriesRow} from "@/lib/market/macro-rows.server";
import { countries } from "@/data/countries";
import type { CalendarEvent, MacroDesk, MacroPoint, MacroSeries } from "@/lib/macro";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const historyLimits: Record<string, number> = {
  "policy-rate": 6_000, cpi: 300, "core-cpi": 300, "unemployment-rate": 300, "nonfarm-payrolls": 300,
  "real-gdp": 120, "real-gdp-growth": 120, "gdp-current-usd": 120, "fx-usd": 6_000, "treasury-2y": 6_000, "treasury-10y": 6_000, "sovereign-10y": 6_000,
};

function displayValue(row: SeriesRow): number {
  // World Bank stores nominal GDP in absolute USD. Keep the canonical value in
  // PostgreSQL and only convert the API presentation layer to billions.
  return row.slug === "gdp-current-usd" ? Number(row.value) / 1_000_000_000 : Number(row.value);
}

function toPoint(row: SeriesRow): MacroPoint { return { date: row.period_start, value: displayValue(row) }; }

export async function GET(_request: Request, context: RouteContext<"/api/macro/[country]">) {
  const { country } = await context.params;
  const iso2 = country.toUpperCase();
  if (!countries.some((item) => item.iso2 === iso2)) {
    return Response.json({ error: `Unknown country: ${iso2}.` }, { status: 404 });
  }
  const rows=await readMacroRows(iso2);

  const grouped = new Map<string, SeriesRow[]>();
  for (const row of rows) grouped.set(row.slug, [...(grouped.get(row.slug) ?? []), row]);
  let series:MacroSeries[] = [...grouped.entries()].map(([slug, values]) => {
    const latest = toPoint(values[0]);
    const isInflation=["cpi", "core-cpi", "inflation-cpi-annual"].includes(slug);
    const inflationKind=inflationValueKind(slug,values[0].unit);
    const isInflationIndex=inflationKind==='index',isInflationRate=inflationKind==='yearly-rate';
    const annualDate=previousYear(latest.date);
    const comparison = isInflationIndex ? values.find(v=>v.period_start===annualDate) : values[1];
    const rawPoints = values.slice(0, historyLimits[slug] ?? 60).reverse().map(toPoint);
    const points = isInflationIndex
      ? annualIndexPoints(rawPoints)
      : rawPoints;
    return { slug, name: values[0].name, unit: slug === "gdp-current-usd" ? "bn USD" : values[0].unit, sourceName: values[0].source_name, frequency:values[0].frequency, referenceBasis:referenceBasis(values[0]), periodEnd:values[0].period_end,freshness: healthForRow(values[0]).status, health: healthForRow(values[0]), latest, asOfDate: values[0].as_of_date, ingestedAt: values[0].ingested_at,
      change: isInflation&&inflationKind===null ? undefined : isInflationRate ? latest.value : comparison ? isInflationIndex ? ((latest.value / Number(comparison.value)) - 1) * 100 : latest.value - Number(comparison.value) : undefined,
      points,
    } satisfies MacroSeries;
  });
  try {
    const fx=macroFxSeries(iso2,await readMarketPrices(),series.find(s=>s.slug==='fx-usd'));
    if(fx)series=[...series.filter(s=>s.slug!=='fx-usd'),fx];
  } catch { /* Retain official history if the shared Daily archive is unavailable. */ }
  if(!series.length)return Response.json({error:`No data available for ${iso2}.`},{status:404});
  const newsContext=await readNewsContext();
  const events=countryNews(newsContext,iso2);
  const sharedCalendar = await readCalendarWindow();
  const calendar = sharedCalendar.events.filter(e => e.currency === COUNTRY_CURRENCY[iso2]).map(e => ({
    id:e.occurrenceId,title:e.title,scheduledAt:e.providerTimestamp,timingPrecision:'estimated' as const,
    importance:e.impact==='High'?5:e.impact==='Medium'?3:e.impact==='Low'?1:1,
    forecast:e.forecast ?? undefined,previous:e.previous ?? undefined,currency:e.currency,
    sourceName:'Forex Factory',sourceUrl:'https://www.forexfactory.com/calendar',
  })) satisfies CalendarEvent[];
  const calendarSources = sharedCalendar.coverage.acquiredAt ? ['Forex Factory'] : [];
  const newsHealth=await readFeedHealth();
  const feedCoverage=feedCountryCoverage(iso2,newsHealth);
  const macroContext=(await readMacroVersions()).find(v=>v.country===iso2)??null;
  return Response.json({ generatedAt: new Date().toISOString(), regime:macroContext?.payload.label??"Not assessed", rationale:"Saved descriptive evidence; no causal FX direction inferred.",macroContext, series, events, newsVersionId:newsContext?.id??null,newsCoverage:newsCoverage(newsContext,new Date().toISOString()), calendar, calendarSources, newsHealth,feedCoverage } satisfies MacroDesk, { headers: { "Cache-Control": "no-store" } });
}
