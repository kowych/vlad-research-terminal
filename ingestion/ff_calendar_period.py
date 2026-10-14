"""Record an operator-reviewed reporting period with source evidence; no guessing or network.

Input is a local JSON evidence record, not a provider payload or executable script.
The source excerpt must have been checked by the operator before import.
"""
import argparse
import json
import os
from datetime import UTC, date, datetime
from pathlib import Path
from urllib.parse import urlparse
import psycopg

def record_period(conn, evidence):
    start=date.fromisoformat(evidence['periodStart']);end=date.fromisoformat(evidence['periodEnd'])
    observed=datetime.fromisoformat(evidence['observedAt'].replace('Z','+00:00'))
    now=datetime.now(UTC)
    if observed.tzinfo is None or observed>now or start>end:raise ValueError('Invalid dates')
    url=urlparse(evidence['sourceUrl'])
    if url.scheme!='https' or not url.netloc or url.username or url.password:raise ValueError('Invalid source URL')
    if not 1<=len(evidence['label'])<=100 or not 1<=len(evidence['sourceExcerpt'])<=1000:raise ValueError('Missing bounded source evidence')
    if evidence.get('reviewed') is not True:raise ValueError('Period evidence requires explicit operator review')
    row=conn.execute('select occurrence_id,title,currency_code from calendar_event_revisions where id=%s and observed_at<=%s and available_at<=%s',(evidence['revisionId'],now,now)).fetchone()
    if not row or str(row[0])!=evidence['occurrenceId'] or row[1]!=evidence['title'] or row[2]!=evidence['currency']:raise ValueError('Revision identity mismatch')
    conn.execute('select pg_advisory_xact_lock(87203942)')
    duplicate=conn.execute('select id from calendar_release_period_evidence where occurrence_id=%s and matched_revision_id=%s and period_label=%s and period_start=%s and period_end=%s and source_url=%s and evidence_note=%s and observed_at=%s',(row[0],evidence['revisionId'],evidence['label'],start,end,evidence['sourceUrl'],evidence['sourceExcerpt'],observed)).fetchone()
    if duplicate:return {'duplicate':True}
    conn.execute('insert into calendar_release_period_evidence(occurrence_id,matched_revision_id,period_label,period_start,period_end,source_url,evidence_note,observed_at,available_at) values(%s,%s,%s,%s,%s,%s,%s,%s,clock_timestamp())',(row[0],evidence['revisionId'],evidence['label'],start,end,evidence['sourceUrl'],evidence['sourceExcerpt'],observed))
    return {'duplicate':False}

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('evidence_file',type=Path);args=parser.parse_args()
    if args.evidence_file.stat().st_size>16000:raise ValueError('Evidence file too large')
    evidence=json.loads(args.evidence_file.read_text())
    with psycopg.connect(os.environ['DATABASE_URL']) as conn:
        print(json.dumps(record_period(conn,evidence)))
