"""Japan national CPI: corroborate the ministry release, e-Stat edition and native workbook."""
from __future__ import annotations
from calendar import month_abbr
from dataclasses import dataclass,field
from datetime import date
from html.parser import HTMLParser
import re
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from urllib.parse import urljoin,urlsplit,parse_qs
from stats_nz import workbook,cell_number
MINISTRY='https://www.stat.go.jp/english/data/cpi/1581-z.html'
NATIONAL='https://www.stat.go.jp/data/cpi/sokuhou/tsuki/index-z.html'
PORTAL='https://www.e-stat.go.jp'
SCHEDULE='https://www.stat.go.jp/english/data/cpi/1582.html'
ROWS=(
 ('cpi-index','01','I','1','All items','CPI all-items index','index, 2025=100, NSA'),
 ('cpi','03','I','1','All items','CPI annual inflation','percent y/y, all items, NSA'),
 ('core-cpi','03','J','2','All items, less fresh food','CPI excluding fresh food','percent y/y, excluding fresh food, NSA'),
 ('core-cpi-ex-fresh-food-energy','03','M','5','All items, less fresh food and energy','CPI excluding fresh food and energy','percent y/y, excluding fresh food and energy, NSA'),
 ('cpi-ex-food-ex-alcohol-and-energy','03','N','6','All items, less food (less alcoholic beverages) and energy','CPI excluding food except alcohol and energy','percent y/y, excluding food except alcohol and energy, NSA'),
)
def specs(Spec,countries):
 if 'JP' not in countries:return []
 return [Spec('JP','statistics-bureau-japan',indicator,'00200573:2025:m01-1:'+classification+':01:'+code,name,unit,'monthly','sbj:cpi-japan',
  definition={'classification':classification,'column':column,'columnCode':code,'label':label},
  metadata={'geography':'JP','nativeUnit':unit,'indexBaseYear':2025,'basket':label,'referenceBasis':'period','historyYears':10,
            'externalIdBasis':'survey, base year, native table, change classification, area and column code; not an API vector ID',
            'officialReleaseContract':'sbj-estat-monthly-file-v1'})
  for indicator,classification,column,code,label,name,unit in ROWS]

def normal(text):return ' '.join(unicodedata.normalize('NFKC',text).split())
@dataclass
class Node:
 tag:str
 attrs:dict=field(default_factory=dict)
 children:list=field(default_factory=list)
 def text(self):return normal(' '.join(x.text() if isinstance(x,Node) else x for x in self.children))
 def walk(self):
  yield self
  for child in self.children:
   if isinstance(child,Node):yield from child.walk()
class Document(HTMLParser):
 def __init__(self,text):
  super().__init__();self.root=Node('document');self.stack=[self.root];self.feed(text)
 def handle_starttag(self,tag,attrs):
  node=Node(tag,dict(attrs));self.stack[-1].children.append(node)
  if tag not in ('area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'):self.stack.append(node)
 def handle_endtag(self,tag):
  for i in range(len(self.stack)-1,0,-1):
   if self.stack[i].tag==tag:del self.stack[i:];break
 def handle_data(self,text):self.stack[-1].children.append(text)

def checked_link(base,href,host):
 url=urljoin(base,href);parts=urlsplit(url)
 if parts.scheme!='https' or parts.hostname!=host:raise ValueError('source-host')
 return url

