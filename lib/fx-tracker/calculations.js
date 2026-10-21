// Native calculation port. No DOM, network, global state or executable source data.
// Kept in JavaScript to preserve the legacy arithmetic; analysis.ts provides typed boundaries.
export function calculateTracker(input, now, researchOptions = {}) {
 let marketContext = null;
const PAIRS = [...new Set([
  'EUR/USD', 'GBP/USD', 'NZD/USD', 'AUD/USD', 'USD/CAD', 'USD/PLN', 'USD/JPY', 'USD/CHF',
  'USOIL', 'XAU/USD', 'XAG/USD', 'BTC/USD', 'ETH/USD',
  'SP500', 'NAS100', 'GER40', 'EU50',
  ...(researchOptions.extraPairs || []),
])];



const GLOBAL_ASSETS = new Set(['USOIL', 'SP500', 'NAS100', 'GER40', 'EU50']);

const CRYPTO = new Set(['BTC/USD', 'ETH/USD']);

const SYNTHETIC = new Set(['DXY']);


const PAIR_CURRENCIES = {
  'XAU/USD': ['USD'],
  'EUR/USD': ['EUR', 'USD'], 'GBP/USD': ['GBP', 'USD'], 'USD/JPY': ['USD', 'JPY'],
  'AUD/USD': ['AUD', 'USD'], 'USD/CAD': ['USD', 'CAD'], 'USD/CHF': ['USD', 'CHF'],
  'NZD/USD': ['NZD', 'USD'], 'USD/PLN': ['USD', 'PLN'],
  'USOIL': ['USD'], 'XAG/USD': ['USD'],
  'SP500': ['USD'], 'NAS100': ['USD'], 'GER40': ['EUR'], 'EU50': ['EUR'],
  'BTC/USD': ['USD'], 'ETH/USD': ['USD'],
  'DXY': ['USD'],
};

function parsePairValues(pair, values) {
  const todayStr = new Date(now).toISOString().slice(0,10);
  const acquiredAt=input.pairAcquiredAt?.[pair];
  const collected=acquiredAt===undefined?Date.parse(now):Date.parse(acquiredAt);
  const closedDate=date=>{const proof=researchOptions.sessions?.[pair]?.[date];return proof ? proof.closed===true&&Date.parse(proof.end)<=Date.parse(now) : Date.parse(date.slice(0,10)+'T00:00:00Z')+86400000<=Math.min(Date.parse(now),collected);};
  const isWeekday = ds => { const day = new Date(ds + 'T12:00:00').getDay(); return day !== 0 && day !== 6; };
  const isCrypto  = CRYPTO.has(pair);   // BTC/ETH trade weekends — keep Sat/Sun

  const candles = values
    .filter(v => (researchOptions.sessions?.[pair]?.[v.datetime] ? Date.parse(researchOptions.sessions[pair][v.datetime].start)<=Date.parse(now) : v.datetime.slice(0,10)<=todayStr)&&(isCrypto || isWeekday(v.datetime)))
    .map(v => ({
      date: v.datetime, o: +v.open, h: +v.high, l: +v.low, c: +v.close,
      live: !closedDate(v.datetime),
    }));
  if (!candles.length) return null;

  const closedCandles = candles.filter(c => !c.live);
  const atr14 = calcATR(closedCandles.length >= 2 ? closedCandles : candles, 14);
  const last5 = candles.slice(0, 5).reverse();                 // oldest → newest
  const weekH = Math.max(...last5.map(c => c.h));
  const weekL = Math.min(...last5.map(c => c.l));
  const monH  = Math.max(...candles.map(c => c.h));
  const monL  = Math.min(...candles.map(c => c.l));
  const pat   = last5.length >= 2 ? identifyPattern(last5[last5.length-2], last5[last5.length-1]) : null;
  const chs   = candles.length >= 2 ? chsBias(candles[1], candles[0]) : null;  // 2-candle daily bias
  const close = candles[0].c;
  return { pair, candles, closedCandles, last5, atr14, weekH, weekL, monH, monL,
           pat, chs, close, isLive: !!candles[0].live };
}

function computeSyntheticDXY() {
  const synthValues=syntheticDxyBars(rawOhlc);
  if(!synthValues.length)return;
  rawOhlc['DXY'] = synthValues;
  const parsed = parsePairValues('DXY', synthValues);
  if (parsed) ohlcData['DXY'] = parsed;
}

function chsBias(c1, c2) {
  const top = Math.max(c1.o, c1.c), bot = Math.min(c1.o, c1.c);
  if (c2.c > top) return { sig: 'long',  label: 'Long ▲' };
  if (c2.c < bot) return { sig: 'short', label: 'Short ▼' };
  return { sig: 'skip', label: 'Skip →' };
}

const DOW = ['Su', 'M', 'T', 'W', 'Th', 'F', 'Sa'];

function chsBiasSeries(candles, n) {
  const out = [];
  if (!candles) return out;
  for (let i = 0; i < n && i + 1 < candles.length; i++) {
    const ds = candles[i].date || '';
    out.push({
      date: ds.slice(5, 10),
      dow:  DOW[new Date(ds.slice(0, 10) + 'T12:00:00').getDay()] || '',
      sig:  chsBias(candles[i + 1], candles[i]).sig,
      live: !!candles[i].live,
    });
  }
  return out;   // newest-first
}

function computeVolatility(d) {
  const last     = d.candles[0];                       // current LIVE D1 when available
  const lastRange = last.h - last.l;
  const expansion = d.atr14 > 0 ? lastRange / d.atr14 : 0;
  // Short-window ATR vs the 14-day baseline → is volatility rising or falling?
  const atrCandles = d.closedCandles?.length >= 2 ? d.closedCandles : d.candles;
  const recentATR = calcATR(atrCandles, 5);
  const atrTrend  = d.atr14 > 0 ? recentATR / d.atr14 : 1;
  // 5-day range vs ATR → tight coil = breakout potential
  const weekRange  = d.weekH - d.weekL;
  const compression = d.atr14 > 0 ? weekRange / d.atr14 : 99;
  // ~5 closed-day % change → directional momentum (used for currency strength)
  const n = Math.min(5, d.candles.length - 1);
  const ref = n >= 1 ? d.candles[n].c : last.c;
  const momentum = ref ? (last.c - ref) / ref * 100 : 0;
  const closed = d.closedCandles?.length ? d.closedCandles : d.candles.filter(c => !c.live);
  const maSet = closed.slice(0, 20);
  const ma20 = maSet.length === 20 ? maSet.reduce((s, c) => s + c.c, 0) / maSet.length : null;
  const ma20Dist = ma20 ? (last.c - ma20) / ma20 * 100 : null;
  const erN = Math.min(10, d.candles.length - 1);
  let path = 0;
  for (let i = 0; i < erN; i++) path += Math.abs(d.candles[i].c - d.candles[i + 1].c);
  const efficiency = erN && path ? Math.abs(last.c - d.candles[erN].c) / path : 0;
  return { expansion, atrTrend, compression, momentum, ma20, ma20Dist, efficiency };
}

function signedPct(x, digits = 1) {
  return `${x >= 0 ? '+' : ''}${x.toFixed(digits)}%`;
}

function riskBreadth() {
  const rows = ['SP500', 'NAS100'].filter(p => ohlcData[p]).map(p => ({
    pair: p, momentum: computeVolatility(ohlcData[p]).momentum,
  }));
  return { rows, positive: rows.filter(x => x.momentum > 0.15).length };
}

function rollingCorrelation(pairA, pairB, lookback = 20) {
  const a = (ohlcData[pairA]?.candles || []).filter(c => !c.live);
  const b = (ohlcData[pairB]?.candles || []).filter(c => !c.live);
  const am = new Map(a.map(c => [c.date.slice(0, 10), c.c]));
  const bm = new Map(b.map(c => [c.date.slice(0, 10), c.c]));
  const dates = [...am.keys()].filter(d => bm.has(d)).sort().slice(-(lookback + 1));
  if (dates.length < lookback + 1) return null;
  const ar = [], br = [];
  for (let i = 1; i < dates.length; i++) {
    const ap = am.get(dates[i - 1]), bp = bm.get(dates[i - 1]);
    ar.push((am.get(dates[i]) - ap) / ap);
    br.push((bm.get(dates[i]) - bp) / bp);
  }
  const mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
  const ma = mean(ar), mb = mean(br);
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < ar.length; i++) {
    const da = ar[i] - ma, db = br[i] - mb;
    cov += da * db; va += da * da; vb += db * db;
  }
  return va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : null;
}

