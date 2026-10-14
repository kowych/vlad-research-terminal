"""Deploy the shared catalog manifest additively; preserve existing instrument UUIDs.

DATABASE_URL must be supplied by the caller; this script never prints it.
Run migration 030 first. Definitions originate in data/market-catalog.json.
"""
import json
import os
from pathlib import Path
import psycopg
from psycopg.types.json import Jsonb

MANIFEST = Path(__file__).resolve().parents[1] / 'data/market-catalog.json'


def deploy(conn, catalog):
    for item in catalog['instruments']:
        row = conn.execute('''insert into market_instruments(slug,name,asset_class,quote_unit,base_currency,quote_currency)
            values(%s,%s,%s,%s,%s,%s) on conflict(slug) do update set
            base_currency=excluded.base_currency, quote_currency=excluded.quote_currency returning id''',
            (item['id'], item['name'], item['assetClass'], item['unit'], item['baseCurrency'], item['quoteCurrency'])).fetchone()
        instrument_id = row[0]
        for alias in [item['id'], *item['aliases']]:
            conn.execute('''insert into market_instrument_aliases(namespace,alias,instrument_id) values('terminal',%s,%s)
                on conflict(namespace,alias) do nothing''', (alias.upper(), instrument_id))
            linked = conn.execute("select instrument_id from market_instrument_aliases where namespace='terminal' and alias=%s", (alias.upper(),)).fetchone()[0]
            if linked != instrument_id:
                raise ValueError('Catalog alias collision; transaction rolled back')
        for exposure in item['exposures']:
            conn.execute('''insert into market_instrument_exposures(instrument_id,kind,target,role,channel)
                values(%s,%s,%s,%s,%s) on conflict do nothing''',
                (instrument_id, exposure['kind'], exposure['target'], exposure['role'], exposure['channel']))
    for series in catalog['series']:
        conn.execute('''insert into market_price_series(slug,instrument_id,provider_slug,provider_symbol,timeframe,
            session_id,unit,series_kind,selection_policy,freshness_policy,formula_version,definition,catalog_version)
            select %s,id,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s from market_instruments where slug=%s
            on conflict(slug) do nothing''',
            (series['id'],series['providerId'],series['providerSymbol'],series['timeframe'],series['sessionId'],
             series['unit'],series['kind'],series['selectionPolicy'],series['freshnessPolicy'],series['formulaVersion'],
             Jsonb(series),catalog['catalogVersion'],series['instrumentId']))
        saved = conn.execute('select definition from market_price_series where slug=%s', (series['id'],)).fetchone()
        if not saved or saved[0] != series:
            raise ValueError('Existing series definition differs; use a new versioned series ID')
    for series in catalog['series']:
        for dependency in series['dependencies']:
            conn.execute('''insert into market_price_series_dependencies(series_slug,dependency_slug)
                values(%s,%s) on conflict do nothing''', (series['id'],dependency))


if __name__ == '__main__':
    catalog = json.loads(MANIFEST.read_text())
    with psycopg.connect(os.environ['DATABASE_URL']) as conn:
        deploy(conn, catalog)
    print(f"Catalog deployed: {len(catalog['instruments'])} instruments, {len(catalog['series'])} price series")
