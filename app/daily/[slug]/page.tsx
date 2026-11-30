
import AuthorPublication from "@/components/AuthorPublication";
import {savedPublication} from "@/lib/translation/author.server";
import { notFound } from "next/navigation";
import { dailyNotes } from "@/lib/content";
export function generateStaticParams() { return dailyNotes.map(({ slug }) => ({ slug })); }
export default async function DailyPostPage({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const note = dailyNotes.find((item) => item.slug === slug); if (!note) notFound(); return <article className="page-shell"><AuthorPublication post={await savedPublication('note',note)}/></article>; }

export const dynamic="force-dynamic";
