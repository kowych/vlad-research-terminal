"""Versioned admission, separate from publisher quality and price causality.

Metadata can establish a reported action, never an observed financial effect.
Unknown-language/underspecified communications stay outside Essential.
"""
import re

from news_countries import COUNTRY_TERMS

RULES = 'essential-news-v1.8+world-context-v1'

def has(text, *terms):
    return any(re.search(r'(?<!\w)' + re.escape(t) + r'(?!\w)', text, re.I) for t in terms)

def assess(article):
    headline = article['headline'].strip()
    review = article.get('review') or {}
    text = (headline + ' ' + (article.get('summary') or '') + ' ' + review.get('title', '') + ' ' + review.get('brief', '')).lower()
    source = article.get('source_slug', '')
    day = str(article.get('published_at') or '')[:10]
    result = dict(disposition='background', reason='No evidenced financial channel or specific supported-country geopolitical development.', channel=None, caseKey=None, occurrenceKey=None, phase='report', release=None)
    def decide(disposition, channel, reason, case=None, phase='report', release=None):
        result.update(disposition=disposition, channel=channel, reason=reason, caseKey=case, phase=phase, release=release, actionDate=review.get('eventDate') or (release or {}).get('releaseDate') or day or None)
        # Only reviewed, dated release identity or narrowly named concrete cases
        # merge across different headlines. Never fuzzy-merge distinct actions.
        if release and release.get('period') and release.get('releaseDate'):
            result['occurrenceKey'] = ':'.join(['release', release['currency'], release['kind'], release['period'], release['releaseDate']])
        elif case in ('g7-energy-reserves', 'opec-production') and result['actionDate'] and phase in ('decision', 'implementation'):
            result['occurrenceKey'] = ':'.join([case, phase, result['actionDate']])
        return result
    admission = review.get('admission')
    if admission:
        # An explicit bounded human-reviewed channel prevents boilerplate,
        # historical outages and negated disruptions from inventing a new act.
        reviewed=decide(admission['disposition'], admission['channel'], admission['reason'], phase=admission['phase'])
        if review.get('assetExposure'):reviewed['assetExposure']=review['assetExposure']
        return reviewed
    if has(text, 'medical assistance', 'mental health', 'medical equipment', 'humanitarian', 'passenger trains', 'passenger services', 'rail passengers'):
        return result
    if headline.lower().startswith(('what is', 'how to', 'why ', 'a guide', 'explained:')):
        return result
    # Reviewed occurrence identity must survive primary-title shortcuts.
    release = review.get('release')
    if release:
        return decide('essential', 'monetary-policy', 'Published macro release changes policy and growth inputs; forecast comparison belongs to the shared calendar.', release=release)
    if source == 'us-bls-releases' and has(headline, 'consumer prices', 'consumer price index', 'payroll employment', 'employment situation'):
        return decide('essential', 'monetary-policy', 'Named primary BLS labour/inflation release; metadata does not establish a consensus surprise.')
    if source == 'bank-of-japan-communications' and has(headline, 'tankan') and has(headline, 'summary and outline'):
        return decide('essential', 'monetary-policy', 'Primary Tankan release; numeric results and period require source evidence.')
    if has(text, 'quarter in review', 'during the first half', 'in july', 'in august') and not has(text, 'inflation', 'jobs', 'payroll', 'forecast revision'):
        return result
    if has(text, 'nonfarm payroll', 'non-farm payroll', 'employment situation', 'jobs market', 'jobs report', 'hiring slowdown', 'unemployment rose', 'unemployment rate rises'):
        if not has(text, 'preview', 'expected to', 'ahead of the report'):
            return decide('essential', 'monetary-policy', 'Reported employment change informs growth and monetary-policy expectations.')
    if has(headline, 'inflation', 'pmi', 'jobs', 'gdp') and has(headline, 'expected', 'preview', 'could', 'may'):
        return result
    if has(text, 'inflation', 'hicp', 'consumer price', 'pmi', 'tankan', 'gross domestic product', 'gdp') and has(text, 'rose', 'rises', 'falls', 'fell', 'flash estimate', 'report on business', 'pmi report', 'released', 'release of', 'results', 'annual inflation'):
        return decide('essential', 'monetary-policy', 'Named macro result changes inflation or activity inputs.')
    if has(text, 'press conference', 'opening statement') and has(text, 'monetary policy'):
        return decide('watch', 'monetary-policy', 'Decision follow-up retained as context; no separate policy action is inferred.')
    if has(text, 'interest rate decision', 'monetary policy decision', 'fomc statement', 'raises rates', 'cuts rates', 'rate hike', 'rate cut') and not has(text, 'may', 'could', 'expected', 'preview'):
        return decide('essential', 'monetary-policy', 'Concrete monetary-policy decision.', phase='decision')
    if has(text, 'bank interest rate statistics', 'retail interest rates', 'wage tracker', 'meeting schedule', 'statistical release calendar'):
        return result
    if has(text, 'brent', 'oil', 'diesel', 'crude') and (has(text, 'g7', 'g-7') or has(text, 'reserves') and has(text, 'export ban')):
        if has(headline.lower(), 'pressures', 'pressure'):
            return decide('watch', 'energy-supply', 'Reserve/export pressure is a prospective supply risk, pending a decision.', 'g7-energy-reserves', 'threat')
        if has(text, 'agree', 'agrees', 'agreed', 'to release', 'will release', 'release millions', '100 million'):
            return decide('essential', 'energy-supply', 'Announced reserve release changes available oil/diesel supply; implementation remains separate.', 'g7-energy-reserves', 'decision')
        return decide('watch', 'energy-supply', 'Reserve/export pressure is a prospective supply risk, pending a decision.', 'g7-energy-reserves', 'threat')
    if has(text, 'opec', 'opec+') and has(text, 'production', 'output') and has(text, 'maintain', 'decide', 'decided', 'agreed', 'increase', 'cut'):
        return decide('essential', 'energy-supply', 'Production decision establishes the next supply baseline; unchanged production is not a new cut.', 'opec-production', 'decision')
    if has(text, 'brent', 'crude') and has(text, 'forecast', 'outlook') and (has(text, 'higher than', 'lower than', 'revised', 'revision') or re.search(r'\$\d+[^.]{0,100}(higher|lower)', text)):
        return decide('essential', 'energy-supply', 'Material first-party oil forecast revision changes the supply/price baseline; it is a forecast, not an observed future price.')
    if has(text, 'bond', 'bonds', 'treasuries', 'sovereign') and has(text, 'selloff', 'sell-off', 'rout', 'financing stress', 'funding stress', 'worst', 'yield surge', 'yields surge'):
        return decide('essential', 'financing', 'Reported financing stress affects discount rates and sovereign risk; causal attribution remains unproven.')
    if has(text, 'yemen', 'houthis', 'red sea', 'bab el-mandeb', 'hormuz') and has(text, 'offensive', 'all-out war', 'blockade', 'seizure', 'shipping suspended', 'tankers attacked', 'port closed'):
        return decide('essential', 'shipping', 'Reported concrete action exposes a major shipping corridor; no transit closure or oil outage is inferred.', 'red-sea-security' if has(text, 'yemen', 'houthis', 'red sea', 'bab el-mandeb') else 'hormuz-security')
    if has(text, 'oil', 'gas', 'pipeline', 'refinery', 'lng', 'electricity', 'power plant') and has(text, 'outage', 'halted', 'suspended', 'shut down', 'shutdown', 'disrupted', 'disruption', 'destroyed', 'closure'):
        return decide('essential', 'energy-supply', 'Reported physical energy disruption has an explicit supply channel.')
    if has(text, 'sanctions') and not has(text, 'oil', 'gas', 'bank', 'banks', 'financial', 'trade', 'export', 'central bank', 'shipping', 'sovereign'):
        return decide('watch', 'policy', 'Targeted sanctions retained as country context; systemic financial reach is not established.')
    if has(text, 'tariff', 'export control', 'export controls', 'sanctions', 'import duty') and has(text, 'imposes', 'adopts', 'adopted', 'signed', 'takes effect', 'enters into force', 'announces new') and not has(text, 'proposed', 'public comments', 'may', 'could'):
        return decide('essential', 'trade-policy', 'Concrete trade-policy action changes costs or access.', phase='decision')
    if source == 'iaea-news' and has(text, 'external power', 'off-site power', 'diesel', 'nuclear safety'):
        return decide('watch', 'energy-safety', 'Nuclear safety/backup-power exposure requires monitoring; no radiation release or market disruption is established.', 'ukraine-nuclear-safety')
    # Civil nuclear research and isolated violent crime are not geopolitical
    # actions. Require a named conflict actor/place and a concrete security act.
    if has(text, 'murder', 'robbery', 'arrested', 'nuclear careers', 'strengthens expertise', 'training course'):
        return result
    if has(text, 'war', 'missile', 'missiles', 'attack', 'attacks', 'military', 'drone', 'drones', 'invasion') and has(text, 'ukraine', 'ukrainian', 'russia', 'russian', 'iran', 'iranian', 'israel', 'israeli', 'taiwan', 'houthi', 'houthis', 'north korea', 'north korean'):
        result = decide('watch', 'security', 'Reported country security development or attributed statement; no agreement, implementation or market effect is inferred.')
        result['worldContext'] = True
        return result
    if source in ('federal-reserve-board', 'ecb-communications', 'bank-of-canada-communications', 'reserve-bank-australia-communications', 'bank-of-japan-communications') and has(text, 'speech', 'speaks', 'remarks', 'interview', 'summary of opinions', 'minutes'):
        return decide('watch', 'monetary-policy', 'Policy communication retained as context; a new guidance delta is not established from metadata.')
    # The shared country vocabulary establishes relevance, not market impact.
    country = any(has(text, *terms) for terms in COUNTRY_TERMS.values()) or bool(re.search(r'(?<!\w)US(?!\w)', headline))
    diplomacy = has(text, 'peace talks', 'peace negotiations', 'ceasefire', 'truce', 'diplomatic relations', 'security pact', 'trade talks', 'trade negotiations', 'nuclear talks', 'nuclear negotiations')
    talks = has(text, 'talks', 'negotiations', 'summit', 'diplomacy') and has(text, 'delegations', 'president', 'prime minister', 'foreign minister', 'peace', 'diplomatic', 'trilateral', 'bilateral')
    statement = has(text, 'says', 'said', 'warns', 'threatens', 'announces', 'statement') and has(text, 'president', 'prime minister', 'foreign minister', 'government', 'white house', 'kremlin', 'trump') and has(text, 'war', 'peace', 'ceasefire', 'sanctions', 'tariffs', 'election', 'borders', 'military', 'nuclear', 'recognition', 'diplomatic')
    if country and (diplomacy or talks or statement):
        result = decide('watch', 'security' if diplomacy or talks or has(text, 'war', 'military', 'ceasefire') else 'policy',
            'Reported geopolitical development or attributed political statement; talks and claims do not establish an agreement, implementation or financial effect.')
        result['worldContext'] = True
    return result
