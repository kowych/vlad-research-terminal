"""Offline native target identity, dates and shared acquisition contracts."""
import sys
import unittest
from pathlib import Path
from datetime import date
from decimal import Decimal
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import macro_adapters as a
import rba_policy as r

class Policy(unittest.TestCase):
    def body(self):
        return '\n'.join(['F1 INTEREST RATES AND YIELDS – MONEY MARKET',
            'Title,Cash Rate Target,Interbank Overnight Cash Rate',
            'Description,Cash Rate Target on date,Overnight rate',
            'Frequency,Daily,Daily','Type,Original,Original','Units,Per cent,Per cent',
            'Source,RBA,RBA','Publication date,19-Oct-2026,19-Oct-2026',
            'Series ID,FIRMMCRTD,FIRMMCRID','16-Oct-2026,4.60,4.59',
            '19-Oct-2026,,4.59'])
    def parse(self,body):
        return r.parse(body,'2025-01-01',date(2026,10,20),a.Point)
    def test_target_is_not_fixing_or_monthly_average(self):
        p=self.parse(self.body())[0]
        self.assertEqual(p.value,Decimal('4.60'))
        self.assertEqual(p.period,'2026-10-16')
        self.assertEqual(p.vintage,'2026-10-19')
        self.assertIsNone(p.published_at)
        self.assertEqual(p.metadata['publicationPrecision'],'date')
        self.assertEqual(len(self.parse(self.body())),1,'An empty latest target stays empty')
        s=r.specs(a.Spec,{'AU':'AUS'})[0]
        self.assertEqual((s.external,s.frequency,s.unit),('FIRMMCRTD','daily','percent per annum'))
        self.assertEqual(r.specs(a.Spec,{'NZ':'NZL'}),[])
    def test_identity_definition_and_units_fail_closed(self):
        for old,new in [('FIRMMCRTD','FIRMMCRT'),('Cash Rate Target on date','Average cash target'),
            ('Frequency,Daily','Frequency,Monthly'),('Units,Per cent','Units,Index'),('Source,RBA','Source,Other')]:
            with self.subTest(new=new),self.assertRaises((ValueError,KeyError,IndexError)):
                self.parse(self.body().replace(old,new))
    def test_bad_dates_and_values_fail(self):
        for old,new in [('16-Oct-2026','21-Oct-2026'),('19-Oct-2026,19-Oct-2026','21-Oct-2026,21-Oct-2026'),
            ('4.60','NaN'),('4.60','101'),('4.60','invalid')]:
            with self.subTest(new=new),self.assertRaises((ValueError,ArithmeticError)):
                self.parse(self.body().replace(old,new))
        with self.assertRaises(ValueError):self.parse(self.body()+'\n16-Oct-2026,4.60,4.60')
    def test_missing_headers_or_all_target_values_fail(self):
        for body in [self.body().replace('Series ID,','Native ID,'),self.body().replace('4.60','')]:
            with self.assertRaises(ValueError):self.parse(body)
    def test_shared_snapshot_preserves_original_source(self):
        s=next(s for s in a.registry({'AU':'AUS'}) if s.external=='FIRMMCRTD')
        with patch.object(a,'request',return_value=self.body()) as request:
            batch=a.fetch([s],'2025-01-01',date(2026,10,20))
        self.assertEqual(request.call_args.args[0],r.URL)
        self.assertEqual(batch.snapshots[0]['payload'],self.body())
        self.assertEqual(batch[s][0].value,Decimal('4.60'))
        self.assertEqual(batch.releases,{},'Table vintage does not certify an original decision release')
        with patch.object(a,'request',return_value=self.body().replace('FIRMMCRTD','WRONG')):
            with self.assertRaisesRegex(a.AcquisitionError,'rba-policy-definition-mismatch'):
                a.fetch([s],'2025-01-01',date(2026,10,20))

if __name__=='__main__':unittest.main()
