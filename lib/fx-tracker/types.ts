import { TRACKER_SERIES, resolveInstrument } from "../market/catalog";
export const TRACKER_UNIVERSE = TRACKER_SERIES.map(s => resolveInstrument(s.instrumentId)!.label);
export type TrackerInstrument = string;
export type RawBar = { datetime: string; open: number; high: number; low: number; close: number };
export type CacheRecord = { key: string; importedAt?: string; generatedAt: string; provider: string; transport: string; payload: Record<string, unknown> };
export type SourceIssue = { source: string; code: "missing" | "invalid" | "unavailable" };
export type TrackerJob = {
  id: string; status: "queued" | "running" | "succeeded" | "partial" | "failed";
  completed: number; total: number; phase: string; failedInstruments: string[];
  createdAt: string; updatedAt: string; finishedAt: string | null;
};