function eventsForPair(pair) {
  const ccys = PAIR_CURRENCIES[pair] || (researchOptions.extraPairs?.includes(pair) ? pair.split('/') : []);
  return todayEvents.filter(e => ccys.includes(e.currency));
}

function computeCurrencyStrength(excludePair = null) {
  const agg = {};
  const add = (ccy, m) => { (agg[ccy] = agg[ccy] || { sum: 0, n: 0 }); agg[ccy].sum += m; agg[ccy].n++; };
  PAIRS.forEach(pair => {
    if (pair === excludePair || !ohlcData[pair] || CRYPTO.has(pair) || pair === 'XAU/USD' || pair === 'XAG/USD' || GLOBAL_ASSETS.has(pair)) return;
    const [base, quote] = pair.split('/');
    const m = computeVolatility(ohlcData[pair]).momentum;
    add(base, m); add(quote, -m);
  });
  const ranking = Object.entries(agg)
    .map(([ccy, o]) => ({ ccy, avg: o.sum / o.n }))
    .sort((a, b) => b.avg - a.avg);
  const rankMap = {};
  ranking.forEach((x, i) => { rankMap[x.ccy] = { rank: i + 1, avg: x.avg }; });
  return { ranking, rankMap, total: ranking.length };
}

function scoreFactor(x, deadband = 0.15, weight = 1) {
  return Math.abs(x ?? 0) > deadband ? Math.sign(x) * weight : 0;
}

