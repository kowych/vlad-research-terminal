"""Classify publisher metadata into explainable, market-aware evidence events.

The rules deliberately produce hypotheses (expected direction and transmission),
not facts about a realised price move. Measured reactions are stored later in
``news_event_market_reactions`` with their own provenance.
"""

from __future__ import annotations

import argparse
import os
import re
import sys
import json
from news_selection import assess, RULES as SELECTION_RULES
from collections.abc import Iterable
from dataclasses import dataclass

import psycopg


COUNTRY_TERMS: dict[str, tuple[str, ...]] = {
    "US": ("federal reserve", "fomc", "united states", "u.s.", "white house", "trump"),
    "IR": ("iran", "iranian", "tehran", "strait of hormuz"),
    "GB": ("united kingdom", "u.k.", "britain", "british"),
    "FR": ("france", "french", "euro area", "eurosystem"),
    "DE": ("germany", "german", "euro area", "eurosystem"),
    "UA": ("ukraine", "ukrainian", "kyiv", "kiev"),
    "RU": ("russia", "russian", "moscow", "kremlin"),
    "AU": ("australia", "australian"), "CA": ("canada", "canadian"),
    "NZ": ("new zealand", "new zealand's"), "CN": ("china", "chinese", "beijing"),
    "JP": ("japan", "japanese", "tokyo"), "IT": ("italy", "italian"),
    "ES": ("spain", "spanish"), "CH": ("switzerland", "swiss"),
    "NO": ("norway", "norwegian"), "SE": ("sweden", "swedish"),
    "TR": ("turkey", "turkish", "türkiye"), "IN": ("india", "indian"),
    "KR": ("south korea", "korea", "korean", "seoul"), "PL": ("poland", "polish", "zloty"),
}

TOPIC_RULES: tuple[tuple[str, tuple[str, ...], str], ...] = (
    ("policy-rate", ("interest rate", "monetary policy", "deposit facility", "refinancing operations", "fomc"), "macro_release"),
    ("core-cpi", ("core inflation", "underlying inflation"), "macro_release"),
    ("cpi", ("inflation", "consumer price", "consumer prices", "hicp", "cpi"), "macro_release"),
    ("unemployment-rate", ("unemployment", "labour market", "labor market", "employment", "jobs market", "payroll", "hiring"), "macro_release"),
    ("real-gdp-growth", ("gross domestic product", "gdp", "economic growth"), "macro_release"),
    ("sovereign-10y", ("government bond", "sovereign yield", "yield curve", "bond yield"), "market_reaction"),
)
CONFLICT_TERMS = ("war", "conflict", "attack", "attacks", "strike", "strikes", "military", "missile", "sanction", "blockade", "hormuz", "nuclear", "drone", "seizure")
CHINA_TECH_TERMS = ("semiconductor", "chip", "artificial intelligence", "ai", "export control", "technology")
POLICY_ACTION_TERMS = ("executive order", "tariff", "sanction", "export control", "export controls", "export restriction", "import duty", "trade agreement", "trade deal", "entity list", "section 232", "section 301", "national emergency", "policy decision", "restriction", "ban")
TECHNOLOGY_MARKET_TERMS = ("semiconductor", "chip", "export control", "export controls", "entity list", "restriction", "ban", "tariff", "supply chain", "launch", "release", "developed", "breakthrough")
MACRO_RELEASE_TERMS = ("consumer price", "cpi", "inflation", "unemployment rate", "nonfarm payroll", "gross domestic product", "gdp", "interest rate decision", "rate decision", "monetary policy decision", "wage growth", "wage tracker", "retail sales", "pmi", "industrial production")
EXPLAINER_PREFIXES = ("what is", "how does", "how to", "why ", "explained:", "a guide to")
OFFICIAL_POLICY_ACTION_SOURCES = frozenset({"federal-register-risk", "eu-council-communications"})
OFFICIAL_MACRO_RELEASE_SOURCES = frozenset({"federal-reserve-board", "ecb-communications", "bank-of-canada-communications", "reserve-bank-australia-communications"})
PROPOSAL_PREFIXES = ("request for public comments", "notice of proposed", "proposed ")
RESEARCH_SIGNAL_TERMS = ("oil", "crude", "gas", "lng", "energy", "shipping", "hormuz", "tariff", "sanction", "export", "import", "trade", "customs", "inflation", "cpi", "unemployment", "labour", "labor", "wage", "gdp", "economic growth", "recession", "slowdown", "interest rate", "yield", "bond", "currency", "fiscal", "deficit", "debt", "semiconductor", "chip")
RESEARCH_SIGNAL_SOURCES = frozenset({"federal-reserve-board", "ecb-communications", "bank-of-canada-communications", "reserve-bank-australia-communications", "eu-council-communications", "us-eia-energy", "federal-register-risk"})
RESEARCH_MACRO_SOURCES = OFFICIAL_MACRO_RELEASE_SOURCES | frozenset({"bbc-news-local"})
SOURCE_COUNTRIES = {
    "ons": ("GB",),
    "us-treasury-reviewed": ("US",),
    "uk-government-sanctions": ("GB",),
    "us-bls-releases": ("US",),
    "bank-of-japan-communications": ("JP",),
    "eurostat-releases": ("DE", "FR", "IT", "ES"),
    "ism-releases": ("US",),
    "federal-reserve-board": ("US",),
    "ecb-communications": ("DE", "FR", "IT", "ES"),
    "bank-of-canada-communications": ("CA",),
    "reserve-bank-australia-communications": ("AU",),
    "eu-council-communications": ("DE", "FR", "IT", "ES", "PL"),
    "us-eia-energy": ("US",),
    "federal-register-risk": ("US",),
}


