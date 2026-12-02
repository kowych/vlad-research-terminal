import {readFile} from 'node:fs/promises';
import path from 'node:path';
import type {PublicSnapshot} from '@/lib/public-site/snapshot';
import {recentIdeas} from '@/lib/public-site/recent-ideas';
import FlowLines from '@/public-site/components/home/FlowLines';
import GlobeHero from '@/public-site/components/home/GlobeHero';
import {HeroCopy, Proofs} from '@/public-site/components/home/HomeView';
import RecentIdeas from '@/public-site/components/RecentIdeas';
import styles from '@/public-site/components/home/landing.module.css';

export const dynamic = 'force-dynamic';

// Same home as the public site, fed by the last prepared public snapshot: no DB work on a visit. Without one, the hero shows without globe and ideas.
async function lastSnapshot(): Promise<PublicSnapshot | null> {
  try {
    const dir = path.join(process.cwd(), 'var/public-site');
    const {version} = JSON.parse(await readFile(path.join(dir, 'current.json'), 'utf8'));
    if (!/^[\w-]+$/.test(version)) return null;
    return JSON.parse(await readFile(path.join(dir, 'versions', version, 'snapshot.json'), 'utf8'));
  } catch { return null; }
}

export default async function Home() {
  const data = await lastSnapshot();
  return <section className={styles.page}>
    <div className={styles.top}><FlowLines/><HeroCopy/>{data && <GlobeHero data={data}/>}</div>
    <Proofs/>
    {data && <RecentIdeas ideas={recentIdeas(data)} title="From the trading journal"/>}
  </section>;
}
