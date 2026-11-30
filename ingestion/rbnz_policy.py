"""Native RBNZ B2 daily OCR. Preserve actual row dates and edition, never forward-fill."""
import re
from datetime import date,timedelta
from decimal import Decimal
from stats_nz import workbook
SOURCE='reserve-bank-new-zealand-data'
URL='https://www.rbnz.govt.nz/-/media/project/sites/rbnz/files/statistics/series/b/b2/hb2-daily-close.xlsx'
DOC='https://www.rbnz.govt.nz/statistics/series/exchange-and-interest-rates/wholesale-interest-rates'
CODE='INM.DP1.N'
CONTRACT='rbnz-daily-ocr-v1'
def specs(Spec,countries):
    if 'NZ' not in countries:return []
    return [Spec('NZ',SOURCE,'policy-benchmark-rate',CODE,'Official Cash Rate · daily',
        'percent per annum','daily','rbnz:b2-daily-ocr',metadata={'definitionContract':CONTRACT,
        'sourceUrl':DOC,'historyUrl':URL,'updateFormat':'official-b2-html','referenceBasis':'daily-reference','nativeUnit':'%pa',
        'historyBasis':'current-vintage; original publication times unavailable'})]
def day(value):
    if not re.fullmatch(r'[0-9]{5}',value):raise ValueError('excel-date')
    return (date(1899,12,30)+timedelta(days=int(value))).isoformat()
def parse(payload,start,today,Point):
    x=workbook(payload);description=x['Table Description']['rows'];definitions=x['Series Definitions']['rows']
    if description[1]!={'A':'Published By','B':'Reserve Bank of New Zealand'} or description[2].get('B')!='Daily wholesale interest rates (% pa) - B2' or description[4].get('A')!='Published Date':raise ValueError('publisher-table')
    vintage=day(description[4]['B'])
    if vintage>today.isoformat():raise ValueError('future-edition')
    if {k:definitions[2].get(k) for k in ('A','B','C','D')}!={'A':'Cash rate','B':'Official Cash Rate (OCR)','C':CODE,'D':'%pa'}:raise ValueError('definition')
    rows=x['Data']['rows'];cells=x['Data']['cells']
    if rows[1].get('B')!='Cash rate' or rows[2].get('B')!='Official Cash Rate (OCR)' or rows[4].get('A')!='Unit' or rows[4].get('B')!='%pa' or rows[5].get('A')!='Series Id' or rows[5].get('B')!=CODE:raise ValueError('column-contract')
    out=[];previous=None
    for n,row in sorted(rows.items()):
        if n<6:continue
        stamp=day(row['A'])
        if previous and stamp<=previous or stamp>today.isoformat() or stamp>vintage or not cells['A'+str(n)]['numeric']:raise ValueError('observation-date')
        previous=stamp;cell=cells.get('B'+str(n))
        if cell is None:continue
        value=Decimal(cell['value'])
        if not cell['numeric'] or not value.is_finite() or not -20<=value<=100:raise ValueError('ocr-value')
        if stamp>=start:out.append(Point(stamp,stamp,value,vintage,metadata={
            'method':CONTRACT,'nativeSeries':CODE,'nativeUnit':'%pa','unitConversion':'identity',
            'sourceUrl':URL,'fileSha256':payload['sha256'],'sheet':'Data','cell':'B'+str(n),
            'nativeValue':cell['value'],'publicationDate':vintage,'publicationPrecision':'date',
            'historicalPublicationTime':'unavailable','historyBasis':'current-vintage'}))
    if not out or out[-1].period!=previous:raise ValueError('latest-ocr-missing')
    return out