function closeBiasScore(pair, weight = 0.75) {
  const sig = ohlcData[pair]?.chs?.sig;
  return sig === 'long' ? weight : sig === 'short' ? -weight : 0;
}

function biasFromScore(score, v, events) {
  const hasHigh = events.some(e => e.impact === 'high');
  const hasMedium = events.some(e => e.impact === 'medium');
  let threshold = 2 + (hasHigh ? 1 : hasMedium ? 0.25 : 0);
  if (v.efficiency <= 0.20) threshold += 0.5;
  return score >= threshold ? 'Long' : score <= -threshold ? 'Short' : 'Sideways';
}

function macroPairScore(pair, read) {
  if (!read || !pair.includes('/')) return 0;
  const [base, quote] = pair.split('/');
  const leg = ccy => {
    const x = read.byCcy[ccy];
    if (!x || x.basis !== 'real' || x.lean === 'neutral') return 0;
    return x.lean === 'hawk' ? 0.75 : -0.75;
  };
  return leg(base) - leg(quote);
}

function structureReason(v) {
  const ma = v.ma20Dist === null ? 'MA20 unavailable'
    : `${v.ma20Dist >= 0 ? 'above' : 'below'} MA20 by ${Math.abs(v.ma20Dist).toFixed(1)}%`;
  const quality = v.efficiency >= 0.45 ? 'persistent trend'
    : v.efficiency <= 0.20 ? 'noisy market' : 'mixed structure';
  return `Momentum ${signedPct(v.momentum)}/5D; ${ma}; ER10 ${v.efficiency.toFixed(2)} — ${quality}`;
}

function closeBiasReason(pair, v) {
  const sig = ohlcData[pair]?.chs?.sig;
  const bias = sig === 'long' ? 'long' : sig === 'short' ? 'short' : 'neutral';
  const vol = v.atrTrend >= 1.12 ? 'ATR rising' : v.atrTrend <= 0.88 ? 'ATR falling' : 'ATR stable';
  return `D1 close-bias — ${bias}; ${vol}`;
}

function narrativeHtml(bias, reasons) {
  const cls = bias === 'Long' ? 'long' : bias === 'Short' ? 'short' : 'sideways';
  return `<div class="narrative">
    <div class="narrative-bias">Bias - <strong class="${cls}">${bias}</strong></div>
    <div class="narrative-label">Reasons:</div>
    <ul>${reasons.slice(0, 3).map(x => `<li>${x}</li>`).join('')}</ul>
  </div>`;
}

function narrativePlain(html) {
  return html.replace(/<li>/g, '- ').replace(/<\/li>/g, '\n')
    .replace(/<\/div>/g, '\n').replace(/<[^>]+>/g, '')
    .split('\n').map(line => line.trim()).filter(Boolean).join('\n');
}

