"""Native daily AUD target. Monthly averages and overnight fixings stay separate."""
import csv
import io
from datetime import date
from decimal import Decimal
import rba_macro as rba

URL = 'https://www.rba.gov.au/statistics/tables/csv/f1-data.csv'
CODE = 'FIRMMCRTD'

def specs(Spec, countries):
    if 'AU' not in countries:
        return []
    return [Spec('AU', rba.SOURCE_SLUG, 'policy-benchmark-rate', CODE,
        'Cash Rate Target · daily', 'percent per annum', 'daily', 'rba:' + URL,
        metadata={'referenceBasis':'daily-reference', 'nativeUnit':'Per cent',
            'historyBasis':'current-vintage; original publication times unavailable',
            'definitionContract':'rba-daily-target-v1', 'sourceUrl':URL})]

def parse(text, start, today, Point):
    rows = list(csv.reader(io.StringIO(text.lstrip('\ufeff'))))
    if not rows or rows[0] != ['F1 INTEREST RATES AND YIELDS – MONEY MARKET']:
        raise ValueError('table')
    metadata = {}
    for index, row in enumerate(rows[1:], 1):
        if not row:
            continue
        if row[0] in metadata:
            raise ValueError('duplicate-header')
        metadata[row[0]] = row[1:]
        if row[0] == 'Series ID':
            break
    else:
        raise ValueError('series-header')
    ids = metadata['Series ID']
    if ids.count(CODE) != 1:
        raise ValueError('identity')
    column = ids.index(CODE)
    expected = {'Title':'Cash Rate Target', 'Description':'Cash Rate Target on date',
        'Frequency':'Daily', 'Type':'Original', 'Units':'Per cent', 'Source':'RBA'}
    for key, value in expected.items():
        if metadata[key][column] != value:
            raise ValueError('definition')
    vintage = rba.parse_publication_date(metadata['Publication date'][column])
    if date.fromisoformat(vintage) > today:
        raise ValueError('future-vintage')
    points = []
    previous = None
    for row in rows[index + 1:]:
        if not row or not any(cell.strip() for cell in row):
            continue
        day = rba.parse_period_start(row[0])
        if (previous and day <= previous) or day > today.isoformat() or day > vintage:
            raise ValueError('period')
        previous = day
        value = row[column + 1].strip() if len(row) > column + 1 else ''
        if value == '':
            continue
        number = Decimal(value)
        if not number.is_finite() or not -20 <= number <= 100:
            raise ValueError('value')
        if day >= start:
            points.append(Point(day, day, number, vintage, metadata={
                'nativeSeries':CODE, 'nativeUnit':'Per cent', 'unitConversion':'identity',
                'sourceUrl':URL, 'publicationDate':vintage, 'publicationPrecision':'date',
                'historyBasis':'current-vintage', 'historicalPublicationTime':'unavailable'}))
    if not points:
        raise ValueError('empty')
    return points
