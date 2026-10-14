
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import OwnerAccess from '@/components/OwnerAccess';
import PositionEditor from '@/components/PositionEditor';
import {resolveInstrument} from '@/lib/market/catalog';
import {positionsEnabled} from '@/lib/positions/access.server';
import styles from '@/components/Positions.module.css';
export const dynamic='force-dynamic';export const metadata={title:'New position'};
export default async function NewPosition({searchParams}:{searchParams:Promise<{instrument?:string;context?:string}>}) {
 const {instrument,context}=await searchParams;
 if(!await positionsEnabled())return <section className="page-shell"><PageHeader number="03 / POSITIONS" eyebrow="OWNER ACCESS" title="New position" showDivider={false}/><OwnerAccess returnTo={`/positions/new?${new URLSearchParams({...instrument?{instrument}:{},...context?{context}:{}})}`}/></section>;
 const selected=instrument?resolveInstrument(instrument):null;
 return <section className={`page-shell ${styles.editorPage}`}><Link href="/positions"><I18nText>{"← Positions"}</I18nText></Link><PageHeader number="03 / POSITIONS" eyebrow="NEW ENTRY" title="New position" showDivider={false}/><PositionEditor contextId={context} instrumentId={selected?.id??''} instrumentLabel={selected?.label??instrument??''} enabled={true}/></section>;
}