function buildSmartVerdict(pair, v, events, strength, read) {
  const dxy = ohlcData.DXY ? computeVolatility(ohlcData.DXY) : null;
  const chsScore = researchOptions.excludeTwoCandle === true ? 0 : closeBiasScore(pair);

  if (pair === 'DXY') {
    const usd = strength.rankMap.USD;
    const breadth = usd?.avg ?? 0;
    const score = scoreFactor(v.momentum) + scoreFactor(v.ma20Dist) + chsScore + scoreFactor(breadth, 0.15, 0.75);
    const bias = biasFromScore(score, v, events);
    return narrativeHtml(bias, [
      structureReason(v),
      usd ? `USD breadth ${signedPct(usd.avg)}/5D; rank ${usd.rank}/${strength.total}` : 'USD breadth unavailable',
      closeBiasReason(pair, v),
    ]);
  }

  if (CRYPTO.has(pair)) {
    const breadth = riskBreadth();
    const riskAllUp = breadth.rows.length && breadth.positive === breadth.rows.length;
    const riskAllDown = breadth.rows.length && breadth.positive === 0;
    const regime = marketContext?.regime?.risk || 'N/A';
    let score = scoreFactor(v.momentum, 0.30) + scoreFactor(v.ma20Dist, 0.30) + chsScore + macroPairScore(pair, read);
    if (dxy) score -= scoreFactor(dxy.momentum, 0.15, 0.75);
    if (riskAllUp) score += 0.5;
    if (riskAllDown) score -= 0.5;
    if (regime === 'ON') score += 0.5;
    if (regime === 'OFF') score -= 0.5;
    const bias = biasFromScore(score, v, events);
    const corrDxy = rollingCorrelation(pair, 'DXY', 20);
    const dxyReason = dxy
      ? `DXY ${signedPct(dxy.momentum)}/5D${corrDxy === null ? '' : `; 20D correlation ${corrDxy >= 0 ? '+' : ''}${corrDxy.toFixed(2)}`}`
      : 'DXY unavailable';
    const riskReason = breadth.rows.length
      ? `Risk breadth: ${breadth.rows.map(x => `${x.pair} ${signedPct(x.momentum)}`).join(', ')}; regime ${regime}`
      : `Risk breadth unavailable; regime ${regime}`;
    return narrativeHtml(bias, [structureReason(v), dxyReason, riskReason]);
  }

  if (pair === 'XAU/USD' || pair === 'XAG/USD') {
    let score = scoreFactor(v.momentum, 0.20) + scoreFactor(v.ma20Dist, 0.20) + chsScore + macroPairScore(pair, read);
    if (dxy) score -= scoreFactor(dxy.momentum, 0.15, 0.75);
    const bias = biasFromScore(score, v, events);
    return narrativeHtml(bias, [
      structureReason(v),
      dxy ? `DXY ${signedPct(dxy.momentum)}/5D — ${dxy.momentum > 0.15 ? 'headwind for metals' : dxy.momentum < -0.15 ? 'supportive for metals' : 'neutral backdrop'}` : 'DXY unavailable',
      closeBiasReason(pair, v),
    ]);
  }

  if (GLOBAL_ASSETS.has(pair)) {
    const regime = marketContext?.regime?.risk || 'N/A';
    let score = scoreFactor(v.momentum, 0.20) + scoreFactor(v.ma20Dist, 0.20) + chsScore;
    if (regime === 'ON') score += 0.5;
    if (regime === 'OFF') score -= 0.5;
    const bias = biasFromScore(score, v, events);
    return narrativeHtml(bias, [
      structureReason(v),
      closeBiasReason(pair, v),
      `Market regime — RISK ${regime}`,
    ]);
  }

  const [base, quote] = pair.split('/');
  const independent = computeCurrencyStrength(pair).rankMap.USD;
  const expected = independent ? (base === 'USD' ? independent.avg : quote === 'USD' ? -independent.avg : 0) : 0;
  const score = scoreFactor(v.momentum) + scoreFactor(v.ma20Dist) + chsScore +
    scoreFactor(expected, 0.15) + macroPairScore(pair, read);
  const bias = biasFromScore(score, v, events);
  const usdDirection = expected > 0.15 ? 'supports upside in the pair'
    : expected < -0.15 ? 'pressures the pair' : 'neutral for the pair';
  return narrativeHtml(bias, [
    structureReason(v),
    independent ? `USD breadth excluding this pair ${signedPct(independent.avg)}/5D — ${usdDirection}` : 'USD breadth unavailable',
    closeBiasReason(pair, v),
  ]);
}

