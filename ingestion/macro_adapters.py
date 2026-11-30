"""Existing statistical definitions, bounded acquisition and normalized evidence."""
from __future__ import annotations
import csv
import base64
import hashlib
import io
import json
import os
import socket
import ssl
from dataclasses import dataclass, field, replace
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit, parse_qsl
from urllib.request import Request, urlopen
import fred_us as fred
import world_bank_core as wb
import eurostat_country_metrics as euro
import ecb_euro_area as ecb
import bank_of_england_uk as boe
import boj_japan as boj
import rba_macro as rba

LIMIT = 4 * 1024 * 1024
HOSTS = {'api.stlouisfed.org', 'api.worldbank.org', 'ec.europa.eu', 'data-api.ecb.europa.eu', 'www.bankofengland.co.uk', 'www.stat-search.boj.or.jp', 'www.rba.gov.au', 'www.ons.gov.uk', 'www150.statcan.gc.ca', 'www.bankofcanada.ca', 'www.stats.govt.nz', 'www.stat.go.jp', 'www.e-stat.go.jp', 'www.abs.gov.au', 'stats.bis.org', 'www.esri.cao.go.jp', 'www.eurex.com', 'www.rbnz.govt.nz'}

class AcquisitionError(Exception):
    def __init__(self, code, retry_seconds=0):
        super().__init__(code)
        self.code, self.retry_seconds = code, retry_seconds

@dataclass(frozen=True)
class Spec:
    country: str | None
    source: str
    indicator: str
    external: str
    name: str
    unit: str
    frequency: str
    dataset: str
    definition: object = field(default=None, compare=False, hash=False)
    economy: str | None = None
    geography: str | None = None
    metadata: object = field(default=None, compare=False, hash=False)

@dataclass(frozen=True)
class Point:
    period: str
    end: str | None
    value: Decimal
    vintage: str | None = None
    flag: str | None = None
    published_at: str | None = None
    metadata: object = field(default=None, compare=False, hash=False)


def registry(countries):
    specs = []
    for country, definitions in fred.COUNTRY_SERIES.items():
        specs += [Spec(country, 'fred', d.indicator_slug, d.fred_series_id, d.display_name, d.unit, d.frequency, 'fred:' + d.fred_series_id, d) for d in definitions]
    for country, iso3 in countries.items():
        if iso3:
            specs += [Spec(country, 'world-bank-wdi', slug, ext, name, unit, 'annual', 'wdi:' + ext, iso3) for slug, (ext, name, unit) in wb.INDICATORS.items()]
    specs += [Spec(c, 'eurostat-data', d.indicator_slug, d.external_id, d.display_name, d.unit, d.frequency, f'eurostat:{c}:{d.external_id}', d) for c in (*euro.COUNTRIES,'CH') for d in euro.SERIES if c!='CH' or d.indicator_slug not in ('sovereign-10y','unemployment-rate')]
    specs += [Spec(c, 'ecb-data-portal', 'policy-rate', ecb.SERIES['external_id'], ecb.SERIES['display_name'], ecb.SERIES['unit'], 'daily', 'ecb:mro') for c in ecb.COUNTRIES]
    specs.append(Spec('GB', 'bank-of-england', 'policy-rate', boe.SERIES['code'], 'Bank Rate', 'percent per annum', 'daily', 'boe:bank-rate'))
    specs.append(Spec('JP', 'boj', 'policy-rate', f"{boj.SERIES['database']}:{boj.SERIES['code']}", boj.SERIES['display_name'], boj.SERIES['unit'], 'daily', 'boj:call-rate'))
    specs += [Spec('AU', rba.SOURCE_SLUG, d.indicator_slug, d.series_id, d.display_name, d.unit, d.frequency, 'rba:' + d.table_url, d) for d in rba.SERIES]
    from japan_external import specs as jp_external_specs
    from economy_definitions import extra_specs
    from boe_ois import specs as ois_specs
    from eurex_ois import specs as eurex_specs
    from rba_policy import specs as rba_policy_specs
    from rbnz_policy import specs as rbnz_policy_specs
    from bis_policy import specs as bis_specs
    from abs_statistics import specs as abs_specs
    from japan_cpi import specs as jp_specs
    from stats_nz import specs as nz_specs
    from official_statistics import specs as official_specs
    return [s for s in specs if s.country in countries] + extra_specs(Spec, countries) + official_specs(Spec, countries) + nz_specs(Spec,countries) + jp_specs(Spec,countries) + abs_specs(Spec,countries) + bis_specs(Spec,countries) + rba_policy_specs(Spec,countries) + rbnz_policy_specs(Spec,countries) + ois_specs(Spec,countries) + eurex_specs(Spec,countries) + jp_external_specs(Spec,countries)


