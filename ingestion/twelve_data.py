"""Minimal Research provider closure; no Brain code, configuration or publications."""
from datetime import datetime
from hashlib import sha256
import os
import json
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

from provider_config import ProviderUnavailable, api_key, configured
from provider_quota import Quota, WINDOW, ACCEPTANCE_SCOPE
import time

WARSAW = ZoneInfo('Europe/Warsaw')
BATCH = 8
_run_spent = 0
# Compatibility for the existing worker's presence gate, never a module-level secret.
TD_KEY = configured()


class TimeSeriesResponseError(ProviderUnavailable):
    def __init__(self, layer, code=None):
        self.layer = layer
        self.code = code if type(code) is int and 100 <= code <= 599 else None
        super().__init__('Twelve Data ' + layer + ' response failed')


class DiagnosticStorageError(ProviderUnavailable):
    pass


def failure_code(error):
    """Public diagnostic codes only; never persist an exception URL/key/body."""
    if isinstance(error, DiagnosticStorageError):
        return 'td-diagnostic-storage-failed'
    if isinstance(error, TimeSeriesResponseError):
        return 'td-' + error.layer + ('-' + str(error.code) if error.code is not None else '')
    if isinstance(error, urllib.error.HTTPError):
        return 'provider-http-' + str(error.code)
    for prefix, code in [('Yahoo HTTP ', 'yahoo-http-'), ('Twelve Data HTTP ', 'td-http-')]:
        status=str(error).removeprefix(prefix)
        if str(error).startswith(prefix) and status.isdigit() and 100<=int(status)<=599:
            return code+status
    return {
        'Twelve Data account remainder unknown or expired; collection blocked': 'td-account-budget-unconfirmed',
        'Twelve Data confirmed account remainder exhausted; collection blocked': 'td-account-budget-exhausted',
        'Daily run credit ceiling reached': 'td-run-credit-ceiling',
        'Daily approved credit ceiling reached': 'td-daily-credit-ceiling',
        'Twelve Data candle response invalid': 'td-candle-response-invalid',
        'Twelve Data response unavailable': 'td-response-unavailable',
        'Twelve Data HTTP unavailable': 'td-http-unavailable',
        'Twelve Data transport or JSON unavailable': 'td-transport-or-json-unavailable',
        'Yahoo response unavailable': 'yahoo-response-unavailable',
    }.get(str(error), 'price-request-or-processing-failed')


class NoAcceptanceRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ProviderUnavailable('Acceptance redirect refused')


def _acceptance_open(request, *, timeout):
    return urllib.request.build_opener(urllib.request.ProxyHandler({}), NoAcceptanceRedirect()).open(request, timeout=timeout)


