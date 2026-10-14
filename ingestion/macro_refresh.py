"""One explicit macro cycle. Checkpoints persist; reads never acquire data."""
from __future__ import annotations
import argparse
import json
import os
import signal
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
import psycopg
from psycopg.types.json import Jsonb
from macro_adapters import AcquisitionError, fetch, lookback, registry, validate

STOPPED = False

def stop(_signal, _frame):
    global STOPPED
    STOPPED = True


def series_id(db, spec):
    row = db.execute('''insert into source_series(source_id,indicator_id,country_id,external_id,display_name,unit,frequency)
        select s.id,i.id,c.id,%s,%s,%s,%s from sources s,indicators i,countries c
        where s.slug=%s and i.slug=%s and c.iso2=%s and c.active
        on conflict(source_id,country_id,external_id) do update set display_name=excluded.display_name,unit=excluded.unit,frequency=excluded.frequency returning id''',
        (spec.external,spec.name,spec.unit,spec.frequency,spec.source,spec.indicator,spec.country)).fetchone()
    if not row:
        raise AcquisitionError('registry-missing')
    return row[0]


def append_points(db, sid, spec, points, today):
    old = {str(r[0]):r for r in db.execute('''select distinct on(period_start) period_start,value,period_end,raw_payload,as_of_date
        from observations where source_series_id=%s and period_start=any(%s::date[])
        order by period_start,coalesce(as_of_date,period_start) desc,ingested_at desc,id desc''', (sid,[p.period for p in points])).fetchall()}
    changed = 0
    for p in points:
        previous = old.get(p.period)
        old_end = str(previous[2]) if previous and previous[2] else None
        # Period ends absent in the legacy writer are structural, not new economic evidence.
        old_flag = (previous[3] or {}).get('observation_status') if previous else None
        if previous and previous[1] == p.value and (old_end is None or old_end == p.end) and old_flag == p.flag:
            continue
        vintage = p.vintage or today.isoformat()
        raw = {'adapter':'macro-refresh-v1','external_id':spec.external,'country':spec.country,'unit':spec.unit,'frequency':spec.frequency,
               'source_updated_at':p.vintage,'vintage_basis':'source-update' if p.vintage else 'local-acquisition','observation_status':p.flag}
        # Same-day revisions receive a new ordinal; older values are never updated.
        db.execute('''insert into observations(source_series_id,period_start,period_end,value,as_of_date,revision_no,raw_payload)
            select %s::uuid,%s::date,%s::date,%s::numeric,%s::date,coalesce(max(revision_no),-1)+1,%s::jsonb from observations
            where source_series_id=%s and period_start=%s and as_of_date=%s''',
            (sid,p.period,p.end,p.value,vintage,Jsonb(raw),sid,p.period,vintage))
        changed += 1
    return changed


def cadence(specs):
    return 7*86400 if all(s.frequency == 'annual' for s in specs) else 86400


def fail_series(db, sid, key, code, next_check):
    db.execute('''insert into macro_series_refresh_state(source_series_id,dataset_key,attempted_at,next_check_at,status,error_code)
        values(%s,%s,clock_timestamp(),%s,'failed',%s) on conflict(source_series_id) do update set
        dataset_key=excluded.dataset_key,attempted_at=excluded.attempted_at,next_check_at=excluded.next_check_at,status='failed',error_code=excluded.error_code''', (sid,key,next_check,code))


