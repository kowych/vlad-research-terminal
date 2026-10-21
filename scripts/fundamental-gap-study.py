"""Frozen offline magnitude/selection study. No database, network or model calls."""
import argparse
import bisect
import calendar
import hashlib
import itertools
import json
import math
import random
import statistics
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG = 'data/fundamental-gap-study-v1.json'
FILES = [CONFIG, 'data/monetary-support-v1.json', 'scripts/fundamental-gap-study.py']


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load(path):
    return json.loads(path.read_text())


def mean(values):
    values = [x for x in values if x is not None]
    return statistics.mean(values) if values else None


def shift(s, months):
    d = date.fromisoformat(s)
    y, m = divmod(d.year * 12 + d.month - 1 + months, 12)
    return date(y, m + 1, min(d.day, calendar.monthrange(y, m + 1)[1])).isoformat()


def ranks(xs):
    xs = [round(v, 10) for v in xs]
    out = [0.] * len(xs)
    order = sorted(range(len(xs)), key=xs.__getitem__)
    i = 0
    while i < len(xs):
        j = i + 1
        while j < len(xs) and xs[order[j]] == xs[order[i]]:
            j += 1
        for k in order[i:j]:
            out[k] = (i + j - 1) / 2
        i = j
    return out


def spearman(xs, ys):
    if len(xs) < 3:
        return None
    x, y = ranks(xs), ranks(ys)
    a, b = mean(x), mean(y)
    vx, vy = sum((v-a)**2 for v in x), sum((v-b)**2 for v in y)
    return sum((u-a)*(v-b) for u, v in zip(x, y)) / math.sqrt(vx*vy) if vx*vy else None


def sign(v, tolerance=1e-10):
    return 0 if abs(v) <= tolerance else (1 if v > 0 else -1)


