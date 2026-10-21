"""Published SONIA OIS zero nodes; no target-rate or original-vintage claim."""
import base64
import hashlib
import io
import json
import re
import zipfile
from datetime import date, timedelta
from decimal import Decimal
import xml.etree.ElementTree as ET
from stats_nz import workbook

BASE = 'https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves/'
LATEST = BASE + 'latest-yield-curve-data.zip'
ARCHIVE = BASE + 'oisddata.zip'
DOC = 'https://www.bankofengland.co.uk/statistics/yield-curves'
TENORS = tuple(range(6, 13))
UNIT = 'percent per annum, continuously compounded, ACT/365F'
SHEET = '3. spot, short end'
CONTRACT = 'boe-sonia-zero-v1'

def specs(Spec, countries):
    if 'GB' not in countries:
        return []
    return [Spec('GB','bank-of-england','ois-zero-rate',f'BOE:OIS:SPOT:{m}M',
        f'SONIA OIS zero · {m}m',UNIT,'daily','boe:sonia-ois',definition={'months':m},
        metadata={'definitionContract':CONTRACT,'benchmark':'SONIA','curve':'OIS zero',
            'tenorMonths':m,'nativeUnit':'percent per annum','compounding':'continuous',
            'dayCount':'ACT/365F','historyYears':3,'referenceBasis':'market observation date',
            'externalIdBasis':'publisher worksheet/tenor identity; not an API code',
            'historyBasis':'latest downloaded vintage; original publication instants unknown',
            'reuseScope':'personal non-commercial local research','sourceUrl':DOC}) for m in TENORS]

def binary(payload):
    raw=base64.b64decode(payload['base64'],validate=True)
    if hashlib.sha256(raw).hexdigest()!=payload['sha256']:
        raise ValueError('file-hash')
    return raw

def members(payload, latest):
    raw=binary(payload)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        files=z.infolist()
        if len(files)>12 or sum(f.file_size for f in files)>20*1024*1024 or any(f.file_size>8*1024*1024 for f in files):
            raise ValueError('archive-limit')
        names=[f.filename for f in files]
        if len(names)!=len(set(names)):
            raise ValueError('duplicate-member')
        selected=[f for f in files if (f.filename=='OIS daily data current month.xlsx' if latest else
            re.fullmatch(r'OIS daily data_(\d{4}) to (?:\d{4}|present)\.xlsx',f.filename))]
        if not selected or latest and len(selected)!=1:
            raise ValueError('archive-members')
        return [(f.filename,z.read(f)) for f in selected]

def points(raw, name, source, source_hash, start, today, Point):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        root=ET.fromstring(z.read('xl/workbook.xml'))
        ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
        pr=root.find('s:workbookPr',ns)
        if pr is not None and pr.attrib.get('date1904','0') not in ('0','false'):
            raise ValueError('date-system')
    file_hash=hashlib.sha256(raw).hexdigest()
    sheets=workbook({'base64':base64.b64encode(raw).decode(),'sha256':file_hash})
    if sheets['info']['rows'][1].get('A')!='Bank of England UK OIS curve data':
        raise ValueError('ois-definition')
    rows=sheets[SHEET]['rows'];cells=sheets[SHEET]['cells']
    if rows[1].get('B','').strip() not in ('UK OIS spot curve','UK OIS spot curve, short end') or rows[3].get('A')!='months:' or rows[4].get('A')!='years:':
        raise ValueError('zero-curve-sheet')
    columns={}
    for m in TENORS:
        matches=[c for c,v in rows[3].items() if c!='A' and abs(Decimal(v)-m)<Decimal('0.000001')]
        if len(matches)!=1:
            raise ValueError('tenor')
        c=matches[0]
        if abs(Decimal(rows[4][c])-Decimal(m)/12)>Decimal('1e-12'):
            raise ValueError('year-fraction')
        columns[m]=c
    out={m:[] for m in TENORS};previous=None
    for n,row in sorted(rows.items()):
        if n<6:
            continue
        serial=row.get('A','')
        if not re.fullmatch(r'[0-9]{5}',serial):
            raise ValueError('date-cell')
        day=(date(1899,12,30)+timedelta(days=int(serial))).isoformat()
        if previous and day<=previous or day>today.isoformat():
            raise ValueError('curve-date')
        previous=day
        if day<start:
            continue
        quotes={m:cells.get(c+str(n)) for m,c in columns.items()}
        signature=[]
        for m,cell in quotes.items():
            if cell is not None and (not cell['numeric'] or not Decimal(cell['value']).is_finite()):
                raise ValueError('quote-type')
            signature.append([m,format(Decimal(cell['value']).normalize(),'f') if cell else None])
        curve_hash=hashlib.sha256(json.dumps(signature,separators=(',',':')).encode()).hexdigest()
        for m,c in columns.items():
            addr=c+str(n);cell=cells.get(addr)
            # Missing fitted tenors remain absent, never copied or interpolated here.
            if cell is None:
                continue
            if not cell['numeric']:
                raise ValueError('quote-type')
            value=Decimal(cell['value'])
            if not value.is_finite() or not -20<=value<=100:
                raise ValueError('quote-value')
            out[m].append(Point(day,day,value,metadata={
                'method':CONTRACT,'marketDate':day,'benchmark':'SONIA','curve':'OIS zero',
                'tenorMonths':m,'tenorYears':rows[4][c],'nativeMonths':rows[3][c],
                'compounding':'continuous','dayCount':'ACT/365F','nativeUnit':'percent per annum',
                'sourceUrl':DOC,'fileUrl':source,'zipSha256':source_hash,
                'curveContentHash':curve_hash,'member':name,'fileSha256':file_hash,'sheet':SHEET,'cell':addr,'xlsxRaw':cell['value'],
                'publicationPrecision':'unknown','historyBasis':'latest-downloaded-vintage',
                'publicationBasis':'local acquisition; original publisher instant unknown'}))
    if source==LATEST and any(not out[m] or out[m][-1].period!=previous for m in TENORS):
        raise ValueError('latest-tenor-missing')
    return out

def fetch(series, start, today, get, Point, Error):
    try:
        if sorted(s.definition['months'] for s in series)!=list(TENORS):
            raise ValueError('dataset-scope')
        lower=max(start,date(today.year-3,today.month,min(today.day,28)).isoformat())
        by_month={m:{} for m in TENORS}
        for url,latest in [(ARCHIVE,False),(LATEST,True)]:
            payload=get(url,'binary')
            for name,raw in members(payload,latest):
                # Older archive members need not be parsed on each overlapping refresh.
                years=re.search(r'_(\d{4}) to (\d{4})\.',name)
                if years and int(years[2])<int(lower[:4]):
                    continue
                parsed=points(raw,name,url,payload['sha256'],lower,today,Point)
                for m,values in parsed.items():
                    for p in values:
                        old=by_month[m].get(p.period)
                        if old and not latest:
                            raise ValueError('overlapping-archive-members')
                        by_month[m][p.period]=p
        return {s:sorted(by_month[s.definition['months']].values(),key=lambda p:p.period) for s in series}
    except (ValueError,KeyError,IndexError,TypeError,ArithmeticError,zipfile.BadZipFile,ET.ParseError):
        raise Error('boe-ois-definition-mismatch') from None
