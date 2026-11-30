import I18nText from '@/components/I18nText';
import PageHeader from '@/components/PageHeader';
import Link from 'next/link';
import {ownerReturnTo} from '@/lib/positions/return-to';
import OwnerAccess from '@/components/OwnerAccess';
import {isOwner,ownerConfigured} from '@/lib/positions/owner.server';
import styles from '@/components/Positions.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Owner access',robots:{index:false,follow:false}};
export default async function Owner({searchParams}:{searchParams:Promise<{next?:string}>}){const {next}=await searchParams;const returnTo=ownerReturnTo(next),owner=await isOwner();return <section className={'page-shell '+styles.ownerPage}><Link className={styles.backLink} href={returnTo}><I18nText>{returnTo.split(/[?#]/)[0]==='/'?'← Home':returnTo.split(/[?#]/)[0]==='/daily'?'← Daily':returnTo.startsWith('/positions')?'← Positions':'← Trading journal'}</I18nText></Link><PageHeader title="Owner access"/>{ownerConfigured()?<OwnerAccess owner={owner} login returnTo={returnTo}/>:<p><I18nText>Owner login is unavailable.</I18nText></p>}</section>;}
