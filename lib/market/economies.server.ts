import 'server-only';
import {databaseTransaction} from '@/lib/database';
import type {query} from '@/lib/database';
import type {ObservationLineage} from '@/lib/research/source-provenance';
import type {OfficialReleaseCheck} from '@/lib/research/release-readiness';

export type EconomyFact = {
  seriesId: string; observationId: string | null; source: string; sourceSlug:string; sourceUrl: string;
  externalId: string; indicator: string; name: string; unit: string; frequency: string;
  value: string | null; period: string | null; periodEnd: string | null;
  publishedAt: string | null; availableAt: string | null; vintage: string | null;
  revisionNo: number | null; observationStatus: string | null; snapshotIds: string[];
  lineage:ObservationLineage|null; sourceMetadata:Record<string,unknown>|null; officialRelease:OfficialReleaseCheck|null;
  definition: Record<string, unknown>; collectionStatus: string | null; checkedAt: string | null;
  nextCheckAt: string | null; errorCode: string | null;
};
export type EconomyProfile = {
  id: string; slug: string; name: string; kind: string; currency: string;
  href: string; cutoff: string; releaseReadiness: 'not-verified'; interpretation: null;
  members: {iso2: string; name: string; validFrom: string; deskAvailable: boolean}[];
  facts: EconomyFact[]; newsVersionId: string | null;
};

export async function readEconomyProfile(slug: string, at = new Date()): Promise<EconomyProfile | null> {
  if (!/^[a-z][a-z0-9-]{1,39}$/.test(slug) || !Number.isFinite(at.getTime())) return null;
  return databaseTransaction(async client => {
    await client.query('set transaction isolation level repeatable read read only');
    return readEconomyProfileFromClient(client,slug,at);
  });
}

export async function readEconomyProfileFromClient(client:{query:typeof query},slug:string,at:Date):Promise<EconomyProfile|null> {
    const cutoff=at.toISOString();
    const {rows: [economy]} = await client.query<{id:string;slug:string;name:string;kind:string;currency:string}>(
      'select id::text,slug,name,kind,currency_code currency from economies where slug=$1 and created_at<=$2', [slug,cutoff]);
    if (!economy) return null;
    const {rows: members} = await client.query<EconomyProfile['members'][number]>(`select c.iso2,c.name,m.valid_from::text "validFrom",c.active "deskAvailable"
      from economy_country_memberships m join countries c on c.id=m.country_id
      where m.economy_id=$1 and m.known_at<=$2 and m.valid_from<=($2::timestamptz at time zone 'UTC')::date
      and (m.valid_to is null or m.valid_to>($2::timestamptz at time zone 'UTC')::date) order by c.name`, [economy.id,cutoff]);
    const {rows: facts} = await client.query<EconomyFact>(`select ss.id::text "seriesId",o.id::text "observationId",
      s.name source,s.slug "sourceSlug",s.base_url "sourceUrl",ss.external_id "externalId",i.slug indicator,
      coalesce(ss.display_name,i.name) name,coalesce(o.raw_payload->>'unit',ss.unit,i.unit) unit,coalesce(ss.frequency,i.frequency) frequency,
      o.value::text value,o.period_start::text period,o.period_end::text "periodEnd",o.published_at::text "publishedAt",
      o.ingested_at::text "availableAt",o.as_of_date::text vintage,o.revision_no "revisionNo",
      o.raw_payload->>'observation_status' "observationStatus",coalesce(o.raw_payload->'snapshotIds','[]') "snapshotIds",o.raw_payload->'sourceMetadata' "sourceMetadata",x.definition,
      case when o.id is null then null else jsonb_build_object('retainedVersions',lineage.versions,'distinctValues',lineage.values,
       'firstSameValueAvailableAt',lineage.first_value_known,
       'firstObservation',jsonb_build_object('id',first.id,'knownAt',first.ingested_at,'publishedAt',first.published_at,
        'publicationPrecision',first.raw_payload->'sourceMetadata'->>'publicationPrecision')) end lineage,
      case when rc.id is null then null else jsonb_build_object('id',rc.id,'observationId',rc.observation_id,'checkedAt',rc.checked_at,'validUntil',rc.valid_until,'snapshotIds',rc.snapshot_ids,'proof',rc.proof) end "officialRelease",
      st.status "collectionStatus",st.checked_at::text "checkedAt",st.next_check_at::text "nextCheckAt",st.error_code "errorCode"
      from economy_source_series x join source_series ss on ss.id=x.source_series_id
      join sources s on s.id=ss.source_id join indicators i on i.id=ss.indicator_id
      left join macro_series_refresh_state st on st.source_series_id=ss.id
      left join lateral (
        select * from observations v where v.source_series_id=ss.id and v.value is not null
        and v.value::text not in ('NaN','Infinity','-Infinity') and v.ingested_at<=$2
        and (v.published_at is null or v.published_at<=$2)
        and coalesce(v.as_of_date,v.period_start)<=($2::timestamptz at time zone 'UTC')::date
        and v.period_start<=($2::timestamptz at time zone 'UTC')::date
        order by v.period_start desc,coalesce(v.as_of_date,v.period_start) desc,v.ingested_at desc,v.id desc limit 1
      ) o on true
      left join lateral(select count(*)::int versions,count(distinct v.value)::int values,
       min(v.ingested_at) filter(where v.value=o.value)::text first_value_known from observations v
       where v.source_series_id=ss.id and v.period_start=o.period_start and v.ingested_at<=$2
       and (v.published_at is null or v.published_at<=$2)
       and coalesce(v.as_of_date,v.period_start)<=($2::timestamptz at time zone 'UTC')::date
       and v.value is not null and v.value::text not in ('NaN','Infinity','-Infinity')) lineage on true
      left join lateral(select * from observations v where v.source_series_id=ss.id and v.period_start=o.period_start
       and v.ingested_at<=$2 and (v.published_at is null or v.published_at<=$2)
       and coalesce(v.as_of_date,v.period_start)<=($2::timestamptz at time zone 'UTC')::date
       and v.value is not null and v.value::text not in ('NaN','Infinity','-Infinity')
       order by v.ingested_at,v.id limit 1) first on true
      left join lateral(select * from macro_official_release_checks r where r.source_series_id=ss.id
        and r.checked_at<=$2 order by r.checked_at desc,r.id desc limit 1) rc on true
      where x.economy_id=$1 order by i.category,i.slug,s.slug,ss.external_id`, [economy.id,cutoff]);
    const {rows: [news]} = await client.query<{id:string}>('select id::text from news_context_versions where as_of<=$1 and published_at<=$1 order by published_at desc,id desc limit 1', [cutoff]);
    // Current checkpoints are operational metadata, not known-then historical states.
    return {...economy,href:`/macro/economies/${economy.slug}`,cutoff,
      releaseReadiness:'not-verified',interpretation:null,members,facts,newsVersionId:news?.id??null};
}
