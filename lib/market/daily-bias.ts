import {FX_DAILY_SESSION,nextFxSessionLabel} from './fx-session-clock.mjs';
import {currencyDirection} from './currency-bias';
import policy from '@/data/daily-bias-v3.json';
import { detectPoi, closedPoiBar, type PoiBar, type PoiSeries, type PoiPoint, type PoiRow } from './price-location';
import type { CurrencyBias, BiasDirection } from './currency-bias';
import type { DailyRisk } from './daily-risk';
export { policy as dailyBiasPolicy };
export function supportsDailyBias(symbol: string) {
    const codes = symbol.split('/');
    return codes.length === 2 && codes.every(code => policy.currencies.includes(code));
}
type Direction = 'long' | 'short';
export type SetupLeg = {
    zoneId: string;
    kind: PoiPoint['kind'];
    low: number;
    high: number;
    trigger: boolean;
    invalidation: number;
    target: number | null;
    rewardRisk: number | null;
};
export type SetupStructure = {
    sessionId?: string;
    status: 'current' | 'stale' | 'missing' | 'gap';
    trend: BiasDirection | null;
    ma20: number | null;
    ma20Window?: {type:'SMA';timeframe:'D1';period:number;from:string;through:string;lastClose:number;barIds:string[]} | null;
    maSlope: number | null;
    efficiency: number | null;
    swingDirection: BiasDirection | null;
    priceSide: BiasDirection | null;
    candle: {
        pattern: string;
        direction: BiasDirection;
        end: string;
        id: string;
    } | null;
    legs: Partial<Record<Direction, SetupLeg>>;
    evidenceIds: string[];
};
export type BiasReview = {
    id: string;
    cutoff: string;
    validUntil: string;
    evidenceIds: string[];
    status: 'clear' | 'blocked';
};
export type DailyBias = {
    rules: string;
    direction: BiasDirection | null;
    state: 'wait' | 'avoid' | 'ready' | 'not-applicable';
    grade: 'A++' | null;
    reason: string;
    layers: {
        fundamental: BiasDirection | 'unknown';
        technical: 'aligned' | 'pullback' | 'conflict' | 'range' | 'mixed' | 'unknown';
        graphical: 'aligned' | 'opposed' | 'waiting' | 'unknown';
    };
    invalidation: number | null;
    target: number | null;
    rewardRisk: number | null;
    evidenceIds: string[];
};
const stamp = Date.parse, DAY = 86400000, H4 = 14400000;
const MA = policy.maPeriod, SLOPE = policy.maSlopeBars, ER = policy.efficiencyPeriod, HISTORY = Math.max(MA + SLOPE, ER + 1);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const signed = (n: number): BiasDirection => Math.abs(n) < 1e-9 ? 'neutral' : n > 0 ? 'long' : 'short';
function closed(rows: PoiBar[], tf: 'D1' | 'H4', asOf: string) { return rows.filter(b => closedPoiBar(b, tf, asOf)).sort((a, b) => a.start.localeCompare(b.start)).slice(-policy.lookbackBars); }
function adjacent(a: PoiBar, b: PoiBar, tf: 'D1' | 'H4') {
    if(tf==='D1'&&a.sessionId===FX_DAILY_SESSION&&b.sessionId===FX_DAILY_SESSION&&a.sessionDate&&b.sessionDate)return b.sessionDate===nextFxSessionLabel(a.sessionDate);
    let next = stamp(a.start) + (tf === 'D1' ? DAY : H4);
    while (true) {
        const d = new Date(next), wd = d.getUTCDay();
        if (tf === 'D1' ? [0, 6].includes(wd) : wd === 6 || wd === 0 && d.getUTCHours() < 20)
            next += tf === 'D1' ? DAY : H4;
        else
            break;
    }
    return next === stamp(b.start);
}
function candle(previous: PoiBar, current: PoiBar) {
    const body = Math.abs(current.close - current.open), range = current.high - current.low, up = current.high - Math.max(current.open, current.close), down = Math.min(current.open, current.close) - current.low;
    const bull = current.close > current.open, bear = current.close < current.open;
    if (!range || body / range <= .1)
        return { pattern: 'Doji', direction: 'neutral' as const };
    if (bull && previous.close < previous.open && current.open <= previous.close && current.close >= previous.open)
        return { pattern: 'Bullish Engulfing', direction: 'long' as const };
    if (bear && previous.close > previous.open && current.open >= previous.close && current.close <= previous.open)
        return { pattern: 'Bearish Engulfing', direction: 'short' as const };
    if (bull && down >= 2 * body && up <= body)
        return { pattern: 'Hammer', direction: 'long' as const };
    if (bear && up >= 2 * body && down <= body)
        return { pattern: 'Shooting Star', direction: 'short' as const };
    if (body / range >= .6)
        return { pattern: bull ? 'Strong Bullish Body' : 'Strong Bearish Body', direction: bull ? 'long' as const : 'short' as const };
    return { pattern: 'No trigger', direction: 'neutral' as const };
}
export function assessSetupStructure(series: PoiSeries, asOf: string): SetupStructure {
    const d = closed(series.D1, 'D1', asOf), h = closed(series.H4, 'H4', asOf), last = d.at(-1), trigger = h.at(-1), previous = h.at(-2);
    const out: SetupStructure = { status: 'missing', trend: null, ma20: null, ma20Window: null, maSlope: null, efficiency: null, swingDirection: null, priceSide: null, candle: null, legs: {}, evidenceIds: [] };
    if (d.length < HISTORY || !trigger || !previous || !last)
        return out;
    out.evidenceIds = [...new Set([...d, ...h].flatMap(b => [b.id, b.inputId]))].sort();
    if (d.slice(-HISTORY).some((b, i, a) => i > 0 && !adjacent(a[i - 1], b, 'D1')) || !adjacent(previous, trigger, 'H4')) {
        out.status = 'gap';
        return out;
    }
    if (stamp(asOf) - stamp(last.end) > policy.maximumD1AgeHours * 3600000 || stamp(asOf) - stamp(trigger.end) > policy.maximumH4AgeHours * 3600000) {
        out.status = 'stale';
        return out;
    }
    out.status = 'current';
    const closes = d.map(b => b.close);
    out.ma20 = mean(closes.slice(-MA));
    out.ma20Window = {type:'SMA',timeframe:'D1',period:MA,from:d.at(-MA)!.start,through:last.end,lastClose:last.close,barIds:d.slice(-MA).map(b=>b.id)};
    out.maSlope = out.ma20 - mean(closes.slice(-(MA + SLOPE), -SLOPE));
    const net = closes.at(-1)! - closes.at(-(ER + 1))!, path = closes.slice(-ER).reduce((n, c, i) => n + Math.abs(c - closes[closes.length - ER - 1 + i]), 0);
    out.efficiency = path ? Math.abs(net) / path : 0;
    // Build location from evidence predating the trigger; its own candle cannot create its zone.
    const points = detectPoi(h.filter(b => stamp(b.end) <= stamp(trigger.start)), d.filter(b => stamp(b.end) <= stamp(trigger.start)), asOf);
    const highs = points.filter(p => p.kind === 'swing-high').slice(-2), lows = points.filter(p => p.kind === 'swing-low').slice(-2);
    if (highs.length === 2 && lows.length === 2) {
        const hi = signed(highs[1].high - highs[0].high), lo = signed(lows[1].low - lows[0].low);
        out.swingDirection = hi === lo ? hi : 'neutral';
    }
    const ma = signed(out.maSlope);
    out.priceSide = signed(last.close - out.ma20);
    out.trend = out.swingDirection === null ? null : ma === out.swingDirection ? ma : 'neutral';
    out.candle = { ...candle(previous, trigger), end: trigger.end, id: trigger.id };
    for (const direction of ['long', 'short'] as const) {
        const long = direction === 'long', kinds = long ? ['fvg-up', 'swing-low'] : ['fvg-down', 'swing-high'];
        const candidates = points.filter(p => kinds.includes(p.kind) && !p.retired && p.lifecycleCoverage === 'complete' && stamp(p.knownAt) <= stamp(trigger.start) && stamp(p.confirmedAt) <= stamp(trigger.start));
        const touched = candidates.filter(p => trigger.high >= p.low && trigger.low <= p.high).sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt));
        const zone = touched[0];
        if (!zone)
            continue;
        const invalidation = long ? Math.min(zone.low, trigger.low) : Math.max(zone.high, trigger.high);
        const targets = points.filter(p => p.kind === (long ? 'swing-high' : 'swing-low') && !p.retired && p.lifecycleCoverage === 'complete' && stamp(p.knownAt) <= stamp(trigger.start)).map(p => long ? p.high : p.low).filter(n => long ? n > trigger.high : n < trigger.low).sort((a, b) => long ? a - b : b - a);
        const target = targets[0] ?? null, risk = Math.abs(trigger.close - invalidation);
        out.legs[direction] = { zoneId: zone.id, kind: zone.kind, low: zone.low, high: zone.high, trigger: out.candle.direction === direction && (long ? trigger.close > zone.high : trigger.close < zone.low), invalidation, target, rewardRisk: target !== null && risk > 0 ? Math.abs(target - trigger.close) / risk : null };
    }
    return out;
}
const currentReview = (review: BiasReview | undefined, asOf: string, evidenceIds: string[]) => !!review && !!review.id && evidenceIds.length > 0 && JSON.stringify([...new Set(review.evidenceIds)].sort()) === JSON.stringify(evidenceIds) && stamp(review.cutoff) <= stamp(asOf) && stamp(review.validUntil) > stamp(asOf) && stamp(review.validUntil) > stamp(review.cutoff);
function calendarCurrent(risk: DailyRisk | undefined, asOf: string) {
    const age = risk ? stamp(asOf) - stamp(risk.assessedAt) : NaN;
    return !!risk && risk.state === 'review' && risk.calendarStatus === 'current' && Number.isFinite(age) && age >= 0 && age <= 90000;
}
export function assessDailyBias(pair: CurrencyBias | undefined, structure: SetupStructure | undefined, poi: PoiRow | undefined, risk: DailyRisk | undefined, asOf: string, reviews?: {
    geopolitical?: BiasReview;
    execution?: BiasReview;
}, riskEvidenceIds: string[] = []): DailyBias {
    const out: DailyBias = { rules: policy.version, direction: null, state: 'wait', grade: null, reason: 'Score unavailable', layers: { fundamental: 'unknown', technical: 'unknown', graphical: 'unknown' }, invalidation: null, target: null, rewardRisk: null, evidenceIds: [...new Set([...(pair?.evidenceIds ?? []), ...(structure?.evidenceIds ?? []), ...riskEvidenceIds])].sort() };
    if (pair?.status === 'not-applicable') {
        out.state = 'not-applicable';
        return out;
    }
    const gap=pair?.rawGap===undefined?pair?.gap:pair.rawGap;
    if (!pair || !['calculated', 'available'].includes(pair.status) || gap == null || !Number.isFinite(gap))
        return out;
    out.direction = currencyDirection(gap);
    out.layers.fundamental = out.direction;
    if (structure?.status === 'current') {
        const same = structure.trend === out.direction;
        out.layers.technical = structure.efficiency === null ? 'unknown' : structure.efficiency <= policy.chopMaximum ? 'range' : structure.trend === 'neutral' ? 'mixed' : same ? (structure.priceSide === out.direction ? 'aligned' : 'pullback') : out.direction==='neutral'?'unknown':structure.trend ? 'conflict' : 'unknown';
        out.layers.graphical = out.direction==='neutral'?'waiting':structure.candle?.direction === out.direction ? 'aligned' : !structure.candle ? 'unknown' : structure.candle.direction === 'neutral' ? 'waiting' : 'opposed';
    }
    if (out.direction === 'neutral') {
        out.reason = 'No score advantage';
        return out;
    }
    if (risk?.state === 'skip') {
        out.state = 'avoid';
        out.reason = 'Risk blocked';
        return out;
    }
    if (currentReview(reviews?.geopolitical, asOf, out.evidenceIds) && reviews!.geopolitical!.status === 'blocked') {
        out.state = 'avoid';
        out.reason = 'Risk blocked';
        return out;
    }
    // A gap in an unrelated POI does not invalidate a fully covered selected zone.
    const usablePoi=poi&&(poi.state==='current'||poi.state==='partial'&&poi.issues?.length>0&&poi.issues.every(issue=>issue==='poi-lifecycle-gap'));
    if (!structure || structure.status !== 'current' || !usablePoi) {
        out.reason = poi?.state === 'partial' ? 'Price coverage incomplete' : 'Update market data';
        return out;
    }
    if (out.layers.technical === 'conflict') {
        out.reason = 'Structure against bias';
        return out;
    }
    if (out.layers.technical === 'range') {
        out.reason = 'Range';
        return out;
    }
    if (out.layers.technical === 'mixed') {
        out.reason = 'Mixed structure';
        return out;
    }
    if (out.layers.technical !== 'aligned') {
        out.reason = out.layers.technical==='pullback'?'Pullback':'Wait for structure';
        return out;
    }
    const leg = structure.legs[out.direction];
    if (!leg) {
        out.reason = 'Wait for zone';
        return out;
    }
    out.invalidation = leg.invalidation;
    out.target = leg.target;
    out.rewardRisk = leg.rewardRisk;
    if (!leg.trigger || out.layers.graphical !== 'aligned') {
        out.reason = 'Wait for candle';
        return out;
    }
    if (!calendarCurrent(risk, asOf)) {
        out.reason = 'Check calendar';
        return out;
    }
    if (!currentReview(reviews?.geopolitical, asOf, out.evidenceIds)) {
        out.reason = 'Risk review pending';
        return out;
    }
    if (pair.status !== 'available' || !pair.publicationId) {
        out.reason = 'Fundamental review pending';
        return out;
    }
    if (leg.target === null || leg.rewardRisk === null || leg.rewardRisk <= 0 || !currentReview(reviews?.execution, asOf, out.evidenceIds) || reviews!.execution!.status !== 'clear') {
        out.reason = 'Check entry conditions';
        return out;
    }
    out.state = 'ready';
    out.grade = 'A++';
    out.reason = 'Aligned';
    return out;
}
// A retained ready state cannot outlive its calendar assessment.
export function visibleDailyBias(bias: DailyBias | undefined, risk: DailyRisk | undefined, now: string) {
    if (bias?.state !== 'ready')
        return bias;
    if (!calendarCurrent(risk, now))
        return { ...bias, state: 'wait' as const, grade: null, reason: 'Check calendar' };
    return bias;
}
