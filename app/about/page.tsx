import I18nText from '@/components/I18nText';
import Link from 'next/link';
import AboutImage from './AboutImage';
import styles from './about.module.css';

// About (owner-approved 15 Dec 2026): the name and one line sit next to a real replayed trade; everything else is a short label.
const IDEA='/journal/?instrument=eur-aud&month=2026-12&idea=7b07312b-d66c-4917-a251-def8cc178720#idea-7b07312b-d66c-4917-a251-def8cc178720';
const FACTS:[string,string][]=[['21 markets','prices and economic releases'],['9 central banks','policy rates'],['No hindsight','every value keeps its date']];
const STEPS=['Collect data','Check dates','Write my reasoning','Trade and record'];
export const metadata={title:'About',description:'Uladzislau Muklanovich — data analytics, automation and Applied AI. Research is a market research system I designed and use for my own trading.'};
export default function AboutPage(){return <article className={styles.page}>
 <header className={styles.hero}>
  <div className={styles.intro}>
   <h1>Uladzislau<br/>Muklanovich</h1>
   <p className={styles.specialism}><I18nText>{"Data analytics · Automation · Applied AI"}</I18nText></p>
   <p className={styles.lead}><I18nText>{"I build data systems people can trust. Research is the proof."}</I18nText></p>
   <p className={styles.why}><I18nText>{"I use it in my own trading to make better decisions and review them honestly."}</I18nText></p>
  </div>
  <figure className={styles.figure}>
   <Link href={IDEA} className={styles.frame}><AboutImage name="machine" wide={[2464,1224]} narrow={[674,815]} alt="Trading journal replay: EUR/AUD short at step 8 of 8, with the trade map, entries, stop, target and a +2.31% result."/></Link>
   <figcaption><I18nText>{"A real EUR/AUD trade, replayed with only what was known at each step."}</I18nText> <Link href={IDEA}><I18nText>{"Replay it"}</I18nText><span aria-hidden="true"> →</span></Link></figcaption>
  </figure>
 </header>
 <ul className={styles.facts}>{FACTS.map(([fact,note])=><li key={fact}><strong><I18nText>{fact}</I18nText></strong><span><I18nText>{note}</I18nText></span></li>)}</ul>
 <section className={styles.how} aria-labelledby="how-title">
  <h2 id="how-title"><I18nText>{"How it works"}</I18nText></h2>
  <ol>{STEPS.map(step=><li key={step}><I18nText>{step}</I18nText></li>)}</ol>
 </section>
 <p className={styles.role}><span className={styles.eyebrow}><I18nText>{"My role"}</I18nText></span> <I18nText>{"I designed Research end to end: workflow, market rules and data checks. I review data sources and AI results, and direct the AI coding assistants that build and test it."}</I18nText></p>
 <nav className={styles.next} aria-label="Next">
  <Link href="/journal" className={styles.primary}><I18nText>{"Read the trading journal"}</I18nText><span aria-hidden="true">→</span></Link>
  <a href="https://www.linkedin.com/in/uladzislmuklan/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
  <a href="https://github.com/kowych" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
 </nav>
</article>;}
