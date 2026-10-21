"""USD/EUR additions to the existing shared macro registry, not another collector."""
from dataclasses import replace
import eurostat_country_metrics as euro


def extra_specs(Spec, countries):
    specs = []
    if 'CH' in countries:
        d = euro.SeriesDefinition('unemployment-rate','une_rt_q:SA:Y15-74:PC_ACT','ILO unemployment · Switzerland · ages15–74, SA','percent','quarterly','une_rt_q',{'freq':'Q','s_adj':'SA','age':'Y15-74','unit':'PC_ACT','sex':'T'},'2000-Q1')
        specs.append(Spec('CH','eurostat-data',d.indicator_slug,d.external_id,d.display_name,d.unit,d.frequency,'eurostat:CH:'+d.external_id,d,
            metadata={'geography':'CH','dimensions':d.parameters,'nativeUnit':'percent of labour force, ages15–74, SA','referenceBasis':'quarterly period'}))
    if 'US' in countries:
        for indicator, external, name, frequency, units, adjustment in (
            ('policy-target-lower', 'DFEDTARL', 'Fed target range · lower', 'daily', 'Percent', 'NSA'),
            ('policy-target-upper', 'DFEDTARU', 'Fed target range · upper', 'daily', 'Percent', 'NSA'),
            ('pce-index', 'PCEPI', 'PCE price index', 'monthly', 'Index 2017=100', 'SA'),
            ('core-pce-index', 'PCEPILFE', 'Core PCE price index', 'monthly', 'Index 2017=100', 'SA'),
        ):
            specs.append(Spec('US', 'fred', indicator, external, name,
                              'percent' if frequency == 'daily' else 'index', frequency, 'fred:' + external,
                              metadata={'geography': 'US', 'seasonalAdjustment': adjustment,
                                        'nativeUnit': units, 'expectedUnitsShort': '%' if frequency == 'daily' else units, 'expectedFrequency': 'D' if frequency == 'daily' else 'M',
                                        'historyYears': 10, 'referenceBasis': 'period'}))
        for indicator,external,title,unit,native,adjustment,frequency in (
            ('nominal-gdp-level','GDP','Gross Domestic Product','billion USD, SAAR','Bil. of $','SAAR','Quarterly'),
            ('current-account-balance','IEABC','Balance on current account','million USD, SA, quarterly flow','Mil. of $','SA','Quarterly'),
            ('net-international-investment-position','IIPUSNETIQ','U.S. Net International Investment Position','million USD, NSA, quarter-end stock','Mil. of $','NSA','Quarterly, End of Period'),
        ):
            specs.append(Spec('US','fred',indicator,external,title,unit,'quarterly','fred:'+external,
                metadata={'geography':'US','nativeUnit':native,'expectedUnitsShort':native,'expectedFrequency':'Q',
                          'seasonalAdjustment':adjustment,'expectedTitle':title,'expectedFrequencyLabel':frequency,'referenceLabel':'quarter-start',
                          'historyYears':10,'referenceBasis':'quarter-end stock' if external=='IIPUSNETIQ' else 'quarterly flow; SAAR' if external=='GDP' else 'quarterly flow',
                          'publisher':'US BEA via FRED','publicationBasis':'FRED metadata/update is not a verified BEA release instant'}))
    if not set(countries).intersection({'FR', 'DE', 'IT', 'ES'}):
        return specs
    for definition in euro.SERIES:
        if definition.indicator_slug == 'sovereign-10y':
            continue  # A national Maastricht yield is not a euro-area 2Y proxy.
        d = replace(definition, external_id=definition.external_id + ':EA21',
                    display_name=definition.display_name + ' · Euro area (EA21)')
        specs.append(Spec(None, 'eurostat-data', d.indicator_slug, d.external_id, d.display_name,
                          d.unit, d.frequency, 'eurostat:EA21:' + d.external_id, d,
                          economy='euro-area', geography='EA21',
                          metadata={'geography': 'EA21', 'composition': 'fixed-21-country-aggregate',
                                    'dimensions': d.parameters, 'dataset': d.dataset, 'historyYears': 10,
                                    'nativeUnit': 'Percent q/q, SCA' if d.frequency == 'quarterly' else 'Percent y/y' if d.indicator_slug in ('cpi','core-cpi') else 'Percent of labour force, SA',
                                    'referenceBasis': 'period'}))
    for indicator,external,unit,dataset,parameters,basis in (
        ('nominal-gdp-level','namq_10_gdp:CP_MEUR:NSA:B1GQ:EA21','million EUR, NSA, quarterly flow','namq_10_gdp',{'freq':'Q','unit':'CP_MEUR','s_adj':'NSA','na_item':'B1GQ'},'quarterly nominal flow'),
        ('current-account-balance','bop_eu6_q:MIO_EUR:NSA:CA:BAL:S1:S1:EXT_EA21:EA21','million EUR, NSA, quarterly flow','bop_eu6_q',{'freq':'Q','currency':'MIO_EUR','s_adj':'NSA','bop_item':'CA','stk_flow':'BAL','sector10':'S1','sectpart':'S1','partner':'EXT_EA21'},'quarterly flow'),
        ('net-international-investment-position','bop_iip6_q:MIO_EUR:FA:N_LE:S1:S1:EXT_EA21:EA21','million EUR, NSA, quarter-end stock','bop_iip6_q',{'freq':'Q','currency':'MIO_EUR','bop_item':'FA','stk_flow':'N_LE','sector10':'S1','sectpart':'S1','partner':'EXT_EA21'},'quarter-end stock'),
    ):
        d=euro.SeriesDefinition(indicator,external,indicator+' · Euro area EA21',unit,'quarterly',dataset,parameters,'2016-Q1')
        specs.append(Spec(None,'eurostat-data',indicator,external,d.display_name,unit,'quarterly','eurostat:EA21:'+external,d,
            economy='euro-area',geography='EA21',metadata={'geography':'EA21','composition':'fixed-21-country-aggregate','dimensions':parameters,'dataset':dataset,'historyYears':10,'nativeUnit':unit,'referenceBasis':basis}))
    for indicator, external, name, dataset in (
        ('deposit-facility-rate', 'FM.B.U2.EUR.4F.KR.DFR.LEV', 'ECB deposit facility rate', 'ecb:dfr'),
        ('policy-rate', 'FM.B.U2.EUR.4F.KR.MRR_FR.LEV', 'ECB main refinancing operations rate', 'ecb:mro'),
    ):
        specs.append(Spec(None, 'ecb-data-portal', indicator, external, name, 'percent per annum', 'daily', dataset,
                          economy='euro-area', geography='U2',
                          metadata={'geography': 'U2', 'composition': 'policy-area-changing-membership',
                                    'referenceBasis': 'effective-date', 'historyYears': 10}))
    return specs