@dataclass(frozen=True)
class CountryImpact:
    iso2: str
    scope: str = "direct"
    confidence: str = "medium"
    note: str | None = None


@dataclass(frozen=True)
class Entity:
    slug: str
    name: str
    entity_type: str
    country_iso2: str | None
    role: str


@dataclass(frozen=True)
class MarketImpact:
    instrument: str
    scope: str
    direction: str
    confidence: str
    note: str


def matches(text: str, terms: Iterable[str]) -> bool:
    return any(re.search(rf"(?<!\w){re.escape(term)}(?!\w)", text, re.IGNORECASE) for term in terms)


def classify(article: dict[str, str]) -> tuple[list[CountryImpact], list[str], str, int, list[Entity], list[MarketImpact]]:
    evidence_text = f"{article['headline']} {article.get('summary') or ''} {(article.get('review') or {}).get('brief', '')}"
    text = evidence_text.lower()
    direct = [iso2 for iso2, terms in COUNTRY_TERMS.items() if matches(text, terms)]
    if re.search(r'(?<!\w)US(?!\w)', evidence_text):
        direct.append('US')
    source_slug = article["source_slug"]
    # A G7 statement hosted by the Council is not a national Spanish/Polish
    # action. Explicit mentions remain, with the actual G7 participants.
    source_countries = SOURCE_COUNTRIES.get(source_slug, ())
    if matches(text, ('g7','g-7')):
        source_countries = ('US','GB','CA','JP','DE','FR','IT')
    direct = list(dict.fromkeys([*direct, *source_countries]))
    countries = [CountryImpact(iso2) for iso2 in direct]
    topics = [(slug, event_type) for slug, terms, event_type in TOPIC_RULES if matches(text, terms)]
    indicators = [slug for slug, _ in topics]
    event_type = topics[0][1] if topics else "official_communication"
    entities: list[Entity] = []
    impacts: list[MarketImpact] = []

    if source_slug == "federal-reserve-board":
        entities.append(Entity("federal-reserve", "Federal Reserve", "institution", "US", "policy_maker"))
    if source_slug == "ecb-communications":
        entities.append(Entity("european-central-bank", "European Central Bank", "institution", None, "policy_maker"))
    actionable_us_policy = matches(text, POLICY_ACTION_TERMS) and (matches(text, ("trump", "white house")) or source_slug == "federal-register-risk")
    if actionable_us_policy:
        entities.extend((Entity("donald-trump", "Donald Trump", "person", "US", "actor"), Entity("us-administration", "United States administration", "government", "US", "policy_maker")))
        event_type = "policy_politics"
        impacts.append(MarketImpact("us-10y", "direct", "ambiguous", "medium", "Official policy action may alter fiscal, trade or risk-premium assumptions."))

    iran_conflict = matches(text, ("iran", "iranian", "hormuz")) and matches(text, CONFLICT_TERMS)
    if iran_conflict:
        event_type = "geopolitics_conflict"
        entities.append(Entity("iran-conflict", "Iran-related conflict", "conflict", "IR", "subject"))
        countries.extend((CountryImpact("CN", "spillover", "medium", "Oil-import exposure."), CountryImpact("RU", "spillover", "low", "Energy-market transmission.")))
        impacts.extend((MarketImpact("brent-crude", "direct", "up", "medium", "Supply and shipping-risk transmission."), MarketImpact("wti-crude", "spillover", "up", "medium", "Global oil-price transmission.")))

    ukraine_conflict = matches(text, ("ukraine", "ukrainian", "kyiv", "kiev", "russia", "russian")) and matches(text, CONFLICT_TERMS)
    if ukraine_conflict:
        event_type = "geopolitics_conflict"
        entities.append(Entity("russia-ukraine-war", "Russia–Ukraine war", "conflict", "UA", "subject"))
        countries.extend((CountryImpact("PL", "regional", "high", "Direct regional security and trade exposure."), CountryImpact("DE", "spillover", "medium", "European energy and industrial exposure."), CountryImpact("FR", "spillover", "medium", "European risk and policy transmission.")))
        impacts.extend((MarketImpact("ttf-natural-gas", "spillover", "up", "medium", "European gas-supply risk."), MarketImpact("brent-crude", "spillover", "ambiguous", "low", "Energy-risk premium depends on disruption.")))

    china_tech = matches(text, ("china", "chinese", "beijing")) and matches(text, CHINA_TECH_TERMS) and matches(text, TECHNOLOGY_MARKET_TERMS)
    if china_tech:
        event_type = "technology_industrial_policy"
        entities.append(Entity("china-technology-policy", "China technology policy", "technology", "CN", "subject"))
        countries.extend((CountryImpact("US", "spillover", "medium", "Supply-chain and export-control transmission."), CountryImpact("JP", "spillover", "medium", "Semiconductor equipment exposure."), CountryImpact("KR", "spillover", "medium", "Semiconductor supply-chain exposure.")))
        impacts.extend((MarketImpact("semiconductor-index", "spillover", "ambiguous", "medium", "Technology-policy and supply-chain transmission."), MarketImpact("msci-china", "direct", "ambiguous", "medium", "Domestic technology-sector sensitivity."), MarketImpact("usd-cny", "direct", "ambiguous", "low", "Policy and risk-sentiment channel.")))

    admission = assess(article)
    # Entity mentions establish country context, not a directional oil/gas bet.
    impacts = []
    if admission.get('assetExposure'):
        impacts = [MarketImpact('wti-crude','spillover','ambiguous','medium',admission['assetExposure']['reason'])]
    elif admission['channel'] in ('energy-supply', 'shipping'):
        impacts = [MarketImpact('brent-crude','spillover','ambiguous','medium',admission['reason']), MarketImpact('wti-crude','spillover','ambiguous','medium',admission['reason'])]
    elif admission['channel'] == 'financing' and 'US' in direct:
        impacts = [MarketImpact('us-10y','direct','ambiguous','medium',admission['reason'])]
    elif admission['channel'] == 'trade-policy' and china_tech:
        impacts = [MarketImpact('semiconductor-index','spillover','ambiguous','medium',admission['reason'])]
    if admission['channel'] == 'monetary-policy':
        event_type = 'macro_release'
    elif admission['channel'] in ('energy-supply','shipping'):
        event_type = 'energy_supply'
    elif admission['channel'] == 'financing':
        event_type = 'market_reaction'
        indicators = list(dict.fromkeys([*indicators,'sovereign-10y']))
    release = admission.get('release')
    if release:
        indicator = {'employment':'unemployment-rate','inflation':'cpi','services-pmi':None,'manufacturing-pmi':None,'tankan':None}.get(release['kind'])
        if indicator: indicators = [indicator]
        elif release['kind'] in ('services-pmi','manufacturing-pmi','tankan'): indicators = []
    if admission['disposition'] == 'background':
        countries = [CountryImpact(iso2) for iso2 in direct]
        impacts = []
    scope_rank = {"direct": 3, "regional": 2, "spillover": 1}
    unique_countries: dict[str, CountryImpact] = {}
    for country in countries:
        current = unique_countries.get(country.iso2)
        if current is None or scope_rank[country.scope] > scope_rank[current.scope]:
            unique_countries[country.iso2] = country
    materiality = 5 if event_type == "geopolitics_conflict" else 4 if event_type in {"policy_politics", "technology_industrial_policy", "macro_release"} else 3 if direct else 2
    return list(unique_countries.values()), indicators, event_type, materiality, entities, impacts


