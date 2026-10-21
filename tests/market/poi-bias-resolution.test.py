import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('poi_resolution', ROOT/'scripts/poi-bias-resolution.py')
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)
H = 3600000
T = r.ms('2025-01-06T00:00:00Z')


class ResolutionTests(unittest.TestCase):
    def test_lower_bars_require_full_exact_price_match(self):
        bar = [T, 10, 13, 9, 12]
        lower = {T+i*H: [T+i*H, 10, 13, 9, 12] for i in range(4)}
        self.assertEqual(r.segments(bar, lower, [10, 9, 12])[1], H)
        del lower[T+H]
        self.assertEqual(r.segments(bar, lower, [10, 9, 12])[1], 4*H)

    def test_rounding_cannot_change_trigger(self):
        bar = [T, 10, 12, 9, 11]
        lower = {T+i*H: [T+i*H, 10, 12-1e-10, 9, 11] for i in range(4)}
        self.assertEqual(r.segments(bar, lower, [12])[1], 4*H)

    def test_close_can_prove_target_after_intrabar_entry(self):
        record = dict(dir=1, limit=True, execution=dict(entryIndex=0, entry=10, stop=9, target=12, risk=1))
        h4 = [[T, 11, 13, 9.5, 12], [T+4*H, 8, 9, 7, 8]]
        legacy = r.execute(record, h4, {}, legacy=True)
        refined = r.execute(record, h4, {})
        self.assertEqual(legacy['lowR'], -2)
        self.assertEqual(refined['lowR'], 2)
        self.assertEqual(refined['highR'], 2)

    def test_h1_order_resolves_a_h4_stop_target_tie(self):
        record = dict(dir=1, limit=False, execution=dict(entryIndex=0, entry=10, stop=9, target=12, risk=1))
        h4 = [[T, 10, 13, 8, 10]]
        lower = {T: [T, 10, 12, 9.5, 12], T+H: [T+H, 12, 13, 11, 12], T+2*H: [T+2*H, 12, 12, 8, 9], T+3*H: [T+3*H, 9, 11, 9, 10]}
        before = r.execute(record, h4, {}, legacy=True)
        after = r.execute(record, h4, lower)
        self.assertEqual((before['lowR'], before['highR']), (-1, 2))
        self.assertEqual((after['lowR'], after['highR']), (2, 2))

    def test_open_above_target_before_limit_fill_is_not_profit(self):
        record = dict(dir=1, limit=True, execution=dict(entryIndex=0, entry=10, stop=9, target=12, risk=1))
        h4 = [[T, 13, 14, 8, 8.5]]
        execution = r.execute(record, h4, {}, legacy=True)
        self.assertEqual((execution['lowR'], execution['highR']), (-1, 2))

    def test_intrahour_gap_can_reveal_worse_stop_fill(self):
        record = dict(dir=1, limit=False, execution=dict(entryIndex=0, entry=10, stop=9, target=12, risk=1))
        h4 = [[T, 10, 11, 7, 8]]
        lower = {T: [T, 10, 11, 9.5, 10], T+H: [T+H, 8, 9, 7, 8], T+2*H: [T+2*H, 8, 9, 7, 8], T+3*H: [T+3*H, 8, 9, 7, 8]}
        self.assertEqual(r.execute(record, h4, lower)['lowR'], -2)


if __name__ == '__main__':
    unittest.main()