def release_schedule(text):
 tables=[]
 for node in Document(text).root.walk():
  if node.tag!='table':continue
  rows=[n for n in node.walk() if n.tag=='tr']
  if not rows:continue
  first=[n.text() for n in rows[0].children if isinstance(n,Node) and n.tag in ('th','td')]
  if first and first[0]=='Japan' and len(first)>1 and 'Tokyo' in first[1]:tables.append(rows)
 if len(tables)!=1:raise ValueError('schedule-geography')
 out={};survey_year=None;release_year=None;previous=None
 for row in tables[0][2:]:
  cells=[n.text() for n in row.children if isinstance(n,Node) and n.tag in ('td','th')]
  if len(cells)<4:raise ValueError('schedule-columns')
  survey=re.fullmatch(r'([A-Za-z]+)(?:, (\d{4}))?',cells[0]);release=re.fullmatch(r'([A-Za-z]+) (\d{1,2})(?:, (\d{4}))?',cells[1])
  if not survey or not release:raise ValueError('schedule-date')
  if survey[2]:survey_year=int(survey[2])
  if release[3]:release_year=int(release[3])
  if survey_year is None or release_year is None:raise ValueError('schedule-year')
  import calendar
  sm=list(calendar.month_name).index(survey[1]);rm=list(calendar.month_name).index(release[1])
  period=date(survey_year,sm,1).isoformat();published=date(release_year,rm,int(release[2])).isoformat()
  if previous and period<=previous or published<period:raise ValueError('schedule-order')
  previous=period;out[period]=published
 return out

