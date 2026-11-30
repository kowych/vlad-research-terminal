
import AuthorPublication from "@/components/AuthorPublication";
import {savedPublication} from "@/lib/translation/author.server";
import { notFound } from "next/navigation";
import { researchPosts } from "@/lib/content";

export function generateStaticParams() { return researchPosts.map(({ slug }) => ({ slug })); }
export default async function ResearchPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = researchPosts.find((item) => item.slug === slug);
  if (!post) notFound();
  return <article className="page-shell"><AuthorPublication post={await savedPublication('research',post)}/></article>;
}

export const dynamic="force-dynamic";
