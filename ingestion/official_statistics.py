"""Primary statistical feeds. Values, definitions and publisher versions stay distinct."""
from __future__ import annotations
import re
from datetime import date, datetime, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo

ONS_BASE = 'https://www.ons.gov.uk'
STATCAN_BASE = 'https://www150.statcan.gc.ca/t1/wds/rest/'
BOC_BASE = 'https://www.bankofcanada.ca/valet/observations/'

# Paths and titles are part of the identity contract. PN2 is an older GDP edition.
ONS = (
 ('cpi','D7G7','MM23','economy/inflationandpriceindices','CPI ANNUAL RATE 00: ALL ITEMS 2015=100','percent y/y, NSA','monthly','%','',None),
 ('core-cpi','DKO8','MM23','economy/inflationandpriceindices','CPI 12mth: Excluding Energy, food, alcoholic beverages & tobacco 2015=100','percent y/y, NSA','monthly','%','',None),
 ('real-gdp-growth','IHYQ','QNA','economy/grossdomesticproductgdp','Gross Domestic Product: Quarter on Quarter growth: CVM SA %','percent q/q, SA','quarterly','%','',None),
 ('nominal-gdp-level','YBHA','QNA','economy/grossdomesticproductgdp','Gross Domestic Product at market prices: Current price: Seasonally adjusted £m','million GBP, SA, quarterly flow','quarterly','m','£',None),
 ('unemployment-rate','MGSX','LMS','employmentandlabourmarket/peoplenotinwork/unemployment','Unemployment rate (aged 16 and over, seasonally adjusted): %','percent, SA, rolling three months','monthly','%','','three month average'),
 ('current-account-balance','HBOP','PNBP','economy/nationalaccounts/balanceofpayments','BoP Current Account Balance SA £m','million GBP, SA, quarterly flow','quarterly','m','£',None),
 ('net-international-investment-position','HBQC','PNBP','economy/nationalaccounts/balanceofpayments','BoP IIP Net NSA £m','million GBP, NSA, quarter-end stock','quarterly','m','£',None),
)
# PID, coordinate, vector, title, uom, scalar, frequency, canonical indicator/unit.
STATCAN = (
 (18100004,'2.2.0.0.0.0.0.0.0.0',41690973,'Canada;All-items',17,0,6,'cpi-index','CPI all-items index','index, 2002=100, NSA'),
 (14100287,'1.7.1.1.1.1.0.0.0.0',2062815,'Canada;Unemployment rate;Total - Gender;15 years and over;Estimate;Seasonally adjusted',239,0,6,'unemployment-rate','Unemployment rate','percent, age 15+, SA'),
 (14100287,'1.3.1.1.1.1.0.0.0.0',2062811,'Canada;Employment;Total - Gender;15 years and over;Estimate;Seasonally adjusted',428,3,6,'employment-level','Employment','thousand persons, age 15+, SA'),
 (36100104,'1.1.1.30.0.0.0.0.0.0',62305752,'Canada;Chained (2017) dollars;Seasonally adjusted at annual rates;Gross domestic product at market prices',81,6,9,'real-gdp-level','Real GDP level','million chained 2017 CAD, SAAR'),
 (36100104,'1.2.1.30.0.0.0.0.0.0',62305783,'Canada;Current prices;Seasonally adjusted at annual rates;Gross domestic product at market prices',81,6,9,'nominal-gdp-level','Nominal GDP level','million CAD, SAAR'),
 (36100018,'1.3.1.0.0.0.0.0.0.0',61915304,'Canada;Balances, seasonally adjusted;Total current account',81,6,9,'current-account-balance','Current account balance','million CAD, SA, quarterly flow'),
 (36100485,'1.25.1.1.0.0.0.0.0.0',61916596,"Canada;Canada's net international investment position;All countries;Market value",81,6,9,'net-international-investment-position','Net international investment position','million CAD, market value, quarter-end stock'),
)
BOC = (
 ('V39079','policy-rate','Target for the overnight rate (business daily)','Business daily','daily','percent per annum'),
 ('CPI_TRIM','trimmed-mean-inflation-yoy','CPI-trim','Monthly','monthly','percent y/y, CPI-trim'),
)


