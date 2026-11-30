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
from macro_release_watch import due_release_ids, should_probe

STOPPED = False

def stop(_signal, _frame):
    global STOPPED
    STOPPED = True


def series_id(db, spec):
    if spec.economy:
        row = db.execute('''insert into source_series(source_id,indicator_id,country_id,external_id,display_name,unit,frequency)
            select s.id,i.id,null,%s,%s,%s,%s from sources s,indicators i
            where s.slug=%s and i.slug=%s
            on conflict(source_id,external_id) where country_id is null do update set display_name=excluded.display_name
            returning id''', (spec.external,spec.name,spec.unit,spec.frequency,spec.source,spec.indicator)).fetchone()
        if not row:
            raise AcquisitionError('registry-missing')
        linked = db.execute('insert into economy_source_series(source_series_id,economy_id,definition) select %s,id,%s from economies where slug=%s on conflict(source_series_id) do update set definition=excluded.definition returning economy_id', (row[0],Jsonb(spec.metadata or {}),spec.economy)).fetchone()
        if not linked:
            raise AcquisitionError('economy-missing')
        return row[0]
    row = db.execute('''insert into source_series(source_id,indicator_id,country_id,external_id,display_name,unit,frequency)
        select s.id,i.id,c.id,%s,%s,%s,%s from sources s,indicators i,countries c
        where s.slug=%s and i.slug=%s and c.iso2=%s and c.active
        on conflict(source_id,country_id,external_id) do update set display_name=excluded.display_name,unit=excluded.unit,frequency=excluded.frequency returning id''',
        (spec.external,spec.name,spec.unit,spec.frequency,spec.source,spec.indicator,spec.country)).fetchone()
    if not row:
        raise AcquisitionError('registry-missing')
    if spec.metadata:
        db.execute('insert into economy_source_series(source_series_id,economy_id,definition) select %s,e.id,%s from economies e where e.country_id=(select country_id from source_series where id=%s) on conflict(source_series_id) do update set definition=excluded.definition', (row[0],Jsonb(spec.metadata),row[0]))
    return row[0]


def append_points(db, sid, spec, points, today, snapshot_ids=()):
    old = {str(r[0]):r for r in db.execute('''select distinct on(period_start) period_start,value,period_end,raw_payload,as_of_date
        from observations where source_series_id=%s and period_start=any(%s::date[])
        order by period_start,coalesce(as_of_date,period_start) desc,ingested_at desc,revision_no desc,id desc''', (sid,[p.period for p in points])).fetchall()}
    changed = 0
    for p in points:
        previous = old.get(p.period)
        old_end = str(previous[2]) if previous and previous[2] else None
        # Period ends absent in the legacy writer are structural, not new economic evidence.
        old_flag = (previous[3] or {}).get('observation_status') if previous else None
        same_curve = True
        if previous and (spec.metadata or {}).get('definitionContract') in ('boe-sonia-zero-v1','eurex-overnight-discount-v1'):
            # A revised node versions the entire curve, including unchanged nodes.
            same_curve = ((previous[3] or {}).get('sourceMetadata') or {}).get('curveContentHash') == (p.metadata or {}).get('curveContentHash')
        if previous and same_curve and previous[1] == p.value and (old_end is None or old_end == p.end) and old_flag == p.flag:
            continue
        vintage = p.vintage or today.isoformat()
        raw = {'adapter':'macro-refresh-v1','external_id':spec.external,'country':spec.country,'unit':spec.unit,'frequency':spec.frequency,
               'economy':spec.economy or (spec.country or '').lower(),'definition':spec.metadata,'snapshotIds':[str(x) for x in snapshot_ids],
               'sourceMetadata':p.metadata,'source_updated_at':p.vintage,'vintage_basis':'source-update' if p.vintage else 'local-acquisition','observation_status':p.flag}
        # Same-day revisions receive a new ordinal; older values are never updated.
        db.execute('''insert into observations(source_series_id,period_start,period_end,value,as_of_date,revision_no,raw_payload,published_at)
            select %s::uuid,%s::date,%s::date,%s::numeric,%s::date,coalesce(max(revision_no),-1)+1,%s::jsonb,%s::timestamptz from observations
            where source_series_id=%s and period_start=%s and as_of_date=%s''',
            (sid,p.period,p.end,p.value,vintage,Jsonb(raw),p.published_at,sid,p.period,vintage))
        changed += 1
    return changed


def record_release_check(db, sid, spec, proof, snapshot_ids, now):
    from zoneinfo import ZoneInfo
    valid_until=now+timedelta(hours=24)
    if proof.get('nextReleaseDate'):
        next_release=datetime.fromisoformat(proof['nextReleaseDate']).replace(tzinfo=ZoneInfo(proof['publisherTimezone'])).astimezone(timezone.utc)
        valid_until=min(valid_until,next_release)
    if valid_until<=datetime.now(timezone.utc):raise AcquisitionError('official-release-due',900)
    row=db.execute('''select id,value::text from observations where source_series_id=%s and period_start=%s and period_end=%s and value=%s
        order by coalesce(as_of_date,period_start) desc,ingested_at desc,id desc limit 1''', (sid,proof['latestPeriod'],proof['latestPeriodEnd'],proof['latestValue'])).fetchone()
    if not row or not snapshot_ids:
        raise AcquisitionError('release-binding-missing')
    proof={**proof,'latestValue':row[1],'acquisitionStartedAt':now.isoformat()}
    db.execute('''insert into macro_official_release_checks(source_series_id,observation_id,dataset_key,valid_until,snapshot_ids,proof)
        values(%s,%s,%s,%s,%s,%s)''', (sid,row[0],spec.dataset,valid_until,list(snapshot_ids),Jsonb(proof)))
    return valid_until


