import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import TradeCanvasDisclosure from "@/components/TradeCanvasDisclosure";
import { positions } from "@/lib/content";

type PositionPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return positions.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PositionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const position = positions.find((item) => item.slug === slug);
  return { title: position ? `${position.instrument} · ${position.openedAt}` : "Position" };
}

export default async function PositionPage({ params }: PositionPageProps) {
  const { slug } = await params;
  const position = positions.find((item) => item.slug === slug);
  if (!position) notFound();

  return <article className="page-shell trade-case-page">
    <Link href="/positions" className="back-link">← POSITION BOOK</Link>
    <PageHeader number="03 / 01" eyebrow={`TRADE CASE · ${position.openedAt}`} title={position.instrument} description="A working public record. Performance is intentionally not published." />

    <section className="trade-facts" aria-label="Trade facts">
      <div><p>OPENED</p><strong>{position.openedAt}</strong></div>
      <div><p>DIRECTION</p><strong>{position.direction}</strong></div>
      <div><p>HORIZON</p><strong>{position.horizon}</strong></div>
      <div><p>RISK</p><strong>{position.risk}</strong></div>
      <div><p>STATUS</p><strong>{position.status}</strong></div>
    </section>

    <div className="trade-detail-grid">
      <section className="trade-detail-section">
        <p className="article-label">DESCRIPTION</p>
        <p className="article-copy">{position.description}</p>
      </section>
      <section className="trade-detail-section">
        <p className="article-label">TRADE THESIS</p>
        <p className="article-copy">{position.thesis}</p>
      </section>
      <section className="trade-detail-section">
        <p className="article-label">INVALIDATION</p>
        <p className="article-copy">{position.invalidation}</p>
      </section>
    </div>

    {position.dashboard && <TradeCanvasDisclosure src={position.dashboard.canvasSrc} width={position.dashboard.width} height={position.dashboard.height} label={position.dashboard.label} />}

    <section className="trade-follow-ups">
      <div className="section-label"><span>FOLLOW-UPS</span><h2>TRADE JOURNAL</h2></div>
      {position.followUps.length ? <ol>{position.followUps.map((followUp) => <li key={`${followUp.date}-${followUp.title}`}><p>{followUp.date}</p><div><h3>{followUp.title}</h3><span>{followUp.note}</span></div></li>)}</ol> : <p className="trade-empty">NO FOLLOW-UPS YET.</p>}
    </section>
  </article>;
}
