"""Small public-domain EIA fact enrichment, bounded independently of RSS.

Allowlisted host/path, two recent pages per full RSS response, no login bypass.
Retain numeric facts/hash only, not a duplicate website archive.
"""
import hashlib
import html
import re
from datetime import datetime, timezone
from urllib.parse import urlsplit
from urllib.request import Request,build_opener
from rss_news import PublicRedirect,validate_endpoint,MAX_BYTES,published_at

def oil_facts(data):
    if len(data)>MAX_BYTES:raise ValueError('Primary page exceeds bound')
    text=html.unescape(data.decode('utf-8',errors='replace'))
    text=re.sub(r'<(script|style)\b[^>]*>.*?</\1>',' ',text,flags=re.S|re.I)
    text=re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',text))
    match=re.search(r'EIA (?:forecasts|expects) Brent (?:crude oil )?will average \$(\d+(?:\.\d+)?)/b in (\dQ\d{2}), \$(\d+(?:\.\d+)?)/b (higher|lower) than in last month.s forecast',text,re.I)
    if not match:return None
    price,period,change,direction=match.groups()
    return {'brief':f'EIA forecasts Brent at ${price}/b in {period}, ${change}/b {direction.lower()} than its previous monthly forecast. This is a forecast revision, not an observed future price.','pageHash':hashlib.sha256(data).hexdigest(),'method':'eia-public-domain-facts-v1'}

class EIARedirect(PublicRedirect):
    def redirect_request(self,request,fp,code,msg,headers,newurl):
        if urlsplit(newurl).hostname!='www.eia.gov':raise ValueError('Primary redirect leaves permitted publisher')
        return super().redirect_request(request,fp,code,msg,headers,newurl)

def fetch_page(url):
    validate_endpoint(url)
    with build_opener(EIARedirect()).open(Request(url,headers={'User-Agent':'Muklanovich-Research/0.3 (personal research; EIA facts)'}),timeout=10) as response:
        if urlsplit(response.geturl()).hostname!='www.eia.gov':raise ValueError('Unexpected primary publisher')
        return response.read(MAX_BYTES+1)

def enrich(items,feed_url,fetcher=fetch_page,now=None):
    if urlsplit(feed_url).hostname!='www.eia.gov':return items
    now=now or datetime.now(timezone.utc);budget=2;out=[]
    for item in items:
        item=dict(item);url=item.get('link','');p=urlsplit(url);at=published_at(item.get('pub_date'))
        if budget and at and 0<=(now-at).total_seconds()<=8*86400 and p.hostname=='www.eia.gov' and p.scheme=='https' and re.fullmatch(r'/pressroom/releases/press\d+\.php',p.path) and re.search(r'outlook|winter fuel|forecast',item.get('title',''),re.I):
            budget-=1
            try:
                facts=oil_facts(fetcher(url))
                if facts:item['primary_facts']=facts;item['description']=(item.get('description') or '')+' '+facts['brief']
            except Exception as error:
                # Feed remains usable, but failed enrichment is visible.
                item['enrichment_error']=type(error).__name__
        out.append(item)
    return out
