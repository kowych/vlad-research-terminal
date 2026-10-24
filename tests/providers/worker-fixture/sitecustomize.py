"""Subprocess-only fixtures: deny Brain/network and replace HTTP/SQL transports."""
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import sys
import urllib.error
import urllib.parse
import urllib.request

sys.dont_write_bytecode = True
TRACE = Path(os.environ['PROVIDER_FIXTURE_TRACE'])
FORBIDDEN = str(Path.home() / 'Documents/Brain')


def event(kind, **values):
    with TRACE.open('a') as f: f.write(json.dumps({'kind': kind, **values}) + '\n')


def audit(name, arguments):
    if name == 'socket.connect':
        address = arguments[1]
        if not (os.environ.get('PROVIDER_FIXTURE_REAL_DATABASE') == '1' and isinstance(address, tuple)
                and address[0] in ('127.0.0.1', '::1') and address[1] == 55432):
            raise PermissionError('External network forbidden')
    if name == 'open' and isinstance(arguments[0], (str, bytes, os.PathLike)):
        filename = os.fsdecode(arguments[0])
        if filename.startswith(FORBIDDEN) or '__brain_unavailable__' in filename or '.brain_config.json' in filename:
            event('forbidden-brain-access')
            raise PermissionError('Brain unavailable in autonomy fixture')


sys.addaudithook(audit)

import psycopg
import twelve_data
from provider_quota import Quota

clock = [datetime.now(timezone.utc).timestamp()]
twelve_data.Quota = lambda: Quota(clock=lambda: clock[0], sleep=lambda seconds: clock.__setitem__(0, clock[0] + seconds))


class Response:
    def __init__(self, data):
        self.data = data
        self.headers = {'api-credits-used': '1', 'api-credits-left': '7'}
        self.status = 200
    def __enter__(self): return self
    def __exit__(self, *args): pass
    def read(self): return json.dumps(self.data).encode()


def urlopen(request, **kwargs):
    parsed = urllib.parse.urlsplit(request.full_url)
    query = urllib.parse.parse_qs(parsed.query)
    event('http-fixture', provider=parsed.hostname)
    if os.environ.get('PROVIDER_FIXTURE_MODE') == 'failure':
        raise urllib.error.URLError('fixture transport unavailable')
    if parsed.hostname == 'api.twelvedata.com':
        symbols = query['symbol'][0].split(','); interval = query['interval'][0]
        if 'start_date' in query:
            start = datetime.fromisoformat(query['start_date'][0])
            while start.weekday() >= 5: start += timedelta(days=1)
            dates = [start.strftime('%Y-%m-%d %H:%M:%S')]
        elif interval == '1h':
            now = datetime.now(twelve_data.WARSAW).replace(tzinfo=None, minute=0, second=0, microsecond=0)
            dates = [(now - timedelta(hours=i)).strftime('%Y-%m-%d %H:%M:%S') for i in range(1000)]
        else:
            now = datetime.now(twelve_data.WARSAW)
            dates = [(now - timedelta(days=i)).date().isoformat() for i in range(60)]
        node = {'status': 'ok', 'meta': {'symbol': symbols[0], 'interval': interval},
                'values': [{'datetime': d, 'open': '1', 'high': '2', 'low': '.5', 'close': '1.5'} for d in dates]}
        return Response(node if len(symbols) == 1 else {s: node for s in symbols})
    if parsed.hostname == 'query2.finance.yahoo.com':
        return Response({'chart': {'result': [
            {'timestamp': [int(datetime.now(timezone.utc).timestamp()) - 86400 * i for i in reversed(range(60))],
             'indicators': {'quote': [{'open': [1] * 60, 'high': [2] * 60, 'low': [.5] * 60, 'close': [1.5] * 60}]}}]}})
    raise AssertionError('Unrecognized fixture HTTP transport')


urllib.request.urlopen = urlopen
twelve_data._acceptance_open = urlopen


class Result:
    def __init__(self, row): self.row = row
    def fetchone(self): return self.row


class Connection:
    def __enter__(self): return self
    def __exit__(self, *args): pass
    def execute(self, sql, params=()):
        if 'pg_try_advisory_lock' in sql: return Result((True,))
        if 'returning id' in sql: return Result(('11111111-1111-4111-8111-111111111111',))
        if 'select min(bar_start)' in sql: return Result((None, None))
        if 'insert into fx_tracker_cache' in sql:
            event('cache-write', key=params[0], provider=params[2], rows=len(params[3].obj['bars']),
                  instrument=params[3].obj.get('instrumentId'), series=params[3].obj.get('seriesId'))
        if 'set status=%s' in sql: event('final-status', status=params[0])
        if "set status='failed'" in sql: event('final-status', status='failed')
        if 'pg_advisory_unlock' in sql: event('lock-released')
        return Result((None,))


if os.environ.get('PROVIDER_FIXTURE_REAL_DATABASE') == '1':
    from test_database import install
    fixture_key = os.environ['TWELVEDATA_API_KEY']
    install()
    os.environ['TWELVEDATA_API_KEY'] = fixture_key
else:
    psycopg.connect = lambda *args, **kwargs: Connection()
