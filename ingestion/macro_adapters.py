"""Existing statistical definitions, bounded acquisition and normalized evidence."""
from __future__ import annotations
import csv
import io
import json
import os
from dataclasses import dataclass, field, replace
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
import fred_us as fred
import world_bank_core as wb
import eurostat_country_metrics as euro
import ecb_euro_area as ecb
import bank_of_england_uk as boe
import boj_japan as boj
import rba_macro as rba

LIMIT = 4 * 1024 * 1024
HOSTS = {'api.stlouisfed.org', 'api.worldbank.org', 'ec.europa.eu', 'data-api.ecb.europa.eu', 'www.bankofengland.co.uk', 'www.stat-search.boj.or.jp', 'www.rba.gov.au'}

class AcquisitionError(Exception):
    def __init__(self, code, retry_seconds=0):
        super().__init__(code)
        self.code, self.retry_seconds = code, retry_seconds

@dataclass(frozen=True)
class Spec:
    country: str
    source: str
    indicator: str
    external: str
    name: str
    unit: str
    frequency: str
    dataset: str
    definition: object = field(default=None, compare=False, hash=False)

@dataclass(frozen=True)
class Point:
    period: str
    end: str | None
    value: Decimal
    vintage: str | None = None
    flag: str | None = None


def registry(countries):
    specs = []
    for country, definitions in fred.COUNTRY_SERIES.items():
        specs += [Spec(country, 'fred', d.indicator_slug, d.fred_series_id, d.display_name, d.unit, d.frequency, 'fred:' + d.fred_series_id, d) for d in definitions]
    for country, iso3 in countries.items():
        if iso3:
            specs += [Spec(country, 'world-bank-wdi', slug, ext, name, unit, 'annual', 'wdi:' + ext, iso3) for slug, (ext, name, unit) in wb.INDICATORS.items()]
    specs += [Spec(c, 'eurostat-data', d.indicator_slug, d.external_id, d.display_name, d.unit, d.frequency, f'eurostat:{c}:{d.external_id}', d) for c in euro.COUNTRIES for d in euro.SERIES]
    specs += [Spec(c, 'ecb-data-portal', 'policy-rate', ecb.SERIES['external_id'], ecb.SERIES['display_name'], ecb.SERIES['unit'], 'daily', 'ecb:mro') for c in ecb.COUNTRIES]
    specs.append(Spec('GB', 'bank-of-england', 'policy-rate', boe.SERIES['code'], 'Bank Rate', 'percent per annum', 'daily', 'boe:bank-rate'))
    specs.append(Spec('JP', 'boj', 'policy-rate', f"{boj.SERIES['database']}:{boj.SERIES['code']}", boj.SERIES['display_name'], boj.SERIES['unit'], 'daily', 'boj:call-rate'))
    specs += [Spec('AU', rba.SOURCE_SLUG, d.indicator_slug, d.series_id, d.display_name, d.unit, d.frequency, 'rba:' + d.table_url, d) for d in rba.SERIES]
    return [s for s in specs if s.country in countries]


def retry_delay(value):
    try:
        return min(86400, max(0, int(value)))
    except (ValueError, TypeError):
        try:
            from email.utils import parsedate_to_datetime
            return min(86400, max(0, int((parsedate_to_datetime(value) - datetime.now(timezone.utc)).total_seconds())))
        except (ValueError, TypeError, OverflowError):
            return 0


