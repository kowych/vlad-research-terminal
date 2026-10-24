"""Synthetic isolated evidence/HTTP fixtures; no live provider requests."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import os
import sys
import unittest
from pathlib import Path
from datetime import UTC, datetime, timedelta
from uuid import uuid4
from unittest.mock import patch
from urllib.error import HTTPError
import io
import psycopg
ROOT=Path(__file__).parents[2];sys.path.insert(0,str(ROOT/'ingestion'))
import ff_calendar_cpi_period as cpi
import ff_calendar_import as schedule

PAGE='<html><script>CONSUMER PRICE INDEX - WRONG 2026</script><pre>Transmission of material in this release is embargoed until 8:30 a.m. (ET) Friday, September 11, 2026 USDL-26-1496\nCONSUMER PRICE INDEX - AUGUST 2026</pre></html>'
class Parser(unittest.TestCase):
    def test_explicit_month_release_day_and_timezone(self):
        p=cpi.parse_page(PAGE,datetime(2026,9,12,tzinfo=UTC));self.assertEqual(str(p['period_start']),'2026-08-01');self.assertEqual(str(p['period_end']),'2026-08-31');self.assertEqual(p['published_at'].isoformat(),'2026-09-11T12:30:00+00:00')
    def test_missing_ambiguous_future_and_invalid_dates_are_rejected(self):
        now=datetime(2026,9,12,tzinfo=UTC)
        for raw in [PAGE.replace('AUGUST','UNKNOWN'),PAGE.replace('Friday','Thursday'),PAGE.replace('AUGUST 2026','OCTOBER 2026'),PAGE+PAGE,'<script>8:30 a.m. (ET) Friday, September 11, 2026 CONSUMER PRICE INDEX - AUGUST 2026</script>','x'*(cpi.MAX_BYTES+1)]:
            with self.assertRaises(cpi.PeriodError):cpi.parse_page(raw,now)
        with self.assertRaises(cpi.PeriodError):cpi.parse_page(PAGE,datetime(2026,9,10,tzinfo=UTC))
    def test_rate_limit_and_private_transport_errors(self):
        for error,code in [(HTTPError(cpi.SOURCE_URL,429,'limit',{'Retry-After':'86400'},io.BytesIO()),'period-rate-limited'),(TimeoutError('private'),'period-provider-unavailable')]:
            with patch.object(cpi,'urlopen',side_effect=error):
                with self.assertRaises(cpi.PeriodError) as e:cpi.fetch_page()
                self.assertEqual(e.exception.code,code)

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'PostgreSQL opt-in')
class Acceptance(unittest.TestCase):
    def setUp(self):
        self.conn=psycopg.connect(os.environ['CALENDAR_TEST_DATABASE_URL'],autocommit=True);self.schema='cpi_period_test_'+uuid4().hex
        self.conn.execute('create schema '+self.schema);self.conn.execute('set search_path to '+self.schema+',public')
        for name in ['031_shared_ff_calendar.sql','032_ff_calendar_refresh.sql','034_calendar_release_periods.sql','039_cpi_period_evidence.sql']:self.conn.execute((ROOT/'database/migrations'/name).read_text())
        # Dynamic synthetic past release day, with an explicitly written previous-month headline.
        self.release=(datetime.now(UTC)-timedelta(days=10)).replace(hour=12,minute=30,second=0,microsecond=0)
        while self.release.weekday()>4:self.release-=timedelta(days=1)
        period=(self.release.replace(day=1)-timedelta(days=1)).replace(day=1)
        self.label=period.strftime('%B %Y')
        self.page=f"<pre>8:30 a.m. (ET) {self.release.strftime('%A, %B %d, %Y')} CONSUMER PRICE INDEX - {self.label.upper()}</pre>"
    def tearDown(self):self.conn.close() # Retained fixtures, no destructive cleanup.
    def save(self,currency='USD',title='CPI y/y',offset=0):
        acquired=datetime.now(UTC)-timedelta(minutes=1)
        schedule.archive(self.conn,{'fetched':acquired.timestamp(),'data':[{'title':title,'country':currency,'date':(self.release+timedelta(days=offset)).isoformat(),'impact':'High','forecast':'3.0%','previous':'2.9%'}]})
    def due(self):self.conn.execute("update calendar_period_refresh_state set next_allowed_at=clock_timestamp()-interval '1 second'")
    def test_identity_bound_idempotent_raw_archive_and_immutable_evidence(self):
        self.save();self.save('CAD');self.save('USD','CPI m/m',-1)
        value=cpi.refresh(self.conn,lambda:self.page);self.assertEqual(value['linked'],1);self.assertEqual(value['period'],self.label)
        self.assertEqual(cpi.refresh(self.conn,lambda:self.fail('Cooldown fetched')),{'status':'cooldown'})
        self.due();self.assertEqual(cpi.refresh(self.conn,lambda:self.page)['linked'],0)
        self.assertEqual(self.conn.execute('select count(*) from calendar_period_source_snapshots').fetchone()[0],1)
        row=self.conn.execute('select rule_version,observed_at,available_at,source_snapshot_id from calendar_release_period_evidence').fetchone();self.assertEqual(row[0],cpi.RULE);self.assertLessEqual(row[1],row[2]);self.assertIsNotNone(row[3])
        with self.assertRaises(psycopg.errors.RaiseException):self.conn.execute("update calendar_release_period_evidence set period_label='tampered'")
    def test_no_eligible_occurrence_no_request_wrong_day_no_link(self):
        self.assertEqual(cpi.refresh(self.conn,lambda:self.fail('Empty archive fetched')),{'status':'not-needed'})
        self.save(offset=1);self.assertEqual(cpi.refresh(self.conn,lambda:self.page)['linked'],0)
    def test_parse_failure_rolls_back_and_retains_last_good_backoff(self):
        self.save();cpi.refresh(self.conn,lambda:self.page);self.due()
        self.assertEqual(cpi.refresh(self.conn,lambda:'invalid'),{'error':'period-schema-unverified'})
        row=self.conn.execute('select count(*) from calendar_release_period_evidence').fetchone();self.assertEqual(row[0],1)
        age=self.conn.execute('select extract(epoch from next_allowed_at-clock_timestamp()) from calendar_period_refresh_state').fetchone()[0];self.assertGreater(age,21590)
    def test_session_lock_prevents_duplicate_request(self):
        self.save()
        with psycopg.connect(os.environ['CALENDAR_TEST_DATABASE_URL'],autocommit=True) as other:
            other.execute('select pg_advisory_lock(%s)',(cpi.LOCK,));self.assertEqual(cpi.refresh(self.conn,lambda:self.fail('Locked provider fetched')),{'status':'busy'});other.execute('select pg_advisory_unlock(%s)',(cpi.LOCK,))

if __name__=='__main__':unittest.main()