class Panel:
    def __init__(self, data, config, method):
        self.data, self.config, self.method = data, config, method
        self.currencies = config['currencies']
        self.rate_dates, self.fx = {}, {}
        for c in self.currencies:
            for kind in ['rates', 'fx']:
                pts = data[kind][c]
                assert pts and all(p.get('id') and math.isfinite(p['value']) for p in pts)
                assert all(a['date'] < b['date'] for a, b in zip(pts, pts[1:]))
                if kind == 'fx':
                    assert all(p['value'] > 0 for p in pts)
            self.rate_dates[c] = [p['date'] for p in data['rates'][c]]
            self.fx[c] = {p['date']: p for p in data['fx'][c]}
        self.dates = sorted(set.intersection(*(set(self.fx[c]) for c in self.currencies)))
        self.firsts = {}
        for d in self.dates:
            self.firsts.setdefault(d[:7], d)

    def rate(self, c, cutoff):
        i = bisect.bisect_right(self.rate_dates[c], cutoff)-1
        if i < 0:
            return None
        p = self.data['rates'][c][i]
        age = (date.fromisoformat(cutoff)-date.fromisoformat(p['date'])).days
        return p if age <= (10000 if c == 'EUR' else self.method['maximumReferenceAgeDays']) else None

    def score(self, cutoff):
        past = shift(cutoff, -self.method['changeLookbackMonths'])
        facts = {c: {'now': self.rate(c, cutoff), 'before': self.rate(c, past)} for c in self.currencies}
        if any(not p['now'] or not p['before'] for p in facts.values()):
            return None
        rates = {c: p['now']['value'] for c, p in facts.items()}
        changes = {c: p['now']['value']-p['before']['value'] for c, p in facts.items()}
        m, d = statistics.median(rates.values()), statistics.median(changes.values())
        scores = {c: max(0, min(10, self.method['center'] + self.method['levelCoefficient']*(rates[c]-m) + self.method['changeCoefficient']*(changes[c]-d))) for c in self.currencies}
        return dict(cutoff=cutoff, past=past, facts=facts, scores=scores)

    def decision(self, entry):
        cutoff = (date.fromisoformat(entry)-timedelta(days=self.config['policyLagCalendarDays'])).isoformat()
        now, prior = self.score(cutoff), self.score(shift(cutoff, -self.config['scoreChangeMonths']))
        if not now or not prior:
            return None
        return dict(entry=entry, now=now, prior=prior, changes={c: now['scores'][c]-prior['scores'][c] for c in self.currencies})

    def cross(self, base, quote, start, end):
        # Input values are USD per currency unit, not native ECB units per EUR.
        f = self.fx
        v = 100*math.log((f[base][end]['value']/f[quote][end]['value'])/(f[base][start]['value']/f[quote][start]['value']))
        return 0. if abs(v) <= self.config['zeroTolerance'] else v

    def rows(self):
        rows, skips, decisions = [], [], {}
        for month, entry in self.firsts.items():
            period = next((p for p, (a, b) in self.config['periods'].items() if a <= month <= b), None)
            if not period:
                continue
            decision = self.decision(entry)
            if not decision:
                skips.append(dict(month=month, reason='policy-history-gap'))
                continue
            decisions[entry] = decision
            i = bisect.bisect_left(self.dates, entry)
            window = self.dates[max(0, i-self.config['riskLookbackSessions']-1):i]
            j = bisect.bisect_right(self.dates, shift(entry, -self.config['momentumMonths']))-1
            if len(window) != self.config['riskLookbackSessions']+1 or j < 0 or (date.fromisoformat(shift(entry, -self.config['momentumMonths']))-date.fromisoformat(self.dates[j])).days > 10:
                skips.append(dict(month=month, reason='price-history-gap'))
                continue
            for h in self.config['horizonsMonths']:
                exit_day = self.firsts.get(shift(month+'-01', h)[:7])
                end_month = self.config['periods'][period][1]
                if shift(month+'-01', h) > shift(end_month+'-01', 1):
                    skips.append(dict(month=month, horizon=h, reason='period-boundary-purge'))
                    continue
                if not exit_day:
                    skips.append(dict(month=month, horizon=h, reason='forward-price-gap'))
                    continue
                for a, b in itertools.combinations(sorted(self.currencies), 2):
                    sigma = statistics.stdev(self.cross(a, b, x, y) for x, y in zip(window, window[1:]))
                    assert sigma > 0, 'Zero risk history: '+a+'/'+b
                    scale = sigma*math.sqrt(self.config['riskSessionsPerMonth']*h)
                    outcome = self.cross(a, b, entry, exit_day)
                    f = dict(level=decision['now']['scores'][a]-decision['now']['scores'][b], change=decision['changes'][a]-decision['changes'][b], policy=decision['now']['facts'][a]['now']['value']-decision['now']['facts'][b]['now']['value'], momentum=self.cross(a, b, self.dates[j], window[-1]))
                    rows.append(dict(period=period, month=month, entry=entry, exit=exit_day, horizon=h, phase=(int(month[5:])-1)%h, pair=a+'/'+b, features=f, logReturnPct=outcome, riskScalePct=scale, normalizedReturn=outcome/scale, riskStart=window[0], riskEnd=window[-1], momentumStart=self.dates[j]))
        return rows, decisions, skips


def interval(values, config):
    # Keep the full calendar sequence, including dates with undefined IC.
    if len(values) < config['minimumMonths']:
        return None
    rng = random.Random(config['seed'])
    samples, n, block = [], len(values), config['blockMonths']
    for _ in range(config['replicates']):
        picked = []
        while len(picked) < n:
            start = rng.randrange(n)
            picked.extend(values[(start+j)%n] for j in range(min(block, n-len(picked))))
        v = mean(picked)
        if v is not None:
            samples.append(v)
    samples.sort()
    return [samples[int(.025*(len(samples)-1))], samples[math.ceil(.975*(len(samples)-1))]] if samples else None


def magnitude_ic(rows, feature):
    active = [r for r in rows if sign(r['features'][feature])]
    return spearman([abs(r['features'][feature]) for r in active], [sign(r['features'][feature])*r['normalizedReturn'] for r in active])


def currency_ic(rows, feature, currencies):
    # Reconstruct each currency versus its six peers. Invariant to pair orientation.
    features, returns = [], []
    for c in currencies:
        legs = [(r, 1 if r['pair'].split('/')[0] == c else -1) for r in rows if c in r['pair'].split('/')]
        assert len(legs) == len(currencies)-1
        features.append(mean([s*r['features'][feature] for r, s in legs]))
        returns.append(mean([s*r['logReturnPct'] for r, s in legs]))
    return spearman(features, returns)