def retry_delay(value):
    try:
        return min(86400, max(0, int(value)))
    except (ValueError, TypeError):
        try:
            from email.utils import parsedate_to_datetime
            return min(86400, max(0, int((parsedate_to_datetime(value) - datetime.now(timezone.utc)).total_seconds())))
        except (ValueError, TypeError, OverflowError):
            return 0


def ecb_failure(code, stage, field, expected, observed, retry_seconds=0):
    failure = AcquisitionError(code, retry_seconds)
    failure.diagnostic = {'source': 'ecb-data-portal', 'stage': stage,
        'field': field, 'expected': expected, 'observed': observed}
    return failure


def ecb_transport_failure(error):
    cause = error.reason if isinstance(error, URLError) else error
    if isinstance(cause, ssl.SSLCertVerificationError):
        kind = 'tls-certificate-verification'
    elif isinstance(cause, ssl.SSLError):
        kind = 'tls'
    elif isinstance(cause, (TimeoutError, socket.timeout)):
        kind = 'timeout'
    elif isinstance(cause, socket.gaierror):
        kind = 'dns'
    elif isinstance(cause, ConnectionError):
        kind = 'connection'
    elif isinstance(cause, UnicodeDecodeError):
        kind = 'utf8-decode'
    else:
        kind = 'transport-or-format'
    # No exception message/URL/body: these can contain arbitrary upstream text.
    return ecb_failure('ecb-'+kind, 'decode' if kind=='utf8-decode' else 'transport',
        'response' if kind=='utf8-decode' else 'https',
        'UTF-8 CSV' if kind=='utf8-decode' else 'successful HTTPS response within 25s', kind)


def request(url, json_response=True, body=None):
    if urlsplit(url).scheme != 'https' or urlsplit(url).hostname not in HOSTS:
        raise AcquisitionError('unsupported-host')
    try:
        if urlsplit(url).hostname == 'www.rba.gov.au':
            # Reuse the existing normal public-file adapter, with bounded curl output.
            text = rba.fetch_csv(url)
            if len(text.encode('utf-8')) > LIMIT:
                raise AcquisitionError('response-too-large')
            return json.loads(text) if json_response else text
        with urlopen(Request(url, data=json.dumps(body,allow_nan=False).encode() if body is not None else None, headers={'User-Agent': 'Muklanovich-Research/0.1 (local macro research)', 'Accept-Encoding': 'identity', 'Content-Type': 'application/json'}), timeout=25) as response:
            if urlsplit(response.url).hostname not in HOSTS:
                raise AcquisitionError('unsupported-redirect')
            # Only this exact public archive needs a larger binary bound.
            limit = 16*1024*1024 if json_response=='binary' and url=='https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves/oisddata.zip' else LIMIT
            if json_response=='binary':
                from eurex_ois import FILE
                if FILE.fullmatch(url):limit=64*1024*1024
            raw = response.read(limit + 1)
            if len(raw) > limit:
                raise AcquisitionError('response-too-large')
        if json_response=='binary':
            return {'base64':base64.b64encode(raw).decode('ascii'),'sha256':hashlib.sha256(raw).hexdigest()}
        if not json_response and urlsplit(url).hostname=='www.stat.go.jp' and b'shift_jis' in raw[:2000].lower():
            return raw.decode('cp932')
        return json.loads(raw) if json_response else raw.decode('utf-8-sig')
    except HTTPError as error:
        failure = AcquisitionError(f'http-{error.code}', retry_delay((error.headers or {}).get('Retry-After')))
        if urlsplit(url).hostname == 'data-api.ecb.europa.eu':
            failure = ecb_failure(f'http-{error.code}', 'transport', 'http.status',
                200, error.code, retry_delay((error.headers or {}).get('Retry-After')))
        if urlsplit(url).hostname == 'www.rbnz.govt.nz':
            # Only public B2 endpoint metadata; never store cookies, headers or
            # arbitrary upstream HTML in the job/error text.
            final = urlsplit(error.url)
            failure.diagnostic = {
                'httpStatus': error.code,
                'responseEndpoint': urlunsplit((final.scheme, final.netloc, final.path, '', ''))
                    if final.scheme == 'https' and final.hostname == 'www.rbnz.govt.nz' else 'unapproved-redirect',
                'redirected': error.url != url,
            }
        raise failure from None
    except AcquisitionError as error:
        if urlsplit(url).hostname == 'data-api.ecb.europa.eu' and not getattr(error, 'diagnostic', None):
            raise ecb_failure(error.code, 'transport', 'response', 'bounded response from approved host', error.code) from None
        raise
    except Exception as error:
        if urlsplit(url).hostname == 'data-api.ecb.europa.eu':
            raise ecb_transport_failure(error) from None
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


