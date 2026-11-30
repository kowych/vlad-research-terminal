
import I18nText from "@/components/I18nText";
import Link from "next/link";
import { notFound } from "next/navigation";
import CountryMacroDesk from "@/components/CountryMacroDesk";
import EconomicCalendar from "@/components/EconomicCalendar";
import {COUNTRY_CURRENCY} from "@/lib/calendar/view";
import CountryDevelopments from "@/components/CountryDevelopments";
import {readNewsContext} from "@/lib/news/context.server";
import {newsCoverage} from "@/lib/news/context";
import {countryDevelopments} from "@/lib/news/developments";
import PageHeader from "@/components/PageHeader";
import { countries } from "@/data/countries";
import {isOwner} from '@/lib/positions/owner.server';

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return countries.map((country) => ({ country: country.iso2.toLowerCase() }));
}

export default async function CountryMacroPage({ params }: { params: Promise<{ country: string }> }) {
  const { country: slug } = await params;
  const country = countries.find((item) => item.iso2.toLowerCase() === slug.toLowerCase());

  if (!country) notFound();

  const newsVersion = await readNewsContext();
  const now=new Date().toISOString();
  const developments = countryDevelopments(newsVersion,country.iso2,newsCoverage(newsVersion,now),now);

  return (
    <section className="page-shell">
      <Link href="/macro" className="back-link"><I18nText>{"← MACRO"}</I18nText></Link>
      <PageHeader
        number={country.iso2}
        title={country.name}
      />
      <section className="country-facts">
        <div className="country-fact-compact"><p><I18nText>{"CAPITAL"}</I18nText></p><strong><I18nText>{country.capital}</I18nText></strong></div>
        <div className="country-fact-compact"><p><I18nText>{"CURRENCY"}</I18nText></p><strong><I18nText>{country.currency}</I18nText></strong></div>
        <div><p><I18nText>{"CENTRAL BANK"}</I18nText></p><a href={country.centralBankUrl} target="_blank" rel="noreferrer"><I18nText>{country.centralBank}</I18nText><I18nText>{" ↗"}</I18nText></a></div>
        <div><p><I18nText>{"ECONOMIC DRIVERS"}</I18nText></p><strong><I18nText>{country.economicDrivers.join(" · ")}</I18nText></strong></div>
      </section>
      <div className="mt-10">
        <CountryMacroDesk key={country.iso2} country={country.iso2} />
      </div>
      <div className="mt-10"><EconomicCalendar currency={COUNTRY_CURRENCY[country.iso2] ?? "UNSUPPORTED"} /></div>
      <CountryDevelopments key={country.iso2} country={country.iso2} initial={developments} owner={await isOwner()} />
    </section>
  );
}
