"""Bounded official policy feeds; shared RSS storage/cadence, no AI or article crawl."""
import json
from pathlib import Path
from rss_news import run
REGISTRY=json.loads((Path(__file__).resolve().parents[1]/'data/currency-policy-publishers.json').read_text())
SOURCES=sorted({s for p in REGISTRY.values() for s in p['sources']})
def refresh(database_url,heartbeat=lambda *_:None,collector=run):
 result={'checked':0,'failed':0,'skipped':0,'unsupported':[c for c,p in REGISTRY.items() if not p['sources']]}
 for n,source in enumerate(SOURCES):
  heartbeat(source,n,len(SOURCES))
  try:
   state=collector(database_url,source)
   result['failed']+=bool(state.get('failed'))
   result['skipped']+=not state.get('completed') and not state.get('failed')
   result['checked']+=bool(state.get('completed'))
  except Exception:result['failed']+=1
 heartbeat('complete',len(SOURCES),len(SOURCES))
 return result