class AcquisitionBatch(dict):
    def __init__(self, values, snapshots, releases=None):
        super().__init__(values)
        self.snapshots = snapshots
        self.releases = releases or {}


def fetch(specs, start, today):
    s = specs[0]
    result = {}
    snapshots = []
    def checked_request(url, json_response=True, body=None):
        payload = request(url, json_response, body=body) if body is not None else request(url, json_response)
        parts = urlsplit(url)
        safe_query = urlencode([(k,v) for k,v in parse_qsl(parts.query) if k.lower() not in ('api_key','token','password')])
        safe_url = urlunsplit((parts.scheme, parts.netloc, parts.path, safe_query, ''))
        retained = {'request':body,'response':payload} if body is not None else payload
        canonical = json.dumps(retained, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False)
        snapshots.append({'url':safe_url, 'payload':retained, 'hash':hashlib.sha256(canonical.encode()).hexdigest()})
        return payload
    if s.dataset=='rbnz:b2-daily-ocr':
        from rbnz_policy import parse as parse_rbnz_policy, parse_html, URL as rbnz_url, DOC as rbnz_page
        # Preserve the full official workbook for an initial history/bootstrap.
        # Normal overlapping updates can use the same B2/OCR series published
        # in the official page, without retrying or bypassing a denied file.
        binary = (today-date.fromisoformat(start)).days > 365
        endpoint = rbnz_url if binary else rbnz_page
        try:
            payload=checked_request(endpoint,'binary' if binary else False)
        except AcquisitionError as error:
            error.diagnostic = {**getattr(error, 'diagnostic', {}),
                'endpoint': endpoint, 'format': 'xlsx' if binary else 'html',
                'method': 'GET', 'transport': 'python-urllib'}
            raise
        try:points=(parse_rbnz_policy if binary else parse_html)(payload,start,today,Point)
        except (ValueError,KeyError,IndexError,TypeError,ArithmeticError):raise AcquisitionError('rbnz-policy-definition-mismatch') from None
        return AcquisitionBatch({s:points},snapshots)
    if s.dataset == 'eurex:overnight-discounts':
        from eurex_ois import fetch as fetch_eurex
        return AcquisitionBatch(fetch_eurex(specs,start,today,checked_request,Point,AcquisitionError),snapshots)
    if s.dataset=='boe:sonia-ois':
        from boe_ois import fetch as fetch_ois
        return AcquisitionBatch(fetch_ois(specs,start,today,checked_request,Point,AcquisitionError),snapshots)
    if s.source=='cabinet-office-japan' or s.source=='boj' and s.dataset.startswith('boj:external:'):
        from japan_external import fetch as fetch_external
        return AcquisitionBatch(fetch_external(specs,start,today,checked_request,Point,AcquisitionError,period_end),snapshots)
    if s.source==rba.SOURCE_SLUG and s.external=='FIRMMCRTD':
        from rba_policy import parse as parse_rba_policy
        try:
            points=parse_rba_policy(checked_request(s.dataset.removeprefix('rba:'),False),start,today,Point)
            return AcquisitionBatch({s:points},snapshots)
        except (KeyError,IndexError,ValueError,ArithmeticError):
            raise AcquisitionError('rba-policy-definition-mismatch') from None
    if s.source=='bis-policy-rates':
        from bis_policy import fetch as fetch_bis
        return AcquisitionBatch(fetch_bis(specs,start,today,checked_request,Point,AcquisitionError),snapshots)
    if s.source=='abs':
        from abs_statistics import fetch as fetch_abs
        values,releases=fetch_abs(specs,start,today,checked_request,Point,AcquisitionError,period_end)
        return AcquisitionBatch(values,snapshots,releases)
    if s.source=='statistics-bureau-japan':
        from japan_cpi import fetch as fetch_jp
        values,releases=fetch_jp(specs,start,today,checked_request,Point,AcquisitionError,period_end)
        return AcquisitionBatch(values,snapshots,releases)
    if s.source=='stats-nz':
        from stats_nz import fetch as fetch_nz
        values,releases=fetch_nz(specs,start,today,checked_request,Point,AcquisitionError,period_end)
        return AcquisitionBatch(values,snapshots,releases)
    if s.source in ('ons','statcan','bank-of-canada'):
        from official_statistics import fetch_ons, fetch_statcan, fetch_boc
        adapter={'ons':fetch_ons,'statcan':fetch_statcan,'bank-of-canada':fetch_boc}[s.source]
        values,releases=adapter(specs,start,today,checked_request,Point,AcquisitionError,period_end)
        return AcquisitionBatch(values,snapshots,releases)
    if s.source == 'fred':
        key = os.environ.get('FRED_API_KEY')
        if not key:
            raise AcquisitionError('missing-fred-key', 3600)
        if s.metadata:
            meta = checked_request('https://api.stlouisfed.org/fred/series?' + urlencode({'api_key':key,'file_type':'json','series_id':s.external}))
            row = (meta.get('seriess') or [{}])[0]
            if any(row.get(key)!=s.metadata[expected] for key,expected in [('title','expectedTitle'),('frequency','expectedFrequencyLabel')] if expected in s.metadata):
                raise AcquisitionError('series-metadata-mismatch')
            if row.get('id') != s.external or row.get('frequency_short') != s.metadata['expectedFrequency'] or row.get('units_short') != s.metadata['expectedUnitsShort'] or row.get('seasonal_adjustment_short') != s.metadata['seasonalAdjustment']:
                raise AcquisitionError('series-metadata-mismatch')
        payload = checked_request(f"{fred.FRED_OBSERVATIONS_URL}?{urlencode({'api_key':key,'file_type':'json','series_id':s.external,'observation_start':start,'observation_end':today.isoformat(),'limit':10000})}")
        if not isinstance(payload.get('observations'), list) or int(payload.get('count', 0)) > 10000 or int(payload.get('count', -1)) != len(payload.get('observations', [])):
            raise AcquisitionError('incomplete-response')
        if s.metadata and s.metadata.get('referenceLabel')=='quarter-start':
            if any(date.fromisoformat(r['date']).day!=1 or date.fromisoformat(r['date']).month not in (1,4,7,10) for r in payload['observations']):raise AcquisitionError('reference-label-mismatch')
        points = [Point(r['date'], period_end(r['date'], s.frequency), Decimal(r['value']), None) for r in payload['observations'] if r.get('value') not in ('.', '', None)]
        result = {x: points for x in specs}
    elif s.source == 'world-bank-wdi':
        url = f"{wb.WORLD_BANK_API}/{';'.join(sorted({x.definition for x in specs}))}/indicator/{s.external}?{urlencode({'format':'json','per_page':20000,'date':f'{start[:4]}:{today.year}'})}"
        payload = checked_request(url)
        if not isinstance(payload, list) or len(payload) != 2 or int(payload[0].get('pages', 0)) != 1:
            raise AcquisitionError('incomplete-response')
        vintage = payload[0].get('lastupdated') or None
        for x in specs:
            result[x] = [Point(f"{r['date']}-01-01", f"{r['date']}-12-31", Decimal(str(r['value'])), vintage) for r in (payload[1] or []) if r.get('countryiso3code') == x.definition and r.get('value') is not None]
    elif s.source == 'eurostat-data':
        d = s.definition
        lower = start[:7] if s.frequency == 'monthly' else f'{start[:4]}-Q{(int(start[5:7])-1)//3+1}'
        d = replace(d, since_time_period=lower)
        payload = checked_request(euro.request_url(d, s.geography or s.country))
        # Filtered non-time dimensions must each contain exactly the requested code.
        expected = {**d.parameters, 'geo': s.geography or s.country}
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
        ecb_url = 'https://data-api.ecb.europa.eu/service/data/' + s.external.replace('.', '/', 1)
        params = {'format':'csvdata','endPeriod':today.isoformat()}
        if any(x.metadata for x in specs):
            params['startPeriod'] = start
        else:
            params['lastNObservations'] = 20
        text = checked_request(f"{ecb_url}?{urlencode(params)}", False)
        reader = csv.DictReader(io.StringIO(text), strict=True)
        required = {'KEY', 'TIME_PERIOD', 'OBS_VALUE'}
        try:
            if not required.issubset(reader.fieldnames or []):
                raise ecb_failure('ecb-csv-columns', 'format', 'csv.columns', sorted(required),
                    {'missing': sorted(required-set(reader.fieldnames or []))})
            rows = list(reader)
        except csv.Error:
            raise ecb_failure('ecb-csv-malformed', 'format', 'csv.rows', 'well-formed CSV', 'invalid') from None
        if not rows:
            raise ecb_failure('ecb-empty-response', 'format', 'csv.rows', 'at least one observation', 0)
        if any(r.get('KEY')!=s.external for r in rows):
            raise ecb_failure('series-mismatch', 'metadata', 'KEY', s.external,
                {'matching': sum(r.get('KEY')==s.external for r in rows), 'rows': len(rows),
                 'responseSha256': hashlib.sha256(text.encode()).hexdigest()})
        if len(rows) > (10000 if any(x.metadata for x in specs) else 20):
            raise ecb_failure('incomplete-response', 'format', 'csv.rows',
                10000 if any(x.metadata for x in specs) else 20, len(rows))
        points = []
        for index, row in enumerate(rows):
            period, value = row.get('TIME_PERIOD'), row.get('OBS_VALUE')
            try:
                valid_date = bool(period) and date.fromisoformat(period).isoformat()==period and period<=today.isoformat()
            except (ValueError, TypeError):
                valid_date = False
            if not valid_date:
                raise ecb_failure('ecb-period-invalid', 'format', 'TIME_PERIOD',
                    'ISO effective date no later than request endPeriod', {'row': index, 'state': 'invalid'})
            if value is None:
                raise ecb_failure('ecb-value-invalid', 'format', 'OBS_VALUE', 'finite decimal or empty', {'row': index, 'state': 'missing'})
            if not value.strip():
                continue
            try:
                number = Decimal(value)
                if not number.is_finite():raise ValueError()
            except (InvalidOperation, ValueError):
                raise ecb_failure('ecb-value-invalid', 'format', 'OBS_VALUE', 'finite decimal', {'row': index, 'state': 'invalid'}) from None
            points.append(Point(period, period, number))
        if not points:
            raise ecb_failure('ecb-empty-response', 'format', 'OBS_VALUE', 'at least one numeric observation', 0)
        result = {x: points for x in specs}
    elif s.source == 'bank-of-england':
        params = {'csv.x':'yes','Datefrom':date.fromisoformat(start).strftime('%d/%b/%Y'),'Dateto':'now','SeriesCodes':s.external,'UsingCodes':'Y','CSVF':'TN','VPD':'Y'}
        rows = list(csv.DictReader(io.StringIO(checked_request(f'{boe.BOE_DATA_URL}?{urlencode(params)}', False))))
        result[s] = [Point(datetime.strptime(r['DATE'], '%d %b %Y').date().isoformat(), None, Decimal(r[s.external])) for r in rows if r.get(s.external, '').strip()]
    elif s.source == 'boj':
        params = {'format':'json','lang':'en','db':boj.SERIES['database'],'startDate':start[:7].replace('-',''),'endDate':today.strftime('%Y%m'),'code':boj.SERIES['code']}
        payload = checked_request(f'{boj.BOJ_DATA_URL}?{urlencode(params)}')
        if payload.get('STATUS') != 200:
            raise AcquisitionError('series-format-error')
        row = payload['RESULTSET'][0]
        if row.get('CODE', boj.SERIES['code']) != boj.SERIES['code'] or len(row['VALUES']['SURVEY_DATES']) != len(row['VALUES']['VALUES']):
            raise AcquisitionError('series-mismatch')
        vintage = boj.iso_date(row['LAST_UPDATE'])
        result[s] = [Point(boj.iso_date(p), None, Decimal(str(v)), vintage) for p, v in zip(row['VALUES']['SURVEY_DATES'], row['VALUES']['VALUES']) if v is not None]
    elif s.source == rba.SOURCE_SLUG:
        text = checked_request(s.definition.table_url, False)
        for x in specs:
            try:
                vintage, points, _ = rba.parse_table(text, (x.definition,))[x.external]
                result[x] = [Point(p, e, v, vintage) for p, e, v in points if p >= start]
            except Exception:
                result[x] = AcquisitionError('series-format-error')
    else:
        raise AcquisitionError('unsupported-adapter')
    return AcquisitionBatch(result, snapshots)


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
        if p.published_at:
            published=datetime.fromisoformat(p.published_at)
            if published.tzinfo is None or published.astimezone(timezone.utc).date()>today:
                raise AcquisitionError('invalid-publication-time')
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
