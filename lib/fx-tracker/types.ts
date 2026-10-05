export const TRACKER_UNIVERSE = [
  "EUR/USD", "GBP/USD", "NZD/USD", "AUD/USD", "USD/CAD", "USD/PLN", "USD/JPY", "USD/CHF",
  "USOIL", "XAU/USD", "XAG/USD", "BTC/USD", "ETH/USD", "SP500", "NAS100", "GER40", "EU50",
] as const;
export type TrackerInstrument = typeof TRACKER_UNIVERSE[number];
export type RawBar = { datetime: string; open: number; high: number; low: number; close: number };
export type CacheRecord = { key: string; generatedAt: string; provider: string; transport: string; payload: Record<string, unknown> };
export type SourceIssue = { source: string; code: "missing" | "invalid" | "unavailable" };
export type TrackerJob = {
  id: string; status: "queued" | "running" | "succeeded" | "partial" | "failed";
  completed: number; total: number; phase: string; failedInstruments: string[];
  createdAt: string; updatedAt: string; finishedAt: string | null;
};
