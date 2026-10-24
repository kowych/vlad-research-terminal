"""First import in DB-capable Python tests; optional DB cases still skip in fast mode."""
import os
import re
from urllib.parse import urlsplit, unquote
import psycopg
from psycopg.conninfo import conninfo_to_dict, make_conninfo
from psycopg.rows import tuple_row


def install():
    if getattr(psycopg.connect, '_research_guard', False):
        return
    os.environ.update(RESEARCH_TEST_ISOLATED='1',AUTO_DATA_REFRESH_ENABLED='0',TWELVEDATA_API_KEY='',OPENAI_API_KEY='',FRED_API_KEY='')
    value = os.environ.get('TEST_DATABASE_URL')
    marker = os.environ.get('TEST_INSTANCE_ID', '')
    for key in list(os.environ):
        if key.startswith('PG'):
            os.environ.pop(key, None)
    if not value:
        if os.environ.get('CALENDAR_TEST_DATABASE_URL') or os.environ.get('DATABASE_URL'):
            raise RuntimeError('Explicit isolated TEST_DATABASE_URL required; no operational fallback')
        base = None
    else:
        parsed = urlsplit(value)
        if (parsed.scheme not in ('postgres','postgresql') or parsed.hostname not in ('127.0.0.1','localhost','::1')
                or parsed.port != 55432 or unquote(parsed.username or '') != 'research_test_runner'
                or not re.fullmatch(r'research_test(?:_[a-z0-9]+)?',unquote(parsed.path[1:]))
                or parsed.query or parsed.fragment or not re.fullmatch(r'[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}',marker)):
            raise RuntimeError('Isolated test target refused before connection')
        base = conninfo_to_dict(value)
        incoming = os.environ.get('DATABASE_URL')
        for name in ['DATABASE_URL','CALENDAR_TEST_DATABASE_URL']:
            os.environ[name] = value
        if incoming:
            try:
                candidate = conninfo_to_dict(incoming)
                if (all(str(candidate.get(k,'')) == str(base.get(k,'')) for k in ['host','port','dbname','user'])
                        and not candidate.get('hostaddr') and not candidate.get('service') and not candidate.get('replication')
                        and (not candidate.get('options') or re.fullmatch(r'-c search_path=[a-z_][a-z0-9_]*(?:,public)?',candidate['options']))):
                    os.environ['DATABASE_URL'] = incoming
            except Exception:
                pass  # Never preserve an unverified target from inherited application configuration.
    original = psycopg.connect

    def guarded(conninfo='', **kwargs):
        if base is None:
            raise RuntimeError('Explicit isolated TEST_DATABASE_URL required before connect')
        # Only libpq options are folded into target parsing; row/cursor factories remain untouched.
        keys = {'host','hostaddr','port','dbname','user','password','service','options','replication'}
        parameters = conninfo_to_dict(make_conninfo(conninfo, **{k:v for k,v in kwargs.items() if k in keys}))
        if (any(str(parameters.get(k,'')) != str(base.get(k,'')) for k in ['host','port','dbname','user'])
                or parameters.get('hostaddr') or parameters.get('service') or parameters.get('replication')
                or parameters.get('options') and not re.fullmatch(r'-c search_path=[a-z_][a-z0-9_]*(?:,public)?',parameters['options'])):
            raise RuntimeError('Test connection target refused before connect')
        conn = original(conninfo, **kwargs)
        try:
            with conn.cursor(row_factory=tuple_row) as cursor:
                cursor.execute("""select current_database(),current_user,session_user,
                  r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolreplication,r.rolbypassrls,r.rolinherit,
                  exists(select 1 from pg_auth_members where member=r.oid),i.instance_id::text,i.purpose,
                  pg_get_userbyid(c.relowner) from pg_roles r cross join test_identity.instance i
                  join pg_class c on c.oid='test_identity.instance'::regclass where r.rolname=current_user""")
                rows = cursor.fetchall()
            if len(rows)!=1 or rows[0][:3]!=(base['dbname'],'research_test_runner','research_test_runner') or any(rows[0][3:10]) or rows[0][10:]!=(marker,'research-tests','research_test_owner'):
                raise RuntimeError()
            if not conn.autocommit:
                conn.rollback()
            return conn
        except Exception:
            conn.close()
            raise RuntimeError('Test server identity or role refused before fixture mutation') from None
    guarded._research_guard = True
    psycopg.connect = guarded