def source_score(source_slug: str) -> int:
    return 5 if source_slug in {"federal-reserve-board", "ecb-communications", "bank-of-canada-communications", "reserve-bank-australia-communications", "eu-council-communications", "us-eia-energy", "iaea-news", "federal-register-risk"} else 2 if source_slug == "gdelt-discovery" else 3


def market_moving_decision(article: dict[str, str], event_type: str) -> tuple[bool, str | None]:
    """Return a narrow, explainable publication decision for the active feed.

    Routine statements, speeches, explainers and schedule notices remain in the
    local evidence archive but are not eligible for the market-moving UI.
    """
    headline = article["headline"].lower().strip()
    text = f"{headline} {article.get('summary') or ''}".lower()
    if event_type == "geopolitics_conflict":
        return True, "Conflict event with explicit cross-market transmission rules."
    if event_type == "technology_industrial_policy":
        return True, "China technology or export-control development with supply-chain transmission."
    if event_type == "policy_politics" and article["source_slug"] in OFFICIAL_POLICY_ACTION_SOURCES and not headline.startswith(PROPOSAL_PREFIXES):
        return True, "Concrete policy action; routine political commentary is excluded."
    if event_type == "macro_release" and article["source_slug"] in OFFICIAL_MACRO_RELEASE_SOURCES and not headline.startswith(EXPLAINER_PREFIXES) and matches(text, MACRO_RELEASE_TERMS):
        return True, "Named macro release or policy decision; explainer coverage is excluded."
    return False, None


