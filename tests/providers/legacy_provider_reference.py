"""Frozen pre-extraction helper reference for offline parity only; no live configuration."""
import json, time, urllib.request, urllib.parse, urllib.error
from datetime import datetime
from zoneinfo import ZoneInfo
BATCH, WINDOW = 8, 60
WARSAW = ZoneInfo('Europe/Warsaw')
TD_KEY = 'fixture-not-a-key'
def throttle(*args, **kwargs): pass

def get_raw(req, timeout=25):
    """GET raw bytes for a prebuilt Request (calendar/news endpoints)."""
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()

def get(url, retries=2):
    """GET JSON with one automatic wait+retry on 429 (rate limit) so the run
    survives residual credits from a preceding digest/price fetch."""
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "brain-mktctx/1.0"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries:
                print(f"    … 429, waiting {WINDOW}s then retrying", flush=True)
                time.sleep(WINDOW + 1)
                continue
            raise

def fetch_td(symbols, interval, outputsize):
    """Batched, throttled TwelveData fetch (Warsaw tz). Returns {sym: [candles]}
    newest-first, each {dt,o,h,l,c} with dt = 'YYYY-MM-DD HH:MM:SS' Warsaw."""
    out = {}
    batches = [symbols[i:i + BATCH] for i in range(0, len(symbols), BATCH)]
    for batch in batches:
        throttle(len(batch), verbose=True)
        q = ",".join(batch)
        url = (f"https://api.twelvedata.com/time_series?symbol={q}"
               f"&interval={interval}&outputsize={outputsize}"
               f"&timezone=Europe/Warsaw&apikey={TD_KEY}")
        d = get(url)
        for sym in batch:
            node = d if len(batch) == 1 else d.get(sym)
            vals = node.get("values") if isinstance(node, dict) else None
            if not vals:
                out[sym] = []
                continue
            out[sym] = [{"dt": v["datetime"], "o": float(v["open"]), "h": float(v["high"]),
                         "l": float(v["low"]), "c": float(v["close"])} for v in vals]
    return out

def fetch_yahoo(symbol, interval="1d", range_="3mo"):
    """Yahoo chart fallback for assets unavailable on the Twelve Data plan."""
    enc = urllib.parse.quote(symbol, safe="")
    url = (f"https://query2.finance.yahoo.com/v8/finance/chart/{enc}"
           f"?range={range_}&interval={interval}")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    data = json.loads(get_raw(req, timeout=30).decode())
    result = ((data.get("chart") or {}).get("result") or [None])[0]
    if not result:
        return []
    ts = result.get("timestamp") or []
    quote = (((result.get("indicators") or {}).get("quote") or [{}])[0])
    rows = []
    for i, stamp in enumerate(ts):
        vals = [quote.get(k, [None] * len(ts))[i] for k in ("open", "high", "low", "close")]
        if any(v is None for v in vals):
            continue
        dt = datetime.fromtimestamp(stamp, WARSAW)
        dt_s = dt.strftime("%Y-%m-%d" if interval == "1d" else "%Y-%m-%d %H:%M:%S")
        rows.append({"dt": dt_s, "o": float(vals[0]), "h": float(vals[1]),
                     "l": float(vals[2]), "c": float(vals[3])})
    return list(reversed(rows))
