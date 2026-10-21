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
        'sourceUrl':URL,'referenceBasis':'daily-reference','nativeUnit':'%pa',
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
