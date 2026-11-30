"""Local Daily refresh: shared prices, then due statistical country data.

Called with a server-created job UUID. Provider configuration and quota state
are Research-owned; no Brain runtime, configuration or state access.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import signal
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID
from zoneinfo import ZoneInfo

import psycopg
from psycopg.types.json import Jsonb

CATALOG = json.loads((Path(__file__).resolve().parents[1] / "data/market-catalog.json").read_text())
SERIES = {row["id"]: row for row in CATALOG["series"]}
INSTRUMENTS = {row["id"]: row for row in CATALOG["instruments"]}
SELECTED = [SERIES[key] for key in CATALOG["trackerSeriesIds"]]
PAIR_SERIES = {INSTRUMENTS[row["instrumentId"]]["label"]: row for row in SELECTED}
UNIVERSE = list(PAIR_SERIES)
YAHOO_SYMBOLS = {pair: row["providerSymbol"] for pair, row in PAIR_SERIES.items() if row["providerId"] == "yahoo"}


def valid_bars(rows):
    result = []
    for row in rows:
        try:
            values = [float(row[k]) for k in ("o", "h", "l", "c")]
            o, h, low, c = values
            date = datetime.strptime(row["dt"][:10], "%Y-%m-%d").date().isoformat()
            if all(math.isfinite(v) for v in values) and h >= max(o, low, c) and low <= min(o, h, c):
                result.append({"datetime": date, "open": o, "high": h, "low": low, "close": c})
        except (KeyError, TypeError, ValueError):
            continue
    return sorted(result, key=lambda bar: bar["datetime"], reverse=True)


def save_record(conn, key, generated, provider, payload):
    if key.startswith("market:"):
        definition = PAIR_SERIES[key.removeprefix("market:")]
        payload = {**payload, "instrumentId": definition["instrumentId"], "seriesId": definition["id"],
                   "acquiredAt": generated.isoformat(), "lastSuccessfulCheckAt": generated.isoformat()}
    conn.execute("""insert into fx_tracker_cache (key, generated_at, provider, transport, payload)
        values (%s, %s, %s, 'manual-refresh', %s)
        on conflict (key) do update set generated_at = excluded.generated_at,
        provider = excluded.provider, transport = excluded.transport, payload = excluded.payload, imported_at = now()
        where excluded.generated_at > fx_tracker_cache.generated_at""", (key, generated, provider, Jsonb(payload)))


def progress(conn, job_id, phase, completed, failed, total=None):
    conn.execute("""update fx_tracker_refresh_jobs set phase = %s, completed = %s,
        failed_instruments = %s, total = coalesce(%s,total), updated_at = now() where id = %s and status = 'running'""",
                 (phase, completed, Jsonb(failed), total, job_id))


def refresh_countries(conn, job_id, completed, failed):
    state = {'completed':0,'total':0}
    previous_signals = {}
    try:
        import macro_refresh as macro
        macro.STOPPED = False
        for sig in (signal.SIGINT,signal.SIGTERM):
            previous_signals[sig] = signal.signal(sig,macro.stop)
        def heartbeat(totals,total):
            state.update(completed=sum(totals[k] for k in ('updated','unchanged','failed','skipped')),total=total)
            progress(conn,job_id,'Checking country data',completed+state['completed'],failed,completed+total)
        with psycopg.connect(os.environ['DATABASE_URL'],connect_timeout=5) as db:
            db.execute("set statement_timeout='30s'")
            db.commit()
            result = macro.cycle(db,on_progress=heartbeat)
        return {**result,**state,'interrupted':macro.STOPPED}
    except Exception:
        # Source errors and credential-bearing request URLs never enter the job row.
        return {**state,'unavailable':True}
    finally:
        for sig,handler in previous_signals.items():
            signal.signal(sig,handler)


def country_summary(result):
    if result.get('unavailable'):return 'Country check unavailable'
    if result.get('interrupted'):return 'Country check interrupted'
    if result.get('locked'):return 'Country check running separately'
    counts=[f"{result.get('updated',0)+result.get('unchanged',0)} checked"]
    if result.get('failed'):counts.append(f"{result['failed']} failed")
    if result.get('skipped'):counts.append(f"{result['skipped']} skipped")
    if result.get('publicationFailed'):counts.append('assessment unavailable')
    return 'Country series: '+', '.join(counts)


def refresh_policy_publishers(conn,job_id,completed,failed):
    try:
        from currency_policy_news import refresh
        return refresh(os.environ['DATABASE_URL'],lambda *_:progress(conn,job_id,'Checking policy publishers',completed,failed))
    except Exception:
        return {'checked':0,'failed':1,'skipped':0}

def hourly_bars(rows):
    # Source labels are bar starts in Warsaw. Ambiguous DST folds are rejected.
    result = {}
    for row in rows:
        try:
            dt = datetime.strptime(row['dt'], '%Y-%m-%d %H:%M:%S')
            if dt.minute or dt.second:raise ValueError('Invalid source interval')
            if dt.weekday()>=5:continue
            a, b = dt.replace(tzinfo=ZoneInfo('Europe/Warsaw'),fold=0), dt.replace(tzinfo=ZoneInfo('Europe/Warsaw'),fold=1)
            if a.utcoffset()!=b.utcoffset() or a.astimezone(timezone.utc).astimezone(a.tzinfo).replace(tzinfo=None)!=dt:
                raise ValueError('Ambiguous source hour')
            o,h,low,c = [float(row[k]) for k in ('o','h','l','c')]
            if not all(math.isfinite(v) and v>0 for v in (o,h,low,c)) or h<max(o,low,c) or low>min(o,h,c):
                raise ValueError('Invalid H1 OHLC')
            t = int(a.timestamp()*1000)
            bar = {'t':t,'o':o,'h':h,'l':low,'c':c}
            if t in result and result[t]!=bar:raise ValueError('Conflicting H1 rows')
            result[t]=bar
        except (KeyError,TypeError,ValueError):
            return []
    return [result[t] for t in sorted(result)]


def refresh_h1(conn,job_id,mc,completed,failed,total):
    scope={'XAU/USD':'xau-usd','EUR/USD':'eur-usd'}
    progress(conn,job_id,'Checking H1 zones',completed,failed,total)
    try:
        if not mc.TD_KEY:raise ValueError('Provider unavailable')
        fetched=mc.fetch_td(list(scope),'1h',1000)
    except Exception:
        fetched={}
    success=0
    for pair,instrument in scope.items():
        bars=hourly_bars(fetched.get(pair,[]))
        if len(bars)>=600:
            stamp=datetime.now(mc.WARSAW)
            save_record(conn,'h1:'+instrument,stamp,'Twelve Data H1 OHLC',
                {'instrumentId':instrument,'symbol':pair,'interval':'1h','timezone':'Europe/Warsaw','acquiredAt':stamp.isoformat(),'bars':bars})
            success+=1
        else:
            failed.append(pair+' H1')
        completed+=1
    progress(conn,job_id,'H1 checked',completed,failed,total)
    return completed,success


def run(conn, job_id, mc, prices_only=False, h1_only=False, poi_only=False, poi_pilot=False, all_data=False, daily_data=False, td_acceptance=False, managed=False):
    # The connection-level advisory lock survives individual autocommit statements.
    # A worker declared abandoned cannot overlap a still-running old worker.
    locked = conn.execute("select pg_try_advisory_lock(87203941)").fetchone()[0]
    if not locked:
        if td_acceptance:
            return False  # A concurrent launch must not fail the lock owner's queued/running job.
        conn.execute("update fx_tracker_refresh_jobs set status='failed', phase='another worker holds the refresh lock', finished_at=now(), updated_at=now() where id=%s and status='queued'", (job_id,))
        return
    try:
        row = conn.execute("update fx_tracker_refresh_jobs set status='running', phase='loading providers', updated_at=now() where id=%s and (status='queued' or (%s and status='running')) returning id", (job_id,managed)).fetchone()
        if not row:
            return
        if td_acceptance:
            progress(conn, job_id, 'One-credit EUR/USD D1 acceptance', 0, [], 1)
            try:
                fetched = mc.fetch_td(['EUR/USD'], '1day', 60, acceptance_job=str(job_id))
                rows = fetched.get('EUR/USD', [])
                bars = valid_bars(rows)
                if (len(rows) != 60 or len(bars) != 60 or len({b['datetime'] for b in bars}) != 60
                        or any(b['low'] <= 0 or b['datetime'] > datetime.now(mc.WARSAW).date().isoformat() for b in bars)):
                    raise ValueError('Acceptance bars invalid')
                save_record(conn, 'market:EUR/USD', datetime.now(mc.WARSAW), 'Twelve Data daily OHLC', {'bars': bars})
                succeeded = True
            except Exception:
                succeeded = False
            conn.execute("""update fx_tracker_refresh_jobs set status=%s, phase=%s, completed=%s,total=1,
                failed_instruments=%s,finished_at=now(),updated_at=now() where id=%s and status='running'""",
                ('succeeded' if succeeded else 'failed', 'One-request acceptance saved' if succeeded else 'One-request acceptance stopped; no retry',
                 1 if succeeded else 0, Jsonb([] if succeeded else ['EUR/USD']), job_id))
            return succeeded
        failed, completed, successes = [], 0, 0
        errors = []
        if poi_only or poi_pilot:
            import price_location
            result=price_location.refresh(conn,mc,lambda phase,done,errors,total:progress(conn,job_id,phase,done,errors,total),pilot=poi_pilot,force=poi_pilot)
            final='succeeded' if not result['failed'] else 'partial' if result['success'] else 'failed'
            conn.execute("""update fx_tracker_refresh_jobs set status=%s,phase=%s,completed=%s,total=%s,
                failed_instruments=%s,finished_at=now(),updated_at=now() where id=%s and status='running'""",
                (final,'Screening updated' if final=='succeeded' else 'Some screening data unavailable',result['completed'],result['total'],Jsonb(result['failed']),job_id))
            return
        if h1_only:
            completed,successes=refresh_h1(conn,job_id,mc,0,failed,2)
            final='succeeded' if not failed else 'partial' if successes else 'failed'
            conn.execute("""update fx_tracker_refresh_jobs set status=%s, phase=%s, completed=%s,
                failed_instruments=%s, finished_at=now(), updated_at=now() where id=%s and status='running'""",
                (final,'H1 updated' if final=='succeeded' else 'H1 unavailable',completed,Jsonb(failed),job_id))
            return
        td_pairs = [pair for pair in UNIVERSE if pair not in YAHOO_SYMBOLS]
        for offset in range(0, len(td_pairs), 8):
            batch = td_pairs[offset:offset + 8]
            progress(conn, job_id, "Twelve Data batch / shared credit budget", completed, failed)
            try:
                if not mc.TD_KEY:
                    raise ValueError("Provider configuration missing")
                # Weekends/holidays can leave 30 provider rows below the 21-closed-bar gate.
                fetched = mc.fetch_td(batch, "1day", 60)
            except Exception as error:
                errors.append({'input': 'Twelve Data D1', 'code': getattr(mc, 'failure_code', lambda _: 'price-request-failed')(error)})
                fetched = {}
            for pair in batch:
                bars = valid_bars(fetched.get(pair, []))
                if bars:
                    save_record(conn, f"market:{pair}", datetime.now(mc.WARSAW), "Twelve Data daily OHLC", {"bars": bars})
                    successes += 1
                else:
                    failed.append(pair)
                completed += 1
            progress(conn, job_id, "Twelve Data batch complete", completed, failed)
        for pair in UNIVERSE:
            if pair not in YAHOO_SYMBOLS:
                continue
            progress(conn, job_id, "Yahoo daily market", completed, failed)
            try:
                bars = valid_bars(mc.fetch_yahoo(YAHOO_SYMBOLS[pair], "1d", "3mo"))
            except Exception as error:
                errors.append({'input': pair + ' Yahoo D1', 'code': getattr(mc, 'failure_code', lambda _: 'price-request-failed')(error)})
                bars = []
            if bars:
                save_record(conn, f"market:{pair}", datetime.now(mc.WARSAW), PAIR_SERIES[pair]["providerLabel"], {"bars": bars})
                successes += 1
            else:
                failed.append(pair)
                errors.append({'input': pair + ' D1', 'code': 'no-valid-candles'})
            completed += 1
            progress(conn, job_id, "Yahoo market complete", completed, failed)
        final = "succeeded" if not failed else "partial" if successes else "failed"
        phase = 'Prices updated' if final=='succeeded' else 'Some prices unavailable' if final=='partial' else 'Prices unavailable'
        if all_data or daily_data:
            import price_location
            offset = completed
            previous_failed = list(failed)
            try:
                result = price_location.refresh(conn,mc,lambda title,done,errors,total:progress(conn,job_id,title,offset+done,previous_failed+errors,offset+total))
                completed += result['completed']
                failed.extend(result['failed'])
                errors.extend(result.get('errors', []))
                successes += result['success']
                if result['failed']:
                    final='partial' if successes else 'failed'
                    phase += ' · Some screening data unavailable'
                else:
                    if final=='failed':final='partial'
                    phase += ' · Screening updated'
            except Exception:
                # Retain successful legacy prices and still check due countries.
                failed.append('H4+ screening')
                final='partial' if successes else 'failed'
                phase += ' · Screening unavailable'
        if not prices_only and not daily_data:
            progress(conn,job_id,'Checking country data',completed,failed)
            countries = refresh_countries(conn,job_id,completed,failed)
            completed += countries.get('completed',0)
            phase += ' · '+country_summary(countries)
            if any(countries.get(k) for k in ('failed','unavailable','interrupted','locked','publicationFailed')) and final=='succeeded':
                final='partial'
            elif final=='failed' and countries.get('updated',0)+countries.get('unchanged',0)>0:
                final='partial'
        if all_data:
            publishers=refresh_policy_publishers(conn,job_id,completed,failed)
            if publishers.get('failed'):
                if final=='succeeded':final='partial'
                phase += ' · Some policy feeds unavailable'
            else:phase += ' · Policy feeds checked'
        if managed:
            return {'status':final,'failed':failed,'completed':completed,'errors':errors,'tdReservedCredits':getattr(mc,'_run_spent',0)}
        conn.execute("""update fx_tracker_refresh_jobs set status=%s, phase=%s, completed=%s,
            failed_instruments=%s, finished_at=now(), updated_at=now() where id=%s and status='running'""",
                     (final, phase, completed, Jsonb(failed), job_id))
    finally:
        conn.execute("select pg_advisory_unlock(87203941)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--job-id", required=True, type=UUID)
    parser.add_argument('--managed',action='store_true')
    scope = parser.add_mutually_exclusive_group()
    scope.add_argument("--prices-only", action='store_true')
    scope.add_argument("--h1-only", action="store_true")
    scope.add_argument("--poi-only", action="store_true")
    scope.add_argument("--poi-pilot", action="store_true")
    scope.add_argument('--all-data', action='store_true')
    scope.add_argument('--daily-data', action='store_true')
    scope.add_argument('--td-acceptance', action='store_true')
    args = parser.parse_args()
    if args.managed and not args.daily_data:
        parser.error('--managed requires --daily-data')
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
        try:
            import twelve_data as mc
            result = run(conn, args.job_id, mc, args.prices_only, args.h1_only, args.poi_only, args.poi_pilot, args.all_data, args.daily_data, args.td_acceptance,args.managed)
            if args.managed:
                print(json.dumps(result or {'status':'failed','failed':['worker-not-started']}),flush=True)
                return 0 if result and result['status']=='succeeded' else 1
            if args.td_acceptance and not result:
                return 1
        except Exception:
            # Never persist exception URLs/messages that may contain provider credentials.
            if args.managed:
                print(json.dumps({'status':'failed','failed':['worker-configuration-or-execution-failed']}),flush=True)
                return 1
            conn.execute("""update fx_tracker_refresh_jobs set status='failed', phase='worker configuration or execution failed',
                finished_at=now(), updated_at=now() where id=%s and status in ('queued','running')""", (args.job_id,))
            if args.td_acceptance:
                return 1


if __name__ == "__main__":
    raise SystemExit(main())
