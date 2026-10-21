"""Offline shared-economy identity, source-definition and provenance contracts."""
import sys
import unittest
from pathlib import Path
from datetime import date
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[2]/'ingestion'))
import macro_adapters as a


class Contracts(unittest.TestCase):
    def specs(self):
        return a.registry({'US':'USA','FR':'FRA','DE':'DEU','IT':'ITA','ES':'ESP'})

    def test_union_is_separate_and_policy_datasets_are_shared(self):
        specs = self.specs()
        union = [s for s in specs if s.economy=='euro-area' and s.indicator!='ois-discount-factor']
        self.assertEqual(len(union),9)
        self.assertTrue(all(s.country is None for s in union))
        self.assertEqual({s.geography for s in union},{'EA21','U2'})
        self.assertEqual(len([s for s in specs if s.dataset=='ecb:mro']),5)
        self.assertEqual(len([s for s in specs if s.source=='fred']),17)
        self.assertFalse(any(s.economy=='euro-area' and s.indicator!='ois-discount-factor' for s in a.registry({'GB':'GBR'})))

    def test_chf_pln_have_policy_and_comparable_macro_contracts(self):
        specs=a.registry({'CH':'CHE','PL':'POL'})
        for country in ['CH','PL']:
            self.assertTrue(any(s.country==country and s.source=='bis-policy-rates' and s.external=='D.'+country for s in specs))
            for indicator in ['cpi','core-cpi','real-gdp-growth','unemployment-rate']:
                self.assertTrue(any(s.country==country and s.indicator==indicator for s in specs))
        ch=next(s for s in specs if s.country=='CH' and s.indicator=='unemployment-rate')
        self.assertEqual(ch.frequency,'quarterly')
        self.assertEqual(ch.definition.parameters['age'],'Y15-74')

    def test_target_and_effective_rate_have_distinct_identities(self):
        keys={s.external:s.indicator for s in self.specs()}
        self.assertEqual(keys['DFF'],'policy-rate')
        self.assertEqual(keys['DFEDTARL'],'policy-target-lower')
        self.assertEqual(keys['DFEDTARU'],'policy-target-upper')
        self.assertEqual(keys['FM.B.U2.EUR.4F.KR.DFR.LEV'],'deposit-facility-rate')

    def test_wrong_fred_identity_stops_before_observations(self):
        spec=next(s for s in self.specs() if s.external=='PCEPI')
        with patch.dict(a.os.environ,{'FRED_API_KEY':'fixture-never-log'}),patch.object(a,'request',return_value={'seriess':[{'id':'WRONG'}]}) as request:
            with self.assertRaisesRegex(a.AcquisitionError,'series-metadata-mismatch'):
                a.fetch([spec],'2016-10-15',date(2026,10,15))
            self.assertEqual(request.call_count,1)

    def test_fred_evidence_preserves_response_without_credentials(self):
        spec=next(s for s in self.specs() if s.external=='PCEPI')
        metadata={'seriess':[{'id':'PCEPI','frequency_short':'M','units_short':'Index 2017=100','seasonal_adjustment_short':'SA'}]}
        payload={'count':1,'observations':[{'date':'2026-08-01','value':'130.5'}]}
        with patch.dict(a.os.environ,{'FRED_API_KEY':'fixture-never-log'}),patch.object(a,'request',side_effect=[metadata,payload]):
            result=a.fetch([spec],'2016-10-15',date(2026,10,15))
        self.assertEqual(result.snapshots[1]['payload'],payload)
        self.assertTrue(all('fixture-never-log' not in str(x) and 'api_key=' not in x['url'] for x in result.snapshots))
        self.assertEqual(str(result[spec][0].value),'130.5')
        self.assertIsNone(result[spec][0].vintage)

    def test_national_eurostat_cannot_impersonate_aggregate(self):
        spec=next(s for s in self.specs() if s.economy and s.indicator=='cpi')
        d=spec.definition
        dimensions={k:{'category':{'index':{v:0}}} for k,v in {**d.parameters,'geo':'FR'}.items()}
        payload={'class':'dataset','id':list(dimensions)+['time'],'dimension':dimensions,'value':{'0':1}}
        with patch.object(a,'request',return_value=payload):
            with self.assertRaisesRegex(a.AcquisitionError,'dimension-mismatch'):
                a.fetch([spec],'2016-10-15',date(2026,10,15))

    def test_ecb_key_and_effective_dates_are_explicit(self):
        spec=next(s for s in self.specs() if s.indicator=='deposit-facility-rate')
        body='KEY,TIME_PERIOD,OBS_VALUE\n'+spec.external+',2026-09-16,2.5\n'
        with patch.object(a,'request',return_value=body) as request:
            batch=a.fetch([spec],'2016-10-15',date(2026,10,15))
            self.assertIn('/FM/B.U2.EUR.4F.KR.DFR.LEV?',request.call_args.args[0])
            self.assertIn('startPeriod=2016-10-15',request.call_args.args[0])
        self.assertEqual(batch[spec][0].period,'2026-09-16')
        self.assertEqual(spec.metadata['referenceBasis'],'effective-date')
        with patch.object(a,'request',return_value=body.replace(spec.external,'FM.WRONG')):
            with self.assertRaisesRegex(a.AcquisitionError,'series-mismatch'):
                a.fetch([spec],'2016-10-15',date(2026,10,15))


if __name__=='__main__':
    unittest.main()
