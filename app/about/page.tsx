import I18nText from '@/components/I18nText';
import Link from 'next/link';
import type {CSSProperties} from 'react';
import styles from './about.module.css';
import RevealOnView from './RevealOnView';

const STEPS: [string, string, string][] = [
 ['Collect', '21 markets · 9 central banks', 'Prices, economic releases and policy rates, saved with source dates.'],
 ['Check', '0 of 3,205', 'Labels checked for look-ahead: every value keeps the time it became known.'],
 ['Think', 'My reasoning in Notion', 'I talk through every thought about the market in Notion; each note lands in the journal with the context known at that moment.'],
 ['Scenarios', 'AI vs simple rules', 'AI, knowing the context and my reasoning, builds scenarios, including the case against them, and is scored against simple rules.'],
 ['Chart', 'Trading journal', 'I check the scenarios on the chart and record the decision and its outcome.'],
];
export const metadata={title:'About',description:'Uladzislau Muklanovich — data analytics, automation and Applied AI projects. Explore Research, my personal market research workspace.'};
export default function AboutPage(){return <article className={styles.page}>
 <p className={styles.eyebrow}><I18nText>{"About the author"}</I18nText></p>
 <header className={styles.hero}>
  <div><h1>Uladzislau<br/>Muklanovich</h1><p className={styles.specialism}><I18nText>{"Data analytics · Automation · Applied AI projects"}</I18nText></p></div>
  <div><p className={styles.lead}><I18nText>{"I focus on reliable data and repeatable workflows. In Research, I apply my background in analytics and automation to a practical AI workflow for market research."}</I18nText></p></div>
 </header>
 <section id="research-case" className={styles.case} aria-labelledby="case-lead">
  <p className={styles.eyebrow}><I18nText>{"Selected work · Personal project"}</I18nText></p><h2 id="case-lead" className={styles.caseLead}><I18nText>{"Research: a market research workspace that remembers what was known, and when."}</I18nText></h2>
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
   <div><h3><I18nText>{"The problem"}</I18nText></h3><p><I18nText>{"Market research combines prices, economic releases and news. Reviewing them separately makes it difficult to preserve the context behind a decision."}</I18nText></p></div>
   <div><h3><I18nText>{"The solution"}</I18nText></h3><p><I18nText>{"A personal workspace that brings saved data, calculations and AI analysis into one review, with a journal for following ideas over time."}</I18nText></p></div>
   <div><h3><I18nText>{"My role"}</I18nText></h3><p><I18nText>{"I define the workflow, market rules and acceptance criteria, and review data and AI results. I use AI assistants to develop the code."}</I18nText></p></div>
  </div>
 </section>
 <section className={styles.section} aria-labelledby="skills-title"><h2 id="skills-title"><I18nText>{"What I work on"}</I18nText></h2><div className={styles.skillsGrid}>
  <div><h3><I18nText>{"Data quality & analysis"}</I18nText></h3><p><I18nText>{"Checking consistency, investigating missing data and keeping the source and reporting context clear."}</I18nText></p></div><div><h3><I18nText>{"Workflow automation"}</I18nText></h3><p><I18nText>{"Defining repeatable steps, exceptions and checks for recurring data work."}</I18nText></p></div><div><h3><I18nText>{"Applied AI projects"}</I18nText></h3><p><I18nText>{"Defining useful inputs and response criteria, reviewing failures and improving the workflow through saved examples."}</I18nText></p></div>
 </div></section>
 <nav className={styles.next} aria-label="Next">
  <Link href="/journal" className={styles.primary}><I18nText>{"Read the trading journal"}</I18nText><span aria-hidden="true">→</span></Link>
  <a href="https://www.linkedin.com/in/uladzislmuklan/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
  <a href="https://github.com/kowych" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
 </nav>
</article>;}