def research_signal_decision(article: dict[str, str], event_type: str, market_moving: bool) -> tuple[bool, str | None]:
    """Keep an intentionally wider research layer without reopening the noise.

    Political statements and prospective macro developments may change a
    scenario before there is enough evidence to call them market-moving. They
    remain visibly distinct from the strict market-moving tier in the UI.
    """
    if market_moving:
        return True, "Meets the stricter market-moving publication threshold."
    headline = article["headline"].lower().strip()
    text = f"{headline} {article.get('summary') or ''}".lower()
    if event_type == "geopolitics_conflict":
        return True, "Geopolitical development with potential cross-market transmission."
    if event_type in {"policy_politics", "technology_industrial_policy"}:
        return True, "Policy statement or technology development relevant to active scenarios."
    if event_type == "macro_release" and article["source_slug"] in RESEARCH_MACRO_SOURCES and not headline.startswith(EXPLAINER_PREFIXES) and matches(text, MACRO_RELEASE_TERMS):
        return True, "Named macro development retained for directional research, pending market confirmation."
    if article["source_slug"] in RESEARCH_SIGNAL_SOURCES and matches(text, RESEARCH_SIGNAL_TERMS):
        return True, "Official energy, trade, policy or macro communication with a defined research channel."
    return False, None


def upsert_entity(cursor: psycopg.Cursor, entity: Entity, country_ids: dict[str, str]) -> str:
    cursor.execute("""insert into news_entities (slug, name, entity_type, country_id) values (%s, %s, %s, %s) on conflict (slug) do update set name = excluded.name returning id::text""", (entity.slug, entity.name, entity.entity_type, country_ids.get(entity.country_iso2 or "")))
    return cursor.fetchone()[0]