def specs(Spec, countries):
    out = []
    if 'GB' in countries:
        for indicator,code,dataset,path,title,unit,frequency,native,pre,rolling in ONS:
            out.append(Spec('GB','ons',indicator,code+':'+dataset,title,unit,frequency,'ons:'+code+':'+dataset,
                            definition={'path':path,'title':title,'unit':native,'preUnit':pre,'rolling':rolling},
                            metadata={'geography':'GB','nativeUnit':unit,'dataset':dataset,'officialReleaseContract':'ons-latest-edition-v1','referenceBasis':'rolling-three-months' if rolling else 'period','historyYears':10}))
    if 'CA' in countries:
        for row in STATCAN:
            pid,coord,vector,title,uom,scalar,freq,indicator,name,unit=row
            out.append(Spec('CA','statcan',indicator,str(pid)+':'+coord,name,unit,'monthly' if freq==6 else 'quarterly','statcan:'+str(pid),
                            definition={'pid':pid,'coordinate':coord,'vector':vector,'title':title,'uom':uom,'scalar':scalar,'frequencyCode':freq},
                            metadata={'geography':'CA','nativeUnit':unit,'scalarFactorCode':scalar,'officialReleaseContract':'statcan-latest-cube-v1','scalarApplied':False,'referenceBasis':'period','historyYears':10}))
        for code,indicator,label,frequency,freq,unit in BOC:
            out.append(Spec('CA','bank-of-canada',indicator,code,label,unit,freq,'boc:'+code,
                            definition={'label':label,'frequency':frequency},
                            metadata={'geography':'CA','nativeUnit':unit,'referenceBasis':'business-day' if freq=='daily' else 'period','historyYears':10}))
    return out


def ons_date(value):
    # ONS encodes a UK calendar date at local midnight. Do not invent an exact release time.
    dt=datetime.fromisoformat(value.replace('Z','+00:00'))
    if dt.tzinfo is None:
        raise ValueError('date-zone')
    return dt.astimezone(ZoneInfo('Europe/London')).date().isoformat()


def ons_period(row, rolling):
    if rolling:
        match=re.fullmatch(r'(\d{4}) ([A-Z]{3})-([A-Z]{3})',row['label'])
        if not match:
            raise ValueError('rolling-label')
        year=int(match[1]);m1=datetime.strptime(match[2],'%b').month;m2=datetime.strptime(match[3],'%b').month
        start=date(year,m1,1).isoformat();end=date(year+(m1>m2),m2,1).isoformat()
        midpoint=datetime.strptime(row['date'],'%Y %b').date().isoformat()
        if not start<=midpoint<=end:raise ValueError('rolling-year')
        return start,end
    value=row['date']
    if re.fullmatch(r'\d{4} Q[1-4]',value):
        return f'{value[:4]}-{(int(value[-1])-1)*3+1:02d}-01',None
    dt=datetime.strptime(value,'%Y %b').date()
    return dt.isoformat(),None


def fetch_ons(series, start, today, get, Point, Error, period_end):
    s=series[0];code,dataset=s.external.split(':');d=s.definition
    url=ONS_BASE+'/'+d['path']+'/timeseries/'+code.lower()+'/'+dataset.lower()+'/data'
    payload=get(url);meta=payload.get('description',{})
    if meta.get('cdid')!=code or meta.get('datasetId')!=dataset or meta.get('title')!=d['title'] or meta.get('unit','')!=d['unit'] or meta.get('preUnit','')!=d['preUnit'] or (d['rolling'] and meta.get('monthLabelStyle')!=d['rolling']):
        raise Error('series-metadata-mismatch')
    try:
        published=ons_date(meta['releaseDate'])
        next_date=datetime.strptime(meta['nextRelease'],'%d %B %Y').date().isoformat()
        if published>today.isoformat() or next_date<=published:
            raise ValueError('release-date')
        rows=payload['months' if s.frequency=='monthly' else 'quarters']
        points=[]
        for row in rows:
            if row.get('value') in ('',None):continue
            period,rolling_end=ons_period(row,d['rolling'])
            end=period_end(rolling_end,'monthly') if rolling_end else period_end(period,s.frequency)
            if period>=start:
                points.append(Point(period,end,Decimal(row['value']),published,
                    metadata={'nativeDate':row['date'],'nativeLabel':row.get('label'),'nativeUpdateDate':row.get('updateDate'),
                              'publicationDate':published,'publicationPrecision':'date','publisherTimezone':'Europe/London','nextReleaseDate':next_date}))
        latest=max(points,key=lambda p:p.period)
        if latest.end>published:raise ValueError('incomplete-period')
    except (KeyError,TypeError,ValueError,ArithmeticError):
        raise Error('series-format-error') from None
    proof={'method':'ons-latest-edition-v1','publisherRelease':meta['releaseDate'],'publicationDate':published,
           'publicationPrecision':'date','publisherTimezone':'Europe/London','nextReleaseDate':next_date,
           'latestPeriod':latest.period,'latestPeriodEnd':latest.end,'latestValue':str(latest.value),'releasePhase':'unspecified',
           'sourceUrl':url,'identity':s.external}
    return {s:points},{s:proof}


def statcan_object(rows,pid,coordinate=None):
    matches=[r['object'] for r in rows if r.get('status')=='SUCCESS' and str(r.get('object',{}).get('productId'))==str(pid)
             and (coordinate is None or r['object'].get('coordinate')==coordinate)]
    if len(matches)!=1 or matches[0].get('responseStatusCode')!=0:
        raise ValueError('response-identity')
    return matches[0]


