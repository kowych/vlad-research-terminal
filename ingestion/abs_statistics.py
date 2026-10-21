"""ABS current-release workbooks: native IDs, units, periods and publication evidence."""
from __future__ import annotations
from datetime import date,datetime,timedelta,timezone
from zoneinfo import ZoneInfo
from urllib.parse import urljoin,urlsplit
from calendar import month_name,month_abbr
import re
import io
import base64
import xml.etree.ElementTree as ET
import zipfile
from japan_cpi import Document,normal
from stats_nz import workbook,cell_number
BASE='https://www.abs.gov.au'
FAMILIES={
 'cpi':('economy/price-indexes-and-inflation/consumer-price-index-australia','Consumer Price Index, Australia','6401.0 Consumer Price Index, Australia','monthly'),
 'labour':('labour/employment-and-unemployment/labour-force-australia','Labour Force, Australia','6202.0 Labour Force, Australia','monthly'),
 'gdp':('economy/national-accounts/australian-national-accounts-national-income-expenditure-and-product','Australian National Accounts: National Income, Expenditure and Product','5206.0 Australian National Accounts: National Income, Expenditure and Product','quarterly'),
 'external':('economy/international-trade/balance-payments-and-international-investment-position-australia','Balance of Payments and International Investment Position, Australia','5302.0 Balance of Payments and International Investment Position, Australia','quarterly'),
}
# Exact IDs/headers observed in the publisher's release files. Liability sign is retained.
ROWS=(
 ('cpi','640101.xlsx','A130393721F','cpi','CPI annual inflation','percent y/y, NSA','Percentage Change from Corresponding Month of Previous Year ; All groups CPI ; Australia ;','Percent','Original','PERCENT'),
 ('cpi','640106.xlsx','A130400382R','trimmed-mean-inflation-yoy','Trimmed mean annual inflation','percent y/y, trimmed mean, SA','Percentage Change from Corresponding Month of Previous Year ; Trimmed Mean ; Australia ;','Percent','Seasonally Adjusted','PERCENT'),
 ('labour','62020001.xlsx','A84423050A','unemployment-rate','Unemployment rate','percent, SA','Unemployment rate ; Persons ;','Percent','Seasonally Adjusted','PERCENT'),
 ('labour','62020001.xlsx','A84423043C','employment-level','Employment level','thousand persons, SA','Employed total ; Persons ;','000','Seasonally Adjusted','STOCK'),
 ('gdp','5206001_Key_Aggregates.xlsx','A2304370T','real-gdp-growth','Real GDP quarterly growth','percent q/q, SA','Gross domestic product: Chain volume measures - Percentage changes ;','Percent','Seasonally Adjusted','DERIVED'),
 ('gdp','5206001_Key_Aggregates.xlsx','A2304402X','real-gdp-level','Real GDP level','million AUD, chain volume reference 2023-24, SA, quarterly flow','Gross domestic product: Chain volume measures ;','$ Millions','Seasonally Adjusted','DERIVED'),
 ('gdp','5206001_Key_Aggregates.xlsx','A2304418T','nominal-gdp-level','Nominal GDP level','million AUD, current prices, SA, quarterly flow','Gross domestic product: Current prices ;','$ Millions','Seasonally Adjusted','DERIVED'),
 ('external','530201.xlsx','A3533808F','current-account-balance','Current account balance','million AUD, NSA, quarterly flow','Current account ;','$ Millions','Original','FLOW'),
 ('external','530204.xlsx','A3535187L','current-account-balance','Current account balance · seasonally adjusted','million AUD, SA, quarterly flow','Current account ;','$ Millions','Seasonally Adjusted','FLOW'),
 ('external','530202.xlsx','A3484240C','net-international-liability-position','Net international liability position','million AUD, liabilities minus assets, NSA, quarter end','Position at end of period ; NET INTERNATIONAL INVESTMENT POSITION ;','$ Millions','Original','STOCK_CLOSE'),
)
def specs(Spec,countries):
 if 'AU' not in countries:return []
 return [Spec('AU','abs',indicator,external,name,unit,FAMILIES[family][3],'abs:'+family,
   definition={'family':family,'file':file,'header':header,'nativeUnit':native,'seasonalAdjustment':adjustment,'nativeDataType':kind},
   metadata={'geography':'AU','nativeUnit':native,'seasonalAdjustment':adjustment,'referenceBasis':'period','historyYears':10,
    'officialReleaseContract':'abs-current-workbook-v1',**({'signConvention':'liabilities minus assets; positive means net liability','positionBasis':'quarter end'} if indicator=='net-international-liability-position' else {}),
    **({'volumeReferenceYear':'2023-24'} if indicator=='real-gdp-level' else {})})
   for family,file,external,indicator,name,unit,header,native,adjustment,kind in ROWS]

