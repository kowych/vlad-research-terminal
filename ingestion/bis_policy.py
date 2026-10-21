"""Daily BIS policy histories in the shared Macro store. No as-released claim."""
import csv
import io
from datetime import date
from decimal import Decimal

SOURCE = 'bis-policy-rates'
DOC = 'https://www.bis.org/statistics/cbpol/cbpol_doc.pdf'
AREAS = {'US':'Federal Reserve target midpoint','GB':'Bank Rate','NZ':'Official Cash Rate',
         'JP':'BOJ short-term policy benchmark','AU':'Cash rate target','CA':'Target overnight rate','CH':'SNB policy rate','PL':'NBP reference rate'}

def specs(Spec, countries):
    return [Spec(c,SOURCE,'policy-benchmark-rate','D.'+c,AREAS[c]+' · BIS','percent per annum','daily','bis:cbpol:'+c,
        metadata={'historyYears':10,'referenceBasis':'effective-date','nativeUnit':'percent per annum',
                  'upstream':'BIS WS_CBPOL; national central bank','documentation':DOC,
                  'historyBasis':'current-vintage; historical publication times unavailable',
                  'notOfficialReleaseProof':True}) for c in AREAS if c in countries]

def parse(text, spec, start, today, Point):
    rows=list(csv.DictReader(io.StringIO(text)))
    if not rows:raise ValueError('empty')
    points=[];seen=set();metadata=None
    for row in rows:
        if (row.get('FREQ'),row.get('REF_AREA'),row.get('UNIT_MEASURE'),row.get('UNIT_MULT'))!=('D',spec.country,'368','0'):
            raise ValueError('definition')
        stamp=row['TIME_PERIOD'];day=date.fromisoformat(stamp)
        if stamp in seen or day>today or stamp<start:raise ValueError('period')
        seen.add(stamp)
        current={k:row[k] for k in ('COMPILATION','SOURCE_REF','SUPP_INFO_BREAKS','TITLE')}
        if not current['COMPILATION'] or not current['SOURCE_REF'] or metadata is not None and current!=metadata:raise ValueError('metadata')
        metadata=current
        value=row.get('OBS_VALUE','').strip()
        if row.get('OBS_STATUS')=='M' and value in ('','NaN'):continue
        if not value:raise ValueError('missing-status')
        number=Decimal(value)
        if not number.is_finite() or not -20<=number<=100:raise ValueError('value')
        points.append(Point(stamp,stamp,number,flag=row.get('OBS_STATUS') or None,
            metadata={**current,'documentation':DOC,'historicalPublicationTime':'unavailable',
                      'historyBasis':'current-vintage','OBS_CONF':row.get('OBS_CONF'),
                      'OBS_PRE_BREAK':row.get('OBS_PRE_BREAK')}))
    return points

def fetch(specs,start,today,get,Point,Error):
    if len(specs)!=1:raise Error('bis-dataset-scope')
    s=specs[0]
    # Japanese compilation metadata is large and repeated per row. Bound each response.
    chunks=[];lower=date.fromisoformat(start)
    try:
        while lower<=today:
            upper=min(today,date(lower.year+2,12,31))
            url='https://stats.bis.org/api/v1/data/WS_CBPOL/'+s.external+'?startPeriod='+lower.isoformat()+'&endPeriod='+upper.isoformat()+'&format=csv'
            chunks.extend(parse(get(url,False),s,lower.isoformat(),upper,Point))
            lower=date(upper.year+1,1,1)
        return {s:chunks}
    except (KeyError,TypeError,ValueError,ArithmeticError):raise Error('bis-policy-definition-mismatch') from None
