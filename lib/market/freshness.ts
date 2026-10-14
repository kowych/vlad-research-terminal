/** Availability, acquisition age and bar coverage are independent facts.
 * Provider session labels must never be promoted to fabricated UTC instants.
 * v1 intentionally retains the Warsaw weekday expectation used by legacy parity.
 */
export type SourceTimes = {
 sourcePublishedAt: string | null;
 acquiredAt: string | null;
 lastSuccessfulCheckAt: string | null;
 availableAt: string | null;
};
export type FreshnessState = 'fresh' | 'stale' | 'missing' | 'unknown';
export type FreshnessPolicy = { id: string; maxAgeMs: number; futureToleranceMs: number; minimumClosedBars?: number; sessionModel: string | null; holidayAware: boolean };
export const FRESHNESS_POLICY = { id: 'tracker-d1-v1', maxAgeMs: 18 * 3600_000, futureToleranceMs: 300_000, minimumClosedBars: 21, sessionModel: 'legacy-warsaw-weekday-v1', holidayAware: false } as const;
export function warsawDate(now: Date): string {
 return new Intl.DateTimeFormat('en-CA', { timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit' }).format(now);
}
export function expectedClosedDate(now: Date, continuous: boolean): string {
 const date = new Date(`${warsawDate(now)}T12:00:00Z`);
 do { date.setUTCDate(date.getUTCDate()-1); } while (!continuous && [0,6].includes(date.getUTCDay()));
 return date.toISOString().slice(0,10);
}
export function assessFreshness(input: { policyId?: 'tracker-d1-v1' | 'tracker-feed-v1'; referenceKind?: 'source-publication' | 'source-acquisition'; present: boolean; referenceAt: string | null; times: SourceTimes; asOf: Date; expectedClosedDate?: string; latestClosedDate?: string | null; closedBars?: number; sourceStatus?: string }, policy: FreshnessPolicy = FRESHNESS_POLICY) {
 const parsed = input.referenceAt ? Date.parse(input.referenceAt) : NaN;
 const age = Number.isFinite(parsed) ? input.asOf.getTime()-parsed : null;
 const unavailable = !!input.times.availableAt && (!Number.isFinite(Date.parse(input.times.availableAt)) || Date.parse(input.times.availableAt)>input.asOf.getTime());
 const future = age !== null && age < -policy.futureToleranceMs;
 const referenceStatus: FreshnessState = !input.present ? 'missing' : age === null || future ? 'unknown' : age>policy.maxAgeMs ? 'stale' : 'fresh';
 const acquired = input.times.acquiredAt ? Date.parse(input.times.acquiredAt) : NaN;
 const acquisitionAge = Number.isFinite(acquired) ? input.asOf.getTime()-acquired : null;
 const acquisition: FreshnessState = !input.present ? 'missing' : acquisitionAge===null || acquisitionAge<0 ? 'unknown' : acquisitionAge>policy.maxAgeMs ? 'stale' : 'fresh';
 const hasExpectation = input.expectedClosedDate !== undefined;
 const gap = input.present && hasExpectation && (!input.latestClosedDate || input.latestClosedDate<input.expectedClosedDate!);
 const barCoverage = !hasExpectation ? 'not-applicable' : !input.present ? 'missing' : gap ? 'gap' : 'complete';
 const history = input.closedBars === undefined || policy.minimumClosedBars === undefined ? 'not-applicable' : input.closedBars >= policy.minimumClosedBars ? 'sufficient' : 'insufficient';
 const fallback = /stale|error|failed|unavailable/i.test(input.sourceStatus || '');
 const reasons: string[] = [];
 if (!input.present) reasons.push('missing-data');
 if (age === null && input.present) reasons.push('unknown-reference-time');
 if (future) reasons.push('future-reference-time');
 if (referenceStatus==='stale') reasons.push('reference-age-exceeded');
 if (unavailable) reasons.push('not-yet-available');
 if (gap) reasons.push('missing-expected-closed-bar');
 if (history==='insufficient') reasons.push('insufficient-closed-history');
 if (fallback) reasons.push('stale-source-fallback');
 const state: FreshnessState = !input.present ? 'missing' : unavailable || referenceStatus==='unknown' ? 'unknown' : gap || fallback || referenceStatus==='stale' ? 'stale' : 'fresh';
 return { contractVersion: 1, policyId: input.policyId || policy.id, referenceKind: input.referenceKind || 'source-publication', assessedAt: input.asOf.toISOString(), times: input.times,
 referenceAt: input.referenceAt, referenceAgeSeconds: age===null ? null : Math.max(0,Math.floor(age/1000)), referenceStatus, acquisition, acquisitionAgeSeconds: acquisitionAge===null ? null : Math.max(0,Math.floor(acquisitionAge/1000)), barCoverage, history,
 expectedClosedDate: input.expectedClosedDate || null, latestClosedDate: input.latestClosedDate || null,
 closedBars: input.closedBars ?? null, sessionModel: hasExpectation ? policy.sessionModel : null,
 holidayAware: policy.holidayAware, state, eligible: state==='fresh' && history!=='insufficient', reasons };
}