def enrich_event(cursor: psycopg.Cursor, event_id: str, article: dict[str, str], country_ids: dict[str, str], indicator_ids: dict[str, str], instrument_ids: dict[str, str]) -> None:
    countries, indicators, event_type, materiality, entities, impacts = classify(article)
    cursor.execute("update news_event_clusters set event_type = %s, materiality = %s, updated_at = now() where id = %s", (event_type, materiality, event_id))
    for country in countries:
        country_id = country_ids.get(country.iso2)
        if country_id:
            cursor.execute("""insert into news_event_countries (event_id, country_id, relevance, impact_scope, confidence, transmission_note) values (%s, %s, %s, %s, %s, %s) on conflict (event_id, country_id) do update set relevance = excluded.relevance, impact_scope = excluded.impact_scope, confidence = excluded.confidence, transmission_note = coalesce(excluded.transmission_note, news_event_countries.transmission_note)""", (event_id, country_id, 5 if country.scope == "direct" else 3, country.scope, country.confidence, country.note))
    for slug in indicators:
        if slug in indicator_ids:
            cursor.execute("insert into news_event_indicators (event_id, indicator_id, direction) values (%s, %s, 'ambiguous') on conflict do nothing", (event_id, indicator_ids[slug]))
    for entity in entities:
        entity_id = upsert_entity(cursor, entity, country_ids)
        cursor.execute("insert into news_event_entities (event_id, entity_id, role) values (%s, %s, %s) on conflict do nothing", (event_id, entity_id, entity.role))
    for impact in impacts:
        instrument_id = instrument_ids.get(impact.instrument)
        if instrument_id:
            cursor.execute("""insert into news_event_market_impacts (event_id, instrument_id, impact_scope, expected_direction, confidence, transmission_note) values (%s, %s, %s, %s, %s, %s) on conflict (event_id, instrument_id) do update set impact_scope = excluded.impact_scope, expected_direction = excluded.expected_direction, confidence = excluded.confidence, transmission_note = excluded.transmission_note""", (event_id, instrument_id, impact.scope, impact.direction, impact.confidence, impact.note))
    quality = source_score(article["source_slug"])
    # Source quality validates evidence; it must not turn a routine speech into
    # a market-moving event by itself.
    text = f"{article['headline']} {article.get('summary') or ''}".lower()
    policy_decision = matches(text, ("monetary policy decision", "interest rate decision", "rate decision", "fomc statement"))
    systemic = 5 if event_type == "geopolitics_conflict" else 4 if policy_decision or len(countries) >= 3 else 3
    total = round((materiality * 0.60) + (systemic * 0.30) + (quality * 0.10), 2)
    admission = assess(article)
    if article['source_slug']=='us-eia-energy' and article.get('primary_facts'):
        admission['brief']=article['primary_facts'].get('brief')
    admission['policyAreas'] = ['EA'] if article['source_slug'] in ('ecb-communications','eurostat-releases') else []
    admission['affectedCountries'] = [c.iso2 for c in countries]
    market_moving = admission['disposition'] == 'essential'
    market_moving_reason = admission['reason'] if market_moving else None
    research_relevant = admission['disposition'] in ('essential','watch')
    research_relevance_reason = admission['reason'] if research_relevant else None
    cursor.execute("insert into news_editorial_assessments(event_id,rule_version,review_id,payload) values(%s,%s,%s,%s::jsonb)",(event_id,SELECTION_RULES,article.get('review_id'),json.dumps(admission)))
    cursor.execute("""insert into news_event_scores (event_id, source_quality, event_significance, systemic_reach, freshness, total_score, market_moving, market_moving_reason, research_relevant, research_relevance_reason, rationale) values (%s, %s, %s, %s, 5, %s, %s, %s, %s, %s, %s) on conflict (event_id) do update set source_quality = excluded.source_quality, event_significance = excluded.event_significance, systemic_reach = excluded.systemic_reach, freshness = excluded.freshness, total_score = excluded.total_score, market_moving = excluded.market_moving, market_moving_reason = excluded.market_moving_reason, research_relevant = excluded.research_relevant, research_relevance_reason = excluded.research_relevance_reason, rationale = excluded.rationale, calculated_at = now()""", (event_id, quality, materiality, systemic, total, market_moving, market_moving_reason, research_relevant, research_relevance_reason, "Versioned Essential/Context admission is based on an evidenced change and a defined financial channel. Source reliability is separate; no realised price reaction or causal direction is inferred."))