def cycle(db, country=None, plan=False, fetcher=fetch, on_progress=None):
    now = datetime.now(timezone.utc)
    today = now.date()
    countries = dict(db.execute('select iso2,iso3 from countries where active order by iso2').fetchall())
    if country and country not in countries:
        raise ValueError('Unknown country')
    all_specs = registry(countries)
    groups = defaultdict(list)
    for spec in all_specs:
        groups[spec.dataset].append(spec)
    if country:
        groups = {k:v for k,v in groups.items() if any(s.country == country for s in v)}
    if plan:
        # No state registration, provider requests or publication in plan mode.
        output = {'countries':len(countries),'series':sum(len(v) for v in groups.values()),'datasets':len(groups),
                  'scope':country or 'all','fredConfigured':bool(os.environ.get('FRED_API_KEY')),
                  'externalOwners':['market FX archive','official FX reference collectors','Forex Factory calendar'],
                  'planned':[{'dataset':k,'countries':sorted({s.country for s in v}),'series':len(v)} for k,v in groups.items()]}
        print(json.dumps(output))
        return output
    locked = db.execute("select pg_try_advisory_lock(hashtextextended('macro-refresh-cycle',0))").fetchone()[0]
    db.commit()
    if not locked:
        print('Macro cycle already running.')
        return {'locked':True}
    totals = {'updated':0,'unchanged':0,'failed':0,'skipped':0,'observations':0,'missing':0}
    total_series = sum(len(v) for v in groups.values())
    def report_progress():
        if on_progress:
            on_progress(dict(totals),total_series)
    run_id = None
    us_changed = False
    us_failed = False
    try:
        db.execute("update macro_refresh_runs set status='interrupted',completed_at=clock_timestamp() where status='started'")
        run_id = db.execute('insert into macro_refresh_runs(country_scope) values(%s) returning id',(country,)).fetchone()[0]
        db.commit()
        report_progress()
        for key, specs in groups.items():
            if STOPPED:
                break
            dataset_locked = db.execute("select pg_try_advisory_lock(hashtextextended(%s,0))",('macro-dataset:'+key,)).fetchone()[0]
            db.commit()
            if not dataset_locked:
                totals['skipped'] += len(specs)
                report_progress()
                continue
            try:
                db.execute('insert into macro_dataset_refresh_state(dataset_key,next_check_at) values(%s,%s) on conflict do nothing',(key,now))
                state = db.execute('select next_check_at,failures from macro_dataset_refresh_state where dataset_key=%s',(key,)).fetchone()
                db.commit()
                if state[0] > now:
                    totals['skipped'] += len(specs)
                    report_progress()
                    continue
                db.execute('update macro_dataset_refresh_state set attempted_at=clock_timestamp() where dataset_key=%s',(key,))
                db.commit()
                try:
                    batch = fetcher(specs,lookback(specs,today),today)
                    error = None
                except AcquisitionError as exc:
                    error = exc
                    batch = {}
                except Exception:
                    error = AcquisitionError('adapter-format-error')
                    batch = {}
                failures = []
                updated = 0
                for spec in specs:
                    sid = None
                    try:
                        sid = series_id(db,spec)
                        points = batch.get(spec)
                        if error:
                            raise error
                        if isinstance(points,AcquisitionError):
                            raise points
                        points = validate(points or [],spec,today)
                        n = append_points(db,sid,spec,points,today)
                        updated += n
                        next_check = now + timedelta(seconds=cadence(specs))
                        db.execute('''insert into macro_series_refresh_state(source_series_id,dataset_key,attempted_at,checked_at,next_check_at,source_updated_at,status)
                            values(%s,%s,clock_timestamp(),clock_timestamp(),%s,%s,%s) on conflict(source_series_id) do update set
                            dataset_key=excluded.dataset_key,attempted_at=excluded.attempted_at,checked_at=excluded.checked_at,next_check_at=excluded.next_check_at,
                            source_updated_at=excluded.source_updated_at,status=excluded.status,error_code=null''',
                            (sid,key,next_check,max((p.vintage for p in points if p.vintage),default=None),'updated' if n else 'unchanged'))
                        db.commit()
                        totals['updated' if n else 'unchanged'] += 1
                        totals['observations'] += n
                        if spec.country == 'US' and spec.source == 'fred':
                            us_changed = us_changed or n > 0
                    except Exception as exc:
                        db.rollback()
                        failure = exc if isinstance(exc,AcquisitionError) else AcquisitionError('storage-or-validation-error')
                        failures.append(failure)
                        totals['failed'] += 1
                        totals['missing'] += int(failure.code in ('missing-fred-key','registry-missing'))
                        if spec.country == 'US' and spec.source == 'fred':
                            us_failed = True
                        delay = max(min(86400,900*(2**min(state[1],6))),failure.retry_seconds)
                        if sid:
                            # Upsert may have rolled back; ensure it exists before registering failure.
                            sid = series_id(db,spec)
                            fail_series(db,sid,key,failure.code,now+timedelta(seconds=delay))
                            db.commit()
                        print(f'{spec.country} {spec.indicator}: {failure.code}',flush=True)
                    report_progress()
                if failures:
                    failure = failures[0]
                    delay = max(min(86400,900*(2**min(state[1],6))),max(e.retry_seconds for e in failures))
                    db.execute("update macro_dataset_refresh_state set status='failed',failures=failures+1,error_code=%s,next_check_at=%s where dataset_key=%s",(failure.code,now+timedelta(seconds=delay),key))
                else:
                    db.execute("update macro_dataset_refresh_state set status=%s,checked_at=clock_timestamp(),failures=0,error_code=null,next_check_at=%s where dataset_key=%s",('updated' if updated else 'unchanged',now+timedelta(seconds=cadence(specs)),key))
                db.commit()
                print(f'{key}: {"partial" if failures else "updated" if updated else "unchanged"}',flush=True)
            finally:
                db.rollback()
                db.execute("select pg_advisory_unlock(hashtextextended(%s,0))",('macro-dataset:'+key,))
                db.commit()
        status = 'interrupted' if STOPPED else 'partial' if totals['failed'] else 'completed'
        db.execute('update macro_refresh_runs set completed_at=clock_timestamp(),status=%s,result=%s where id=%s',(status,Jsonb(totals),run_id))
        db.commit()
        if us_changed and not us_failed and not STOPPED:
            from publish_context import publish_context
            try:
                publish_context('macro')
            except Exception:
                totals['publicationFailed'] = True
                db.execute("update macro_refresh_runs set status='partial',result=%s where id=%s",(Jsonb(totals),run_id))
                db.commit()
                print('US publication failed; previous context retained.')
        print(json.dumps(totals),flush=True)
        return totals
    except BaseException:
        db.rollback()
        if run_id:
            db.execute("update macro_refresh_runs set status='failed',completed_at=clock_timestamp() where id=%s",(run_id,))
            db.commit()
        raise
    finally:
        db.execute("select pg_advisory_unlock(hashtextextended('macro-refresh-cycle',0))")
        db.commit()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--country',type=str.upper)
    parser.add_argument('--plan',action='store_true')
    args = parser.parse_args()
    for sig in (signal.SIGINT,signal.SIGTERM):
        signal.signal(sig,stop)
    try:
        with psycopg.connect(os.environ['DATABASE_URL'],connect_timeout=5) as db:
            db.execute("set statement_timeout='30s'")
            db.commit()
            result = cycle(db,args.country,args.plan)
        if result.get('failed') or result.get('publicationFailed') or STOPPED:
            return 1
        return 0
    except Exception:
        print('Macro refresh unavailable. Check database, migration 046 and source configuration; saved data retained.',file=sys.stderr)
        return 1

if __name__ == '__main__':
    sys.exit(main())