const CENTRAL_BANK = {
  USD: 'Federal Reserve', EUR: 'ECB', GBP: 'Bank of England', JPY: 'Bank of Japan',
  AUD: 'RBA', NZD: 'RBNZ', CAD: 'Bank of Canada', CHF: 'SNB',
};

function eventType(title) {
  const t = title.toLowerCase();
  if (/rate decision|interest rate|cash rate|bank rate|official cash/.test(t)) return { k: 'policy rate',      w: 7, inv: false };
  if (/\badp\b/.test(t))                                                        return { k: 'employment (ADP)', w: 5, inv: false };
  if (/non-?farm|payroll|employment change|jobs/.test(t))                      return { k: 'employment',       w: 6, inv: false };
  if (/unemployment|jobless|claims/.test(t))                                    return { k: 'employment',       w: 5, inv: true  };
  if (/cpi|inflation|ppi|price index/.test(t))                                  return { k: 'inflation',        w: 6, inv: false };
  if (/gdp/.test(t))                                                            return { k: 'GDP growth',       w: 5, inv: false };
  if (/pmi|ism/.test(t))                                                        return { k: 'activity',         w: 4, inv: false };
  if (/retail sales/.test(t))                                                   return { k: 'consumer',         w: 4, inv: false };
  if (/speaks|speech|testimony|press conf|member|governor/.test(t))            return { k: 'speech',           w: 2, inv: false };
  return { k: 'data', w: 3, inv: false };
}

function parseNum(s) {
  if (s == null || s === '') return null;
  let t = String(s).trim().replace('%', ''), mult = 1;
  const suf = t.slice(-1).toLowerCase();
  if (suf === 'k') { mult = 1e3; t = t.slice(0, -1); }
  else if (suf === 'm') { mult = 1e6; t = t.slice(0, -1); }
  else if (suf === 'b') { mult = 1e9; t = t.slice(0, -1); }
  const n = parseFloat(t);
  return isNaN(n) ? null : n * mult;
}

function evalSurprise(ev) {
  const a = parseNum(ev.actual), f = parseNum(ev.forecast);
  if (a === null || f === null) return null;
  const inverted = /unemployment|jobless|claims/i.test(ev.title);
  const diff = a - f;
  const eps = Math.max(Math.abs(f) * 0.03, 1e-9);   // ~3% tolerance = "in line"
  const dir = Math.abs(diff) <= eps ? 'inline' : diff > 0 ? 'beat' : 'miss';
  const pct = f !== 0 ? diff / Math.abs(f) * 100 : 0;
  return { actual: ev.actual, forecast: ev.forecast, dir, pct, inverted };
}

function computeMacroRead(strength) {
  const byCcy = {}, facts = [];
  strength.ranking.forEach(({ ccy, avg }, i) => {
    const evs  = weekEvents.filter(e => e.currency === ccy);
    const bank = CENTRAL_BANK[ccy] || ccy;
    const past = evs.filter(e => e.past && e.impact === 'high');
    const next = evs.filter(e => !e.past && (e.impact === 'high' || e.impact === 'medium'))
                    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const key = past.slice().sort((a, b) =>
      (b.actual ? 1 : 0) - (a.actual ? 1 : 0) || eventType(b.title).w - eventType(a.title).w)[0];
    const surprise = key ? evalSurprise(key) : null;
    let lean = 'na', basis = 'none', factHtml = '', factShort = '';
    const keyTitle = key ? key.title.replace(/ \(.*\)/, '') : '';
    if (surprise) {
      basis = 'real';
      const hawk = surprise.dir !== 'inline' && ((surprise.dir === 'beat') !== surprise.inverted);
      lean = surprise.dir === 'inline' ? 'neutral' : hawk ? 'hawk' : 'dov';
      const sp = surprise.dir !== 'inline' ? ` ${surprise.pct >= 0 ? '+' : ''}${surprise.pct.toFixed(0)}%` : '';
      const badge = surprise.dir === 'inline' ? `<span class="sb in">in line</span>`
                  : surprise.dir === 'beat'   ? `<span class="sb up">above${sp}</span>`
                  :                             `<span class="sb dn">below${sp}</span>`;
      factHtml  = `<b>${keyTitle}: ${surprise.actual} vs ${surprise.forecast}</b> ${badge}`;
      factShort = `${keyTitle} ${surprise.actual} vs ${surprise.forecast}`;
      facts.push({ ccy, html: factHtml, lean, bank });
    } else if (key) {
      basis = 'calendar';
      lean = 'na';
    }
    byCcy[ccy] = {
      ccy, avg, rank: i + 1, emoji: i === 0 ? '💪' : i === strength.ranking.length - 1 ? '🩸' : '',
      lean, basis, factHtml, factShort, keyTitle, bank, hasEvents: evs.length > 0,
      nextEvent: next[0] || null,
      nextTxt: next.length ? `${next[0].title.replace(/ \(.*\)/, '')} ${next[0].date.slice(5)} ${next[0].time}` : '',
    };
  });
  return { byCcy, facts, ranking: strength.ranking };
}

