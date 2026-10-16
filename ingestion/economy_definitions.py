"""USD/EUR additions to the existing shared macro registry, not another collector."""
from dataclasses import replace
import eurostat_country_metrics as euro


def extra_specs(Spec, countries):
    specs = []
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
    for indicator, external, name, dataset in (
        ('deposit-facility-rate', 'FM.B.U2.EUR.4F.KR.DFR.LEV', 'ECB deposit facility rate', 'ecb:dfr'),
        ('policy-rate', 'FM.B.U2.EUR.4F.KR.MRR_FR.LEV', 'ECB main refinancing operations rate', 'ecb:mro'),
    ):
        specs.append(Spec(None, 'ecb-data-portal', indicator, external, name, 'percent per annum', 'daily', dataset,
                          economy='euro-area', geography='U2',
                          metadata={'geography': 'U2', 'composition': 'policy-area-changing-membership',
                                    'referenceBasis': 'effective-date', 'historyYears': 10}))
    return specs
