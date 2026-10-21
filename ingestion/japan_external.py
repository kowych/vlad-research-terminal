"""Official Japan external inputs; shared storage and honest local knowledge clocks."""
from __future__ import annotations
import base64,csv,hashlib,io,re,zipfile
from datetime import date
from decimal import Decimal
from urllib.parse import urljoin,urlsplit
from japan_cpi import Document
INDEX='https://www.esri.cao.go.jp/en/sna/sokuhou/sokuhou_top.html'
FILES={
 'current-account':('https://www.stat-search.boj.or.jp/info/bp_m_en.zip','bp_m_en.csv','BPBP6JYNCB','Balance of Payments (Data Based on the BPM6)','Current account/Net balance','100 million Yen','monthly'),
 'niip':('https://www.stat-search.boj.or.jp/info/qiip_q_en.zip','qiip_q_en.csv','BPBP6PN9','International Investment Position (Quarterly Data) & Gross External Debt Position of Japan (Data Based on the BPM6)','International Investment Position of Japan(Net Assets)/Net International Investment Position','Billion Yen','quarterly'),
}
def specs(Spec,countries):
 if 'JP' not in countries:return []
 out=[Spec('JP','cabinet-office-japan','nominal-gdp-level','SNA:nominal-original:GDP','Nominal GDP · original series','billion JPY, NSA, quarterly flow','quarterly','esri:nominal-gdp',
   metadata={'geography':'JP','historyYears':10,'referenceBasis':'quarterly nominal flow','nativeUnit':'Billion Yen','externalIdBasis':'publisher table/column identity; not an API vector'})]
 for family,d in FILES.items():
  out.append(Spec('JP','boj','current-account-balance' if family=='current-account' else 'net-international-investment-position',d[2],d[4],
   '100 million JPY, NSA, monthly flow' if family=='current-account' else 'billion JPY, NSA, quarter-end stock',d[-1],'boj:external:'+family,
   definition={'family':family},metadata={'geography':'JP','historyYears':10,'referenceBasis':'monthly flow' if family=='current-account' else 'quarter-end stock','nativeUnit':d[5],'seasonalAdjustment':'NSA','externalIdBasis':'BoJ flat-file native code'}))
 return out

def binary(payload):
 raw=base64.b64decode(payload['base64'],validate=True)
 if hashlib.sha256(raw).hexdigest()!=payload['sha256']:raise ValueError('file-hash')
 return raw

def archive_points(spec,payload,start,today,Point,period_end):
 d=FILES[spec.definition['family']];raw=binary(payload)
 with zipfile.ZipFile(io.BytesIO(raw)) as z:
  files=z.infolist()
  if len(files)!=1 or files[0].filename!=d[1] or files[0].file_size>8*1024*1024:raise ValueError('archive-contract')
  rows=list(csv.reader(io.StringIO(z.read(files[0]).decode('utf-8-sig'))))
 if not rows or rows[0][:4]!=['']*4:raise ValueError('archive-header')
 matches=[r for r in rows[1:] if r and r[0]==spec.external]
 if len(matches)!=1 or matches[0][:4]!=list(d[2:6]) or len(matches[0])!=len(rows[0]):raise ValueError('native-series-definition')
 dates=rows[0][4:]
 if len(dates)!=len(set(dates)) or dates!=sorted(dates) or any(not re.fullmatch(r'\d{6}',p) for p in dates):raise ValueError('native-dates')
 out=[]
 for native,value in zip(dates,matches[0][4:]):
  year,n=int(native[:4]),int(native[4:]);month=n if d[-1]=='monthly' else 3*n-2
  if not 1<=n<=(12 if d[-1]=='monthly' else 4):raise ValueError('native-frequency')
  period=date(year,month,1).isoformat();end=period_end(period,d[-1])
  if end>today.isoformat() or period<start:continue
  if not value.strip():
   # Trailing unpublished references are not observations. Internal holes remain
   # visible to the history/calculation checks; no interpolation is performed.
   continue
  if not re.fullmatch(r'-?\d+(?:\.\d+)?',value):raise ValueError('native-number')
  out.append(Point(period,end,Decimal(value),metadata={'nativePeriod':native,'nativeValue':value,'fileUrl':d[0],'publicationBasis':'public flat-file acquisition; publisher release instant unknown'}))
 if not out:raise ValueError('no-native-observations')
 return out

