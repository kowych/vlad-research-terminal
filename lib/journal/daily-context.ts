import type {DailyEvidence} from './model';

// A Daily older than one day at entry time is shown as stale, never as current context.
export const DAILY_CONTEXT_MAX_AGE_HOURS = 24;

export type DailyAiCard = {direction?: string; disposition?: string; thesis?: string; ruFields?: {values?: Record<string, string>}};

export function dailyAgeHours(publishedAt: string, at: string): number {
  return Math.round((Date.parse(at) - Date.parse(publishedAt)) / 360000) / 10;
}

// Idea direction LONG/SHORT against the Daily card direction up/down.
export function dailyAgreement(ideaDirection: string | null | undefined, cardDirection: string | null | undefined): 'yes' | 'no' | 'none' {
  const card = cardDirection === 'up' ? 'LONG' : cardDirection === 'down' ? 'SHORT' : null;
  if (!card || (ideaDirection !== 'LONG' && ideaDirection !== 'SHORT')) return 'none';
  return card === ideaDirection ? 'yes' : 'no';
}

const SIGNALS: Record<string, string> = {up: 'Up', down: 'Down', unclear: 'Unclear'};

export function dailyAiEvidence(run: {id: string; publishedAt: string; asOf: string | null}, card: DailyAiCard, at: string, ideaDirection: string | null | undefined, capturedAt: string): DailyEvidence {
  const ageHours = dailyAgeHours(run.publishedAt, at), stale = ageHours > DAILY_CONTEXT_MAX_AGE_HOURS;
  return {
    state: stale ? 'stale' : 'available', source: 'daily-ai', runId: run.id, sourceId: run.id,
    signal: SIGNALS[card.direction ?? ''] ?? null, disposition: card.disposition ?? null,
    explanation: card.thesis ?? null, explanationRu: card.ruFields?.values?.thesis ?? null,
    asOf: run.asOf, publishedAt: run.publishedAt, capturedAt, ageHours,
    agreement: dailyAgreement(ideaDirection, card.direction),
    reason: stale ? 'The last Daily before this entry is older than 24 hours.' : null,
  };
}

// The pre-Daily-AI snapshot stays readable for back-dated entries; the same age rule applies.
export function legacyEvidence(evidence: DailyEvidence, at: string): DailyEvidence {
  if (evidence.state !== 'available' || !evidence.publishedAt) return {...evidence, source: 'legacy'};
  const ageHours = dailyAgeHours(evidence.publishedAt, at), stale = ageHours > DAILY_CONTEXT_MAX_AGE_HOURS;
  return {...evidence, source: 'legacy', ageHours, state: stale ? 'stale' : 'available', reason: stale ? 'The last Daily before this entry is older than 24 hours.' : evidence.reason};
}