def request_td(symbols, *, acceptance_job=None, receipt=None, max_attempts=None, **parameters):
    global _run_spent
    if not symbols or len(symbols) > BATCH or any(not isinstance(s, str) or not s or ',' in s for s in symbols):
        raise ProviderUnavailable('Twelve Data request requires 1 to 8 symbols')
    if acceptance_job is not None and (symbols != ['EUR/USD'] or parameters != {
            'interval': '1day', 'outputsize': 60, 'timezone': 'Europe/Warsaw'}):
        raise ProviderUnavailable('Cannot guarantee one-credit acceptance request; no HTTP allowed')
    if max_attempts is not None and (type(max_attempts) is not int or not 1 <= max_attempts <= 3 or acceptance_job is not None and max_attempts != 1):
        raise ProviderUnavailable('Invalid local attempt bound')
    key, quota = api_key(), Quota()
    parameters = {**parameters, 'symbol': ','.join(symbols)}
    url = 'https://api.twelvedata.com/time_series?' + urllib.parse.urlencode(parameters)
    attempts = 1 if acceptance_job is not None else max_attempts or 3
    def report(event, attempt, **details):
        if receipt is not None:
            try:
                receipt({'event': event, 'attempt': attempt + 1, 'at': datetime.now(ZoneInfo('UTC')).isoformat(), **details})
            except Exception:
                # A diagnostic write must never cause a repeated paid request.
                raise DiagnosticStorageError('Twelve Data diagnostic storage failed') from None
    def credit(headers, name):
        value = headers.get(name) if headers is not None else None
        return int(value) if isinstance(value, str) and value.isascii() and value.isdigit() and len(value) <= 9 else None
    for attempt in range(attempts):
        if acceptance_job is not None:
            quota.reserve_acceptance(acceptance_job, ACCEPTANCE_SCOPE)
        else:
            ceiling=os.environ.get('RESEARCH_TD_RUN_LIMIT')
            if ceiling is not None and (not ceiling.isdigit() or _run_spent+len(symbols)>min(41,int(ceiling))):
                raise ProviderUnavailable('Daily run credit ceiling reached')
            quota.reserve(len(symbols))
            _run_spent+=len(symbols)
        report('reserved', attempt, reservedCredits=len(symbols), reportedCreditsUsed=None, reportedCreditsLeft=None)
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'research-market/1.0', 'Authorization': 'apikey ' + key})
            transport = _acceptance_open if acceptance_job is not None else urllib.request.urlopen
            report('send', attempt)
            with transport(request, timeout=30) as response:
                body = response.read()
                headers = getattr(response, 'headers', None)
                report('response', attempt, httpStatus=getattr(response, 'status', None) if type(getattr(response, 'status', None)) is int else None, bodyBytes=len(body), bodySha256=sha256(body).hexdigest(),
                       reportedCreditsUsed=credit(headers, 'api-credits-used'), reportedCreditsLeft=credit(headers, 'api-credits-left'))
                result = json.loads(body.decode())
                if acceptance_job is not None:
                    headers = response.headers
                    used, left = [int(headers.get(k, '-1')) for k in ['api-credits-used', 'api-credits-left']]
                    quota.acceptance_result(acceptance_job, 'received', status=response.status, used=used, left=left)
                    if response.status != 200 or used != 1 or left != 7:
                        raise ProviderUnavailable('Acceptance credit evidence unexpected; stop')
            if not isinstance(result, dict):
                raise TimeSeriesResponseError('shape-root')
            if result.get('status') == 'error':
                report('provider-error', attempt, providerCode=result.get('code') if type(result.get('code')) is int and 100 <= result['code'] <= 599 else None)
                if result.get('code') == 429 and attempt < attempts - 1:
                    time.sleep(WINDOW + 1)
                    continue
                raise TimeSeriesResponseError('provider-global', result.get('code'))
            if acceptance_job is not None:
                meta = result.get('meta')
                if result.get('status') != 'ok' or not isinstance(meta, dict) or meta.get('symbol') != 'EUR/USD' or meta.get('interval') != '1day':
                    raise ProviderUnavailable('Acceptance metadata invalid')
            return result
        except urllib.error.HTTPError as error:
            report('http-error', attempt, httpStatus=error.code, reportedCreditsUsed=credit(error.headers, 'api-credits-used'), reportedCreditsLeft=credit(error.headers, 'api-credits-left'))
            if acceptance_job is not None:
                quota.acceptance_result(acceptance_job, 'failed', status=error.code)
            if error.code == 429 and attempt < attempts - 1:
                time.sleep(WINDOW + 1)
                continue
            raise ProviderUnavailable('Twelve Data HTTP '+str(error.code)) from None
        except (OSError, ValueError, TypeError, AttributeError):
            report('transport-or-json-error', attempt)
            if acceptance_job is not None:
                quota.acceptance_result(acceptance_job, 'failed')
            raise ProviderUnavailable('Twelve Data transport or JSON unavailable') from None
        except ProviderUnavailable:
            if acceptance_job is not None:
                quota.acceptance_result(acceptance_job, 'failed')
            raise


def fetch_td(symbols, interval, outputsize, *, acceptance_job=None):
    if acceptance_job is not None and (symbols != ['EUR/USD'] or interval != '1day' or outputsize != 60):
        raise ProviderUnavailable('Acceptance fetch scope invalid; no HTTP allowed')
    out = {}
    for offset in range(0, len(symbols), BATCH):
        batch = symbols[offset:offset + BATCH]
        options = {'acceptance_job': acceptance_job} if acceptance_job is not None else {}
        data = request_td(batch, interval=interval, outputsize=outputsize, timezone='Europe/Warsaw', **options)
        for symbol in batch:
            node = data if len(batch) == 1 else data.get(symbol)
            values = node.get('values') if isinstance(node, dict) else None
            if not values:
                out[symbol] = []
                continue
            try:
                out[symbol] = [{'dt': v['datetime'], 'o': float(v['open']), 'h': float(v['high']),
                                'l': float(v['low']), 'c': float(v['close'])} for v in values]
            except (KeyError, TypeError, ValueError):
                raise ProviderUnavailable('Twelve Data candle response invalid') from None
    return out


def fetch_yahoo(symbol, interval='1d', range_='3mo'):
    encoded = urllib.parse.quote(symbol, safe='')
    url = f'https://query2.finance.yahoo.com/v8/finance/chart/{encoded}?range={range_}&interval={interval}'
    try:
        request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(request, timeout=30) as response:
            data = json.loads(response.read().decode())
        result = ((data.get('chart') or {}).get('result') or [None])[0]
        if not result:
            return []
        stamps = result.get('timestamp') or []
        quote = (((result.get('indicators') or {}).get('quote') or [{}])[0])
        rows = []
        for i, stamp in enumerate(stamps):
            values = [quote.get(k, [None] * len(stamps))[i] for k in ('open', 'high', 'low', 'close')]
            if any(v is None for v in values):
                continue
            dt = datetime.fromtimestamp(stamp, WARSAW)
            label = dt.strftime('%Y-%m-%d' if interval == '1d' else '%Y-%m-%d %H:%M:%S')
            rows.append({'dt': label, 'o': float(values[0]), 'h': float(values[1]),
                         'l': float(values[2]), 'c': float(values[3])})
        return list(reversed(rows))
    except urllib.error.HTTPError as error:
        raise ProviderUnavailable('Yahoo HTTP '+str(error.code)) from None
    except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError):
        raise ProviderUnavailable('Yahoo response unavailable') from None