def summarize(rows, config):
    out = []
    for period in config['periods']:
        for h in config['horizonsMonths']:
            eligible = [r for r in rows if r['period'] == period and r['horizon'] == h]
            groups = defaultdict(list)
            for r in eligible:
                groups[r['entry']].append(r)
            dates = sorted(groups)
            for feature in ['level', 'change', 'policy', 'momentum']:
                values = [magnitude_ic(groups[d], feature) for d in dates]
                currency_values = [currency_ic(groups[d], feature, config['currencies']) for d in dates]
                record = dict(period=period, horizon=h, feature=feature, observations=len(eligible), dates=len(dates), icDates=sum(v is not None for v in values), strengthIC=mean(values), strengthICInterval=interval(values, config['bootstrap']), phases={str(p): mean([v for d, v in zip(dates, values) if groups[d][0]['phase'] == p]) for p in range(h)})
                record.update(currencyRankIC=mean(currency_values), currencyRankICInterval=interval(currency_values, config['bootstrap']))
                if feature in config['thresholds']:
                    t = config['thresholds'][feature]
                    active = [r for r in eligible if sign(r['features'][feature])]
                    selected = [r for r in active if abs(r['features'][feature])+1e-10 >= t]
                    metric = lambda a: dict(n=len(a), hitPct=100*mean([int(sign(r['features'][feature])*r['logReturnPct'] > 0) for r in a]) if a else None, meanSignedSpotLogPct=mean([sign(r['features'][feature])*r['logReturnPct'] for r in a]), meanSignedRiskUnits=mean([sign(r['features'][feature])*r['normalizedReturn'] for r in a]))
                    diffs = [sum(-sign(r['features'][feature])*r['normalizedReturn'] for r in groups[d] if 0 < abs(r['features'][feature])+1e-10 < t)/len(groups[d]) for d in dates]
                    record.update(baseline=metric(active), selected=metric(selected), selectionDeltaPerEligibleRiskUnit=mean(diffs), selectionDeltaInterval=interval(diffs, config['bootstrap']), bins={label: metric([r for r in active if lo <= abs(r['features'][feature])+1e-10 < hi]) for label, lo, hi in [('small', 0, t), ('medium', t, 2*t), ('large', 2*t, math.inf)]})
                out.append(record)
    return out


