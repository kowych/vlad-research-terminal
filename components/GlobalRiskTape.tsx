"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";


import { useEffect, useMemo, useState } from "react";
import NewsAssetTags from './NewsAssetTags';
import WorldNewsTopics from './WorldNewsTopics';
import NewsRefresh from './NewsRefresh';
import SectionToolbar from './SectionToolbar';
import { formatNewsDate, isNewsInPeriod } from '@/lib/news/editorial';
import { countries } from "@/data/countries";
import type { EventRelevance, EventVerification, RiskEvent, RiskTapeResponse } from "@/lib/macro";
import type { readWorldNews } from '@/lib/news/world.server';

type WorldNews = Awaited<ReturnType<typeof readWorldNews>>;
const REFRESH_MS = 5 * 60_000;
const verificationOrder: Record<EventVerification, number> = { MARKET_CONFIRMED: 4, OFFICIAL: 3, CORROBORATED: 2, REPORTED: 1, UNVERIFIED: 0 };
const relevanceOrder: Record<EventRelevance, number> = { MARKET_MOVING: 2, RESEARCH_SIGNAL: 1 };
const verificationLabels: Record<EventVerification, string> = { MARKET_CONFIRMED: "MARKET CONFIRMED", OFFICIAL: "OFFICIAL", CORROBORATED: "CORROBORATED", REPORTED: "REPORTED", UNVERIFIED: "REPORTED" };
const periods = [
  { value: "day", label: "DAY", duration: 86_400_000 },
  { value: "week", label: "WEEK", duration: 7 * 86_400_000 },
  { value: "month", label: "MONTH", duration: 31 * 86_400_000 },
] as const;

function formatCountries(event: RiskEvent) {
  const names = event.countryIso2.map(iso2 => countries.find(country => country.iso2 === iso2)?.name ?? iso2).slice(0, 4);
  return event.countryIso2.length > names.length ? `${names.join(" · ")} +${event.countryIso2.length - names.length}` : names.join(" · ");
}

