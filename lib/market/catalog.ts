import manifest from "../../data/market-catalog.json";

export type InstrumentId = string;
export type PriceSeriesId = string;
export type Exposure = { kind: 'currency' | 'country' | 'policy-area' | 'channel'; target: string; role: string; channel: string };
export type InstrumentDefinition = { id: InstrumentId; label: string; name: string; assetClass: string; baseCurrency: string | null; quoteCurrency: string | null; unit: string; aliases: string[]; exposures: Exposure[] };
export type PriceSeriesDefinition = { id: PriceSeriesId; instrumentId: InstrumentId; providerId: string; providerSymbol: string | null; timeframe: string; sessionId: string; unit: string; kind: 'provider-ohlc' | 'futures-proxy' | 'cash-index' | 'derived'; providerLabel: string; selectionPolicy: string; freshnessPolicy: string; dependencies: PriceSeriesId[]; formulaVersion: string | null };
export const MARKET_CATALOG = manifest as {
 schemaVersion: number; catalogVersion: string;
 providers: { id: string; name: string }[];
 sessions: { id: string; dateMeaning: string; timezone: string | null; weekends: string; calendarStatus: string }[];
 instruments: InstrumentDefinition[]; series: PriceSeriesDefinition[]; trackerSeriesIds: PriceSeriesId[];
};
const instruments = new Map(MARKET_CATALOG.instruments.map(i => [i.id, i]));
const series = new Map(MARKET_CATALOG.series.map(s => [s.id, s]));
const aliases = new Map(MARKET_CATALOG.instruments.flatMap(i => [i.id, ...i.aliases].map(alias => [alias.toUpperCase(), i.id] as const)));
export function resolveInstrument(value: string): InstrumentDefinition | null {
 return instruments.get(aliases.get(value.trim().replace(/\s*\/\s*/g, '/').toUpperCase()) || '') || null;
}
export function priceSeries(id: PriceSeriesId): PriceSeriesDefinition {
 const value = series.get(id); if (!value) throw new Error(`Unknown price series: ${id}`); return value;
}
export const TRACKER_SERIES = MARKET_CATALOG.trackerSeriesIds.map(priceSeries);
export function trackerSeries(value: string): PriceSeriesDefinition {
 const instrument = resolveInstrument(value);
 const selected = MARKET_CATALOG.series.find(s => s.instrumentId === instrument?.id && s.selectionPolicy === 'tracker-legacy-v1');
 if (!selected) throw new Error(`No Tracker series for instrument: ${value}`);
 return selected;
}

// Provider symbols resolve to price series, never directly to instrument aliases.
export function resolveProviderSeries(providerId: string, symbol: string, timeframe = 'D1'): PriceSeriesDefinition | null {
 return MARKET_CATALOG.series.find(s=>s.providerId===providerId && s.providerSymbol===symbol && s.timeframe===timeframe) || null;
}