def cadence(specs):
    return 7*86400 if all(s.frequency == 'annual' for s in specs) else 86400


def fail_series(db, sid, key, code, next_check):
    db.execute('''insert into macro_series_refresh_state(source_series_id,dataset_key,attempted_at,next_check_at,status,error_code)
        values(%s,%s,clock_timestamp(),%s,'failed',%s) on conflict(source_series_id) do update set
        dataset_key=excluded.dataset_key,attempted_at=excluded.attempted_at,next_check_at=excluded.next_check_at,status='failed',error_code=excluded.error_code''', (sid,key,next_check,code))


def policy_reference_due(db, specs, check_before, now):
    """The existing BIS daily reference gate can expire before its check TTL.

    This is only an early successful-check renewal in an owner-scoped pass.
    Failed-source backoff and the reference-age criterion are unchanged.
    """
    if check_before is None or not all(s.source == 'bis-policy-rates' for s in specs):
        return False
    from pathlib import Path
    maximum = json.loads((Path(__file__).resolve().parents[1] / 'data/monetary-support-v5.json').read_text())['maximumReferenceAgeDays']
    for spec in specs:
        latest = db.execute("""select max(o.period_start) from observations o
            join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id
            where s.slug=%s and ss.external_id=%s and o.value is not null
            and o.period_start<=(%s::timestamptz at time zone 'UTC')::date and o.ingested_at<=%s
            and (o.published_at is null or o.published_at<=%s)
            and (o.as_of_date is null or o.as_of_date<=(%s::timestamptz at time zone 'UTC')::date)""",
            (spec.source,spec.external,now,now,now,now)).fetchone()[0]
        if latest is None or (check_before.astimezone(timezone.utc).date()-latest).days > maximum:
            return True
    return False


