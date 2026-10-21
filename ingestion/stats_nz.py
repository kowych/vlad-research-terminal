"""Stats NZ release pages and compact publisher workbooks; no parallel evidence store."""
from __future__ import annotations
import base64
import csv
import hashlib
import io
import json
import posixpath
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime,date,timezone
from decimal import Decimal,ROUND_HALF_UP
from dataclasses import replace
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit
from zoneinfo import ZoneInfo
BASE='https://www.stats.govt.nz'
NS={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
# Native series references are copied from the publisher tables; a suffix distinguishes
# a published percentage change from the level carrying the same native reference.
SERIES=(
 ('cpi','CPIQ.SE9AAC','CPI annual inflation','percent y/y, NSA','cpi',None),
 ('core-cpi','CPIQ.SE9NS1450:yoy','CPI excluding food, household energy and vehicle fuels','percent y/y, NSA','cpi','3.03'),
 ('real-gdp-growth','SNEQ.SG01RSC00B01:qoq','Real GDP quarterly growth','percent q/q, SA','gdp','Table 4'),
 ('real-gdp-level','SNEQ.SG01RSC00B01:level','Real GDP level','million 2009/2010 NZD, SA','gdp','Table 3'),
 ('nominal-gdp-level','SNEQ.SG03AB01GE00S900','Nominal GDP · expenditure','million NZD, NSA, quarterly flow','nominal','Table 1'),
 ('unemployment-rate','HLFQ.S1F3S','Unemployment rate','percent, age 15+, SA','labour','Table 1'),
 ('employment-level','HLFQ.S1A3S','Employment','thousand persons, age 15+, SA','labour','Table 1'),
 ('current-account-balance','BOPQ.S06AC100000000D','Current account balance','million NZD, NSA, quarterly flow','bop','Table 1'),
 ('net-international-investment-position','IIPQ.S06AA100000000Q','Net international investment position','million NZD, quarter-end stock','bop','Table 2'),
 ('current-account-gdp-ttm','BOPQ.S06AR00CABTOGDP','Current account / GDP','percent, trailing-four-quarter flows, NSA','bop','Table 18'),
 ('niip-gdp-ttm','BOPQ.S06AR0NIIPTOGDP','NIIP / GDP','percent, quarter-end stock / trailing-year nominal GDP','bop','Table 18'),
)
INDEX={
 'cpi':('/indicators/consumers-price-index-cpi/','consumers-price-index-','consumers-price-index-{period}-infoshare-data.csv'),
 'gdp':('/indicators/gross-domestic-product-gdp/','gross-domestic-product-','gross-domestic-product-{period}.xlsx'),
 'nominal':('/indicators/gross-domestic-product-gdp/','gross-domestic-product-','gross-domestic-product-{period}-current-price-income-and-expenditure.xlsx'),
 'labour':('/indicators/unemployment-rate/','labour-market-statistics-','household-labour-force-survey-{period}.xlsx'),
 'bop':('/topics/balance-of-payments/','balance-of-payments-and-international-investment-position-','balance-of-payments-and-international-investment-position-{period}.xlsx'),
}

def specs(Spec,countries):
 if 'NZ' not in countries:return []
 return [Spec('NZ','stats-nz',indicator,external,name,unit,'quarterly','statsnz:'+family,
              definition={'family':family,'sheet':sheet},
              metadata={'geography':'NZ','nativeUnit':unit,'officialReleaseContract':'statsnz-latest-release-v1','referenceBasis':'quarter-end stock / trailing-year flow' if indicator=='niip-gdp-ttm' else 'trailing-four-quarter flows' if indicator=='current-account-gdp-ttm' else 'period','historyYears':10,**({'historyContract':'statsnz-core-cpi-workbook-v1' if indicator=='core-cpi' else 'statsnz-cpi-workbook-v2'} if family=='cpi' else {})})
         for indicator,external,name,unit,family,sheet in SERIES]

class Page(HTMLParser):
 def __init__(self):super().__init__();self.pages=[]
 def handle_starttag(self,tag,attrs):
  for _,value in attrs:
   if value and value.startswith('{'):
    try:
     obj=json.loads(value)
     if isinstance(obj,dict) and 'PageBlocks' in obj:self.pages.append(obj)
    except ValueError:pass

def page_payload(text):
 p=Page();p.feed(text)
 if len(p.pages)!=1:raise ValueError('page-payload')
 return p.pages[0]

def objects(obj):
 if isinstance(obj,dict):
  yield obj
  for v in obj.values():yield from objects(v)
 elif isinstance(obj,list):
  for v in obj:yield from objects(v)

def publication(value):
 dt=datetime.strptime(value,'%Y-%m-%d %H:%M:%S').replace(tzinfo=ZoneInfo('Pacific/Auckland'))
 return dt.astimezone(timezone.utc).isoformat()

def quarter(label):
 fmt='%b-%y' if re.fullmatch('[A-Z][a-z]{2}-[0-9]{2}',label) else '%b %Y'
 dt=datetime.strptime(label,fmt)
 if dt.month not in (3,6,9,12):raise ValueError('quarter-month')
 return date(dt.year,dt.month-2,1).isoformat()

def workbook(payload):
 raw=base64.b64decode(payload['base64'],validate=True)
 if hashlib.sha256(raw).hexdigest()!=payload['sha256']:raise ValueError('file-hash')
 with zipfile.ZipFile(io.BytesIO(raw)) as z:
  if len(z.infolist())>512 or sum(f.file_size for f in z.infolist())>32*1024*1024 or any(f.file_size>8*1024*1024 for f in z.infolist()):raise ValueError('workbook-limit')
  strings=[''.join(e.itertext()) for e in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('s:si',NS)] if 'xl/sharedStrings.xml' in z.namelist() else []
  rels={r.attrib['Id']:r.attrib['Target'] for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
  style=ET.fromstring(z.read('xl/styles.xml'));formats={int(x.attrib['numFmtId']):x.attrib['formatCode'] for x in style.findall('s:numFmts/s:numFmt',NS)}
  formats.update({0:'General',1:'0',2:'0.00',3:'#,##0',4:'#,##0.00'})
  xfs=[int(x.attrib['numFmtId']) for x in style.findall('s:cellXfs/s:xf',NS)]
  sheets={}
  for sheet in ET.fromstring(z.read('xl/workbook.xml')).findall('s:sheets/s:sheet',NS):
   target=rels[sheet.attrib['{'+REL+'}id']]
   path=posixpath.normpath(target.lstrip('/') if target.startswith('/') else 'xl/'+target)
   if not path.startswith('xl/worksheets/') or not path.endswith('.xml'):raise ValueError('sheet-target')
   cells={};rows={}
   for row in ET.fromstring(z.read(path)).findall('s:sheetData/s:row',NS):
    for c in row.findall('s:c',NS):
     kind=c.attrib.get('t');v=c.find('s:v',NS);value=v.text if v is not None else ''
     if kind=='s' and value:value=strings[int(value)]
     elif kind=='inlineStr':value=''.join(c.find('s:is',NS).itertext())
     if value:
      addr=c.attrib['r'];fmt=formats.get(xfs[int(c.attrib.get('s','0'))],'unsupported')
      cells[addr]={'value':value,'numeric':kind not in ('s','inlineStr','str','b','e'),'format':fmt}
      rows.setdefault(int(re.search(r'\d+$',addr)[0]),{})[re.match('[A-Z]+',addr)[0]]=value
   sheets[sheet.attrib['name']]={'cells':cells,'rows':rows}
  return sheets

def cell_number(cell):
 if not cell['numeric']:
  # Some Stats NZ workbooks store displayed monetary/ratio values as text.
  if not re.fullmatch(r'-?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?',cell['value']):raise ValueError('non-numeric-cell')
  return Decimal(cell['value'].replace(',',''))
 raw=Decimal(cell['value']);fmt=cell['format'].split(';')[0]
 # Interpret the actual publisher display format, never a guessed decimal precision.
 clean=re.sub(r'\[[^\]]*\]|"[^"]*"|_.|\*.', '',fmt).replace('\\','').strip()
 match=re.fullmatch(r'[#0,]+(?:\.([0#]+))?',clean)
 if not match:raise ValueError('unsupported-number-format')
 decimals=len(match[1] or '')
 return raw.quantize(Decimal(1).scaleb(-decimals),rounding=ROUND_HALF_UP)

def column_next(col):
 n=0
 for c in col:n=n*26+ord(c)-64
 n+=1;s=''
 while n:n,r=divmod(n-1,26);s=chr(65+r)+s
 return s

def sheet_points(s,sheet,published,Point,period_end):
 rows=sheet['rows'];cells=sheet['cells'];out=[];family=s.definition['family']
 if family=='labour':
  if rows.get(5,{}).get('A')!='Seasonally adjusted series(1)' or rows.get(35,{}).get('A')!='Total' or rows.get(48,{}).get('A')!='2. Non-institutionalised, usually resident New Zealand population aged 15 years and over.':raise ValueError('labour-definition')
  code=s.external.split('.')[1];cols=[c for c,v in rows.get(36,{}).items() if v==code]
  if len(cols)!=1:raise ValueError('labour-series')
  col=cols[0]
  if code=='S1F3S' and rows[7].get(col)!='Unemployment rate' or code=='S1A3S' and rows[9].get(col)!='Employed':raise ValueError('labour-column')
  year=None
  for n,row in sorted(rows.items()):
   if n<=36:continue
   if row.get('A','').isdigit():year=row['A']
   if row.get('B') in ('Mar','Jun','Sep','Dec'):
    if not year:raise ValueError('labour-year')
    period=quarter(row['B']+' '+year);addr=col+str(n);v=cell_number(cells[addr])
    out.append(Point(period,period_end(period,'quarterly'),v,published[:10],published_at=published,metadata={'sheet':s.definition['sheet'],'cell':addr,'xlsxRaw':cells[addr]['value'],'displayFormat':cells[addr]['format'],'publicationPrecision':'second','publisherTimezone':'Pacific/Auckland'}))
  return out
 if family in ('gdp','nominal'):
  expected='Seasonally adjusted chain-volume series expressed in 2009/2010 prices(1)(2)' if s.indicator=='real-gdp-growth' else 'Seasonally adjusted chain-volume series expressed in 2009/2010 prices(1)' if family=='gdp' else 'Actual current prices'
  if rows.get(4 if family=='gdp' else 3,{}).get('A')!=expected:raise ValueError('gdp-basis')
  prefix='SNEQ';code=s.external.split('.')[1].split(':')[0];code_col='D' if family=='gdp' else 'B';header=rows[7 if family=='gdp' else 6]
  if (rows[6].get('D')!='Series ref: SNEQ' if family=='gdp' else rows[7].get('B')!='SNEQ'):raise ValueError('gdp-reference')
 else:
  prefix=s.external.split('.')[0];code=s.external.split('.')[1];code_col='A';header=rows[6]
  expected='Year ended in quarter' if s.indicator in ('current-account-gdp-ttm','niip-gdp-ttm') else 'At end of quarter' if prefix=='IIPQ' else 'Quarter ended'
  if rows[3].get('A')!=expected or header.get('A')!='Series ref: '+prefix:raise ValueError('external-basis')
  if s.indicator in ('current-account-balance','net-international-investment-position') and rows[4].get('A')!='NZ$(million)':raise ValueError('external-unit')
  if s.indicator=='current-account-gdp-ttm' and rows.get(16,{}).get('A')!='1. Year ended in quarter current account balance divided by year ended in quarter expenditure on GDP at current prices.':raise ValueError('flow-ratio')
  if s.indicator=='niip-gdp-ttm' and rows.get(17,{}).get('A')!='2. Net international investment position at end of period divided by year ended in quarter expenditure on GDP at current prices.':raise ValueError('stock-ratio')
 matches=[(n,r) for n,r in rows.items() if r.get(code_col)==code]
 if len(matches)!=1:raise ValueError('sheet-series')
 n,row=matches[0]
 for col,label in header.items():
  if not re.fullmatch(r'[A-Z][a-z]{2}(?: \d{4}|-\d{2})',label):continue
  period=quarter(label);addr=col+str(n)
  if addr not in cells:raise ValueError('missing-quarter-cell')
  value=cell_number(cells[addr]);flag=row.get(column_next(col)) if family!='nominal' else None
  flag=(flag or '').strip() or None
  if flag not in (None,'R','P'):raise ValueError('unsupported-observation-status')
  out.append(Point(period,period_end(period,'quarterly'),value,published[:10],flag,published_at=published,metadata={'sheet':s.definition['sheet'],'cell':addr,'xlsxRaw':cells[addr]['value'],'displayFormat':cells[addr]['format'],'publicationPrecision':'second','publisherTimezone':'Pacific/Auckland'}))
 return out

def cpi_history(sheet,published,Point,period_end):
 # The workbook reports all-groups annual changes directly. Do not calculate
 # them from rounded indices or read the neighbouring quarterly-change column.
 rows=sheet['rows'];cells=sheet['cells']
 expected={1:('A','Table 1'),2:('A','Consumers price index'),
           6:('O','All groups'),7:('Q','Percentage change'),
           8:('S','From same quarter of previous year'),9:('A','Series ref: CPIQ')}
 if any(rows.get(n,{}).get(col)!=value for n,(col,value) in expected.items()) or rows[9].get('O')!='SE9A':raise ValueError('cpi-history-definition')
 year=None;points=[]
 for n,row in sorted(rows.items()):
  if n<=9:continue
  if row.get('A','').isdigit():year=row['A']
  if row.get('B') not in ('Mar','Jun','Sep','Dec'):continue
  if not year:raise ValueError('cpi-history-year')
  period=quarter(row['B']+' '+year);addr='S'+str(n)
  if addr not in cells:raise ValueError('cpi-history-cell')
  points.append(Point(period,period_end(period,'quarterly'),cell_number(cells[addr]),published[:10],published_at=published,
   metadata={'sheet':'1','cell':addr,'xlsxRaw':cells[addr]['value'],'displayFormat':cells[addr]['format'],
             'publicationPrecision':'second','publisherTimezone':'Pacific/Auckland','historyBasis':'release-edition'}))
 if len(points)<13 or len({p.period for p in points})!=len(points):raise ValueError('cpi-history-period')
 months=[int(p.period[:4])*12+int(p.period[5:7]) for p in points]
 if any(b-a!=3 for a,b in zip(months,months[1:])):raise ValueError('cpi-history-continuity')
 return points

def cpi_core_history(sheet,published,Point,period_end):
 rows=sheet['rows'];cells=sheet['cells']
 expected={1:('A','Table 3.03'),2:('A','Consumers price index'),4:('A','Percentage change from same quarter of previous year'),6:('B','Series ref: CPIQ'),30:('B','SE9NS1450')}
 if any(rows.get(n,{}).get(col)!=value for n,(col,value) in expected.items()) or rows[30].get('A','').strip()!='All groups less food group, household energy subgroup, and vehicle fuels(2)':raise ValueError('core-cpi-definition')
 points=[]
 for col,label in rows[7].items():
  addr=col+'30'
  if addr not in cells:raise ValueError('core-cpi-cell')
  period=quarter(label)
  points.append(Point(period,period_end(period,'quarterly'),cell_number(cells[addr]),published[:10],published_at=published,
   metadata={'sheet':'3.03','cell':addr,'xlsxRaw':cells[addr]['value'],'displayFormat':cells[addr]['format'],'publicationPrecision':'second','publisherTimezone':'Pacific/Auckland','historyBasis':'release-edition; published annual changes'}))
 points.sort(key=lambda p:p.period)
 months=[int(p.period[:4])*12+int(p.period[5:7]) for p in points]
 if len(points)<5 or any(b-a!=3 for a,b in zip(months,months[1:])):raise ValueError('core-cpi-continuity')
 return points

def fetch(series,start,today,get,Point,Error,period_end):
 s=series[0];family=s.definition['family'];index_path,prefix,filename=INDEX[family]
 try:
  index=page_payload(get(BASE+index_path,False));candidates={}
  now=datetime.now(timezone.utc)
  for obj in objects(index):
   path=obj.get('PageLink','');taxonomy=obj.get('DateTaxonomyTerm');pub=taxonomy.get('PublicationDate') if isinstance(taxonomy,dict) else None
   if path.startswith('/information-releases/'+prefix) and path.endswith('-quarter/') and pub and datetime.fromisoformat(publication(pub))<=now:candidates[path]=publication(pub)
  if not candidates:raise ValueError('latest-release')
  latest=max(candidates.values());paths=[p for p,v in candidates.items() if v==latest]
  if len(paths)!=1:raise ValueError('ambiguous-release')
  path=paths[0];page=page_payload(get(BASE+path,False));published=publication(page['DateTaxonomyTerm']['PublicationDate'])
  if published!=latest or page['PageLink']!=path:raise ValueError('release-version')
  period_slug=path.rstrip('/').split('/')[-1][len(prefix):]
  expected_quarter=datetime.strptime(period_slug,'%B-%Y-quarter')
  expected_period=date(expected_quarter.year,expected_quarter.month-2,1).isoformat()
  if period_end(expected_period,'quarterly')>datetime.fromisoformat(published).astimezone(ZoneInfo('Pacific/Auckland')).date().isoformat():raise ValueError('incomplete-period')
  target=filename.format(period=period_slug)
  docs=[obj for obj in objects(page) if obj.get('FileName')==target and obj.get('DocumentLink')]
  links={o['DocumentLink'] for o in docs}
  if len(links)!=1:raise ValueError('release-file')
  url=urljoin(BASE,next(iter(links)))
  if urlsplit(url).hostname!='www.stats.govt.nz' or not urlsplit(url).path.startswith('/assets/Uploads/'):raise ValueError('file-host')
  next_date=None
  if family!='bop':
   next_date=datetime.strptime(index['FeaturedMedia']['NextUpdatedDate'],'%d %B %Y').date().isoformat()
   if next_date<=published[:10]:raise ValueError('next-release')
  if family=='cpi':
   text=get(url,'binary');raw=base64.b64decode(text['base64'],validate=True)
   if hashlib.sha256(raw).hexdigest()!=text['sha256']:raise ValueError('file-hash')
   rows=list(csv.DictReader(io.StringIO(raw.decode('cp1252'))))
   history_name='consumers-price-index-'+period_slug+'.xlsx'
   history_links={obj['DocumentLink'] for obj in objects(page) if obj.get('FileName')==history_name and obj.get('DocumentLink')}
   if len(history_links)!=1:raise ValueError('cpi-history-file')
   history_url=urljoin(BASE,next(iter(history_links)))
   if urlsplit(history_url).hostname!='www.stats.govt.nz' or not urlsplit(history_url).path.startswith('/assets/Uploads/'):raise ValueError('cpi-history-host')
   sheets=workbook(get(history_url,'binary'))
  else:sheets=workbook(get(url,'binary'))
  result={};proofs={}
  for spec in series:
   if family=='cpi' and spec.indicator=='core-cpi':
    points=cpi_core_history(sheets['3.03'],published,Point,period_end)
    period=max(points,key=lambda p:p.period).period
    # Bind the edition/period to the same native grouping in the publisher CSV.
    rows_for_series=[r for r in rows if r['Series_Reference']=='CPIQ.SE9NS1450']
    if len(rows_for_series)!=1 or rows_for_series[0]['Type']!='Non-standard series' or rows_for_series[0]['Period']!=period[:4]+'.'+str(int(period[5:7])+2).zfill(2):raise ValueError('core-cpi-edition')
   elif family=='cpi':
    rows_for_series=[r for r in rows if r['Series_Reference']==spec.external]
    if len(rows_for_series)!=1:raise ValueError('cpi-series')
    r=rows_for_series[0]
    if (r['Type'],r['Group'],r['Description'],r['Status Code'])!=('Annual percentage change','All groups','All groups','FINAL'):raise ValueError('cpi-basis')
    year,month=r['Period'].split('.');period=date(int(year),int(month)-2,1).isoformat()
    points=cpi_history(sheets['1'],published,Point,period_end)
    latest_point=max(points,key=lambda p:p.period)
    if latest_point.period!=period or latest_point.value!=Decimal(r['Data_Value']):raise ValueError('cpi-history-latest-mismatch')
    # FINAL is explicitly supplied by the CSV for this reference only.
    points=[replace(p,flag='FINAL') if p.period==period else p for p in points]
   else:points=sheet_points(spec,sheets[spec.definition['sheet']],published,Point,period_end)
   points=[p for p in points if p.period>=start];last=max(points,key=lambda p:p.period)
   if last.period!=expected_period:raise ValueError('release-period')
   result[spec]=points
   proofs[spec]={'method':'statsnz-latest-release-v1','publisherRelease':page['DateTaxonomyTerm']['PublicationDate'],'publishedAt':published,'publicationPrecision':'second','publisherTimezone':'Pacific/Auckland','nextReleaseDate':next_date,'latestPeriod':last.period,'latestPeriodEnd':last.end,'latestValue':str(last.value),'releasePhase':'FINAL' if family=='cpi' and spec.indicator=='cpi' else 'published; revisions retained','identity':spec.external,'sourceUrl':BASE+path,'indexUrl':BASE+index_path,'fileUrl':url,**({'historyFileUrl':history_url,'historyContract':spec.metadata['historyContract']} if family=='cpi' else {})}
  return result,proofs
 except (KeyError,TypeError,ValueError,ArithmeticError,ET.ParseError,zipfile.BadZipFile):
  raise Error('statsnz-definition-or-release-mismatch') from None
