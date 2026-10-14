
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {selectedNewsVersion, NewsReadError} from '@/lib/news/read.server';
import NewsTimeline from '@/components/NewsTimeline';
import {decisionOccurrences} from '@/lib/news/developments';
import styles from '@/components/NewsTimeline.module.css';
export const dynamic='force-dynamic';
export default async function CasePage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{publication?:string}>}) {
 const {slug}=await params;const {publication}=await searchParams;
 let version;
 try {version=await selectedNewsVersion(publication);}catch(error){if(error instanceof NewsReadError)notFound();throw error;}
 const record=version?.payload.developments?.cases.find(c=>c.slug===slug);
 if(!record||!version)notFound();
 const events=decisionOccurrences(version).filter(e=>e.caseSlugs.includes(slug));
 return <section className={`page-shell ${styles.detail}`}>
  <Link href="/macro"><I18nText>{"← Macro"}</I18nText></Link><h1>{record.title}</h1><p>{record.description}</p>
  <div className={styles.navigation}>{record.countries.map(code=><Link key={code} href={`/macro/${code.toLowerCase()}`}><I18nText>{code}</I18nText><I18nText>{" country page →"}</I18nText></Link>)}</div>
  <p className={styles.meta}><I18nText>{"Retained as of "}</I18nText><I18nText>{new Date(version.asOf).toLocaleDateString('en-GB',{timeZone:'Europe/Warsaw'})}</I18nText><I18nText>{" · "}</I18nText><I18nText>{record.status==='open'?'Continuing case':'Closed case'}</I18nText></p>
  <NewsTimeline occurrences={events} publicationId={version.id} asOf={version.asOf} caseView/>
 </section>;
}