def request(url, json_response=True):
    if urlsplit(url).scheme != 'https' or urlsplit(url).hostname not in HOSTS:
        raise AcquisitionError('unsupported-host')
    try:
        if urlsplit(url).hostname == 'www.rba.gov.au':
            # Reuse the existing normal public-file adapter, with bounded curl output.
            text = rba.fetch_csv(url)
            if len(text.encode('utf-8')) > LIMIT:
                raise AcquisitionError('response-too-large')
            return json.loads(text) if json_response else text
        with urlopen(Request(url, headers={'User-Agent': 'Muklanovich-Research/0.1 (local macro research)', 'Accept-Encoding': 'identity'}), timeout=25) as response:
            if urlsplit(response.url).hostname not in HOSTS:
                raise AcquisitionError('unsupported-redirect')
            raw = response.read(LIMIT + 1)
            if len(raw) > LIMIT:
                raise AcquisitionError('response-too-large')
        return json.loads(raw) if json_response else raw.decode('utf-8-sig')
    except HTTPError as error:
        raise AcquisitionError(f'http-{error.code}', retry_delay(error.headers.get('Retry-After'))) from None
    except AcquisitionError:
        raise
    except Exception:
        # Never retain URLs or raw upstream errors: FRED URLs contain credentials.
        raise AcquisitionError('request-or-format-error') from None


