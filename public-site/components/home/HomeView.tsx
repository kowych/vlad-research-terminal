import type {ReactNode} from 'react';
import Link from 'next/link';
import I18nText from '@/components/I18nText';
import {SnapshotNotice} from '../Notices';
import RecentIdeas from '../RecentIdeas';
import {recentIdeas} from '@/lib/public-site/recent-ideas';
import type {PublicSnapshot} from '@/lib/public-site/snapshot';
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

export const PROOFS: [string, string][] = [
  ['21 markets · 9 central banks', 'each value with its source and date'],
  ['No hindsight', 'each number keeps the moment it appeared'],
  ['AI vs simple rules', 'AI scenarios are scored against simple trend rules'],
];

export function Proofs() {
  return <ul className={styles.proofs}>{PROOFS.map(([num, cap]) => <li key={num}><strong><I18nText>{num}</I18nText></strong><span><I18nText>{cap}</I18nText></span></li>)}</ul>;
}

export function HomeFooter({data}: {data: PublicSnapshot}) {
  return <>
    <RecentIdeas ideas={recentIdeas(data)} title="From the trading journal"/>
    <div className={styles.foot}><SnapshotNotice asOf={data.asOf}/><Link href="/sources"><I18nText>Sources and snapshot scope</I18nText></Link></div>
  </>;
}

export default function HomeView({data, hero}: {data: PublicSnapshot; hero: ReactNode}) {
  return <section className={styles.page}>
    <div className={styles.top}><HeroCopy/>{hero}</div>
    <Proofs/>
    <HomeFooter data={data}/>
  </section>;
}
