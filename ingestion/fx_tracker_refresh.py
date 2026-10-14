"""Local Daily refresh: shared prices, then due statistical country data.

Called with a server-created job UUID. Provider keys remain in the vault config.
The source's td_throttle file lock is shared with digest/market_context.
"""
from __future__ import annotations

import argparse
import importlib
import json
import math
import os
import signal
import sys
from datetime import datetime
from pathlib import Path
from uuid import UUID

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
            progress(conn,job_id,'Checking country data',completed+state['completed'],failed,len(UNIVERSE)+total)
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


def run(conn, job_id, mc, prices_only=False):
    # The connection-level advisory lock survives individual autocommit statements.
    # A worker declared abandoned cannot overlap a still-running old worker.
    locked = conn.execute("select pg_try_advisory_lock(87203941)").fetchone()[0]
    if not locked:
        conn.execute("update fx_tracker_refresh_jobs set status='failed', phase='another worker holds the refresh lock', finished_at=now(), updated_at=now() where id=%s and status='queued'", (job_id,))
        return
    try:
        row = conn.execute("update fx_tracker_refresh_jobs set status='running', phase='loading providers', updated_at=now() where id=%s and status='queued' returning id", (job_id,)).fetchone()
        if not row:
            return
        failed, completed, successes = [], 0, 0
        td_pairs = [pair for pair in UNIVERSE if pair not in YAHOO_SYMBOLS]
        for offset in range(0, len(td_pairs), 8):
            batch = td_pairs[offset:offset + 8]
            progress(conn, job_id, "Twelve Data batch / shared credit budget", completed, failed)
            try:
                if not mc.TD_KEY:
                    raise ValueError("Provider configuration missing")
                fetched = mc.fetch_td(batch, "1day", 30)
            except Exception:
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
            except Exception:
                bars = []
            if bars:
                save_record(conn, f"market:{pair}", datetime.now(mc.WARSAW), PAIR_SERIES[pair]["providerLabel"], {"bars": bars})
                successes += 1
            else:
                failed.append(pair)
            completed += 1
            progress(conn, job_id, "Yahoo market complete", completed, failed)
        final = "succeeded" if not failed else "partial" if successes else "failed"
        phase = 'Prices updated' if final=='succeeded' else 'Some prices unavailable' if final=='partial' else 'Prices unavailable'
        if not prices_only:
            progress(conn,job_id,'Checking country data',completed,failed)
            countries = refresh_countries(conn,job_id,completed,failed)
            completed += countries.get('completed',0)
            phase += ' · '+country_summary(countries)
            if any(countries.get(k) for k in ('failed','unavailable','interrupted','locked','publicationFailed')) and final=='succeeded':
                final='partial'
            elif final=='failed' and countries.get('updated',0)+countries.get('unchanged',0)>0:
                final='partial'
        conn.execute("""update fx_tracker_refresh_jobs set status=%s, phase=%s, completed=%s,
            failed_instruments=%s, finished_at=now(), updated_at=now() where id=%s and status='running'""",
                     (final, phase, completed, Jsonb(failed), job_id))
    finally:
        conn.execute("select pg_advisory_unlock(87203941)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--job-id", required=True, type=UUID)
    parser.add_argument("--prices-only", action='store_true')
    args = parser.parse_args()
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
        try:
            vault = Path(os.environ["FX_TRACKER_VAULT_PATH"])
            if not vault.is_absolute():
                raise ValueError("Absolute vault path required")
            sys.path.insert(0, str(vault / "morning-digest"))
            mc = importlib.import_module("market_context")
            run(conn, args.job_id, mc, args.prices_only)
        except Exception:
            # Never persist exception URLs/messages that may contain provider credentials.
            conn.execute("""update fx_tracker_refresh_jobs set status='failed', phase='worker configuration or execution failed',
                finished_at=now(), updated_at=now() where id=%s and status in ('queued','running')""", (args.job_id,))


if __name__ == "__main__":
    main()
