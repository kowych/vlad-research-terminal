"""Resolve frozen H4 entries with price-matched existing H1 history. Offline only."""
import argparse
import bisect
import gzip
import hashlib
import json
import math
import random
import statistics
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = 'scripts/poi-bias-resolution.py'
HOUR, DAY = 3600000, 86400000
PAIRS = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'USD/CAD', 'AUD/USD', 'NZD/USD', 'EUR/JPY', 'EUR/NZD', 'AUD/NZD']
WARSAW = ZoneInfo('Europe/Warsaw')


def load(path):
    return json.loads(path.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def ms(s):
    return int(datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()*1000)


def iso(t):
    return datetime.fromtimestamp(t/1000, timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')


def near(a, b):
    assert abs(a-b) < 1e-8, (a, b)


def gap(a, b):
    while a < b:
        if datetime.fromtimestamp(a/1000, timezone.utc).weekday() < 5:
            return True
        a = min(b, (a//DAY+1)*DAY)
    return False


def mean(xs):
    return statistics.mean(xs) if xs else None


def normalized(vault):
    series, sources, audit = {}, [], {}
    for pair in PAIRS:
        merged, bad = {}, set()
        for folder in ['H1_hist', 'H1']:
            p = vault/'morning-digest/backtest_v11_data'/folder/(pair.replace('/', '')+'.json')
            raw = p.read_bytes()
            sources.append(dict(path=str(p), sha256=hashlib.sha256(raw).hexdigest()))
            for r in json.loads(raw):
                d = datetime.strptime(r[0], '%Y-%m-%d %H:%M:%S')
                a, b = d.replace(tzinfo=WARSAW, fold=0), d.replace(tzinfo=WARSAW, fold=1)
                if a.utcoffset() != b.utcoffset() or a.astimezone(timezone.utc).astimezone(WARSAW).replace(tzinfo=None) != d:
                    continue
                u = a.astimezone(timezone.utc)
                if u.weekday() == 5 or u.weekday() == 6 and u.hour < 20:
                    continue
                t = int(a.timestamp()*1000)
                o, h, low, c = r[1:]
                if not all(math.isfinite(v) and v > 0 for v in r[1:]) or not low <= min(o, c) <= max(o, c) <= h:
                    bad.add(t)
                    continue
                if t in merged and merged[t] != r[1:]:
                    bad.add(t)
                merged[t] = r[1:]
        for t in bad:
            merged.pop(t, None)
        series[pair] = [[t, *merged[t]] for t in sorted(merged)]
        audit[pair] = dict(hours=len(merged), conflictingOrInvalid=len(bad))
    return series, sources, audit


def price_groups(raw):
    groups = defaultdict(list)
    for b in raw['bars']:
        if '.h4.' not in b['series_slug']:
            continue
        t, e = ms(b['start']), ms(b['end'])
        d = datetime.fromtimestamp(t/1000, timezone.utc)
        if e-t != 4*HOUR or d.minute or d.second or d.weekday() == 5 or d.weekday() == 6 and d.hour < 20:
            continue
        if not 0 < b['low'] <= min(b['open'], b['close']) <= max(b['open'], b['close']) <= b['high']:
            continue
        pair = b['series_slug'].split('.')[0].upper().replace('-', '/')
        groups[pair].append([t, b['open'], b['high'], b['low'], b['close']])
    for rows in groups.values():
        rows.sort()
        assert all(b[0] >= a[0]+4*HOUR for a, b in zip(rows, rows[1:]))
    return groups


def segments(bar, lower, levels):
    t, o, h, low, c = bar
    rows = [lower.get(t+i*HOUR) for i in range(4)]
    if any(r is None for r in rows):
        return [bar], 4*HOUR
    agg = [rows[0][1], max(r[2] for r in rows), min(r[3] for r in rows), rows[-1][4]]
    if max(abs(a-b) for a, b in zip(agg, bar[1:])) > 1e-8:
        return [bar], 4*HOUR
    # Even a rounding-sized difference must not change a trigger decision.
    if any((h >= v) != (agg[1] >= v) or (low <= v) != (agg[2] <= v) for v in levels):
        return [bar], 4*HOUR
    return rows, HOUR


def execute(r, h4, lower, legacy=False):
    old = r['execution']
    i = old['entryIndex']
    entry, stop, target, risk, direction = old['entry'], old['stop'], old['target'], old['risk'], r['dir']
    near(risk, direction*(entry-stop))
    near(target, entry+direction*2*risk)
    deadline = h4[i][0]+20*DAY
    lo = hi = None
    lo_at = hi_at = fill_at = None
    filled = not r['limit']
    previous = h4[i][0]
    count_h1 = count_h4 = 0
    ambiguous = False
    for block in h4[i:]:
        rows, width = segments(block, lower, [entry, stop, target])
        if width == HOUR:
            count_h1 += 1
        else:
            count_h4 += 1
        for t, o, h, low, c in rows:
            if gap(previous, t):
                return dict(status='execution-gap', lowR=None, highR=None)
            previous = t+width
            intrabar = False
            if not filled:
                touches = low <= entry if direction == 1 else h >= entry
                if not touches:
                    continue
                if o <= stop if direction == 1 else o >= stop:
                    return dict(status='entry-gap-through-stop', lowR=None, highR=None)
                filled, fill_at = True, iso(t)
                intrabar = o > entry if direction == 1 else o < entry
            if fill_at is None:
                fill_at = iso(t)
            opening_stop = o <= stop if direction == 1 else o >= stop
            opening_target = not intrabar and (o >= target if direction == 1 else o <= target)
            if opening_stop:
                if lo is None:
                    lo, lo_at = direction*(o-entry)/risk, iso(t)
                if hi is None:
                    hi, hi_at = direction*(o-entry)/risk, iso(t)
            elif opening_target:
                if lo is None:
                    lo, lo_at = 2., iso(t)
                if hi is None:
                    hi, hi_at = 2., iso(t)
            elif t >= deadline:
                if lo is None:
                    lo, lo_at = direction*(o-entry)/risk, iso(t)
                if hi is None:
                    hi, hi_at = direction*(o-entry)/risk, iso(t)
            else:
                sl = low <= stop if direction == 1 else h >= stop
                tp = h >= target if direction == 1 else low <= target
                if sl:
                    ambiguous |= tp
                    if lo is None:
                        lo, lo_at = -1., iso(t+width)
                    if hi is None:
                        hi, hi_at = (2. if tp else -1.), iso(t+width)
                elif tp:
                    if intrabar and (legacy or not (c >= target if direction == 1 else c <= target)):
                        ambiguous = True
                        if hi is None:
                            hi, hi_at = 2., iso(t+width)
                    else:
                        if lo is None:
                            lo, lo_at = 2., iso(t+width)
                        if hi is None:
                            hi, hi_at = 2., iso(t+width)
            if lo is not None and hi is not None:
                assert lo <= hi+1e-8
                return dict(status='known', lowR=lo, highR=hi, exitAt=lo_at, highExitAt=hi_at, entryAt=fill_at, h1Blocks=count_h1, h4FallbackBlocks=count_h4, ambiguous=ambiguous, boundsCollapsed=abs(lo-hi)<1e-8)
    return dict(status='missing-forward-path', lowR=None, highR=None)


def summarize(rows, config):
    start, end = date.fromisoformat(config['start']), date.fromisoformat(config['end'])
    grid = [str(start+timedelta(days=i)) for i in range((end-start).days+1)]
    out = []
    for scope in ['H1-supported-nine-pairs', 'all-eleven-pairs']:
        for family in config['families']:
            for delay in config['delayBars']:
                eligible = [r for r in rows if r['family'] == family and r['delay'] == delay and (scope == 'all-eleven-pairs' or r['pair'] in PAIRS)]
                known = [r for r in eligible if r['refined']['status'] == 'known']
                aligned = [r for r in known if r['aligned']]
                record = dict(scope=scope, family=family, delay=delay, eligible=len(eligible), known=len(known), aligned=len(aligned), unresolved=sum(not r['refined']['boundsCollapsed'] for r in known), withH1=sum(r['refined']['h1Blocks'] > 0 for r in known), exclusions=dict(__import__('collections').Counter(r['refined']['status'] for r in eligible if r['refined']['status'] != 'known')), costs=[])
                for cost in config['costScenariosR']:
                    def metric(a, bound):
                        return dict(n=len(a), meanR=mean([r['refined'][bound]-cost for r in a]), totalR=sum(r['refined'][bound]-cost for r in a))
                    record['costs'].append(dict(costR=cost, baseline=metric(known, 'lowR'), aligned=metric(aligned, 'lowR'), optimisticBaseline=metric(known, 'highR'), optimisticAligned=metric(aligned, 'highR')))
                groups = {d: [0., 0, 0., 0] for d in grid}
                for r in known:
                    # Bias/entry-decision cohort stays pinned to the original H4 clock.
                    day = r['decisionAt'][:10]
                    v = r['refined']['lowR']-config['primaryCostR']
                    g = groups[day]
                    g[0] += v
                    g[1] += 1
                    if r['aligned']:
                        g[2] += v
                        g[3] += 1
                values, samples = list(groups.values()), []
                rng = random.Random(config['bootstrap']['seed'])
                for _ in range(config['bootstrap']['replicates']):
                    acc, n = [0., 0, 0., 0], 0
                    while n < len(values):
                        j = rng.randrange(len(values))
                        for k in range(min(config['bootstrap']['blockCalendarDays'], len(values)-n)):
                            acc = [a+b for a, b in zip(acc, values[(j+k)%len(values)])]
                            n += 1
                    if acc[1] and acc[3]:
                        samples.append(acc[2]/acc[3]-acc[0]/acc[1])
                samples.sort()
                record['meanImprovementInterval'] = [samples[int(.025*(len(samples)-1))], samples[math.ceil(.975*(len(samples)-1))]] if samples else None
                record['byYear'] = {}
                for year in sorted({r['decisionAt'][:4] for r in known}):
                    a = [r for r in known if r['decisionAt'].startswith(year)]
                    b = [r for r in a if r['aligned']]
                    record['byYear'][year] = dict(baselineN=len(a), alignedN=len(b), baselineMeanR=mean([r['refined']['lowR']-.1 for r in a]), alignedMeanR=mean([r['refined']['lowR']-.1 for r in b]))
                record['byPair'] = {}
                for pair in sorted({r['pair'] for r in known}):
                    a = [r for r in known if r['pair'] == pair]
                    b = [r for r in a if r['aligned']]
                    record['byPair'][pair] = dict(baselineN=len(a), alignedN=len(b), baselineMeanR=mean([r['refined']['lowR']-.1 for r in a]), alignedMeanR=mean([r['refined']['lowR']-.1 for r in b]))
                out.append(record)
    return out


def audit_features(base, observations):
    protocol = load(base/'protocol.json')
    policy = load(ROOT/protocol['config']['policyInputs'])
    assert digest(ROOT/protocol['config']['policyInputs']) == protocol['policyHash']
    method = protocol['method']
    panels = {c: ([p['date'] for p in ps], ps) for c, ps in policy['rates'].items()}
    packets = load(base/'policy-packets.json')
    def shift_months(day, months):
        import calendar
        d = date.fromisoformat(day)
        y, m = divmod(d.year*12+d.month-1+months, 12)
        return str(date(y, m+1, min(d.day, calendar.monthrange(y, m+1)[1])))
    for packet in packets.values():
        for which in ['now', 'prior']:
            part = packet[which]
            rates, changes = {}, {}
            for c, (dates, points) in panels.items():
                chosen = []
                for name, cutoff in [('now', part['cutoff']), ('before', shift_months(part['cutoff'], -6))]:
                    i = bisect.bisect_right(dates, cutoff)-1
                    assert i >= 0
                    point = points[i]
                    assert (date.fromisoformat(cutoff)-date.fromisoformat(point['date'])).days <= (10000 if c == 'EUR' else 10)
                    assert point['id'] == part['facts'][c][name]['id']
                    chosen.append(point['value'])
                rates[c], changes[c] = chosen[0], chosen[0]-chosen[1]
            m, d = statistics.median(rates.values()), statistics.median(changes.values())
            for c in panels:
                expected = max(0, min(10, method['center']+method['levelCoefficient']*(rates[c]-m)+method['changeCoefficient']*(changes[c]-d)))
                near(expected, part['scores'][c])
    raw = load(base/'price-inputs.json')
    by_id = {p['id']: p for p in raw['bars']}
    for r in observations:
        if r['execution']['status'] != 'known' or r['bias'] is None:
            continue
        day = r['decisionAt'][:10]
        cutoff = str(date.fromisoformat(day)-timedelta(days=1))
        assert r['policyCutoff'] == cutoff == packets[day]['now']['cutoff']
        a, b = r['pair'].split('/')
        scores = packets[day]['now']['scores']
        g = scores[a]-scores[b]
        near(g, r['scoreGap'])
        sign = 0 if abs(g) <= 1e-10 else (1 if g > 0 else -1)
        assert r['bias'] == sign and r['aligned'] == (sign == r['dir'] and sign != 0)
        form = [by_id[i] for i in r['formationIds']]
        assert len(form) == 3 and r['confirmedAt'] == form[2]['end']
        assert r['confirmedAt'] <= r['touchAt']
        if r['family'] == 'H4-FVG':
            assert r['dir'] == 1 and form[0]['high'] < form[2]['low'] or r['dir'] == -1 and form[0]['low'] > form[2]['high']
            near(r['stop'], min(b['low'] for b in form) if r['dir'] == 1 else max(b['high'] for b in form))
        else:
            key = 'low' if r['dir'] == 1 else 'high'
            assert form[1][key] < min(form[0][key], form[2][key]) if r['dir'] == 1 else form[1][key] > max(form[0][key], form[2][key])
            touch = by_id[r['touchId']]
            level = form[1][key]
            assert touch['low'] < level < touch['close'] if r['dir'] == 1 else touch['high'] > level > touch['close']
    return dict(policyPackets=len(packets), observedScoreSourceBindings='passed', formationAndDirectionBindings='passed')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    a = p.add_mutually_exclusive_group(required=True)
    a.add_argument('--freeze', nargs=2, type=Path, metavar=('BASE', 'NEW_DIRECTORY'))
    a.add_argument('--run', type=Path)
    a.add_argument('--verify', type=Path)
    p.add_argument('--vault', type=Path, default=Path.home()/'Documents/Brain')
    args = p.parse_args()
    output = (args.freeze[1] if args.freeze else args.run or args.verify).resolve()
    def write(name, value):
        with (output/name).open('x') as f:
            f.write(value if isinstance(value, str) else json.dumps(value, indent=2, allow_nan=False)+'\n')
        (output/name).chmod(0o600)
    if args.freeze:
        base = args.freeze[0].resolve()
        protocol, completed = load(base/'protocol.json'), load(base/'completed.json')
        for f, h in completed['artifacts'].items():
            assert digest(base/f) == h, f
        series, sources, audit = normalized(args.vault)
        output.mkdir(mode=0o700)
        with (output/'h1-inputs.json.gz').open('xb') as f:
            f.write(gzip.compress(json.dumps(series, separators=(',', ':')).encode(), mtime=0))
        (output/'h1-inputs.json.gz').chmod(0o600)
        write('protocol.json', dict(base=str(base), baseCompletedHash=digest(base/'completed.json'), config=protocol['config'], sourceHashes=sources, normalization=audit, h1Hash=digest(output/'h1-inputs.json.gz'), implementation=digest(ROOT/SCRIPT), exactMatchTolerance=1e-8, frozenAt=datetime.now(timezone.utc).isoformat(), status='measurement-refinement; H4 outcomes already inspected', rules='Unchanged H4 signals, stops, target, bias clock and costs. Use H1 only for four complete bars whose aggregate matches the H4 bar and all trigger predicates. Closing beyond target without touching stop proves a post-fill target; tighten that loose bound even without H1. Other unresolved order stays bounded. Prior unknown H4 paths stay excluded. All additional comparisons exploratory.'))
        print(json.dumps(dict(status='resolution-frozen', output=str(output))))
        return
    protocol = load(output/'protocol.json')
    base = Path(protocol['base'])
    assert digest(ROOT/SCRIPT) == protocol['implementation']
    assert digest(base/'completed.json') == protocol['baseCompletedHash']
    assert digest(output/'h1-inputs.json.gz') == protocol['h1Hash']
    if args.verify:
        completed = load(output/'completed.json')
        assert all(digest(output/f) == h for f, h in completed['artifacts'].items())
        print(json.dumps(dict(status='resolution-hashes-verified')))
        return
    completed = load(base/'completed.json')
    assert all(digest(base/f) == h for f, h in completed['artifacts'].items())
    observations = load(base/'observations.json')
    feature_audit = audit_features(base, observations)
    prices = price_groups(load(base/'price-inputs.json'))
    lower = {pair: {r[0]: r for r in rows} for pair, rows in json.loads(gzip.decompress((output/'h1-inputs.json.gz').read_bytes())).items()}
    records, parity = [], 0
    for r in observations:
        if r['execution']['status'] != 'known' or r['bias'] is None:
            continue
        a = execute(r, prices[r['pair']], {}, legacy=True)
        assert a['status'] == 'known', (r['id'], a)
        near(a['lowR'], r['execution']['lowR'])
        near(a['highR'], r['execution']['highR'])
        parity += 1
        records.append(dict(id=r['id'], pair=r['pair'], family=r['family'], delay=r['delay'], decisionAt=r['decisionAt'], aligned=r['aligned'], refined=execute(r, prices[r['pair']], lower.get(r['pair'], {}))))
    summary = summarize(records, protocol['config'])
    write('observations.json', records)
    write('summary.json', summary)
    write('base-verification.json', dict(status='independent-python-H4-execution-parity-passed', observations=parity, **feature_audit, limitations='Does not verify historical quote truth, original delivery or causal forecast validity.'))
    lines = ['# FVG/swing execution refinement', '', protocol['rules'], '', 'H1-supported cohort is fixed by source availability, not returns. R0.10 cost remains a scenario; financing, portfolio exposure and exact historical arrivals are unverified. Remaining H1/H4 ambiguity stays bounded.', '', '| Setup | Delay | Known | Aligned | Baseline R/fill | Aligned R/fill | Descriptive95% interval of mean improvement |', '|---|---:|---:|---:|---:|---:|---|']
    for s in summary:
        if s['scope'] != 'H1-supported-nine-pairs':
            continue
        c = next(x for x in s['costs'] if x['costR'] == .1)
        lines.append(f"| {s['family']} | {s['delay']} | {s['known']} | {s['aligned']} | {c['baseline']['meanR']:.4f} | {c['aligned']['meanR']:.4f} | {s['meanImprovementInterval']} |")
    lines += ['', 'Fewer losing trades alone can improve total R. Conditional mean improvement compares selection quality; uncertainty blocks include all currencies and dates. This is matched opportunity analysis, not broker returns or a complete portfolio replay.']
    write('report.md', '\n'.join(lines)+'\n')
    files = ['protocol.json', 'h1-inputs.json.gz', 'observations.json', 'summary.json', 'base-verification.json', 'report.md']
    write('completed.json', dict(status='completed-exploratory-resolution', completedAt=datetime.now(timezone.utc).isoformat(), artifacts={f: digest(output/f) for f in files}, baseParity=parity, productionWrites=0, modelCalls=0))
    print(json.dumps(dict(status='resolution-complete', output=str(output), observations=len(records))))


if __name__ == '__main__':
    main()
