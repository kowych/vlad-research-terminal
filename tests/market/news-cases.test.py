import copy
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('news_cases', ROOT / 'ingestion/news_cases.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class CaseReviewContracts(unittest.TestCase):
    def setUp(self):
        self.batch = json.loads((ROOT / 'data/news-case-review-2026-10-07.json').read_text())

    def test_real_retained_seed_is_bounded_and_attributed(self):
        module.validate(self.batch)
        self.assertEqual(len(self.batch['occurrences']), 4)
        self.assertTrue(all(c['speaker'] and c['articleIds'] for e in self.batch['occurrences'] for c in e['claims']))
        self.assertTrue(all(e['date']['day'] is None for e in self.batch['occurrences']))

    def test_same_publisher_bridge_reports_are_evidence_for_one_occurrence(self):
        bridge = self.batch['occurrences'][1]
        self.assertEqual(len(bridge['claims']), 1)
        self.assertEqual(len(bridge['claims'][0]['articleIds']), 2)
        self.assertEqual(bridge['claims'][0]['state'], 'reported')

    def test_tanker_keeps_contrary_accounts_and_no_established_attacker(self):
        tanker = self.batch['occurrences'][3]
        self.assertEqual({c['state'] for c in tanker['claims']}, {'reported', 'contested'})
        self.assertFalse(any(r['role'] in ('actor', 'target') for r in tanker['roles']))
        self.assertEqual({r['country'] for r in tanker['roles'] if 'country' in r}, {'IR', 'US'})

    def test_same_case_does_not_merge_distinct_actions(self):
        self.assertEqual(self.batch['occurrences'][0]['cases'], self.batch['occurrences'][1]['cases'])
        self.assertNotEqual(self.batch['occurrences'][0]['key'], self.batch['occurrences'][1]['key'])

    def test_adverse_contracts(self):
        mutations = [
            lambda b: b.update(knownAt='2020-01-01'),
            lambda b: b.update(reviewer=''),
            lambda b: b.update(schemaVersion=2),
            lambda b: b['cases'][0].update(countries=['Iran']),
            lambda b: b['cases'][0].update(status='live'),
            lambda b: b['occurrences'][0].update(channel='essential'),
            lambda b: b['occurrences'][0].update(cases=['unknown']),
            lambda b: b['occurrences'][0].update(date={'precision':'unknown','day':'2026-10-01','basis':'guessed'}),
            lambda b: b['occurrences'][0]['claims'][0].update(state='corroborated'),
            lambda b: b['occurrences'][0]['claims'][0].update(speaker=''),
            lambda b: b['occurrences'][0]['claims'][0].update(articleIds=[]),
            lambda b: b['occurrences'][0]['claims'][0].update(articleIds=['fake']),
            lambda b: b['occurrences'][0]['claims'][0].update(state='contested'),
            lambda b: b['occurrences'][0]['claims'][0].update(state='corrected'),
            lambda b: b['occurrences'][0]['claims'][0].update(state='retracted'),
            lambda b: b['occurrences'][0]['roles'][0].update(claimKey='missing'),
            lambda b: b['occurrences'][0]['roles'][0].update(role='proxy-owner'),
            lambda b: b['occurrences'].append(copy.deepcopy(b['occurrences'][0])),
            lambda b: b['cases'].append(copy.deepcopy(b['cases'][0])),
        ]
        for mutate in mutations:
            batch = copy.deepcopy(self.batch)
            mutate(batch)
            with self.subTest(mutate=mutate):
                with self.assertRaises(ValueError):
                    module.validate(batch)

if __name__ == '__main__':
    unittest.main()
