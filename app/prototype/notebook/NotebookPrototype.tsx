"use client";
import {useLanguage} from '@/components/LanguageProvider';

import Link from "next/link";
import { useState } from "react";
import MonthlyJournal from "./MonthlyJournal";
import styles from "./NotebookPrototype.module.css";

type Screen = "feed" | "read" | "trade";
type Category = "All notes" | "Trading" | "Process";

// Fictional design copy, deliberately separate from lib/content.ts and Positions.
const samples = [
  {
    id: "before-the-entry", category: "Trading", title: "Before the entry.",
    summary: "The chart is only part of the story. Leave a record of the idea while the outcome is still unknown.",
    intro: "A trade begins before the order. It begins with something worth writing down.",
    sections: [
      ["Keep the original thought", "What caught my attention? What would have to happen next? A short note can hold the reasoning that a chart alone cannot show."],
      ["Give uncertainty a place", "The useful part is not a confident prediction. It is an honest record of what is known, what is assumed, and what would change the idea."],
      ["Return after the trade", "The original note and the later reflection belong together. Reading them side by side makes it easier to see what changed in the market, and what changed in the decision."],
    ],
  },
  {
    id: "keep-the-thesis", category: "Process", title: "Let the thesis stay visible.",
    summary: "A short reason, a chart, and a clear point of doubt. Enough context to understand a decision later.",
    intro: "A useful record is one you can return to without reconstructing the whole day.",
    sections: [
      ["Start with the reason", "Write the thought in ordinary words. The purpose of the note is to preserve the decision, not to make it sound more certain."],
      ["Put the chart beside it", "A chart shows what was visible. The note explains what mattered. Together they give a future review something concrete to work with."],
      ["Keep it easy to revisit", "A record does not need every available field. It needs enough context to explain the idea when the details are no longer fresh."],
    ],
  },
  {
    id: "after-the-trade", category: "Process", title: "The part after the trade.",
    summary: "Leave room for the review. What happened, what held up, and what to carry into the next decision.",
    intro: "The outcome closes the trade. The reflection keeps the record useful.",
    sections: [
      ["Compare the idea with the event", "Return to the original reason before rewriting it in light of the result. What happened, and what had been expected?"],
      ["Record the missing pieces", "An unknown result is still unknown. A reflection can be useful without a complete set of performance numbers."],
      ["Leave one concrete next action", "Keep the review short enough to use. A specific observation is easier to return to than a general verdict about the whole day."],
    ],
  },
] as const;

const href = (screen: Screen, post = "before-the-entry") =>
  `/prototype/notebook?${new URLSearchParams({ screen, ...(screen === "feed" ? {} : { post }) })}`;

function Arrow() {
  return <span aria-hidden="true">↗</span>;
}

function ChartStudy({ compact = false }: { compact?: boolean }) {
  const closes = [125, 118, 136, 128, 107, 111, 94, 103, 84, 91, 104, 97, 114, 120, 109, 102, 87, 91, 73, 62, 70, 53, 60, 76, 67, 49, 57, 42, 50, 37];
  return (
    <figure className={`${styles.chart} ${compact ? styles.compactChart : ""}`}>
      <div className={styles.chartHeading}><span>CHART STUDY</span><span>SCHEMATIC / NO MARKET DATA</span></div>
      <svg viewBox="0 0 700 210" role="img" aria-label="Illustrative candlestick drawing. No real prices, instrument or market data.">
        {[40, 85, 130, 175].map(y => <line key={y} x1="15" x2="685" y1={y} y2={y} stroke="currentColor" opacity=".12" />)}
        <rect x="18" y="140" width="660" height="22" fill="#d5b887" opacity=".09" />
        <line x1="18" x2="678" y1="140" y2="140" stroke="#d5b887" strokeDasharray="4 7" opacity=".45" />
        {closes.map((close, i) => {
          const open = i ? closes[i - 1] : 133;
          const up = close < open;
          return <g key={i} stroke={up ? "#bed0c1" : "#798b80"} fill={up ? "#bed0c1" : "#263d32"}>
            <line x1={25 + i * 22} x2={25 + i * 22} y1={Math.min(open, close) - 9} y2={Math.max(open, close) + 10} />
            <rect x={20 + i * 22} y={Math.min(open, close)} width="10" height={Math.max(3, Math.abs(open - close))} />
          </g>;
        })}
        <text x="20" y="199" fill="currentColor" opacity=".6" fontSize="10" letterSpacing="2">CONTEXT</text>
        <text x="590" y="199" fill="currentColor" opacity=".6" fontSize="10" letterSpacing="2">OBSERVATION</text>
      </svg>
      {!compact && <figcaption>Illustration for layout review. Replace with your own chart.</figcaption>}
    </figure>
  );
}

