
import I18nText from "@/components/I18nText";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { coreStack, experiences, languages } from "@/data/profile";

export const metadata = { title: "About" };

export default function AboutPage() {
  return <section className="page-shell">
    <PageHeader
      number="05"
      eyebrow="CV · DATA · MARKETS"
      title="Uladzislau Muklanovich"
      description="Data Quality Manager developing a research practice in macroeconomics, market structure and financial data."
      showDivider={false}
    />

    <section className="cv-profile">
      <p className="article-label"><I18nText>{"PROFILE"}</I18nText></p>
      <p><I18nText>{"I am a data professional with 4+ years of experience working with large, complex datasets in international environments. My work combines data quality, data management, analytical problem-solving and process automation with a focus on making data commercially usable and decision-ready."}</I18nText></p>
      <p><I18nText>{"I am intentionally developing toward macro research, financial-data analysis and systematic market research. This site is the working record of that direction: "}</I18nText><Link href="/macro"><I18nText>{"live macro coverage"}</I18nText></Link><I18nText>{", "}</I18nText><Link href="/research"><I18nText>{"research"}</I18nText></Link><I18nText>{" and a transparent evidence process rather than unsupported market opinions."}</I18nText></p>
    </section>

    <div className="cv-layout">
      <div className="cv-main">
        <section className="cv-section">
          <p className="article-label"><I18nText>{"MARKET RESEARCH & TRADING APPROACH"}</I18nText></p>
          <p className="cv-copy"><I18nText>{"I apply a swing-trading approach grounded in macroeconomic analysis. I form directional views by studying how capital moves across economies, the policy stance of major central banks - particularly the Federal Reserve - and changes in global liquidity, growth and risk appetite."}</I18nText></p>
          <p className="cv-copy"><I18nText>{"Risk management is central to the process. Technical analysis is used for trade execution, position management and exit discipline, while macro reasoning defines the scenario, catalysts and invalidation. I have more than two years of hands-on market experience and remain focused on increasing the depth, discipline and professional quality of this practice."}</I18nText></p>
        </section>

        <section className="cv-section">
          <p className="article-label"><I18nText>{"EXPERIENCE"}</I18nText></p>
          {experiences.map((experience) => <article className="cv-experience" key={experience.role}>
            <div className="cv-experience-heading"><div><h2><I18nText>{experience.role}</I18nText></h2><p><I18nText>{experience.company}</I18nText></p></div><span><I18nText>{experience.period}</I18nText></span></div>
            <p className="cv-summary"><I18nText>{experience.summary}</I18nText></p>
            <ul>{experience.highlights.map((highlight) => <li key={highlight}><I18nText>{highlight}</I18nText></li>)}</ul>
          </article>)}
        </section>

        <section className="cv-section">
          <p className="article-label"><I18nText>{"COLLABORATION"}</I18nText></p>
          <p className="cv-copy"><I18nText>{"Open to collaboration, research opportunities and roles at the intersection of data, financial markets, macroeconomics and risk. My long-term objective is continuous professional growth and deeper expertise in these fields."}</I18nText></p>
        </section>
      </div>

      <aside className="cv-sidebar">
        <section className="cv-section">
          <p className="article-label"><I18nText>{"CORE STACK"}</I18nText></p>
          <ul className="cv-tag-list">{coreStack.map((skill) => <li key={skill}><I18nText>{skill}</I18nText></li>)}</ul>
        </section>
        <section className="cv-section">
          <p className="article-label"><I18nText>{"EDUCATION"}</I18nText></p>
          <h2><I18nText>{"AGH University of Science and Technology"}</I18nText></h2>
          <p className="cv-meta"><I18nText>{"KRAKÓW · 2018 — 2023"}</I18nText></p>
          <p className="cv-copy"><I18nText>{"Computer Science and Econometrics."}</I18nText></p>
          <p className="cv-diploma"><I18nText>{"Diploma: "}</I18nText><em><I18nText>{"Visual Data Analysis using Qlik"}</I18nText></em><I18nText>{"."}</I18nText></p>
        </section>
        <section className="cv-section">
          <p className="article-label"><I18nText>{"LANGUAGES"}</I18nText></p>
          <ul className="cv-plain-list">{languages.map((language) => <li key={language}><I18nText>{language}</I18nText></li>)}</ul>
        </section>
      </aside>
    </div>
  </section>;
}