CLASSIFICATION_RULES = SELECTION_RULES

def run(database_url: str) -> None:
    with psycopg.connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("""select a.id,a.headline,a.summary,coalesce(a.published_at,a.normalized_at),s.slug,a.current_revision_id,r.id,r.payload,a.published_at,rv.raw_payload->'primary_facts'
              from news_articles a join raw_documents raw on raw.id=a.raw_document_id join sources s on s.id=raw.source_id
              left join news_item_revisions rv on rv.id=a.current_revision_id
              left join news_classification_state p on p.article_id=a.id
              left join lateral(select id,payload from news_editorial_reviews where article_id=a.id order by checked_at desc,id desc limit 1) r on true
              where p.article_id is null or p.revision_id is distinct from a.current_revision_id or p.rule_version<>%s or p.review_id is distinct from r.id
              order by a.normalized_at,a.id""",(CLASSIFICATION_RULES,))
            rows = cursor.fetchall()
            cursor.execute("select iso2, id::text from countries"); country_ids = dict(cursor.fetchall())
            cursor.execute("select slug, id::text from indicators"); indicator_ids = dict(cursor.fetchall())
            cursor.execute("select slug, id::text from market_instruments"); instrument_ids = dict(cursor.fetchall())
        created = 0
        with connection.cursor() as cursor:
            for article_id, headline, summary, published_at, source_slug, revision_id, review_id, review, publisher_date, primary_facts in rows:
                article = {"headline": headline, "summary": summary, "source_slug": source_slug, "published_at":publisher_date.isoformat() if publisher_date else None, "primary_facts":primary_facts, "review_id":review_id, "review":review}
                # Retain previous classification and pinned publications; retire
                # its current projection rather than mixing stale associations.
                cursor.execute("update news_event_clusters set status='resolved',updated_at=clock_timestamp() where status='open' and id in(select event_id from news_event_articles where article_id=%s)",(article_id,))
                _, _, event_type, materiality, _, _ = classify(article)
                cursor.execute("insert into news_event_clusters(title,event_type,occurred_at,materiality) values(%s,%s,%s,%s) returning id::text",(headline,event_type,published_at,materiality))
                event_id=cursor.fetchone()[0]
                cursor.execute("insert into news_event_articles(event_id,article_id) values(%s,%s)",(event_id,article_id))
                enrich_event(cursor, event_id, article, country_ids, indicator_ids, instrument_ids)
                cursor.execute("insert into news_classification_state(article_id,revision_id,rule_version,review_id) values(%s,%s,%s,%s) on conflict(article_id) do update set revision_id=excluded.revision_id,rule_version=excluded.rule_version,review_id=excluded.review_id,classified_at=clock_timestamp()",(article_id,revision_id,CLASSIFICATION_RULES,review_id))
                created += 1
        connection.commit()
    print(f"Created {created} event clusters and enriched {len(rows)} evidence events")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        sys.exit("DATABASE_URL must be set. See ingestion/.env.example.")
    run(database_url)
