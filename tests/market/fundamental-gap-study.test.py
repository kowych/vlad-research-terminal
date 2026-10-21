"""Guard temporal availability, paired selection and orientation in offline study."""
import copy
import importlib.util
import itertools
import json
import math
import unittest
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('gap_study', ROOT/'scripts/fundamental-gap-study.py')
study = importlib.util.module_from_spec(spec)
spec.loader.exec_module(study)
CONFIG = json.loads((ROOT/'data/fundamental-gap-study-v1.json').read_text())
METHOD = json.loads((ROOT/'data/monetary-support-v1.json').read_text())


def fixture():
    data = dict(rates={}, fx={})
    days = []
    d = date(2016, 1, 1)
    while d <= date(2026, 6, 30):
        days.append(d)
        d += timedelta(days=1)
    for i, c in enumerate(CONFIG['currencies']):
        data['rates'][c] = [dict(date=str(d), id=c+'r'+str(d), value=i*.3+(d.year-2016)*i*.1) for d in days]
        data['fx'][c] = [dict(date=str(d), id=c+'f'+str(d), value=math.exp(i*.00001*j+.01*math.sin(j*.07+i))) for j, d in enumerate(days) if d.weekday() < 5]
    return data


class StudyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = fixture()

    def test_month_shift_clamps_leap_day(self):
        self.assertEqual(study.shift('2024-03-31', -1), '2024-02-29')

    def test_tied_and_constant_ranks(self):
        self.assertEqual(study.ranks([3, 1, 1]), [2, .5, .5])
        self.assertEqual(study.ranks([1, 1+1e-14, 3]), [.5, .5, 2])
        self.assertIsNone(study.spearman([1, 1, 1], [1, 2, 3]))
        self.assertEqual(study.spearman([1, 2, 3], [3, 2, 1]), -1)

    def test_every_phase_and_boundary_purge(self):
        rows, decisions, skips = study.Panel(self.data, CONFIG, METHOD).rows()
        self.assertEqual(len(rows), 3948)
        self.assertEqual(len(decisions), 96)
        self.assertEqual({r['phase'] for r in rows if r['horizon'] == 3}, {0, 1, 2})
        self.assertEqual(len(skips), 4)
        self.assertTrue(all(s['reason'] == 'period-boundary-purge' for s in skips))
        self.assertTrue(all(r['riskEnd'] < r['entry'] for r in rows))
        self.assertFalse(any(r['month'] == '2025-12' and r['horizon'] == 3 for r in rows))

    def test_future_data_cannot_change_features_or_risk(self):
        data = copy.deepcopy(self.data)
        a = study.Panel(data, CONFIG, METHOD)
        before = next(r for r in a.rows()[0] if r['entry'] == '2024-01-01' and r['pair'] == 'AUD/NZD')
        decision = a.decision('2024-01-01')
        for c in CONFIG['currencies']:
            for p in data['rates'][c]:
                if p['date'] >= '2024-01-01':
                    p['value'] = 99
            for p in data['fx'][c]:
                if p['date'] >= '2024-01-01':
                    p['value'] *= 2
        b = study.Panel(data, CONFIG, METHOD)
        self.assertEqual(b.decision('2024-01-01'), decision)
        after = next(r for r in b.rows()[0] if r['entry'] == before['entry'] and r['pair'] == before['pair'])
        self.assertEqual(after['features'], before['features'])
        self.assertEqual(after['riskScalePct'], before['riskScalePct'])

    def test_missing_peer_never_becomes_zero(self):
        data = copy.deepcopy(self.data)
        data['rates']['JPY'] = [p for p in data['rates']['JPY'] if p['date'] < '2023-12-01']
        self.assertIsNone(study.Panel(data, CONFIG, METHOD).decision('2024-01-01'))

    def test_strength_metric_is_pair_orientation_invariant(self):
        rows = [dict(features=dict(level=x), normalizedReturn=y) for x, y in [(1, 1), (2, 3), (-3, -5), (0, 9)]]
        flipped = [dict(features=dict(level=-r['features']['level']), normalizedReturn=-r['normalizedReturn']) for r in rows]
        self.assertEqual(study.magnitude_ic(rows, 'level'), 1)
        self.assertEqual(study.magnitude_ic(rows, 'level'), study.magnitude_ic(flipped, 'level'))

    def test_currency_metric_is_pair_orientation_invariant(self):
        currencies = CONFIG['currencies']
        rows = [dict(pair=a+'/'+b, features=dict(level=currencies.index(a)-currencies.index(b)), logReturnPct=currencies.index(a)-currencies.index(b)) for a, b in itertools.combinations(currencies, 2)]
        self.assertEqual(study.currency_ic(rows, 'level', currencies), 1)
        for r in rows:
            r['pair'] = '/'.join(reversed(r['pair'].split('/')))
            r['features']['level'] *= -1
            r['logReturnPct'] *= -1
        self.assertEqual(study.currency_ic(rows, 'level', currencies), 1)

    def test_short_sample_has_no_interval(self):
        self.assertIsNone(study.interval([1.]*12, CONFIG['bootstrap']))

    def test_threshold_rejection_is_not_removed_from_denominator(self):
        config = copy.deepcopy(CONFIG)
        config['periods'] = {'primary': ['2024-01', '2024-12']}
        config['horizonsMonths'] = [1]
        rows = [dict(period='primary', horizon=1, entry='2024-01-02', phase=0, pair=a+'/'+b, features=dict(level=.5, change=.1, policy=.2, momentum=.3), normalizedReturn=1, logReturnPct=2) for a, b in itertools.combinations(CONFIG['currencies'], 2)]
        summary = study.summarize(rows, config)
        level = next(s for s in summary if s['feature'] == 'level')
        self.assertEqual(level['baseline']['n'], 21)
        self.assertEqual(level['selected']['n'], 0)
        self.assertIsNone(level['selected']['meanSignedRiskUnits'])
        self.assertEqual(level['selectionDeltaPerEligibleRiskUnit'], -1)

    def test_fixed_trade_filter_keeps_rejections_zero(self):
        panel = study.Panel(self.data, CONFIG, METHOD)
        trades = {'A_at_block': [dict(day='2025-03-03', sym='AUDUSD', dir=1, kind='BRK', R=1., risk_over_spread=10), dict(day='2025-03-03', sym='AUDUSD', dir=-1, kind='BRK', R=-1., risk_over_spread=10), dict(day='2025-03-03', sym='XAUUSD', dir=1, kind='BRK', R=8., risk_over_spread=10), dict(day='2026-07-01', sym='AUDUSD', dir=1, kind='BRK', R=8., risk_over_spread=10)]}
        records, summary = study.setup_comparison(trades, panel, CONFIG)
        self.assertEqual(len(records), 2)
        self.assertTrue(all(r['cutoff'] < r['day'] for r in records))
        level = next(s for s in summary['arms'] if s['arm'] == 'level' and s['extraSlippageSpreads'] == 0)
        self.assertEqual(level['accepted'], 1)
        self.assertEqual(level['totalR'], 1)
        self.assertEqual(level['deltaRPerEligible'], .5)
        slipped = next(s for s in summary['arms'] if s['arm'] == 'level' and s['extraSlippageSpreads'] == 1)
        self.assertAlmostEqual(slipped['totalR'], .9)
        self.assertEqual(summary['exclusions']['unsupported-currency'], 1)
        self.assertEqual(summary['exclusions']['outside-policy-input-history'], 1)


if __name__ == '__main__':
    unittest.main()