def cycle(db, country=None, plan=False, fetcher=fetch, on_progress=None, economy=None, source=None, dataset=None, check_before=None):
    now = datetime.now(timezone.utc)
    if check_before is not None and (os.environ.get('RESEARCH_DAILY_MANUAL') != '1' or not dataset or check_before.tzinfo is None or not now < check_before <= now+timedelta(hours=2)):
        raise ValueError('Policy headroom requires a bounded scoped manual refresh')
    today = now.date()
    countries = dict(db.execute('select iso2,iso3 from countries where active order by iso2').fetchall())
    if country and country not in countries:
        raise ValueError('Unknown country')
    if economy and (country or economy not in ('us','euro-area','gb','nz','jp','au','ca')):
        raise ValueError('Unknown or conflicting economy scope')
    all_specs = registry(countries)
    groups = defaultdict(list)
    for spec in all_specs:
        groups[spec.dataset].append(spec)
    if country:
        groups = {k:v for k,v in groups.items() if any(s.country == country for s in v)}
    if economy:
        groups = {k:v for k,v in groups.items() if any((s.economy or (s.country or '').lower()) == economy for s in v)}
    if source:
        if source not in {s.source for s in all_specs}:raise ValueError('Unknown source scope')
        groups={k:v for k,v in groups.items() if any(s.source==source for s in v)}
        if not groups:raise ValueError('Source unavailable in selected scope')
    if dataset:
        if dataset not in groups:raise ValueError('Unknown dataset in selected scope')
        groups={dataset:groups[dataset]}
    if plan:
        # No state registration, provider requests or publication in plan mode.
        output = {'countries':len(countries),'series':sum(len(v) for v in groups.values()),'datasets':len(groups),
                  'scope':economy or country or 'all','sourceScope':source,'datasetScope':dataset,'fredConfigured':bool(os.environ.get('FRED_API_KEY')),
                  'externalOwners':['market FX archive','official FX reference collectors','Forex Factory calendar'],
                  'planned':[{'dataset':k,'countries':sorted({s.country or s.economy for s in v}),'series':len(v)} for k,v in groups.items()]}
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
                state = db.execute('select next_check_at,failures,least(checked_at,attempted_at) from macro_dataset_refresh_state where dataset_key=%s',(key,)).fetchone()
                db.commit()
                bootstrap = False
                for spec in specs:
                    if not spec.metadata:
                        continue
                    has_history = db.execute('''select exists(select 1 from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id
                        left join countries c on c.id=ss.country_id where ss.external_id=%s and s.slug=%s
                        and ((%s::text is null and ss.country_id is null) or c.iso2=%s))''', (spec.external,spec.source,spec.country,spec.country)).fetchone()[0]
                    bootstrap = bootstrap or not has_history
                    if has_history and spec.metadata.get('officialReleaseContract'):
                        current_contract=db.execute('''select exists(select 1 from macro_official_release_checks r
                            join source_series ss on ss.id=r.source_series_id join sources s on s.id=ss.source_id
                            left join countries c on c.id=ss.country_id
                            where ss.external_id=%s and s.slug=%s and c.iso2=%s and r.proof->>'method'=%s
                            and r.proof ? 'acquisitionStartedAt' and r.proof @> %s::jsonb)''', (spec.external,spec.source,spec.country,spec.metadata['officialReleaseContract'],Jsonb({'historyContract':spec.metadata['historyContract']} if spec.metadata.get('historyContract') else {}))).fetchone()[0]
                        bootstrap=bootstrap or not current_contract
                db.commit()
                release_ids = due_release_ids(db,key,state[2],now)
                db.commit()
                # A manual AI pass may need the existing successful policy check
                # renewed slightly early. Never bypass failure backoff.
                headroom_due = check_before is not None and state[1] == 0 and (state[0] <= check_before or policy_reference_due(db,specs,check_before,now))
                if not headroom_due and not should_probe(state[0],state[1],bootstrap,release_ids,now):
                    totals['skipped'] += len(specs)
                    report_progress()
                    continue
                if release_ids:
                    print(f'{key}: scheduled release probe ({len(release_ids)} shared revisions)',flush=True)
                db.execute('update macro_dataset_refresh_state set attempted_at=clock_timestamp() where dataset_key=%s',(key,))
                db.commit()
                try:
                    start = lookback(specs,today)
                    if bootstrap:
                        start = today.replace(year=today.year-10,day=min(today.day,28)).isoformat()
                    batch = fetcher(specs,start,today)
                    error = None
                except AcquisitionError as exc:
                    error = exc
                    batch = {}
                except Exception:
                    error = AcquisitionError('adapter-format-error')
                    batch = {}
                failures = []
                updated = 0
                dataset_next_check=now+timedelta(seconds=cadence(specs))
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
                        snapshot_ids = []
                        for snapshot in getattr(batch, 'snapshots', []):
                            db.execute('insert into macro_dataset_snapshots(dataset_key,source_url,content_hash,payload) values(%s,%s,%s,%s) on conflict do nothing', (key,snapshot['url'],snapshot['hash'],Jsonb(snapshot['payload'])))
                            snapshot_ids.append(db.execute('select id from macro_dataset_snapshots where dataset_key=%s and source_url=%s and content_hash=%s',(key,snapshot['url'],snapshot['hash'])).fetchone()[0])
                        n = append_points(db,sid,spec,points,today,snapshot_ids)
                        updated += n
                        next_check = now + timedelta(seconds=cadence(specs))
                        proof=getattr(batch,'releases',{}).get(spec)
                        if proof:
                            next_check=min(next_check,record_release_check(db,sid,spec,proof,snapshot_ids,now))
                        dataset_next_check=min(dataset_next_check,next_check)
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
                        print(f'{spec.country or spec.economy} {spec.indicator}: {failure.code}',flush=True)
                    report_progress()
                if failures:
                    failure = failures[0]
                    if key in ('rbnz:b2-daily-ocr', 'ecb:dfr') and getattr(failure, 'diagnostic', None):
                        detail = {'dataset': key, 'error': failure.code, 'request': failure.diagnostic}
                        totals.setdefault('sourceFailures', []).append(detail)
                        print(json.dumps(detail, sort_keys=True), flush=True)
                    delay = max(min(86400,900*(2**min(state[1],6))),max(e.retry_seconds for e in failures))
                    db.execute("update macro_dataset_refresh_state set status='failed',failures=failures+1,error_code=%s,next_check_at=%s where dataset_key=%s",(failure.code,now+timedelta(seconds=delay),key))
                else:
                    db.execute("update macro_dataset_refresh_state set status=%s,checked_at=clock_timestamp(),failures=0,error_code=null,next_check_at=%s where dataset_key=%s",('updated' if updated else 'unchanged',dataset_next_check,key))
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
    parser.add_argument('--source')
    parser.add_argument('--dataset')
    parser.add_argument('--check-before',type=datetime.fromisoformat)
    parser.add_argument('--economy',choices=['us','euro-area','gb','nz','jp','au','ca'])
    args = parser.parse_args()
    for sig in (signal.SIGINT,signal.SIGTERM):
        signal.signal(sig,stop)
    try:
        with psycopg.connect(os.environ['DATABASE_URL'],connect_timeout=5) as db:
            db.execute("set statement_timeout='30s'")
            db.commit()
            result = cycle(db,args.country,args.plan,economy=args.economy,source=args.source,dataset=args.dataset,check_before=args.check_before)
        if result.get('failed') or result.get('publicationFailed') or STOPPED:
            return 1
        return 0
    except Exception:
        print('Macro refresh unavailable. Check database, migration 046 and source configuration; saved data retained.',file=sys.stderr)
        return 1

if __name__ == '__main__':
    sys.exit(main())
