import Link from 'next/link';
import {notFound} from 'next/navigation';
import I18nText from '@/components/I18nText';
import PageHeader from '@/components/PageHeader';
import EconomyProfile from '@/components/EconomyProfile';
import EconomicCalendar from '@/components/EconomicCalendar';
import registry from '@/data/currency-economies.json';
import {readEconomyProfile} from '@/lib/market/economies.server';
export const dynamic = 'force-dynamic';
export default async function EconomyPage({params}:{params:Promise<{economy:string}>}) {
  const {economy} = await params;
  const profile = await readEconomyProfile(economy);
  if (!profile || !registry.economies.some(e=>e.slug===profile.slug)) notFound();
  return <section className="page-shell">
    <Link href="/macro" className="back-link"><I18nText>← MACRO</I18nText></Link>
    <PageHeader number={profile.currency} title={profile.name}/>
    <EconomyProfile profile={profile}/>
    <div className="mt-10"><EconomicCalendar currency={profile.currency}/></div>
  </section>;
}
