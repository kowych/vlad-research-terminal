"""Independent, offline verification of an HTF run. No database or network."""
import argparse
import bisect
import calendar
import hashlib
import json
import math
import statistics
from datetime import date, timedelta, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
p = argparse.ArgumentParser()
p.add_argument('run', type=Path)
a = p.parse_args()
run = a.run.resolve()
load = lambda path: json.loads(path.read_text())
protocol = load(run / 'protocol.json')
config = protocol['config']
method = protocol['method']
completed = load(run / 'completed.json')
for file, expected in completed['artifacts'].items():
    assert hashlib.sha256((run / file).read_bytes()).hexdigest() == expected, file
for file, expected in protocol['implementation'].items():
    assert hashlib.sha256((ROOT / file).read_bytes()).hexdigest() == expected, file
input_path = ROOT / config['inputDirectory'] / 'inputs.json'
assert hashlib.sha256(input_path.read_bytes()).hexdigest() == protocol['inputHash']
input_data = load(input_path)
rows = load(run / 'observations.json')
summaries = load(run / 'summary.json')
decisions = load(run / 'decisions.json')
prices = load(run / 'prices.json')
rate_points = {c: ([x['date'] for x in points], points) for c, points in input_data['rates'].items()}
fx = {c: {x['date']: x for x in points} for c, points in input_data['fx'].items()}
currencies = config['currencies']
common = sorted(set.intersection(*(set(fx[c]) for c in currencies)))
firsts = {}
for d in common:
    firsts.setdefault(d[:7], d)

def shift(s, months):
    d = date.fromisoformat(s)
    m = d.year * 12 + d.month - 1 + months
    y, m = divmod(m, 12)
    return date(y, m + 1, min(d.day, calendar.monthrange(y, m + 1)[1])).isoformat()

def near(a, b):
    if a is None or b is None:
        assert a is b, (a, b)
    else:
        assert abs(a - b) < 1e-9, (a, b)

def sign(v):
    return (v > 0) - (v < 0)

def zero(v):
    return 0 if abs(v) <= config['returnZeroTolerancePct'] else v

def cross(base, quote, start, end):
    return zero(100 * math.log((fx[base][end]['value'] / fx[quote][end]['value']) / (fx[base][start]['value'] / fx[quote][start]['value'])))

def score(cutoff):
    past = shift(cutoff, -6)
    current, previous, ids = {}, {}, {}
    for c, (dates, points) in rate_points.items():
        i, j = bisect.bisect_right(dates, cutoff) - 1, bisect.bisect_right(dates, past) - 1
        assert i >= 0 and j >= 0
        now, before = points[i], points[j]
        max_age = 10000 if c == 'EUR' else 10
        assert 0 <= (date.fromisoformat(cutoff) - date.fromisoformat(now['date'])).days <= max_age
        assert 0 <= (date.fromisoformat(past) - date.fromisoformat(before['date'])).days <= max_age
        current[c], previous[c] = now['value'], before['value']
        ids[c] = (now['id'], before['id'])
    changes = {c: current[c] - previous[c] for c in currencies}
    m, d = statistics.median(current.values()), statistics.median(changes.values())
    scores = {c: max(0, min(10, 5 + 1.5 * (current[c] - m) + .5 * (changes[c] - d))) for c in currencies}
    return current, scores, ids