def ca_timestamp(value):
    dt=datetime.fromisoformat(value)
    if dt.tzinfo is not None:raise ValueError('unexpected-zone')
    return dt.replace(tzinfo=ZoneInfo('America/Toronto')).astimezone(timezone.utc).isoformat()


def fetch_statcan(series, start, today, get, Point, Error, period_end):
    pid=series[0].definition['pid']
    meta_payload=get(STATCAN_BASE+'getCubeMetadata',body=[{'productId':pid}])
    query=[{'productId':pid,'coordinate':s.definition['coordinate']} for s in series]
    info_payload=get(STATCAN_BASE+'getSeriesInfoFromCubePidCoord',body=query)
    # Bounded history, overlapping revisions and enough quarters for trailing-year external flows.
    n=132 if series[0].frequency=='monthly' else 48
    data_payload=get(STATCAN_BASE+'getDataFromCubePidCoordAndLatestNPeriods',body=[{**q,'latestN':n} for q in query])
    result={};proofs={}
    for s in series:
        d=s.definition
        try:
            meta=statcan_object(meta_payload,pid)
            info=statcan_object(info_payload,pid,d['coordinate'])
            data=statcan_object(data_payload,pid,d['coordinate'])
            if str(meta.get('archiveStatusCode'))!='2' or meta.get('frequencyCode')!=d['frequencyCode'] or info.get('terminated')!=0 or info.get('vectorId')!=d['vector'] or data.get('vectorId')!=d['vector'] or info.get('SeriesTitleEn')!=d['title'] or info.get('memberUomCode')!=d['uom'] or info.get('scalarFactorCode')!=d['scalar'] or info.get('frequencyCode')!=d['frequencyCode']:
                raise ValueError('definition')
            cube_release=ca_timestamp(meta['releaseTime'])
            points=[]
            for row in data['vectorDataPoint']:
                if row['frequencyCode']!=d['frequencyCode'] or row['scalarFactorCode']!=d['scalar']:
                    raise ValueError('scale-frequency')
                # Nonpublic and unpublishable points cannot silently become valid values.
                if row['securityLevelCode']!=0 or str(row['statusCode']) in ('1','8','9','10') or row.get('value') is None:continue
                period=row['refPer'];date.fromisoformat(period)
                if period<start:continue
                published=ca_timestamp(row['releaseTime'])
                if published>cube_release or published[:10]>today.isoformat():raise ValueError('publication')
                flag=None if row['statusCode']==0 and row['symbolCode']==0 else f"status:{row['statusCode']};symbol:{row['symbolCode']}"
                points.append(Point(period,period_end(period,s.frequency),Decimal(str(row['value'])),published[:10],flag,
                    published_at=published,metadata={'refPerRaw':row.get('refPerRaw'),'scalarFactorCode':row['scalarFactorCode'],
                                                   'memberUomCode':d['uom'],'decimals':row['decimals'],'releaseTime':row['releaseTime'],
                                                   'publisherTimezone':'America/Toronto','publicationPrecision':'minute'}))
            latest=max(points,key=lambda p:p.period)
            if latest.period!=meta['cubeEndDate'] or latest.flag or latest.end>cube_release[:10]:raise ValueError('latest-period-status')
            proofs[s]={'method':'statcan-latest-cube-v1','publisherRelease':meta['releaseTime'],'publishedAt':cube_release,
                       'publicationPrecision':'minute','publisherTimezone':'America/Toronto','nextReleaseDate':None,
                       'latestPeriod':latest.period,'latestPeriodEnd':latest.end,'latestValue':str(latest.value),
                       'releasePhase':'unspecified','identity':s.external,'sourceUrl':STATCAN_BASE+'getCubeMetadata'}
            result[s]=points
        except (KeyError,TypeError,ValueError,ArithmeticError):
            result[s]=Error('series-metadata-or-release-mismatch')
    return result,proofs


def fetch_boc(series, start, today, get, Point, Error, period_end):
    s=series[0];url=BOC_BASE+s.external+'/json?start_date='+start
    payload=get(url);details=payload.get('seriesDetail',{})
    d=details.get(s.external,{})
    if set(details)!={s.external} or d.get('label')!=s.definition['label'] or d.get('metadata',{}).get('unit')!='Percent' or d.get('metadata',{}).get('frequency')!=s.definition['frequency'] or d.get('dateFormat')!=('daily' if s.frequency=='daily' else 'monthly'):
        raise Error('series-metadata-mismatch')
    try:
        points=[]
        for row in payload['observations']:
            val=row.get(s.external,{}).get('v')
            if val in ('',None):continue
            period=row['d']+('-01' if len(row['d'])==7 else '')
            points.append(Point(period,period_end(period,s.frequency),Decimal(val)))
    except (KeyError,TypeError,ValueError,ArithmeticError):
        raise Error('series-format-error') from None
    # Daily data date is not proof of the latest policy decision/publication version.
    return {s:points},{}
