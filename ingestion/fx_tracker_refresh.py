"""Local persistent D1 refresh worker; no ingest/AI/full digest is executed.

Called with a server-created job UUID. Provider keys remain in the vault config.
The source's td_throttle file lock is shared with digest/market_context.
"""
from __future__ import annotations

import argparse
import importlib
import json
import math
import os
import sys
from datetime import datetime
from pathlib import Path
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb

UNIVERSE = ["EUR/USD", "GBP/USD", "NZD/USD", "AUD/USD", "USD/CAD", "USD/PLN", "USD/JPY", "USD/CHF", "USOIL", "XAU/USD", "XAG/USD", "BTC/USD", "ETH/USD", "SP500", "NAS100", "GER40", "EU50"]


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
    conn.execute("""insert into fx_tracker_cache (key, generated_at, provider, transport, payload)
        values (%s, %s, %s, 'manual-refresh', %s)
        on conflict (key) do update set generated_at = excluded.generated_at,
        provider = excluded.provider, transport = excluded.transport, payload = excluded.payload, imported_at = now()
        where excluded.generated_at > fx_tracker_cache.generated_at""", (key, generated, provider, Jsonb(payload)))


def progress(conn, job_id, phase, completed, failed):
    conn.execute("""update fx_tracker_refresh_jobs set phase = %s, completed = %s,
        failed_instruments = %s, updated_at = now() where id = %s and status = 'running'""",
                 (phase, completed, Jsonb(failed), job_id))


def run(conn, job_id, mc):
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
        td_pairs = [pair for pair in UNIVERSE if pair not in mc.YAHOO_SYMBOLS]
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
            if pair not in mc.YAHOO_SYMBOLS:
                continue
            progress(conn, job_id, "Yahoo daily market", completed, failed)
            try:
                bars = valid_bars(mc.fetch_yahoo(mc.YAHOO_SYMBOLS[pair], "1d", "3mo"))
            except Exception:
                bars = []
            if bars:
                save_record(conn, f"market:{pair}", datetime.now(mc.WARSAW), mc.YAHOO_NOTE[pair], {"bars": bars})
                successes += 1
            else:
                failed.append(pair)
            completed += 1
            progress(conn, job_id, "Yahoo market complete", completed, failed)
        progress(conn, job_id, "calendar refresh", completed, failed)
        calendar_ok = False
        try:
            now = datetime.now(mc.WARSAW)
            raw, status = mc._calendar_raw()
            if raw is None:
                raise ValueError("Calendar unavailable")
            week = mc.tracker_calendar_rows(raw, now)
            today = [event for event in week if event["date"] == now.date().isoformat()]
            cache = json.loads((Path(mc.BASE) / ".ff_calendar_cache.json").read_text())
            fetched_at = datetime.fromtimestamp(cache["fetched"], mc.WARSAW)
            # Preserve the actual source acquisition time even when using stale fallback.
            save_record(conn, "calendar", fetched_at, "Forex Factory via manual refresh", {"todayEvents": today, "weekEvents": week, "sourceStatus": status})
            calendar_ok = status in ("live", "cache")
        except Exception:
            pass
        final = "succeeded" if not failed and calendar_ok else "partial" if successes else "failed"
        phase = "complete" if final == "succeeded" else ("markets updated; calendar unavailable/stale" if not calendar_ok else "some markets unavailable; retained previous data") if final == "partial" else "providers unavailable; retained previous data"
        conn.execute("""update fx_tracker_refresh_jobs set status=%s, phase=%s, completed=%s,
            failed_instruments=%s, finished_at=now(), updated_at=now() where id=%s and status='running'""",
                     (final, phase, completed, Jsonb(failed), job_id))
    finally:
        conn.execute("select pg_advisory_unlock(87203941)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--job-id", required=True, type=UUID)
    args = parser.parse_args()
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
        try:
            vault = Path(os.environ["FX_TRACKER_VAULT_PATH"])
            if not vault.is_absolute():
                raise ValueError("Absolute vault path required")
            sys.path.insert(0, str(vault / "morning-digest"))
            mc = importlib.import_module("market_context")
            run(conn, args.job_id, mc)
        except Exception:
            # Never persist exception URLs/messages that may contain provider credentials.
            conn.execute("""update fx_tracker_refresh_jobs set status='failed', phase='worker configuration or execution failed',
                finished_at=now(), updated_at=now() where id=%s and status in ('queued','running')""", (args.job_id,))


if __name__ == "__main__":
    main()
