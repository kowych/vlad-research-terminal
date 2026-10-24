
import I18nText from "@/components/I18nText";
import Link from "next/link";
import { dailyNotes, positions, researchPosts } from "@/lib/content";

const currentFocus = ["USD LIQUIDITY", "FED POLICY", "GOLD / REAL YIELDS", "JPY INTERVENTION RISK"];

export default function Home() {
  return <>
    <section className="mx-auto max-w-7xl px-6 py-24 lg:px-8 lg:py-32">
      <p className="font-mono text-xs tracking-[0.2em] text-zinc-400"><I18nText>{"DATA · MARKETS · TRADING · RESEARCH"}</I18nText></p>
      <h1 className="mt-6 max-w-4xl text-5xl font-medium leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"><I18nText>{"Muklanovich Research"}</I18nText></h1>
      <p className="mt-6 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg"><I18nText>{"Independent research on macroeconomics, market regimes and quantitative frameworks."}</I18nText></p>
      <div className="mt-10 flex flex-wrap gap-3"><Link href="/research" className="terminal-link"><I18nText>{"VIEW RESEARCH →"}</I18nText></Link><Link href="/macro" className="terminal-link"><I18nText>{"EXPLORE MACRO →"}</I18nText></Link><Link href="/journal" className="terminal-link"><I18nText>{"OPEN TRADING JOURNAL →"}</I18nText></Link></div>
    </section>
    <section className="mx-auto max-w-7xl px-6 pb-24 lg:px-8">
      <div className="section-label"><span><I18nText>{"01"}</I18nText></span><h2><I18nText>{"LATEST RESEARCH"}</I18nText></h2><Link href="/research"><I18nText>{"VIEW ALL →"}</I18nText></Link></div>
      {researchPosts.length ? <div>{researchPosts.slice(0, 3).map((post) => <Link className="archive-row" key={post.slug} href={`/research/${post.slug}`}><span><I18nText>{post.status}</I18nText></span><div><h3>{post.title}</h3><p>{post.summary}</p></div><span><I18nText>{post.category}</I18nText></span></Link>)}</div> : <p className="empty-line"><I18nText>{"FIRST RESEARCH PAPER — IN PREPARATION"}</I18nText></p>}
    </section>
    <section className="mx-auto max-w-7xl px-6 pb-24 lg:px-8"><div className="focus-strip"><p><I18nText>{"CURRENT FOCUS"}</I18nText></p><div>{currentFocus.map((item) => <span key={item}><I18nText>{item}</I18nText></span>)}</div></div></section>
    <section className="mx-auto max-w-7xl px-6 pb-24 lg:px-8"><div className="section-label"><span><I18nText>{"02"}</I18nText></span><h2><I18nText>{"DESK STATUS"}</I18nText></h2></div><div className="grid border-l border-t border-zinc-800 sm:grid-cols-3"><div className="metric"><p><I18nText>{"RESEARCH"}</I18nText></p><strong><I18nText>{researchPosts.length.toString().padStart(2, "0")}</I18nText></strong><span><I18nText>{"PUBLISHED PAPERS"}</I18nText></span></div><div className="metric"><p><I18nText>{"DAILY"}</I18nText></p><strong><I18nText>{dailyNotes.length.toString().padStart(2, "0")}</I18nText></strong><span><I18nText>{"MARKET NOTES"}</I18nText></span></div><div className="metric"><p><I18nText>{"POSITIONS"}</I18nText></p><strong><I18nText>{positions.filter((position) => position.status === "ACTIVE").length.toString().padStart(2, "0")}</I18nText></strong><span><I18nText>{"ACTIVE IDEAS"}</I18nText></span></div></div></section>
  </>;
}
