"""Native public Eurex overnight discount factors. No IBOR/proxy substitution."""
import csv
import hashlib
import io
import re
from datetime import date, datetime, timedelta
from decimal import Decimal
from html.parser import HTMLParser
from urllib.parse import urljoin
from boe_ois import binary

DOC='https://www.eurex.com/ec-en/clear/eurex-otc-clear/settlement-prices'
CONTRACT='eurex-overnight-discount-v1'
OFFSETS=(182,183,213,243,273,274,304,334,365)
CURVES={'USD':('US','us','USD.FEDFUNDS.1D','Fed Funds'),
        'EUR':(None,'euro-area','EUR.ESTR.1D','ESTR'),
        'JPY':('JP','jp','JPY.TONAR.1D','TONAR')}
FILE=re.compile(r'https://www\.eurex\.com/resource/blob/[0-9]+/[a-f0-9]+/data/settlement-prices_(\d{8})\.csv')
HEADER=['Value DateTime','Curve ID','Maturity Offset','Maturity Date','Value Type','Value','Fact DateTime']

def specs(Spec,countries):
    return [Spec(country,'eurex-clearing','ois-discount-factor',f'EUREX:{curve}:S:{n}D',
        f'{benchmark} discount factor · {n}d','discount factor','daily','eurex:overnight-discounts',
        definition={'currency':ccy,'curve':curve,'offsetDays':n},economy=economy if country is None else None,
        metadata={'definitionContract':CONTRACT,'benchmark':benchmark,'curve':curve,'offsetDays':n,
            'sourceUrl':DOC,'referenceBasis':'valuation date','historyBasis':'retained downloaded editions',
            'nativeUnit':'discount factor','useInCurrentScores':False})
        for ccy,(country,economy,curve,benchmark) in CURVES.items() if country is None or country in countries
        for n in OFFSETS]

class Links(HTMLParser):
    def __init__(self):super().__init__();self.links=[]
    def handle_starttag(self,tag,attrs):
        if tag=='a':
            href=dict(attrs).get('href','');url=urljoin(DOC,href)
            if FILE.fullmatch(url):self.links.append(url)

def latest_url(html,today):
    parser=Links();parser.feed(html)
    links=[]
    for url in set(parser.links):
        day=datetime.strptime(FILE.fullmatch(url)[1],'%Y%m%d').date()
        if day>today:raise ValueError('future-edition')
        links.append((day,url))
    if not links:raise ValueError('missing-download')
    latest=max(day for day,_ in links);chosen=[url for day,url in links if day==latest]
    if len(chosen)!=1:raise ValueError('ambiguous-edition')
    return chosen[0],latest

def parse(payload,url,today,series,Point):
    match=FILE.fullmatch(url)
    if not match:raise ValueError('download-url')
    day=datetime.strptime(match[1],'%Y%m%d').date()
    if day>today:raise ValueError('future-edition')
    raw=binary(payload);rows=csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))
    if rows.fieldnames!=HEADER:raise ValueError('csv-header')
    wanted={(s.definition['curve'],s.definition['offsetDays']):s for s in series}
    if len(wanted)!=len(series):raise ValueError('duplicate-series')
    selected={};clocks=set();wanted_curves={k[0] for k in wanted}
    for line,row in enumerate(rows,2):
        if row['Curve ID'] not in wanted_curves or row['Value Type']!='S':continue
        n=int(row['Maturity Offset']);key=(row['Curve ID'],n)
        if key not in wanted:continue
        if key in selected:raise ValueError('duplicate-node')
        clock=datetime.strptime(row['Value DateTime'],'%Y-%m-%d %H:%M:%S')
        fact=datetime.strptime(row['Fact DateTime'],'%Y-%m-%d %H:%M:%S')
        maturity=datetime.strptime(row['Maturity Date'],'%Y-%m-%d %H:%M:%S')
        if clock.date()!=day or fact.date()>day or maturity!=datetime.combine(day+timedelta(days=n),datetime.min.time()):raise ValueError('curve-date-binding')
        value=Decimal(row['Value'])
        if not value.is_finite() or not Decimal('0.2')<=value<=Decimal('2'):raise ValueError('discount-factor')
        clocks.add(row['Value DateTime']);selected[key]=(value,line,row)
    if len(selected)!=len(wanted) or len(clocks)!=1:raise ValueError('incomplete-curve')
    result={}
    for key,spec in wanted.items():
        value,line,row=selected[key];ccy=spec.definition['currency'];benchmark=CURVES[ccy][3]
        # Hash all retained nodes of this currency; unchanged siblings receive a coherent revision.
        signature='|'.join(f'{n}:{selected[(key[0],n)][0]}' for n in OFFSETS)
        curve_hash=hashlib.sha256(signature.encode()).hexdigest()
        result[spec]=[Point(day.isoformat(),day.isoformat(),value,metadata={
            'method':CONTRACT,'marketDate':day.isoformat(),'benchmark':benchmark,'curve':key[0],
            'offsetDays':key[1],'valueType':'S','nativeUnit':'discount factor',
            'sourceUrl':DOC,'fileUrl':url,'fileSha256':payload['sha256'],'csvLine':line,
            'nativeValue':row['Value'],'valuationTimestamp':row['Value DateTime'],
            'factTimestamp':row['Fact DateTime'],'maturityDate':row['Maturity Date'],
            'curveContentHash':curve_hash,'timestampTimezone':'publisher-unspecified',
            'historyBasis':'retained downloaded editions','publicationPrecision':'unknown'})]
    return result

def fetch(series,start,today,get,Point,Error):
    try:
        expected={(ccy,n) for ccy in {s.definition['currency'] for s in series} for n in OFFSETS}
        if {(s.definition['currency'],s.definition['offsetDays']) for s in series}!=expected:raise ValueError('dataset-scope')
        url,_=latest_url(get(DOC,False),today)
        return parse(get(url,'binary'),url,today,series,Point)
    except (ValueError,KeyError,TypeError,ArithmeticError,UnicodeError):
        raise Error('eurex-ois-definition-mismatch') from None
