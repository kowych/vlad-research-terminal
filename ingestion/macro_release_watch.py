"""Shared calendar can advance collection, never certify an official release."""
import json
from pathlib import Path

CONTRACTS = json.loads((Path(__file__).resolve().parents[1]/'data/fundamental-release-contracts.json').read_text())['entries']

def due_release_ids(db, dataset, checked_at, now):
    contracts = [c for c in CONTRACTS if c['dataset'] == dataset]
    if not contracts:
        return []
    # Some offline fixtures intentionally have no calendar. Missing scope is not proof of freshness.
    if not db.execute("select to_regclass('calendar_event_revisions')").fetchone()[0]:
        return []
    ids = []
    for c in contracts:
        rows = db.execute('''with latest as (
          select distinct on(occurrence_id) id,occurrence_id,title,currency_code,provider_timestamp,observed_at,available_at
          from calendar_event_revisions where observed_at<=%s and available_at<=%s
          order by occurrence_id,observed_at desc,available_at desc,id desc)
          select id from latest where currency_code=%s and title=any(%s) and provider_timestamp<=%s
          and greatest(provider_timestamp,observed_at,available_at)>%s and provider_timestamp>=%s-interval '14 days'
          order by provider_timestamp,id''', (now,now,c['currency'],c['titles'],now,checked_at or now,now)).fetchall()
        ids.extend(str(r[0]) for r in rows)
    return sorted(set(ids))


def should_probe(next_check, failures, bootstrap, release_ids, now):
    # A known scheduled release bypasses healthy cadence only; failed-source backoff remains.
    return next_check<=now or (failures==0 and (bootstrap or bool(release_ids)))
