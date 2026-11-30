"""Shared named-country vocabulary for metadata classification; no price inference."""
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