def one(items,reason):
 if len(items)!=1:raise ValueError(reason)
 return items[0]
def serial_day(raw):
 if not re.fullmatch(r'[0-9]{5}',raw):raise ValueError('excel-date')
 return date(1899,12,30)+timedelta(days=int(raw))
def fetch(series,start,today,get,Point,Error,period_end):
 try:
  family=series[0].definition['family'];path,title,collection,frequency=FAMILIES[family]
  if any(s.definition['family']!=family for s in series):raise ValueError('dataset-scope')
  source=BASE+'/statistics/'+path+'/latest-release';root=Document(get(source,False)).root;nodes=list(root.walk())
  if one([n.text() for n in nodes if n.tag=='h1'],'release-title')!=title:raise ValueError('release-title')
  if family=='gdp' and 'The reference year for chain volume measures is 2023-24.' not in root.text():raise ValueError('volume-reference-year')
  ref=one([n.text() for n in nodes if 'field--name-field-abs-reference-period' in n.attrs.get('class','').split()],'reference')
  match=re.fullmatch(r'Reference period ([A-Za-z]+) (\d{4})',ref)
  if not match:raise ValueError('reference-format')
  month=list(month_name).index(match[1]);year=int(match[2]);end_month=date(year,month,1)
  if frequency=='quarterly' and month not in (3,6,9,12):raise ValueError('quarter-end')
  period=date(year,month-2 if frequency=='quarterly' else month,1).isoformat()
  stamp=one([n.attrs['datetime'] for n in nodes if n.tag=='time' and 'datetime' in n.attrs],'publication')
  instant=datetime.fromisoformat(stamp.replace('Z','+00:00'))
  if instant.tzinfo is None or instant.utcoffset()!=timedelta(0):raise ValueError('publication-timezone')
  local=instant.astimezone(ZoneInfo('Australia/Sydney'));published=local.date().isoformat()
  label=one([n.text() for n in nodes if 'field--name-field-abs-release-date' in n.attrs.get('class','').split()],'publication-label')
  m=re.fullmatch(r'Release date and time (\d{1,2}/\d{1,2}/\d{4}) (\d{1,2}:\d{2}[ap]m) (AEST|AEDT)',label)
  if not m or datetime.strptime(m[1]+' '+m[2],'%d/%m/%Y %I:%M%p')!=local.replace(tzinfo=None) or m[3]!=local.tzname():raise ValueError('publication-clock')
  if published>today.isoformat() or period_end(period,frequency)>published:raise ValueError('future-or-incomplete-release')
  next_nodes=[n for n in nodes if n.tag=='li' and 'future-release' in n.attrs.get('class','').split()]
  future=[]
  for n in next_nodes:
   m=re.match(r'Next Release (\d{1,2}/\d{1,2}/\d{4}) ',n.text())
   if not m:raise ValueError('next-release')
   future.append(datetime.strptime(m[1],'%d/%m/%Y').date().isoformat())
  if not future or min(future)<=published:raise ValueError('next-release')
  files={};result={};proofs={}
  prefix='/statistics/'+path+'/'+month_abbr[month].lower()+'-'+str(year)+'/'
  for s in series:
   d=s.definition;filename=d['file']
   if filename not in files:
    urls=set(urljoin(source,n.attrs['href']) for n in nodes if n.tag=='a' and n.attrs.get('href','').endswith('/'+filename))
    file_url=one(list(urls),'file-selection');parts=urlsplit(file_url)
    if parts.scheme!='https' or parts.hostname!='www.abs.gov.au' or parts.path!=prefix+filename or parts.query or parts.fragment:raise ValueError('file-edition')
    payload=get(file_url,'binary');sheets=workbook(payload)
    with zipfile.ZipFile(io.BytesIO(base64.b64decode(payload['base64'],validate=True))) as archive:
     props=ET.fromstring(archive.read('xl/workbook.xml')).find('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}workbookPr')
     if props is not None and props.get('date1904','0') not in ('0','false'):raise ValueError('date-system')
    files[filename]=(file_url,sheets)
   file_url,sheets=files[filename];rows=sheets['Data1']['rows'];cells=sheets['Data1']['cells']
   if normal(sheets['Index']['rows'][5]['B'])!=collection:raise ValueError('collection')
   col=one([c for c,value in rows[10].items() if value==s.external],'series-identity')
   expected={1:d['header'],2:d['nativeUnit'],3:d['seasonalAdjustment'],4:d['nativeDataType'],5:'Month' if frequency=='monthly' else 'Quarter'}
   if any(normal(rows[n].get(col,''))!=value for n,value in expected.items()):raise ValueError('native-definition')
   if serial_day(rows[8][col])!=end_month:raise ValueError('series-end')
   all_points=[]
   for n,row in sorted(rows.items()):
    if n<=10 or col not in row or row[col].strip() in ('','-','..','na'):continue
    native=serial_day(row['A'])
    if native.day!=1 or frequency=='quarterly' and native.month not in (3,6,9,12):raise ValueError('native-period')
    p=date(native.year,native.month-2 if frequency=='quarterly' else native.month,1).isoformat()
    if p>period:raise ValueError('future-reference')
    cell=cells[col+str(n)];value=cell_number(cell)
    all_points.append(Point(p,period_end(p,frequency),value,published,published_at=stamp,metadata={
     'publicationDate':published,'publishedAt':stamp,'publicationPrecision':'minute','publisherTimezone':'Australia/Sydney',
     'publicationBasis':'current edition; original historical release times are not asserted','fileUrl':file_url,'seriesId':s.external,
     'nativePeriod':native.isoformat(),'sheet':'Data1','cell':col+str(n),'xlsxRaw':cell['value'],'displayFormat':cell['format']}))
   if len(all_points)!=int(rows[9][col]) or not all_points or all_points[0].period!=(lambda x:date(x.year,x.month-2 if frequency=='quarterly' else x.month,1).isoformat())(serial_day(rows[7][col])):raise ValueError('incomplete-series')
   points=[p for p in all_points if p.period>=start];latest=points[-1]
   if latest.period!=period:raise ValueError('latest-reference-missing')
   result[s]=points;proofs[s]={'method':'abs-current-workbook-v1','publisherRelease':label.removeprefix('Release date and time '),'publicationDate':published,'publishedAt':stamp,'publicationPrecision':'minute','publisherTimezone':'Australia/Sydney',
     'nextReleaseDate':min(future),'latestPeriod':latest.period,'latestPeriodEnd':latest.end,'latestValue':str(latest.value),'identity':s.external,'sourceUrl':source,'fileUrl':file_url,
     'releasePhase':'current edition','nativeUnit':d['nativeUnit'],'seasonalAdjustment':d['seasonalAdjustment'],'nativeDataType':d['nativeDataType']}
  return result,proofs
 except (KeyError,TypeError,ValueError,ArithmeticError,RecursionError,zipfile.BadZipFile,ET.ParseError):raise Error('abs-definition-or-release-mismatch') from None
