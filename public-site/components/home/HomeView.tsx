import type {ReactNode} from 'react';
import Link from 'next/link';
import I18nText from '@/components/I18nText';
import styles from './landing.module.css';

export const LINKEDIN = 'https://www.linkedin.com/in/uladzislmuklan/';

export function HeroCopy() {
  return <div className={styles.copy}>
    <p className={styles.eyebrow}><I18nText>Data analytics · Automation · Applied AI</I18nText></p>
    <h1 className={styles.title}><I18nText>From scattered market data to a reviewed decision.</I18nText></h1>
    <p className={styles.intro}><I18nText>A personal project by Uladzislau Muklanovich. One manual update saves prices, releases and policy rates, runs an AI review with checks, and every idea is recorded with its market context.</I18nText></p>
    <nav className={styles.actions} aria-label="Primary">
      <Link href="/about" className={styles.primary}><I18nText>See the project</I18nText><span aria-hidden="true">↗</span></Link>
      <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className={styles.secondary}>LinkedIn ↗</a>
    </nav>
  </div>;
}

export default function HomeView({hero}: {hero: ReactNode}) {
  return <section className={styles.page}>
    <div className={styles.top}><HeroCopy/>{hero}</div>
  </section>;
}
