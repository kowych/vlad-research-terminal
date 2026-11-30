'use client';
import {useLanguage} from './LanguageProvider';
import I18nText from './I18nText';
import {AuthorCopy} from './journal/AuthorContent';
import type {ResearchPost,DailyNote} from '@/lib/content';
export function AuthorPublicationSummary({post}:{post:ResearchPost|DailyNote}){
 const {locale}=useLanguage();return <><h2><AuthorCopy record={post} text={post.title} name="title" english={locale==='en'} heading/></h2><p><AuthorCopy record={post} text={post.summary} name="summary" english={locale==='en'}/></p></>;
}
export default function AuthorPublication({post}:{post:ResearchPost|DailyNote}){
 const {locale}=useLanguage(),english=locale==='en';
 const copy=(text:string,name:string,heading=false)=><AuthorCopy record={post} text={text} name={name} english={english} heading={heading}/>;
 return <><header className="border-b border-zinc-800 pb-10 sm:pb-14"><p className="font-mono text-xs text-zinc-500">{'category' in post?post.category:post.tags.join(' / ')} · <time>{post.publishedAt}</time></p><h1 className="mt-5 text-4xl font-medium tracking-tight sm:text-5xl">{copy(post.title,'title',true)}</h1><p className="mt-5 max-w-2xl text-base leading-7 text-zinc-400">{copy(post.summary,'summary')}</p></header>{'thesis' in post&&<div className="article-grid"><section><p className="article-label"><I18nText>CORE THESIS</I18nText></p><p className="article-copy">{copy(post.thesis,'thesis')}</p></section><section><p className="article-label"><I18nText>CATALYSTS</I18nText></p><ul className="article-list">{post.catalysts.map((c,i)=><li key={i}>{copy(c,'catalyst'+i)}</li>)}</ul></section><section><p className="article-label"><I18nText>INVALIDATION</I18nText></p><p className="article-copy">{copy(post.invalidation,'invalidation')}</p></section></div>}</>;
}