function classifyPair(pair, strength, read) {
  const v       = computeVolatility(ohlcData[pair]);
  const events  = eventsForPair(pair);
  const hasHigh = events.some(e => e.impact === 'high');
  const hasMed  = events.some(e => e.impact === 'medium');

  const expanded = v.expansion >= 1.5;
  const rising   = v.atrTrend  >= 1.12;
  const coiling  = v.compression < 1.4;

  // Continuous hotness score (used only for ranking). News dominates, then raw
  // range expansion, with small bonuses — so pairs never tie on integers.
  let score = 0;
  score += hasHigh ? 3 : hasMed ? 1.5 : 0;  // catalyst weight
  score += v.expansion;                      // continuous volatility (~1.0–2.5)
  score += rising  ? 0.5 : 0;
  score += coiling ? 0.5 : 0;

  // Badge/state from news + volatility; verdict explains the WHY (currency strength).
  let cls, badge;
  if (hasHigh && (coiling || rising || expanded)) { cls = 'ready'; badge = '🧨 Ready to move'; }
  else if (expanded || rising)                    { cls = 'hot';   badge = '🔥 High volatility'; }
  else if (hasHigh || hasMed)                     { cls = 'elev';  badge = '⚡ Elevated uncertainty'; }
  else if (coiling)                               { cls = 'coil';  badge = '🌀 Compression'; }
  else                                            { cls = 'calm';  badge = '😴 Quiet'; }

  const verdict = buildSmartVerdict(pair, v, events, strength, read);
  return { pair, v, events, score, cls, badge, verdict };
}

function calcATR(candles, period) {
  const trs = [];
  for (let i = 0; i < Math.min(candles.length - 1, period); i++) {
    const c = candles[i], prev = candles[i+1];
    trs.push(Math.max(c.h - c.l, Math.abs(c.h - prev.c), Math.abs(c.l - prev.c)));
  }
  return trs.length ? trs.reduce((a,b) => a+b, 0) / trs.length : 0;
}

function identifyPattern(prev, curr) {
  const pBody = Math.abs(curr.c - curr.o);
  const pRange = curr.h - curr.l;
  if (pRange === 0) return 'doji';

  const bodyRatio  = pBody / pRange;
  const upperWick  = curr.h - Math.max(curr.o, curr.c);
  const lowerWick  = Math.min(curr.o, curr.c) - curr.l;
  const isBull     = curr.c > curr.o;
  const isBear     = curr.c < curr.o;
  const prevIsBull = prev.c > prev.o;
  const prevIsBear = prev.c < prev.o;
  const prevBody   = Math.abs(prev.c - prev.o);

  // Sweep patterns (current high > prev high but close bearish)
  if (curr.h > prev.h && isBear && upperWick > pBody * 1.5)
    return 'bsl_sweep';
  if (curr.l < prev.l && isBull && lowerWick > pBody * 1.5)
    return 'ssl_sweep';
  // Engulfing
  if (isBull && prevIsBear && pBody > prevBody * 0.9)
    return 'engulfing_bull';
  if (isBear && prevIsBull && pBody > prevBody * 0.9)
    return 'engulfing_bear';
  // Harami
  if (isBull && prevIsBear && pBody < prevBody * 0.55)
    return 'harami_bull';
  if (isBear && prevIsBull && pBody < prevBody * 0.55)
    return 'harami_bear';
  // Marubozu
  if (bodyRatio > 0.82 && isBull) return 'marubozu_bull';
  if (bodyRatio > 0.82 && isBear) return 'marubozu_bear';
  // Shooting star / hammer
  if (upperWick > pBody * 2 && lowerWick < pBody * 0.5 && isBear) return 'shooting_star';
  if (lowerWick > pBody * 2 && upperWick < pBody * 0.5 && isBull) return 'hammer';
  // Strong body
  if (bodyRatio > 0.55 && isBull) return 'strong_body_bull';
  if (bodyRatio > 0.55 && isBear) return 'strong_body_bear';
  // Doji
  if (bodyRatio < 0.1) return 'doji';
  return isBull ? 'normal_bull' : 'normal_bear';
}

