import { TRACKER_UNIVERSE } from "./types";
import type { CacheRecord, RawBar, SourceIssue } from "./types";

import { trackerSeries } from "../market/catalog";
import { assessFreshness, expectedClosedDate, warsawDate } from "../market/freshness";
export { expectedClosedDate, warsawDate } from "../market/freshness";
export const providerFor = (pair: string) => trackerSeries(pair).providerLabel;
const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown) => typeof value === "string" ? value : "";

export function parseLegacyAssignment(raw: string, variable: string): Record<string, unknown> {
  if (!["LEVELS_DATA", "MARKET_CONTEXT", "DASHBOARD_DATA"].includes(variable)) throw new Error("Unsupported source");
  const match = raw.match(new RegExp(`^\\s*(?://[^\\n]*\\n\\s*)*window\\.${variable}\\s*=\\s*(\\{[\\s\\S]*\\})\\s*;?\\s*$`));
  if (!match) throw new Error("Invalid legacy JSON assignment");
  return object(JSON.parse(match[1])); // Data only: never evaluate the JavaScript.
}
export function parseSidecar(raw: string, variable: string): Record<string, unknown> {
  const envelope = object(JSON.parse(raw));
  if (envelope.schemaVersion !== 1 || envelope.kind !== variable || !envelope.payload || Array.isArray(envelope.payload)) throw new Error("Invalid snapshot envelope");
  return object(envelope.payload);
}
function timestamp(payload: Record<string, unknown>, now: Date): string {
  const value = payload.generated_epoch;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value * 1000 > now.getTime() + 300_000) throw new Error("Invalid generation time");
  return new Date(value * 1000).toISOString();
}
export function normaliseBars(input: unknown): RawBar[] {
  if (!Array.isArray(input)) return [];
  const days = new Map<string, RawBar>();
  for (const item of input) {
    const row = object(item); const datetime = text(row.datetime).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datetime)) continue;
    const date = new Date(`${datetime}T12:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== datetime) continue;
    const convert = (value: unknown) => (typeof value === "number" || (typeof value === "string" && value.trim())) ? Number(value) : NaN;
    const [open, high, low, close] = [row.open, row.high, row.low, row.close].map(convert);
    if (![open, high, low, close].every(Number.isFinite) || high < Math.max(open, close, low) || low > Math.min(open, close, high)) continue;
    if (!days.has(datetime)) days.set(datetime, { datetime, open, high, low, close });
  }
  return [...days.values()].sort((a, b) => b.datetime.localeCompare(a.datetime)).slice(0, 120);
}
type CalendarEntry = Record<string, unknown> & { date: string; time: string; currency: string; title: string; impact: string };
function calendarEvents(input: unknown, fallbackDate: string): CalendarEntry[] {
  if (!Array.isArray(input)) return [];
  return input.map(item => {
    const row = object(item);
    return Object.fromEntries(["date", "time", "currency", "title", "impact", "forecast", "previous", "actual", "scheduledAt"].map(key => [key, key === "date" ? text(row[key]) || fallbackDate : text(row[key])])) as CalendarEntry;
  }).filter(row => row.title && ["high", "medium", "low"].includes(String(row.impact).toLowerCase()));
}
function safeUrl(value: unknown): string {
  try { const url = new URL(text(value)); return ["http:", "https:"].includes(url.protocol) ? url.href : ""; } catch { return ""; }
}
export function sourceRecords(variable: string, payload: Record<string, unknown>, transport: string, now = new Date()): CacheRecord[] {
  const generatedAt = timestamp(payload, now);
  const calendarEpoch = payload.calendar_fetched_epoch;
  const calendarTime = typeof calendarEpoch === "number" && calendarEpoch > 0 && calendarEpoch * 1000 <= Date.parse(generatedAt)
    ? new Date(calendarEpoch * 1000).toISOString() : generatedAt;
  const make = (key: string, provider: string, value: Record<string, unknown>): CacheRecord => ({ key, provider, generatedAt, transport, payload: { ...value, sourcePublishedAt: generatedAt } });
  if (variable === "LEVELS_DATA") {
    const pairs = object(payload.pairs);
    return TRACKER_UNIVERSE.flatMap(pair => {
      const bars = normaliseBars(pairs[pair]);
      return bars.length ? [make(`market:${pair}`, providerFor(pair), { bars, instrumentId: trackerSeries(pair).instrumentId, seriesId: trackerSeries(pair).id })] : [];
    });
  }
  if (variable === "MARKET_CONTEXT") {
    const regime = object(payload.regime);
    const records = [make("context", "Legacy market context", { regime: { usd: text(regime.usd), risk: text(regime.risk) } })];
    if ((Array.isArray(payload.today_events) || Array.isArray(payload.week_events))
      && ![...(Array.isArray(payload.today_events) ? payload.today_events : []), ...(Array.isArray(payload.week_events) ? payload.week_events : [])].some(item => typeof item === "string")
      && (!/error|failed|unavailable/i.test(text(payload.calendar_status)) || (typeof calendarEpoch === "number" && calendarEpoch > 0
        && [...(Array.isArray(payload.today_events) ? payload.today_events : []), ...(Array.isArray(payload.week_events) ? payload.week_events : [])].some(item => object(item).title)))) records.push({ ...make("calendar", "Forex Factory via market context", {
      todayEvents: calendarEvents(payload.today_events, warsawDate(new Date(generatedAt))), weekEvents: calendarEvents(payload.week_events, warsawDate(new Date(generatedAt))), sourceStatus: text(payload.calendar_status),
    }), generatedAt: calendarTime });
    const linked = Array.isArray(payload.news_items) ? payload.news_items : [];
    const items = linked.map(item => { const row = object(item); return { title: text(row.title), source: text(row.source), url: safeUrl(row.url) }; }).filter(row => row.title);
    if (!items.length && Array.isArray(payload.news)) for (const title of payload.news) if (typeof title === "string") items.push({ title, source: "", url: `https://news.google.com/search?q=${encodeURIComponent(title)}` });
    // An empty/missing news source does not erase the last-good headlines.
    if (items.length) records.push(make("news", "Digest headlines", { items: items.slice(0, 8) }));
    return records;
  }
  if (variable === "DASHBOARD_DATA") return [{ ...make("calendar", "Forex Factory via dashboard", {
    todayEvents: calendarEvents(payload.events, text(payload.date) || warsawDate(new Date(generatedAt))), weekEvents: calendarEvents(payload.weekEvents, text(payload.date) || warsawDate(new Date(generatedAt))), sourceStatus: "dashboard fallback",
  }), generatedAt: calendarTime }];
  throw new Error("Unsupported source");
}
export function mergeRecords(existing: CacheRecord[], incoming: CacheRecord[]): CacheRecord[] {
  const records = new Map(existing.map(record => [record.key, record]));
  for (const record of incoming) {
    const previous = records.get(record.key);
    if (!previous || Date.parse(record.generatedAt) >= Date.parse(previous.generatedAt)) records.set(record.key, record);
  }
  return [...records.values()];
}
export function buildSnapshot(records: CacheRecord[], issues: SourceIssue[] = [], now = new Date()) {
  const byKey = new Map(records.map(record => [record.key, record]));
  const markets = TRACKER_UNIVERSE.map(instrument => {
    const record = byKey.get(`market:${instrument}`);
    const series = trackerSeries(instrument);
    const crypto = instrument === "BTC/USD" || instrument === "ETH/USD";
    // Old cache rows have no IDs; the explicit legacy adapter supplies them.
    // Tagged rows must agree with the selected series; never relabel another feed.
    const identityValid = record?.payload.archiveIdentityValid!==false && (!record?.payload.instrumentId || record.payload.instrumentId===series.instrumentId)
      && (!record?.payload.seriesId || record.payload.seriesId===series.id);
    const bars = (identityValid ? normaliseBars(record?.payload.bars) : []).filter(bar => bar.datetime <= warsawDate(now) && (crypto || ![0, 6].includes(new Date(`${bar.datetime}T12:00:00Z`).getUTCDay())));
    const expected = expectedClosedDate(now, crypto);
    const closed = bars.find(bar => bar.datetime < warsawDate(now));
    const gap = !!record && (!closed || closed.datetime < expected);
    const quality = assessFreshness({ referenceKind: record?.transport==='manual-refresh' ? 'source-acquisition' : 'source-publication', present: bars.length>0, referenceAt: record?.generatedAt || null, asOf: now,
      times: { sourcePublishedAt: text(record?.payload.sourcePublishedAt) || null, acquiredAt: text(record?.payload.acquiredAt) || null,
        lastSuccessfulCheckAt: text(record?.payload.lastSuccessfulCheckAt) || null, availableAt: record?.importedAt || text(record?.payload.acquiredAt) || null },
      expectedClosedDate: expected, latestClosedDate: closed?.datetime || null, closedBars: bars.filter(b=>b.datetime<warsawDate(now)).length });
    if (!identityValid) quality.reasons.push('identity-mismatch');
    return { instrument, identityValid, instrumentId: series.instrumentId, seriesId: series.id, series, quality, bars, provider: record?.provider || providerFor(instrument), transport: record?.transport || null, generatedAt: record?.generatedAt || null,
      latestBarDate: bars[0]?.datetime || null, expectedClosedDate: expected, gap, status: quality.state==='unknown' ? 'stale' : quality.state };
  });
  const feeds = ["context", "calendar", "news"].map(key => {
    const record = byKey.get(key);
    let data = record?.payload || null;
    if (key === "calendar" && record) {
      const fallback = warsawDate(new Date(record.generatedAt));
      const combined = [...calendarEvents(record.payload.weekEvents, fallback), ...calendarEvents(record.payload.todayEvents, fallback)];
      const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map(part => [part.type, part.value]));
      const localNow = `${warsawDate(now)} ${parts.hour}:${parts.minute}`;
      const unique = new Map(combined.map(row => {
        const scheduled = Date.parse(String(row.scheduledAt));
        const past = Number.isFinite(scheduled) ? scheduled < now.getTime() : `${row.date} ${row.time}` < localNow;
        return [`${row.date}|${row.time}|${row.currency}|${row.title}`, { ...row, past }];
      }));
      const weekEvents = [...unique.values()].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
      data = { weekEvents, todayEvents: weekEvents.filter(row => row.date === warsawDate(now)), sourceStatus: text(record.payload.sourceStatus) };
    }
    const quality = assessFreshness({ policyId: 'tracker-feed-v1', referenceKind: key==='calendar' ? 'source-acquisition' : 'source-publication', present: !!record, referenceAt: record?.generatedAt || null, asOf: now,
      times: { sourcePublishedAt: text(record?.payload.sourcePublishedAt) || null, acquiredAt: text(record?.payload.acquiredAt) || null,
        lastSuccessfulCheckAt: text(record?.payload.lastSuccessfulCheckAt) || null, availableAt: record?.importedAt || text(record?.payload.acquiredAt) || null }, sourceStatus: text(record?.payload.sourceStatus) });
    return { key, quality, generatedAt: record?.generatedAt || null, provider: record?.provider || null, transport: record?.transport || null, status: quality.state==='unknown' ? 'stale' : quality.state, data };
  });
  const marketStatus = markets.every(market => market.status === "missing") ? "missing" : markets.some(market => market.status === "missing") ? "partial" : markets.some(market => market.status === "stale") ? "stale" : "fresh";
  const status = marketStatus === "missing" ? "missing" : marketStatus === "partial" || feeds.some(feed => feed.status === "missing") ? "partial"
    : marketStatus === "stale" || feeds.some(feed => feed.status === "stale") ? "stale" : "fresh";
  const derived = trackerSeries('DXY');
  const dependencies = derived.dependencies.map(id => markets.find(m=>m.seriesId===id)!);
  const alignedDates = dependencies[0].bars.map(b=>b.datetime).filter(date=>dependencies.every(m=>m.bars.some(b=>b.datetime===date)));
  const alignedClosed = alignedDates.filter(date=>date<warsawDate(now));
  const referenceTimes = dependencies.map(m=>m.generatedAt).filter((t):t is string=>!!t).sort();
  const availableTimes = dependencies.map(m=>m.quality.times.availableAt).filter((t):t is string=>!!t).sort();
  const derivedQuality = assessFreshness({ present: alignedDates.length>0, referenceAt: referenceTimes[0] || null, asOf:now,
    times:{sourcePublishedAt:null,acquiredAt:null,lastSuccessfulCheckAt:null,availableAt:availableTimes.length===dependencies.length ? availableTimes.at(-1)! : null},
    expectedClosedDate:expectedClosedDate(now,false),latestClosedDate:alignedClosed[0] || null,closedBars:alignedClosed.length });
  const dependencyIssues = dependencies.filter(m=>!m.quality.eligible).map(m=>({seriesId:m.seriesId,reasons:m.quality.reasons}));
  if(dependencyIssues.length)derivedQuality.reasons.push('dependency-quality-ineligible');
  derivedQuality.eligible = derivedQuality.eligible && dependencyIssues.length===0;
  const derivedSeries = [{ instrumentId:derived.instrumentId,seriesId:derived.id,definition:derived,
    constituentSeriesIds:derived.dependencies,available:alignedDates.length>0,
    quality:{...derivedQuality,issues:dependencyIssues} }];
  return { schemaVersion: 1, derivedSeries, identityContractVersion: 1, observedAt: now.toISOString(), status, marketStatus, markets, feeds, sourceIssues: issues };
}