def period_end(period, frequency):
    from calendar import monthrange
    d = date.fromisoformat(period)
    if frequency == 'monthly':
        return date(d.year, d.month, monthrange(d.year, d.month)[1]).isoformat()
    if frequency == 'quarterly':
        m = ((d.month - 1) // 3) * 3 + 3
        return date(d.year, m, monthrange(d.year, m)[1]).isoformat()
    if frequency == 'annual':
        return date(d.year, 12, 31).isoformat()
    return period


def fetch(specs, start, today):
    s = specs[0]
    result = {}
    if s.source == 'fred':
        key = os.environ.get('FRED_API_KEY')
        if not key:
            raise AcquisitionError('missing-fred-key', 3600)
        payload = request(f"{fred.FRED_OBSERVATIONS_URL}?{urlencode({'api_key':key,'file_type':'json','series_id':s.external,'observation_start':start,'observation_end':today.isoformat(),'limit':10000})}")
        if not isinstance(payload.get('observations'), list) or int(payload.get('count', 0)) > 10000 or int(payload.get('count', -1)) != len(payload.get('observations', [])):
            raise AcquisitionError('incomplete-response')
        points = [Point(r['date'], period_end(r['date'], s.frequency), Decimal(r['value']), None) for r in payload['observations'] if r.get('value') not in ('.', '', None)]
        result = {x: points for x in specs}
    elif s.source == 'world-bank-wdi':
        url = f"{wb.WORLD_BANK_API}/{';'.join(sorted({x.definition for x in specs}))}/indicator/{s.external}?{urlencode({'format':'json','per_page':20000,'date':f'{start[:4]}:{today.year}'})}"
        payload = request(url)
        if not isinstance(payload, list) or len(payload) != 2 or int(payload[0].get('pages', 0)) != 1:
            raise AcquisitionError('incomplete-response')
        vintage = payload[0].get('lastupdated') or None
        for x in specs:
            result[x] = [Point(f"{r['date']}-01-01", f"{r['date']}-12-31", Decimal(str(r['value'])), vintage) for r in (payload[1] or []) if r.get('countryiso3code') == x.definition and r.get('value') is not None]
    elif s.source == 'eurostat-data':
        d = s.definition
        lower = start[:7] if s.frequency == 'monthly' else f'{start[:4]}-Q{(int(start[5:7])-1)//3+1}'
        d = replace(d, since_time_period=lower)
        payload = request(euro.request_url(d, s.country))
        # Filtered non-time dimensions must each contain exactly the requested code.
        expected = {**d.parameters, 'geo': s.country}
        if payload.get('class') != 'dataset' or not set(expected).issubset(payload.get('id', [])):
            raise AcquisitionError('dimension-mismatch')
        for dimension in payload.get('id', []):
            if dimension == 'time':
                continue
            index = payload.get('dimension', {}).get(dimension, {}).get('category', {}).get('index', {})
            if len(index) != 1 or dimension in expected and list(index)[0] != expected[dimension]:
                raise AcquisitionError('dimension-mismatch')
        vintage = euro.as_of_date(payload)
        result[s] = [Point(p, e, v, vintage, flag) for p, e, v, flag in euro.observations(payload, d)]
    elif s.source == 'ecb-data-portal':
        text = request(f"{ecb.ECB_DATA_URL}?{urlencode({'format':'csvdata','lastNObservations':20,'endPeriod':today.isoformat()})}", False)
        rows = list(csv.DictReader(io.StringIO(text)))
        if any(r.get('KEY',s.external)!=s.external for r in rows):
            raise AcquisitionError('series-mismatch')
        if len(rows)>20:
            raise AcquisitionError('incomplete-response')
        points = [Point(r['TIME_PERIOD'], r['TIME_PERIOD'], Decimal(r['OBS_VALUE'])) for r in rows if r.get('OBS_VALUE', '').strip()]
        result = {x: points for x in specs}
    elif s.source == 'bank-of-england':
        params = {'csv.x':'yes','Datefrom':date.fromisoformat(start).strftime('%d/%b/%Y'),'Dateto':'now','SeriesCodes':s.external,'UsingCodes':'Y','CSVF':'TN','VPD':'Y'}
        rows = list(csv.DictReader(io.StringIO(request(f'{boe.BOE_DATA_URL}?{urlencode(params)}', False))))
        result[s] = [Point(datetime.strptime(r['DATE'], '%d %b %Y').date().isoformat(), None, Decimal(r[s.external])) for r in rows if r.get(s.external, '').strip()]
    elif s.source == 'boj':
        params = {'format':'json','lang':'en','db':boj.SERIES['database'],'startDate':start[:7].replace('-',''),'endDate':today.strftime('%Y%m'),'code':boj.SERIES['code']}
        payload = request(f'{boj.BOJ_DATA_URL}?{urlencode(params)}')
        if payload.get('STATUS') != 200:
            raise AcquisitionError('series-format-error')
        row = payload['RESULTSET'][0]
        if row.get('CODE', boj.SERIES['code']) != boj.SERIES['code'] or len(row['VALUES']['SURVEY_DATES']) != len(row['VALUES']['VALUES']):
            raise AcquisitionError('series-mismatch')
        vintage = boj.iso_date(row['LAST_UPDATE'])
        result[s] = [Point(boj.iso_date(p), None, Decimal(str(v)), vintage) for p, v in zip(row['VALUES']['SURVEY_DATES'], row['VALUES']['VALUES']) if v is not None]
    elif s.source == rba.SOURCE_SLUG:
        text = request(s.definition.table_url, False)
        for x in specs:
            try:
                vintage, points, _ = rba.parse_table(text, (x.definition,))[x.external]
                result[x] = [Point(p, e, v, vintage) for p, e, v in points if p >= start]
            except Exception:
                result[x] = AcquisitionError('series-format-error')
    else:
        raise AcquisitionError('unsupported-adapter')
    return result


def validate(points, spec, today):
    normalized = []
    seen = set()
    for p in points:
        d = date.fromisoformat(p.period)
        if d > today:
            continue
        end = p.end or period_end(p.period, spec.frequency)
        date.fromisoformat(end)
        if end < p.period or not p.value.is_finite():
            raise AcquisitionError('invalid-observation')
        if p.vintage and date.fromisoformat(p.vintage) > today:
            raise AcquisitionError('future-vintage')
        if p.period in seen:
            raise AcquisitionError('duplicate-period')
        seen.add(p.period)
        normalized.append(replace(p, end=end))
    if not normalized:
        raise AcquisitionError('no-observations')
    return sorted(normalized, key=lambda p:p.period)


def lookback(specs, today):
    # An overlapping revision window, not a repeated decades-long backfill.
    days = max({'daily':90,'weekly':180,'monthly':760,'quarterly':1100,'annual':2200,'event':760}[s.frequency] for s in specs)
    return (today - timedelta(days=days)).isoformat()