let ohlcData = {}, rawOhlc = {}, todayEvents = [], weekEvents = [];
function evaluate(input) {
 rawOhlc = structuredClone(input.pairs); todayEvents = input.todayEvents || []; weekEvents = input.weekEvents || [];
 marketContext = input.context || null;
 for (const pair of PAIRS) { if (rawOhlc[pair]?.length) { const parsed = parsePairValues(pair, rawOhlc[pair]); if (parsed) ohlcData[pair] = parsed; } }
 computeSyntheticDXY();
 const strength = computeCurrencyStrength(), macroRead = computeMacroRead(strength);
 const sorted = [...SYNTHETIC, ...PAIRS].filter(pair => ohlcData[pair]).map(pair => classifyPair(pair,strength,macroRead)).sort((a,b)=>b.score-a.score);
 const cards = [...sorted.filter(c=>SYNTHETIC.has(c.pair)), ...sorted.filter(c=>!SYNTHETIC.has(c.pair))];
 return { strength, macroRead, order:cards.map(c=>c.pair), activeOrder:cards.filter(c=>['ready','hot','elev','coil'].includes(c.cls)).map(c=>c.pair), cards:cards.map(c=>{const d=ohlcData[c.pair];return {pair:c.pair,metrics:c.v,score:c.score,state:c.cls,badge:c.badge,verdict:narrativePlain(c.verdict),atr14:d.atr14,isLive:d.isLive,pattern:d.pat,closeBias:d.chs,biasStrip:chsBiasSeries(d.candles,10),candleCount:d.candles.length,closedCount:d.closedCandles.length,latest:d.candles[0]};}) };
}

 return evaluate(input);
}

export function syntheticDxyBars(pairs) {
 const DXY_K=55.1557;
 const DXY_DEPS=['EUR/USD','USD/JPY','GBP/USD','USD/CAD','USD/CHF'];
  if (!DXY_DEPS.every(p => pairs[p] && pairs[p].length)) return [];
  const maps = {};
  DXY_DEPS.forEach(p => {
    maps[p] = {};
    pairs[p].forEach(v => { maps[p][v.datetime.slice(0, 10)] = v; });
  });
  const dates = Object.keys(maps['EUR/USD']).filter(d => DXY_DEPS.every(p => maps[p][d]));
  if (!dates.length) return [];

  const dxy = (eur, jpy, gbp, cad, chf) =>
    DXY_K * Math.pow(eur, -0.576) * Math.pow(jpy, 0.136) * Math.pow(gbp, -0.119)
           * Math.pow(cad,  0.091) * Math.pow(chf,  0.036);

  return dates.sort().reverse().map(d => {
    const e = maps['EUR/USD'][d], j = maps['USD/JPY'][d], g = maps['GBP/USD'][d],
          c = maps['USD/CAD'][d], f = maps['USD/CHF'][d];
    return {
      datetime: d,
      open:  dxy(+e.open,  +j.open,  +g.open,  +c.open,  +f.open ).toFixed(3),
      high:  dxy(+e.low,   +j.high,  +g.low,   +c.high,  +f.high ).toFixed(3),  // USD strongest
      low:   dxy(+e.high,  +j.low,   +g.high,  +c.low,   +f.low  ).toFixed(3),  // USD weakest
      close: dxy(+e.close, +j.close, +g.close, +c.close, +f.close).toFixed(3),
    };
  });

}
