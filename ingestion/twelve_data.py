"""Minimal Research provider closure; no Brain code, configuration or publications."""
from datetime import datetime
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


class NoAcceptanceRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ProviderUnavailable('Acceptance redirect refused')


def _acceptance_open(request, *, timeout):
    return urllib.request.build_opener(urllib.request.ProxyHandler({}), NoAcceptanceRedirect()).open(request, timeout=timeout)


def request_td(symbols, *, acceptance_job=None, **parameters):
    global _run_spent
    if not symbols or len(symbols) > BATCH or any(not isinstance(s, str) or not s or ',' in s for s in symbols):
        raise ProviderUnavailable('Twelve Data request requires 1 to 8 symbols')
    if acceptance_job is not None and (symbols != ['EUR/USD'] or parameters != {
            'interval': '1day', 'outputsize': 60, 'timezone': 'Europe/Warsaw'}):
        raise ProviderUnavailable('Cannot guarantee one-credit acceptance request; no HTTP allowed')
    key, quota = api_key(), Quota()
    parameters = {**parameters, 'symbol': ','.join(symbols)}
    url = 'https://api.twelvedata.com/time_series?' + urllib.parse.urlencode(parameters)
    attempts = 1 if acceptance_job is not None else 3
    for attempt in range(attempts):
        if acceptance_job is not None:
            quota.reserve_acceptance(acceptance_job, ACCEPTANCE_SCOPE)
        else:
            ceiling=os.environ.get('RESEARCH_TD_RUN_LIMIT')
            if ceiling is not None and (not ceiling.isdigit() or _run_spent+len(symbols)>min(41,int(ceiling))):
                raise ProviderUnavailable('Daily run credit ceiling reached')
            quota.reserve(len(symbols))
            _run_spent+=len(symbols)
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'research-market/1.0', 'Authorization': 'apikey ' + key})
            transport = _acceptance_open if acceptance_job is not None else urllib.request.urlopen
            with transport(request, timeout=30) as response:
                result = json.loads(response.read().decode())
                if acceptance_job is not None:
                    headers = response.headers
                    used, left = [int(headers.get(k, '-1')) for k in ['api-credits-used', 'api-credits-left']]
                    quota.acceptance_result(acceptance_job, 'received', status=response.status, used=used, left=left)
                    if response.status != 200 or used != 1 or left != 7:
                        raise ProviderUnavailable('Acceptance credit evidence unexpected; stop')
            if not isinstance(result, dict):
                raise ProviderUnavailable('Twelve Data response invalid')
            if result.get('status') == 'error':
                if result.get('code') == 429 and attempt < attempts - 1:
                    time.sleep(WINDOW + 1)
                    continue
                raise ProviderUnavailable('Twelve Data response unavailable')
            if acceptance_job is not None:
                meta = result.get('meta')
                if result.get('status') != 'ok' or not isinstance(meta, dict) or meta.get('symbol') != 'EUR/USD' or meta.get('interval') != '1day':
                    raise ProviderUnavailable('Acceptance metadata invalid')
            return result
        except urllib.error.HTTPError as error:
            if acceptance_job is not None:
                quota.acceptance_result(acceptance_job, 'failed', status=error.code)
            if error.code == 429 and attempt < attempts - 1:
                time.sleep(WINDOW + 1)
                continue
            raise ProviderUnavailable('Twelve Data HTTP unavailable') from None
        except (OSError, ValueError, TypeError, AttributeError):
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
    except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError):
        raise ProviderUnavailable('Yahoo response unavailable') from None
