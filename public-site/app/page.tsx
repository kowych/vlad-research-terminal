import I18nText from '@/components/I18nText';
import Link from 'next/link';
import {SnapshotNotice} from '../components/Notices';
import RecentIdeas from '../components/RecentIdeas';
import {recentIdeas} from '@/lib/public-site/recent-ideas';
import {snapshot} from '../server';
import styles from '../components/home.module.css';
export default function Home(){const data=snapshot();return <section className={styles.page}><p className={styles.label}>MUKLANOVICH RESEARCH</p><h1>Muklanovich Research</h1><p className={styles.intro}><I18nText>A personal research project by Uladzislau Muklanovich. Market ideas, observations and reviews of trading decisions.</I18nText></p><nav className={styles.actions}><Link href="/journal" className={styles.primary}><I18nText>Read the journal</I18nText><span aria-hidden="true">↗</span></Link><Link href="/about" className={styles.secondary}><I18nText>About the author</I18nText></Link></nav><RecentIdeas ideas={recentIdeas(data)}/><div className={styles.notice}><SnapshotNotice asOf={data.asOf}/><p className={styles.scope}><I18nText>This portfolio combines published author content, attributed statistics and clearly marked demonstrations.</I18nText></p><Link href="/sources" className={styles.sources}><I18nText>Sources and snapshot scope</I18nText></Link></div></section>;}
