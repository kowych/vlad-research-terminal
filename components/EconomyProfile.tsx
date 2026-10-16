'use client';
import Link from 'next/link';
import {useLanguage} from './LanguageProvider';
import registry from '@/data/currency-economies.json';
import {officialReleaseMatches} from '@/lib/research/release-readiness';
import type {EconomyProfile as Profile} from '@/lib/market/economies.server';

export default function EconomyProfile({profile}:{profile:Profile}) {
  const {locale,t} = useLanguage();
  const number = new Intl.NumberFormat(locale==='ru'?'ru-RU':'en-GB',{maximumFractionDigits:5});
  return <>
    <div className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      <Link href="/macro#currency-rankings">{t('Currency rankings')}</Link>
      {registry.economies.map(e=>e.slug===profile.slug ? <strong key={e.slug} aria-current="page">{e.currency}</strong> : <Link key={e.slug} href={'/macro/economies/'+e.slug}>{e.currency}</Link>)}
    </div>
    {!profile.facts.length && <p>{t('No saved observations.')}</p>}
    <div className="grid gap-3">
      {profile.facts.map(fact => <details key={fact.seriesId} className="rounded border border-[var(--border)] p-3">
        <summary className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
          <span className="min-w-0 break-words">{fact.name}</span>
          <strong>{fact.value===null ? '—' : number.format(Number(fact.value))}</strong>
          <span className="text-xs opacity-60">{fact.frequency==='annual'&&fact.period ? fact.period.slice(0,4)+' · '+t('Annual reference') : (fact.period??t('No data'))+(fact.periodEnd&&fact.periodEnd!==fact.period ? ' – '+fact.periodEnd : '')} · {fact.unit}</span>
          <span className="text-xs">{fact.observationStatus ? `${t('Data status')}: ${fact.observationStatus}` : ''}</span>
        </summary>
        <div className="mt-3 grid gap-2 break-words text-xs">
          <a href={fact.sourceUrl} target="_blank" rel="noreferrer">{fact.source} ↗</a>
          <span>{fact.externalId}</span>
          {fact.officialRelease&&<a href={fact.officialRelease.proof.sourceUrl} target="_blank" rel="noreferrer">{t('Publisher data')} ↗</a>}
          {fact.officialRelease&&<span>{t('Checked')}: {fact.officialRelease.checkedAt} · {t('Valid until')}: {fact.officialRelease.validUntil}</span>}
          {fact.value!==null && <span>{t('Source value')}: {fact.value} · {fact.unit}</span>}
          <span>{t(!fact.errorCode&&officialReleaseMatches({...fact,cutoff:profile.cutoff}) ? 'Publisher edition checked' : 'Latest release not verified')}</span>
          {fact.errorCode && <span>{t(fact.errorCode==='official-release-due' ? 'Scheduled release needs a source check' : 'Source check failed')}{fact.errorCode==='official-release-due'?'':': '+fact.errorCode}</span>}
          <span>{t('Published')}: {fact.publishedAt??(typeof fact.sourceMetadata?.publicationDate==='string' ? fact.sourceMetadata.publicationDate+' · '+t('Date only') : t('Unknown'))}</span>
          {fact.officialRelease?.proof.publicationPrecision!=='date'&&fact.officialRelease?.proof.publisherRelease&&<span>{t('Publisher time')}: {fact.officialRelease.proof.publisherRelease} · {fact.officialRelease.proof.publisherTimezone}</span>}
          {fact.officialRelease?.proof.editionDate&&<span>{t('Source edition')}: {fact.officialRelease.proof.editionDate}</span>}
          {fact.officialRelease?.proof.nextReleaseDate&&<span>{t('Next release')}: {fact.officialRelease.proof.nextReleaseDate} · {t('Date only')}</span>}
          <span>{t('Observation ID')}: {fact.observationId??'—'}</span>
          {typeof fact.definition.geography==='string' && <span>{t('Geography')}: {fact.definition.geography}</span>}
          {typeof fact.definition.nativeUnit==='string' && <span>{t('Source unit')}: {fact.definition.nativeUnit}</span>}
          {typeof fact.definition.seasonalAdjustment==='string' && <span>{t('Seasonal adjustment')}: {fact.definition.seasonalAdjustment}</span>}
        </div>
      </details>)}
    </div>
    {profile.members.length>0 && <details className="mt-6 text-sm">
      <summary className="cursor-pointer">{t('Member countries')} · {profile.members.length}</summary>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {profile.members.map(member => member.deskAvailable ? <Link key={member.iso2} href={`/macro/${member.iso2.toLowerCase()}`}>{t(member.name)}</Link> : <span key={member.iso2}>{t(member.name)}</span>)}
      </div>
    </details>}
  </>;
}