def setup_comparison(trades, panel, config):
    records, excluded = [], Counter()
    maximum = min(panel.data['rates'][c][-1]['date'] for c in panel.currencies)
    for index, r in enumerate(trades[config['setupArm']]):
        if r['kind'] != config['setupKind']:
            excluded['no-sweep'] += 1
            continue
        a, b = r['sym'][:3], r['sym'][3:]
        if a not in panel.currencies or b not in panel.currencies:
            excluded['unsupported-currency'] += 1
            continue
        if r['day'] > maximum:
            excluded['outside-policy-input-history'] += 1
            continue
        d = panel.decision(r['day'])
        if not d:
            excluded['policy-history-gap'] += 1
            continue
        assert r['dir'] in [-1, 1] and r['risk_over_spread'] >= 10 and math.isfinite(r['R'])
        f = dict(level=d['now']['scores'][a]-d['now']['scores'][b], change=d['changes'][a]-d['changes'][b])
        record = dict(index=index, **r, cutoff=d['now']['cutoff'], features=f, accepted={k: sign(v) == r['dir'] and abs(v)+1e-10 >= config['thresholds'][k] for k, v in f.items()})
        records.append(record)
    summary = dict(sourceTrades=len(trades[config['setupArm']]), eligible=len(records), exclusions=dict(excluded), months=len({r['day'][:7] for r in records}), arms=[])
    for slip in config['setupSlippageSpreadMultiples']:
        value = lambda r: r['R']-slip/r['risk_over_spread']
        for arm in ['baseline', 'level', 'change']:
            selected = [r for r in records if arm == 'baseline' or r['accepted'][arm]]
            total, baseline = sum(value(r) for r in selected), sum(value(r) for r in records)
            summary['arms'].append(dict(arm=arm, extraSlippageSpreads=slip, accepted=len(selected), rejected=len(records)-len(selected), meanRPerAccepted=mean([value(r) for r in selected]), totalR=total, deltaTotalR=total-baseline, deltaRPerEligible=(total-baseline)/len(records) if records else None, perPair={sym: dict(eligible=sum(r['sym'] == sym for r in records), accepted=sum(r['sym'] == sym for r in selected), totalR=sum(value(r) for r in selected if r['sym'] == sym)) for sym in sorted({r['sym'] for r in records})}))
    summary['inference'] = 'Fixed filled-trade reweighting only; rounded modeled spread-net R. No busy-slot replacement, exposure/MTM drawdown, actual financing or original arrival times. Short inspected sample; no confidence/discovery claim.'
    return records, summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    for name in ['freeze', 'run', 'verify']:
        action.add_argument('--'+name, type=Path)
    parser.add_argument('--vault', type=Path, default=Path.home()/'Documents/Brain')
    args = parser.parse_args()
    output = (args.freeze or args.run or args.verify).resolve()
    config, method = load(ROOT/CONFIG), load(ROOT/'data/monetary-support-v1.json')
    source = ROOT/config['inputDirectory']/'inputs.json'
    setup = args.vault/config['setupSource']
    identities = dict(input=digest(source), setup=digest(setup), implementation={f: digest(ROOT/f) for f in FILES})
    assert identities['input'] == config['inputSha256'], 'Input drift'
    assert method == load(ROOT/config['inputDirectory']/'manifest.json')['config']['monetaryMethod'], 'Method drift'
    def write(name, value):
        with (output/name).open('x', encoding='utf-8') as f:
            f.write(value if isinstance(value, str) else json.dumps(value, indent=2, allow_nan=False)+'\n')
        (output/name).chmod(0o600)
    if args.freeze:
        output.mkdir(parents=True, exist_ok=False)
        write('protocol.json', dict(frozenAt=datetime.now(timezone.utc).isoformat(), config=config, method=method, identities=identities, knownHistory=True, status='frozen-before-this-extension; previously-inspected-history'))
        print(json.dumps(dict(status='frozen', output=str(output))))
        return
    frozen = load(output/'protocol.json')
    assert frozen['identities'] == identities and frozen['config'] == config and frozen['method'] == method, 'Frozen protocol drift'
    if args.verify:
        completed = load(output/'completed.json')
        assert all(digest(output/f) == h for f, h in completed['artifacts'].items()), 'Artifact drift'
        print(json.dumps(dict(status='hashes-verified', artifacts=len(completed['artifacts']))))
        return
    panel = Panel(load(source), config, method)
    rows, decisions, skips = panel.rows()
    records, setup_summary = setup_comparison(load(setup), panel, config)
    summary = summarize(rows, config)
    unexpected = [s for s in skips if s['reason'] != 'period-boundary-purge']
    assert not unexpected, str(unexpected)
    assert len(rows) == 3948 and len(decisions) == 96, 'Incomplete coverage'
    for name, value in [('observations.json', rows), ('decisions.json', decisions), ('skips.json', skips), ('summary.json', summary), ('setup-observations.json', records), ('setup-summary.json', setup_summary)]:
        write(name, value)
    lines = ['# Currency gap: magnitude and selection', '', config['limits'], '', '| Period | Months | Feature | Magnitude IC | Descriptive95% interval | Currency rank IC |', '|---|---:|---|---:|---|---:|']
    for s in summary:
        lines.append(f"| {s['period']} | {s['horizon']} | {s['feature']} | {s['strengthIC']:.4f} | {s['strengthICInterval']} | {s['currencyRankIC']:.4f} |")
    lines += ['', 'Positive IC means larger disagreement preceded better risk-standardized directional outcomes. It is not directional accuracy, a portfolio return or calibrated probability.', '', 'All monthly entry phases retained; period-crossing windows purged. Six-month chronological blocks keep all currencies/pairs together. Three-month outcomes overlap. Multiple inspected comparisons remain descriptive.', '', 'Existing thresholds and fixed bins stay unchanged. Selection results keep rejected observations at zero on the complete eligible cohort; no capital reinvestment. This differs from conditional return per accepted observation.', '', f"Setup reweighting: {setup_summary['eligible']} eligible records across {setup_summary['months']} months. {setup_summary['inference']}", '', 'Detailed counts, selection/bins, phases, source IDs, setup exclusions and additional-spread scenario are in retained JSON. No production changes or paid calls.']
    write('report.md', '\n'.join(lines)+'\n')
    files = ['protocol.json', 'observations.json', 'decisions.json', 'skips.json', 'summary.json', 'setup-observations.json', 'setup-summary.json', 'report.md']
    write('completed.json', dict(status='complete-exploratory', completedAt=datetime.now(timezone.utc).isoformat(), artifacts={f: digest(output/f) for f in files}, rows=len(rows), productionWrites=0, modelCalls=0))
    print(json.dumps(dict(status='complete-exploratory', output=str(output), rows=len(rows), setupEligible=len(records))))


if __name__ == '__main__':
    main()