checked_rows = checked_decisions = 0
for lag_name, lag in [('main', 14), ('sensitivity', 1)]:
    for key, decision in decisions[lag_name].items():
        entry = decision['entry']
        cutoff = (date.fromisoformat(entry) - timedelta(days=lag)).isoformat()
        assert key == entry + ':lag' + str(lag)
        assert cutoff == decision['now']['cutoff']
        for section, cutoff in [('now', cutoff), ('prior', shift(cutoff, -6))]:
            rates, scores, ids = score(cutoff)
            for c in currencies:
                near(decision[section]['scores'][c], scores[c])
                assert ids[c] == (decision[section]['facts'][c]['now']['id'], decision[section]['facts'][c]['before']['id'])
        for c in currencies:
            near(decision['changes'][c], decision['now']['scores'][c] - decision['prior']['scores'][c])
        assert decision['momentumEnd'] < entry
        end_cutoff = (date.fromisoformat(entry) - timedelta(days=1)).isoformat()
        for name, cutoff in [('momentumEnd', end_cutoff), ('momentumStart', shift(entry, -3))]:
            selected = common[bisect.bisect_right(common, cutoff) - 1]
            assert selected == decision[name]
            assert (date.fromisoformat(cutoff) - date.fromisoformat(selected)).days <= 10
        checked_decisions += 1
    for row in rows[lag_name]:
        decision = decisions[lag_name][row['decisionId']]
        entry, exit_date, horizon = row['entry'], row['exit'], row['horizon']
        assert entry == firsts[row['month']]
        assert (int(row['month'][5:]) - 1) % horizon == 0
        assert exit_date == firsts[shift(row['month'] + '-01', horizon)[:7]]
        assert entry < exit_date
        now, prior = decision['now']['scores'], decision['prior']['scores']
        rates = {c: decision['now']['facts'][c]['now']['value'] for c in currencies}
        if row['scope'] == 'pair':
            base, quote = row['unit'].split('/')
            feature = now[base] - now[quote]
            if row['rule'] == 'gap-change':
                feature -= prior[base] - prior[quote]
            outcome = cross(base, quote, entry, exit_date)
            momentum = cross(base, quote, decision['momentumStart'], decision['momentumEnd'])
            policy = rates[base] - rates[quote]
        else:
            c = row['unit']
            feature = now[c] - 5 if row['rule'] == 'level' else now[c] - prior[c]
            outcome = zero(statistics.mean(cross(c, other, entry, exit_date) for other in currencies if other != c))
            momentum = zero(statistics.mean(cross(c, other, decision['momentumStart'], decision['momentumEnd']) for other in currencies if other != c))
            policy = rates[c] - statistics.median(rates.values())
        threshold = config['levelThreshold'] if row['rule'] == 'level' else config['changeThreshold']
        direction = sign(feature) if abs(feature) + 1e-10 >= threshold else 0
        near(feature, row['feature'])
        near(outcome, row['logReturnPct'])
        assert direction == row['direction']
        near(direction * outcome, row['signedLogReturnPct'])
        assert row['hit'] == (int(direction * outcome > 0) if direction else None)
        assert sign(momentum) == row['momentumDirection']
        assert sign(policy) == row['policyDirection']
        checked_rows += 1
    for item in summaries[lag_name]:
        subset = [r for r in rows[lag_name] if all(r[k] == item[k] for k in ['period', 'scope', 'horizon', 'rule'])]
        if item['subset'] != 'all':
            subset = [r for r in subset if r['month'].startswith(item['subset']) or r['unit'] == item['subset']]
        active = [r for r in subset if r['direction']]
        assert len(subset) == item['observations'] and len(active) == item['active']
        assert len(set(r['entry'] for r in subset)) == item['decisionDates']
        avg = lambda values: statistics.mean(values) if values else None
        near(item['hitRate'], avg([r['hit'] for r in active]))
        near(item['meanSignedLogReturnPct'], avg([r['signedLogReturnPct'] for r in active]))
        for control in ['policy', 'momentum']:
            matched = [r for r in active if r[control + 'Direction']]
            assert len(matched) == item[control + 'Matched']
            near(item[control + 'HitRate'], avg([int(r[control + 'Direction'] * r['logReturnPct'] > 0) for r in matched]))
            near(item[control + 'SignalHitRate'], avg([r['hit'] for r in matched]))
            near(item[control + 'ExcessLogPct'], avg([(r['direction'] - r[control + 'Direction']) * r['logReturnPct'] for r in matched]))
        if item['decisionDates'] < 12:
            assert all(v is None for v in item['intervals'].values())
for d, legs in prices.items():
    for c, point in legs.items():
        assert point == fx[c][d]
# The one-/three-month level rule must preserve the original score experiment.
import csv
original = {(r['entry'], r['pair'], r['horizon']): r for r in csv.DictReader((ROOT / config['inputDirectory'] / 'observations.csv').open()) if r['rule'] == 'score' and r['horizon'] in ['month', 'quarter']}
for row in rows['main']:
    if row['scope'] == 'pair' and row['rule'] == 'level' and row['horizon'] in [1, 3]:
        old = original[row['entry'], row['unit'], 'month' if row['horizon'] == 1 else 'quarter']
        near(float(old['logReturnPct']), row['logReturnPct'])
        assert int(old['direction']) == row['direction']
        assert (None if old['hit'] == '' else int(old['hit'])) == row['hit']
proof = {'status': 'pass', 'verifiedAt': datetime.now(timezone.utc).isoformat(), 'rows': checked_rows, 'decisions': checked_decisions,
         'checks': ['artifact/source hashes', 'original observation IDs', 'policy cutoffs', 'clipped score and six-month change', 'calendar exits', 'cross/basket returns', 'numerical zero', 'momentum before entry', 'signal/control direction', 'all summary point metrics', 'original month/quarter parity'],
         'limitations': 'Not an independent verification of historical publication availability or economic validity. Bootstrap intervals are verified by Node regression tests, not this point-metric checker.',
         'verifierSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
with (run / 'verification.json').open('x') as f:
    json.dump(proof, f, indent=2)
    f.write('\n')
print(json.dumps(proof))
