import I18nText from "@/components/I18nText";
import Link from "next/link";

export default function Home() {
  return <section className="mx-auto max-w-7xl px-6 py-24 lg:px-8 lg:py-32">
      <p className="font-mono text-xs tracking-[0.2em] text-zinc-400"><I18nText>{"DATA · MARKETS · TRADING · RESEARCH"}</I18nText></p>
      <h1 className="mt-6 max-w-4xl text-5xl font-medium leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"><I18nText>{"Muklanovich Research"}</I18nText></h1>
      <p className="mt-6 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg"><I18nText>{"Independent research on macroeconomics, market regimes and quantitative frameworks."}</I18nText></p>
      <div className="mt-10 flex flex-wrap gap-3"><Link href="/macro" className="terminal-link"><I18nText>{"EXPLORE MACRO →"}</I18nText></Link><Link href="/journal" className="terminal-link"><I18nText>{"OPEN TRADING JOURNAL →"}</I18nText></Link></div>
    </section>;
}
