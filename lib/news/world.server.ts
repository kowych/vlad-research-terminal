import 'server-only';
import {query} from '../database';
import {countries} from '../../data/countries';
import {worldTopics,type WorldArticle} from './world';
type Row={id:string;title:string;summary:string|null;url:string;source:string;published_at:string|null;known_at:string};
const aliases:Record<string,string[]>= {FR:['France','French','Paris','Marseille'],US:['United States','American'],GB:['United Kingdom','British'],RU:['Russia','Russian'],UA:['Ukraine','Ukrainian'],IR:['Iran','Iranian'],JP:['Japan','Japanese'],CN:['China','Chinese']};
const escape=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function mentionedCountries(text:string){return countries.filter(c=>new RegExp('\\b(?:'+[c.name,...(aliases[c.iso2]??[])].map(escape).join('|')+')\\b','i').test(text)).map(c=>c.iso2);}
export async function readWorldNews({country='',search='',period='week',asOf=new Date().toISOString()}:{country?:string;search?:string;period?:string;asOf?:string}={},run:typeof query=query){
 if(country&&!countries.some(c=>c.iso2===country)||!['day','week','month','retained'].includes(period)||search.length>120||!Number.isFinite(Date.parse(asOf)))throw RangeError('Invalid world-news filter');
 const window=period==='day'?1:period==='week'?7:period==='month'?31:45;
 const countryPattern=country?'\\m(?:'+[countries.find(c=>c.iso2===country)!.name,...(aliases[country]??[])].map(escape).join('|')+')\\M':null;
 const result=await run<Row>(`
  with retained as (
   select a.id::text,coalesce(rv.headline,a.headline) title,case when rv.id is not null then rv.summary else a.summary end summary,
    coalesce(rv.original_url,r.original_url) url,s.name source,
    case when rv.id is not null then case when rv.date_quality='publisher' then rv.published_at end else r.source_published_at end published_at,
    coalesce(rv.known_at,a.normalized_at) known_at
   from news_articles a join raw_documents r on r.id=a.raw_document_id join sources s on s.id=r.source_id
   left join lateral(select * from news_item_revisions where article_id=a.id and known_at<=$1 order by known_at desc,id desc limit 1) rv on true
   where a.normalized_at<=$1 and r.retrieved_at<=$1 and a.review_status<>'rejected' and s.source_type in ('news','official','international','market')
  ) select id,title,summary,url,source,published_at::text,known_at::text from retained
  where coalesce(published_at,known_at)>=$1::timestamptz-$2::int*interval '1 day'
    and (published_at is null or published_at<=$1)
    and ($3::text is null or (title||' '||coalesce(summary,''))~*$3)
    and ($4='' or strpos(lower(title||' '||coalesce(summary,'')),lower($4))>0)
  order by coalesce(published_at,known_at) desc,id limit 301`,[asOf,window,countryPattern,search]);
 const articles:WorldArticle[]=result.rows.slice(0,300).map(r=>({id:r.id,title:r.title,summary:r.summary,url:r.url,source:r.source,publishedAt:r.published_at?new Date(r.published_at).toISOString():null,knownAt:new Date(r.known_at).toISOString(),countryMentions:mentionedCountries(r.title+' '+(r.summary??''))}));
 return {asOf,period,country,search,topics:worldTopics(articles),truncated:result.rows.length>300};
}