def gdp_points(raw,start,Point,period_end,expected):
 rows=list(csv.reader(io.StringIO(raw.decode('cp932'))))
 if len(rows)<9 or rows[1][0]!='Nominal, Original Series' or '(Billion Yen)' not in rows[1] or rows[5][1]!='GDP(Expenditure Approach)':raise ValueError('nominal-original-definition')
 out=[];year=None
 for row in rows[7:]:
  if not row:continue
  label=re.sub(r'\s+','',row[0]);m=re.fullmatch(r'(?:(\d{4})/)?(1-3|4-6|7-9|10-12)\.',label)
  if not m:continue
  if m[1]:year=int(m[1])
  if year is None:raise ValueError('missing-year')
  period=date(year,int(m[2].split('-')[0]),1).isoformat();value=row[1].strip()
  if not re.fullmatch(r'-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?',value):raise ValueError('gdp-number')
  if period>=start:out.append(Point(period,period_end(period,'quarterly'),Decimal(value.replace(',','')),metadata={'column':'GDP(Expenditure Approach)','nativeValue':value,'publicationBasis':'latest linked preliminary edition; publisher release instant unverified'}))
 if not out or out[-1].period!=expected or len({p.period for p in out})!=len(out):raise ValueError('gdp-release-period')
 return out

def fetch(series,start,today,get,Point,Error,period_end):
 try:
  if len(series)!=1:raise ValueError('dataset-scope')
  s=series[0]
  if s.source=='boj':return {s:archive_points(s,get(FILES[s.definition['family']][0],'binary'),start,today,Point,period_end)}
  root=Document(get(INDEX,False)).root;links=set()
  for n in root.walk():
   if n.tag=='a' and n.text()=='Time series table':links.add(urljoin(INDEX,n.attrs.get('href','')))
  if len(links)!=1:raise ValueError('latest-table')
  release=next(iter(links));parts=urlsplit(release)
  m=re.fullmatch(r'/en/sna/data/sokuhou/files/(\d{4})/qe(\d{2})([1-4])(_2)?/gdemenuea.html',parts.path)
  if parts.scheme!='https' or parts.hostname!='www.esri.cao.go.jp' or parts.query or not m or int(m[1])%100!=int(m[2]):raise ValueError('release-identity')
  year,q=int(m[1]),int(m[3]);period=date(year,q*3-2,1).isoformat()
  if period_end(period,'quarterly')>today.isoformat():raise ValueError('incomplete-reference')
  page=Document(get(release,False)).root
  links={urljoin(release,n.attrs.get('href','')) for n in page.walk() if n.tag=='a' and n.text().startswith('Nominal, Original Series (csv:') and urlsplit(n.attrs.get('href','')).path.rsplit('/',1)[-1].startswith('gaku-mg')}
  if len(links)!=1:raise ValueError('gdp-file')
  url=next(iter(links));suffix=f'/jp/sna/data/data_list/sokuhou/files/{year}/qe{year%100:02d}{q}'+('_2' if m[4] else '')+f'/tables/gaku-mg{year%100:02d}{q}'+('2' if m[4] else '1')+'.csv'
  if urlsplit(url).scheme!='https' or urlsplit(url).hostname!='www.esri.cao.go.jp' or urlsplit(url).path!=suffix or urlsplit(url).query:raise ValueError('gdp-file-edition')
  points=gdp_points(binary(get(url,'binary')),start,Point,period_end,period)
  return {s:[Point(p.period,p.end,p.value,metadata={**p.metadata,'sourceUrl':release,'fileUrl':url,'releasePhase':'2nd preliminary' if m[4] else '1st preliminary'}) for p in points]}
 except (ValueError,KeyError,IndexError,TypeError,ArithmeticError,zipfile.BadZipFile,UnicodeError):raise Error('japan-external-definition-mismatch') from None
