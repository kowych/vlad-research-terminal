
import {savedPublication} from "@/lib/translation/author.server";
import {AuthorPublicationSummary} from "@/components/AuthorPublication";
import I18nText from "@/components/I18nText";
import Link from "next/link";
import EmptyArchive from "@/components/EmptyArchive";
import PageHeader from "@/components/PageHeader";
import { researchPosts } from "@/lib/content";
import {isOwner} from '@/lib/positions/owner.server';
import {cookies} from 'next/headers';
import {LANGUAGE_COOKIE} from '@/lib/i18n';

export const metadata = { title: "Research" };
export default async function ResearchPage() {
  const owner=await isOwner(),ru=(await cookies()).get(LANGUAGE_COOKIE)?.value==='ru';
  const posts=await Promise.all(researchPosts.map(p=>savedPublication('research',p)));
  return <section className="page-shell"><PageHeader title="Research" description="Long-form market and macro research. Each paper records the thesis, catalysts, invalidation and status." />
    {owner&&<Link className="mt-8 inline-block underline underline-offset-4" href="/research/assistant">{ru?'AI-обзор':'AI review'}</Link>}
    <div className="mt-10">{posts.length ? posts.map((post) => <Link key={post.slug} href={`/research/${post.slug}`} className="archive-row"><span><I18nText>{post.status}</I18nText></span><div><AuthorPublicationSummary post={post}/></div><span><I18nText>{post.category}</I18nText><br /><I18nText>{post.publishedAt}</I18nText></span></Link>) : <EmptyArchive label="NO PAPERS PUBLISHED" detail="New research will appear here with a clear thesis, scenario framework, supporting data and explicit invalidation conditions." />}</div>
  </section>;
}

export const dynamic="force-dynamic";