export default function NotebookPrototype({ screen, postId, month }: { screen: Screen; postId: string; month?: string }) {
  const {locale,t}=useLanguage();
  const post = samples.find(item => item.id === postId) ?? samples[0];
  const [category, setCategory] = useState<Category>("All notes");
  const [search, setSearch] = useState("");
  const filtered = samples.filter(item => (category === "All notes" || item.category === category)
    && `${item.title} ${item.summary}`.toLowerCase().includes(search.trim().toLowerCase()));

  return <div data-notebook-prototype className={`${styles.prototype} ${screen==='trade'?styles.journalScreen:''}`} lang={screen==='trade'?locale:'en'}>
    <div className={styles.reviewBar}>
      <span className={styles.reviewLabel}>{t('Development demo')} <b>02</b></span>
      <nav aria-label="Prototype screens" data-notebook-nav>
        {([["feed", "01", "Feed"], ["read", "02", "Reading"], ["trade", "03", "Demo journal"]] as const).map(([key, number, label]) =>
          <Link key={key} prefetch={false} href={href(key, post.id)} aria-current={screen === key ? "page" : undefined}><span>{number}</span> {t(label)}</Link>)}
      </nav>
      <Link prefetch={false} href="/" className={styles.exit}>{t('Exit preview')} ↗</Link>
    </div>

    <div className={styles.site}>
      <header className={styles.header}>
        <Link prefetch={false} href={href("feed")} className={styles.brand}><span className={styles.monogram}>m.</span><span>Muklanovich<span className={styles.brandSub}>RESEARCH & NOTES</span></span></Link>
        <nav aria-label="Notebook navigation" data-notebook-nav className={styles.navigation}>
          <Link prefetch={false} href={href("feed")} aria-current={screen !== "trade" ? "page" : undefined}>{t('Demo posts')}</Link>
          <Link prefetch={false} href={href("trade", post.id)} aria-current={screen === "trade" ? "page" : undefined}>{t('Demo journal')} <span aria-hidden="true">↗</span></Link>
          <details className={styles.tools}><summary>{t('Tools')} <span aria-hidden="true">+</span></summary><div>
            {[ ["/daily", "Daily"], ["/macro", "Macro"], ["/journal", "Trading Journal"], ["/research", "Research"], ["/about", "About"] ].map(([url, label]) => <Link prefetch={false} key={url} href={url}>{t(label)} ↗</Link>)}
          </div></details>
        </nav>
      </header>

      {screen === "feed" && <>
        <section className={styles.hero}>
          <div><p className={styles.eyebrow}>VLAD MUKLANOVICH / A MARKET NOTEBOOK</p><h1>A record of thinking<br />in <em>markets.</em></h1><p className={styles.heroCopy}>Ideas before the entry. Decisions in the moment.<br className={styles.desktopBreak} /> Reflections worth coming back to.</p></div>
          <div className={styles.heroAside}><span className={styles.asideIndex}>THE THREAD</span><ol><li><span>01</span> A thought</li><li><span>02</span> A trade</li><li><span>03</span> A reflection</li></ol><p>Keep the reasoning.<br />See what changed.</p></div>
        </section>

        <section className={styles.feed} aria-labelledby="notes-heading">
          <div className={styles.sectionHeading}><h2 id="notes-heading">The notebook <span>/</span></h2><span>LAYOUT SAMPLES · NOT PUBLISHED POSTS</span></div>
          <div className={styles.feedControls}><div role="group" aria-label="Filter notes">{(["All notes", "Trading", "Process"] as const).map(value => <button type="button" key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>)}</div><label className={styles.search}><span aria-hidden="true">⌕</span><span className={styles.srOnly}>Search sample notes</span><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a note…" /></label></div>
          {filtered.map((item, index) => <article className={`${styles.postRow} ${index === 0 ? styles.featured : ""}`} key={item.id}>
            <div className={styles.postMeta}><span>{item.category}</span><span>Sample {String(samples.indexOf(item) + 1).padStart(2, "0")}</span></div>
            <div className={styles.postBody}><h3><Link prefetch={false} href={href("read", item.id)}>{item.title} <Arrow /></Link></h3><p>{item.summary}</p><Link prefetch={false} className={styles.readLink} href={href("read", item.id)}>Read the note <span aria-hidden="true">→</span></Link></div>
            {index === 0 ? <Link prefetch={false} href={href("read", item.id)} className={styles.chartLink} aria-label={`Read ${item.title}`}><ChartStudy compact /></Link> : <span className={styles.rowNumber}>0{samples.indexOf(item) + 1}</span>}
          </article>)}
          {!filtered.length && <div className={styles.empty}><h3>No notes found.</h3><p>Try another word or category.</p><button type="button" onClick={() => { setSearch(""); setCategory("All notes"); }}>Clear filters ↗</button></div>}
        </section>
      </>}

      {screen === "read" && <article className={styles.reading}>
        <Link prefetch={false} href={href("feed")} className={styles.back}>← All notes</Link>
        <header className={styles.articleHeader}><p className={styles.eyebrow}>{post.category} <span> / </span> SAMPLE COPY · NOT A PUBLISHED POST</p><h1>{post.title}</h1><p className={styles.articleIntro}>{post.intro}</p><div className={styles.byline}><span className={styles.avatar}>m.</span><span>Vlad Muklanovich<small>Author placement · example text below</small></span></div></header>
        <div className={styles.articleLayout}><aside className={styles.articleRail}><span className={styles.eyebrow}>IN THIS NOTE</span><nav aria-label="Article sections" data-notebook-nav>{post.sections.map(([title], i) => <a key={title} href={`#note-section-${i}`}>{title}</a>)}</nav><span className={styles.railFoot}>THOUGHT → TRADE → REFLECTION</span></aside><div className={styles.prose}>
          {post.sections.map(([title, body], i) => <section key={title} id={`note-section-${i}`}><h2>{title}</h2><p>{body}</p>{i === 0 && <ChartStudy />}{i === 1 && <blockquote>Write down the reason before the outcome rewrites it.<cite>Illustrative copy</cite></blockquote>}</section>)}
          <div className={styles.connection}><div><span className={styles.eyebrow}>TAKE THE NEXT STEP</span><h3>From a thought to a trade.</h3><p>Carry this note into a trade entry.</p></div><Link prefetch={false} href={href("trade", post.id)}>Record a trade <Arrow /></Link></div>
          <p className={styles.sampleNote}>All text on this screen is fictional layout copy, not an attributed view or trading advice.</p>
        </div></div>
      </article>}

      {screen === "trade" && <MonthlyJournal initialMonth={month}/>}

      <footer className={styles.footer} data-notebook-footer><span>MUKLANOVICH RESEARCH <span aria-hidden="true">↗</span></span><p>{t('Interactive prototype · demo data · no publication or database writes')}</p><Link prefetch={false} href="/journal">{t('Open saved Trading Journal ↗')}</Link></footer>
    </div>
  </div>;
}
