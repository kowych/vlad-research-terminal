import 'server-only';
import type {query} from '@/lib/database';
import {POLICY_PUBLISHERS,POLICY_HEADLINE_PATTERN,selectPolicyContext,type PolicyItem} from './currency-policy-context';
export async function currencyPolicyContext(client:{query:typeof query},currency:string,cutoff:string){
 const sources=POLICY_PUBLISHERS[currency]?.sources??[];
 if(!sources.length)return {items:[],status:'unsupported-feed',sources};
 const health=(await client.query<{checkedAt:string|null;error:string|null}>(`select max(last_success_at)::text "checkedAt",max(last_error) error from news_feeds f join sources s on s.id=f.source_id where f.active and s.active and s.slug=any($1::text[])`,[sources])).rows[0];
 const {rows}=await client.query<PolicyItem>(`select * from(select distinct on(r.article_id) r.id::text,s.slug "sourceSlug",r.headline,r.summary,r.original_url url,r.published_at::text "publishedAt",r.known_at::text "knownAt",f.last_success_at::text "checkedAt",r.date_quality "dateQuality" from news_item_revisions r join news_feeds f on f.id=r.feed_id join sources s on s.id=f.source_id where s.slug=any($1::text[]) and s.source_type='official' and s.active and f.active and r.date_quality='publisher' and r.headline~*$3 and r.known_at<=$2 and r.published_at<=$2 and r.published_at>=$2::timestamptz-interval '180 days' order by r.article_id,r.known_at desc,r.id desc)x order by "publishedAt" desc limit 100`,[sources,cutoff,POLICY_HEADLINE_PATTERN.replaceAll('(?:','(')]);
 const items=selectPolicyContext(currency,rows,cutoff);
 return {items,status:items.length?'retained-excerpts':health?.checkedAt&&Date.parse(cutoff)-Date.parse(health.checkedAt)<=72*3600000?'no-dated-policy-excerpt':'stale-or-missing',sources};
}
