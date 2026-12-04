import I18nText from '@/components/I18nText';
import Link from 'next/link';
import type {CSSProperties} from 'react';
import styles from './about.module.css';
import RevealOnView from './RevealOnView';

const STEPS: [string, string, string][] = [
 ['Collect', '21 markets · 9 central banks', 'Prices, economic releases and policy rates, each with its source and date.'],
 ['Check', 'No hindsight', 'Every number keeps the moment it appeared. A review from 3 Nov sees only what was published by 3 Nov, nothing that came out later.'],
 ['Think', 'My reasoning in Notion', 'Each market note reaches the journal with the context known at that moment.'],
 ['Scenarios', 'AI vs simple rules', 'AI builds scenarios from that context and my notes, including the case against, and is scored against simple rules.'],
 ['Chart', 'Trading journal', 'I test the scenarios on the chart and record the decision and its outcome.'],
];
export const metadata={title:'About',description:'Uladzislau Muklanovich — data analytics, automation and Applied AI projects. Explore Research, my personal market research workspace.'};
export default function AboutPage(){return <article className={styles.page}>
 <p className={styles.eyebrow}><I18nText>{"About the author"}</I18nText></p>
 <header className={styles.hero}>
  <div><h1>Uladzislau<br/>Muklanovich</h1><p className={styles.specialism}><I18nText>{"Data analytics · Automation · Applied AI"}</I18nText></p></div>
  <div><p className={styles.lead}><I18nText>{"I build data workflows people can trust: every number sourced, timestamped and checked. Research is the proof: a market research system I designed and use for my own trading decisions."}</I18nText></p></div>
 </header>
 <section id="research-case" className={styles.case} aria-labelledby="case-lead">
  <p className={styles.eyebrow}><I18nText>{"Case study · Personal project"}</I18nText></p><h2 id="case-lead" className={styles.caseLead}><I18nText>{"Research: a market research workspace that remembers what was known, and when."}</I18nText></h2>
  <figure className={styles.pipelineFigure}>
   <figcaption className={styles.eyebrow}><I18nText>{"How it works"}</I18nText></figcaption>
   {/* Without JS nothing would release the paused animation, so show it running. */}
   <noscript><style>{`[data-wait],[data-wait] *,[data-wait]::after,[data-wait] *::before{animation-play-state:running!important}`}</style></noscript>
   <div className={styles.pipeline} style={{'--n': STEPS.length} as CSSProperties} data-wait>
    <RevealOnView/>
    <span className={styles.pipelineTrack} aria-hidden="true"><span className={styles.pipelineDot}/></span>
    <ol>
    {STEPS.map(([step, value, text], i) => <li key={step} style={{'--i': i} as CSSProperties}>
     <span className={styles.stepNo}>{String(i + 1).padStart(2, '0')} · <I18nText>{step}</I18nText></span>
     <strong><I18nText>{value}</I18nText></strong>
     <p><I18nText>{text}</I18nText></p>
    </li>)}
    </ol>
   </div>
  </figure>
  <div className={styles.caseNarrative}>
   <div><h3><I18nText>{"The problem"}</I18nText></h3><p><I18nText>{"Prices, releases and news live in different places. By the time a decision is reviewed, the context behind it is gone."}</I18nText></p></div>
   <div><h3><I18nText>{"The solution"}</I18nText></h3><p><I18nText>{"One workspace that keeps data, calculations, AI review and the journal together, as they stood at the moment of each decision."}</I18nText></p></div>
   <div><h3><I18nText>{"My role"}</I18nText></h3><p><I18nText>{"I designed the product: workflow, market rules and acceptance criteria. I review data and AI results and direct AI coding assistants to build it."}</I18nText></p></div>
  </div>
 </section>
 <section className={styles.section} aria-labelledby="skills-title"><h2 id="skills-title"><I18nText>{"What I bring"}</I18nText></h2><div className={styles.skillsGrid}>
  <div><h3><I18nText>{"Data quality & analysis"}</I18nText></h3><p><I18nText>{"Point-in-time data with a source for every value. Gaps stay visible instead of being quietly filled."}</I18nText></p></div><div><h3><I18nText>{"Workflow automation"}</I18nText></h3><p><I18nText>{"Data refreshes with retries, spending limits and safe recovery, so routine work runs the same way every time."}</I18nText></p></div><div><h3><I18nText>{"Applied AI"}</I18nText></h3><p><I18nText>{"Clear inputs, cited sources, and results measured against simple baselines and their cost."}</I18nText></p></div>
 </div></section>
 <nav className={styles.next} aria-label="Next">
  <Link href="/journal" className={styles.primary}><I18nText>{"Read the trading journal"}</I18nText><span aria-hidden="true">→</span></Link>
  <a href="https://www.linkedin.com/in/uladzislmuklan/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
  <a href="https://github.com/kowych" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
 </nav>
</article>;}
