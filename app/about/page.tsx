import I18nText from '@/components/I18nText';
import styles from './about.module.css';
export const metadata={title:'About',description:'Uladzislau Muklanovich — data analytics, automation and Applied AI projects. Explore Research, my personal market research workspace.'};
export default function AboutPage(){return <article className={styles.page}>
 <p className={styles.eyebrow}><I18nText>{"About the author"}</I18nText></p>
 <header className={styles.hero}>
  <div><h1>Uladzislau<br/>Muklanovich</h1><p className={styles.specialism}><I18nText>{"Data analytics · Automation · Applied AI projects"}</I18nText></p></div>
  <div><p className={styles.lead}><I18nText>{"I focus on reliable data and repeatable workflows. In Research, I apply my background in analytics and automation to a practical AI workflow for market research."}</I18nText></p></div>
 </header>
 <section id="research-case" className={styles.case} aria-labelledby="case-lead">
  <p className={styles.eyebrow}><I18nText>{"Selected work · Personal project"}</I18nText></p><p id="case-lead" className={styles.caseLead}><I18nText>{"From scattered market data to a review with sources and a decision history."}</I18nText></p>
   <div className={styles.caseNarrative}>
    <div><h3><I18nText>{"The problem"}</I18nText></h3><p><I18nText>{"Market research combines prices, economic releases and news. Reviewing them separately makes it difficult to preserve the context behind a decision."}</I18nText></p></div>
    <div><h3><I18nText>{"The solution"}</I18nText></h3><p><I18nText>{"A personal workspace that brings saved data, calculations and AI analysis into one review, with a journal for following ideas over time."}</I18nText></p></div>
    <div><h3><I18nText>{"My role"}</I18nText></h3><p><I18nText>{"I define the workflow, market rules and acceptance criteria, and review data and AI results. I use AI assistants to develop the code."}</I18nText></p></div>
   </div>
  <div className={styles.result}><h3><I18nText>{"Working result"}</I18nText></h3><p><I18nText>{"One manual update saves the available data and starts a shared AI review of the watchlist, with scenarios, zones, sources and a comparison with the previous completed day. I review the chart myself and record ideas, updates and reviews in Journal."}</I18nText></p></div>
  <div className={styles.evidence}><h3><I18nText>{"What the project demonstrates"}</I18nText></h3><div className={styles.evidenceGrid}>
   <div><h4><I18nText>{"Data with a history"}</I18nText></h4><p><I18nText>{"Source dates, saved versions and availability checks preserve what was known at the time of a review."}</I18nText></p></div>
   <div><h4><I18nText>{"AI with checks"}</I18nText></h4><p><I18nText>{"Prepared context, structured EN/RU output and checks of references and calculated levels."}</I18nText></p></div>
   <div><h4><I18nText>{"A complete user workflow"}</I18nText></h4><p><I18nText>{"Review → check the chart → record an idea → add updates → review the outcome."}</I18nText></p></div>
  </div></div>
 </section>
 <section className={styles.section} aria-labelledby="skills-title"><h2 id="skills-title"><I18nText>{"What I work on"}</I18nText></h2><div className={styles.skillsGrid}>
  <div><h3><I18nText>{"Data quality & analysis"}</I18nText></h3><p><I18nText>{"Checking consistency, investigating missing data and keeping the source and reporting context clear."}</I18nText></p></div><div><h3><I18nText>{"Workflow automation"}</I18nText></h3><p><I18nText>{"Defining repeatable steps, exceptions and checks for recurring data work."}</I18nText></p></div><div><h3><I18nText>{"Applied AI projects"}</I18nText></h3><p><I18nText>{"Defining useful inputs and response criteria, reviewing failures and improving the workflow through saved examples."}</I18nText></p></div>
 </div><p className={styles.small+' '+styles.learning}><I18nText>{"Currently developing: Python, TypeScript and AI engineering skills through Research."}</I18nText></p></section>
</article>;}