def fetch(series,start,today,get,Point,Error,period_end):
 try:
  national=Document(get(NATIONAL,False)).root
  pattern=r'2025年基準消費者物価指数全国(\d{4})年\([^)]*\)(\d{1,2})月分\((\d{4})年(\d{1,2})月(\d{1,2})日公表\)'
  dates=[]
  for node in national.walk():
   if node.tag in ('h1','h2','h3','h4'):
    m=re.fullmatch(pattern,re.sub(r'\s+','',node.text()))
    if m:dates.append(tuple(int(x) for x in m.groups()))
  if len(dates)!=1:raise ValueError('national-release')
  year,month,py,pm,pd=dates[0];period=date(year,month,1).isoformat();published=date(py,pm,pd).isoformat()
  if published>today.isoformat() or period_end(period,'monthly')>published:raise ValueError('national-publication')
  schedule=release_schedule(get(SCHEDULE,False))
  future=[(p,d) for p,d in schedule.items() if p>period]
  if period not in schedule or not future:raise ValueError('official-schedule-gap')
  next_release=min(future)[1]
  english=Document(get(MINISTRY,False)).root;portal_links=set()
  for node in english.walk():
   if node.tag!='a' or not node.attrs.get('href'):continue
   url=urljoin(MINISTRY,node.attrs['href']);p=urlsplit(url);q=parse_qs(p.query)
   if p.hostname=='www.e-stat.go.jp' and q.get('toukei')==['00200573'] and q.get('cycle')==['1']:
    if q.get('tstat')!=['000001243876']:raise ValueError('cpi-base-changed')
    portal_links.add(checked_link(MINISTRY,node.attrs['href'],'www.e-stat.go.jp'))
  if len(portal_links)!=1:raise ValueError('portal-reference')
  portal_url=next(iter(portal_links));root=Document(get(portal_url,False)).root;period_links=set()
  for node in root.walk():
   if node.tag!='a' or not node.attrs.get('href'):continue
   url=urljoin(portal_url,node.attrs['href']);p=urlsplit(url);q=parse_qs(p.query)
   if q.get('month') and q.get('year',[''])[0].startswith(str(year)) and normal(node.text()).strip('.').lower()==month_abbr[month].lower():period_links.add(checked_link(portal_url,node.attrs['href'],'www.e-stat.go.jp'))
  if len(period_links)!=1:raise ValueError('portal-period-missing')
  period_url=next(iter(period_links));listing=Document(get(period_url,False)).root;matches=[]
  for node in listing.walk():
   if node.tag!='article' or 'stat-dataset_list-item' not in node.attrs.get('class','').split():continue
   text=node.text()
   if re.search(r'\bTable number\s+1-1\b',text) and 'Subgroup Index for Japan' in text and re.search(r'\bMonthly\b',text):matches.append(node)
  if len(matches)!=1:raise ValueError('national-monthly-table')
  block=matches[0];text=block.text()
  if not re.search(r'Survey date\s+'+str(year)+re.escape(month_abbr[month])+r'\.',text):raise ValueError('survey-period')
  updates=re.findall(r'Update date\s+(\d{4}-\d{2}-\d{2})',text)
  if len(updates)!=1:raise ValueError('edition-date')
  edition=updates[0];date.fromisoformat(edition)
  if edition<published or edition>today.isoformat():raise ValueError('stale-or-future-edition')
  files=[]
  for node in block.walk():
   if node.tag=='a' and node.attrs.get('data-file_type','').lower()=='excel_report':
    url=checked_link(period_url,node.attrs['href'],'www.e-stat.go.jp');q=parse_qs(urlsplit(url).query)
    if urlsplit(url).path!='/en/stat-search/file-download' or q.get('fileKind')!=['4'] or len(q.get('statInfId',[]))!=1:raise ValueError('file-identity')
    files.append((url,q['statInfId'][0],node.attrs.get('data-file_id'),node.attrs.get('data-release_count')))
  if len(files)!=1:raise ValueError('file-selection')
  file_url,stat_id,file_id,release_count=files[0]
  if not (file_id or '').isdigit() or not (release_count or '').isdigit():raise ValueError('edition-identity')
  sheets=workbook(get(file_url,'binary'));result={};proofs={}
  for spec in series:
   d=spec.definition;sheet=sheets['am01-1' if d['classification']=='01' else 'am01-1 (3)'];rows=sheet['rows'];cells=sheet['cells'];col=d['column']
   expected='Monthly, Index' if d['classification']=='01' else 'Monthly, % Change over the year'
   if rows[8].get('H')!=expected or normal(rows[6].get('I',''))!='Table 1-1 Subgroup Index for Japan' or normal(rows[12].get(col,''))!=d['label'] or rows[1].get(col)!=d['columnCode']:raise ValueError('native-definition')
   if d['classification']=='01' and normal(rows[8].get('AI',''))!='2025=100':raise ValueError('index-base')
   points=[]
   for n,row in sorted(rows.items()):
    ref=row.get('B','').strip()
    if not re.fullmatch(r'\d{6}',ref):continue
    if row.get('A')!='m01-1' or row.get('C','').strip()!=d['classification'] or row.get('D')!='01':raise ValueError('row-definition')
    p=date(int(ref[:4]),int(ref[4:]),1).isoformat()
    if p<start:continue
    if p>period:raise ValueError('future-reference')
    cell=cells.get(col+str(n))
    if not cell or cell['value'].strip() in ('','*','-','..'):continue
    value=cell_number(cell)
    points.append(Point(p,period_end(p,'monthly'),value,edition,metadata={'publicationDate':published,'editionDate':edition,'publicationPrecision':'date','publisherTimezone':'Asia/Tokyo',
      'statInfId':stat_id,'fileId':file_id,'releaseCount':release_count,'sheet': 'am01-1' if d['classification']=='01' else 'am01-1 (3)',
      'cell':col+str(n),'xlsxRaw':cell['value'],'displayFormat':cell['format']}))
   latest=max(points,key=lambda p:p.period)
   if latest.period!=period:raise ValueError('latest-reference-missing')
   result[spec]=points
   proofs[spec]={'method':'sbj-estat-monthly-file-v1','publisherRelease':edition,'publicationDate':published,'editionDate':edition,'publicationPrecision':'date','publisherTimezone':'Asia/Tokyo',
    'nextReleaseDate':next_release,'scheduleUrl':SCHEDULE,'latestPeriod':latest.period,'latestPeriodEnd':latest.end,'latestValue':str(latest.value),'releasePhase':'published' if release_count=='1' else 'revised',
    'identity':spec.external,'sourceUrl':NATIONAL,'indexUrl':portal_url,'periodUrl':period_url,'fileUrl':file_url,'statInfId':stat_id,'fileId':file_id,'releaseCount':release_count}
  return result,proofs
 except (KeyError,TypeError,ValueError,ArithmeticError,RecursionError,zipfile.BadZipFile,ET.ParseError):raise Error('sbj-definition-or-release-mismatch') from None