# Same official B2/OCR series and units, independently published as an HTML table.
# This parser never fills missing dates or substitutes another cash-rate column.
def parse_html(text,start,today,Point):
    import calendar
    import hashlib
    from urllib.parse import urljoin,urlsplit
    from japan_cpi import Document,Node
    def visible(node):
        if isinstance(node,str):return node
        if node.tag in ('script','style'):return ''
        return ' '.join(visible(child) for child in node.children)
    def normal(value):return ' '.join(value.split())
    def html_day(value):
        m=re.fullmatch(r'(\d{1,2}) ([A-Za-z]+) (\d{4})',value)
        months={name.lower():i for names in (calendar.month_name,calendar.month_abbr) for i,name in enumerate(names) if name}
        if not m or m[2].lower() not in months:raise ValueError('b2-date')
        return date(int(m[3]),months[m[2].lower()],int(m[1])).isoformat()
    if not isinstance(text,str) or len(text.encode())>4*1024*1024:raise ValueError('b2-html-limit')
    doc=Document(text).root;nodes=list(doc.walk())
    if [normal(visible(n)) for n in nodes if n.tag=='h1']!=['Wholesale interest rates (B2)']:raise ValueError('b2-page-identity')
    links=[urlsplit(urljoin(DOC,n.attrs.get('href',''))) for n in nodes if n.tag=='a']
    if not any(p.scheme=='https' and p.hostname in ('www.rbnz.govt.nz','rbnz.govt.nz') and p.path==urlsplit(URL).path for p in links):raise ValueError('b2-series-file-link')
    published=re.search(r'\bReleased:\s*(\d{1,2} [A-Za-z]+ \d{4})\s+Next release:',normal(visible(doc)))
    if not published:raise ValueError('b2-release-date')
    vintage=html_day(published[1])
    if vintage>today.isoformat():raise ValueError('future-edition')
    candidates=[]
    for table in (n for n in nodes if n.tag=='table'):
        grid={};rows=[n for n in table.walk() if n.tag=='tr']
        if len(rows)>3000:raise ValueError('b2-table-limit')
        for row_index,row in enumerate(rows):
            col=0
            for cell in (c for c in row.children if isinstance(c,Node) and c.tag in ('td','th')):
                while (row_index,col) in grid:col+=1
                width,height=int(cell.attrs.get('colspan','1')),int(cell.attrs.get('rowspan','1'))
                if not 1<=width<=80 or not 1<=height<=10 or col+width>80:raise ValueError('b2-column-span')
                for y in range(row_index,row_index+height):
                    for x in range(col,col+width):
                        if (y,x) in grid:raise ValueError('b2-overlapping-header')
                        grid[y,x]=normal(visible(cell))
                col+=width
        headers=[(row,col) for (row,col),value in grid.items() if value=='Official Cash Rate (OCR)']
        if not headers:continue
        if len(headers)!=1:raise ValueError('b2-ambiguous-ocr')
        header,col=headers[0]
        if col==0 or not any(re.fullmatch(r'Cash rate \(%\s*pa\)',grid.get((r,col),'')) for r in range(header)) or not any(grid.get((r,0))=='Date' for r in range(header+1)):raise ValueError('b2-ocr-unit-column')
        points=[];seen=set()
        for row in range(header+1,len(rows)):
            if not any(value for (r,_),value in grid.items() if r==row):continue
            stamp=html_day(grid.get((row,0),''))
            if stamp in seen or stamp>today.isoformat() or stamp>vintage:raise ValueError('b2-observation-date')
            seen.add(stamp);native=grid.get((row,col),'');value=Decimal(native)
            if not value.is_finite() or not -20<=value<=100:raise ValueError('b2-ocr-value')
            if stamp>=start:points.append(Point(stamp,stamp,value,vintage,metadata={
                'method':CONTRACT,'nativeSeries':CODE,'nativeUnit':'%pa','unitConversion':'identity',
                'sourceUrl':DOC,'sourceFormat':'official-b2-html','pageSha256':hashlib.sha256(text.encode()).hexdigest(),
                'column':'Official Cash Rate (OCR)','nativeValue':native,'publicationDate':vintage,
                'publicationPrecision':'date','historicalPublicationTime':'unavailable','historyBasis':'current-vintage'}))
        if not points:raise ValueError('b2-ocr-missing')
        candidates.append(sorted(points,key=lambda point:point.period))
    if len(candidates)!=1:raise ValueError('b2-ocr-table')
    return candidates[0]