export default function GlobalRiskTape({ initial,embedded=false,owner=false }: { initial?: RiskTapeResponse;embedded?:boolean;owner?:boolean }) {
 const {t}=useLanguage();
  const [tape, setTape] = useState<RiskTapeResponse | undefined>(initial);
  const [error, setError] = useState<string>();
  const [view, setView] = useState<'trading' | 'world'>('trading');
  const [period, setPeriod] = useState<(typeof periods)[number]['value']>('week');
  const [world, setWorld] = useState<WorldNews>();
  const [worldError, setWorldError] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = async (useInitial=false) => {
      try {
        let nextTape=useInitial?initial:undefined;
        if(!nextTape){
          const response = await fetch('/api/risk-signals');
          if (!response.ok) throw new Error('News update unavailable.');
          nextTape=await response.json() as RiskTapeResponse;
        }
        if (active) { setTape(nextTape); setError(undefined); }
      } catch {
        if (active) setError('News update unavailable. Showing saved evidence.');
      }
    };
    void refresh(true);
    const interval = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => { active = false; window.clearInterval(interval); };
  }, [initial]);

  useEffect(() => {
    if (view !== 'world') return;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch(`/api/news/world?period=${period}`, { signal: controller.signal });
        if (!response.ok) throw new Error('World context unavailable.');
        const nextWorld = await response.json() as WorldNews;
        if (!controller.signal.aborted) { setWorld(nextWorld); setWorldError(false); }
      } catch {
        if (!controller.signal.aborted) setWorldError(true);
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => { controller.abort(); window.clearInterval(interval); };
  }, [view, period]);

  const visible = useMemo(() => {
    if (!tape) return [];
    const reference = Date.parse(tape.generatedAt);
    const duration = periods.find(item => item.value === period)!.duration;
    return tape.events.filter(event => event.decision && isNewsInPeriod(event, reference, duration))
      .sort((left, right) => (right.editorial?.actionDate??right.occurredAt.slice(0,10)).localeCompare(left.editorial?.actionDate??left.occurredAt.slice(0,10))
        || relevanceOrder[right.relevance] - relevanceOrder[left.relevance]
        || verificationOrder[right.verification] - verificationOrder[left.verification]
        || (right.score ?? right.materiality) - (left.score ?? left.materiality)
        || Date.parse(right.occurredAt) - Date.parse(left.occurredAt));
  }, [period, tape]);

  const worldReady = world?.period === period;
  const changePeriod = (next: typeof period) => {
    setPeriod(next);
    setWorldError(false);
  };
  const changeView = (next: typeof view) => {
    setView(next);
    setWorldError(false);
  };

  return <section className="risk-tape" aria-label={t("News")}>
    <SectionToolbar title={embedded?undefined:"WORLD NEWS"} controlActions={<NewsRefresh owner={owner} />} meta={
      <p role="status"><I18nText>{view === 'trading'
        ? tape ? `${visible.length} EVENT${visible.length === 1 ? '' : 'S'}` : 'LOADING'
        : worldReady ? `${world!.topics.length} TOPIC${world!.topics.length === 1 ? '' : 'S'}` : worldError ? 'UNAVAILABLE' : 'LOADING'}</I18nText></p>
    }>
      <div role="group" aria-label={t("News period")}>
        {periods.map(item => <button type="button" key={item.value} aria-pressed={period === item.value} onClick={() => changePeriod(item.value)}><I18nText>{item.label}</I18nText></button>)}
      </div>
      <div role="group" aria-label={t("News view")}>
        {(['world', 'trading'] as const).map(value => <button type="button" key={value} aria-pressed={view === value} onClick={() => changeView(value)}><I18nText>{value === 'world' ? 'ALL NEWS' : 'MARKET MOVING'}</I18nText></button>)}
      </div>
    </SectionToolbar>
    {view === 'world' ? <>
      {worldError && <p className="evidence-empty" role="status"><I18nText>{"World context update unavailable."}</I18nText><I18nText>{worldReady ? ' Showing saved reports.' : ' Try again later.'}</I18nText></p>}
      {worldReady && <>
        {world!.truncated && <p className="evidence-empty"><I18nText>{"Showing the latest 300 reports."}</I18nText></p>}
        <WorldNewsTopics topics={world!.topics} />
        {!world!.topics.length && <p className="evidence-empty"><I18nText>{"No saved reports in this period."}</I18nText></p>}
      </>}
    </> : <>
      {tape?.newsCoverage && tape.newsCoverage !== 'available' && <p className="evidence-empty"><I18nText>{"News evidence "}</I18nText><I18nText>{tape.newsCoverage === 'missing' ? 'unavailable' : tape.newsCoverage === 'truncated' ? 'incomplete' : 'outdated'}</I18nText><I18nText>{"."}</I18nText></p>}
      {error && <p className="evidence-empty" role="status"><I18nText>{error}</I18nText></p>}
      {tape && <div className="evidence-list">
        {visible.map(event => <a key={event.id} href={event.originalUrl} target="_blank" rel="noreferrer" className="evidence-item risk-event">
          <div>
            <p><I18nText>{formatNewsDate(event)}</I18nText><I18nText>{" · "}</I18nText><I18nText>{event.sourceName}</I18nText><I18nText>{event.sourceCount > 1 ? ` · ${event.sourceCount} SOURCES` : ''}</I18nText></p>
            <NewsAssetTags decision={event.decision} />
            <h3>{event.title}</h3>
            {event.editorial && <p className="news-brief"><I18nText>{event.editorial.brief ?? event.editorial.reason}</I18nText></p>}
          </div>
          <div>
            <span className={`risk-verification risk-${event.verification.toLowerCase().replaceAll('_', '-')}`}><I18nText>{verificationLabels[event.verification]}</I18nText></span>
            <span><I18nText>{formatCountries(event) || 'GLOBAL'}</I18nText></span>
          </div>
        </a>)}
        {!visible.length && <p className="evidence-empty"><I18nText>{"No trading news in this period."}</I18nText></p>}
      </div>}
    </>}
  </section>;
}
