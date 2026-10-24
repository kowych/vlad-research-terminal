
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import OwnerAccess from '@/components/OwnerAccess';
import {isOwner,ownerConfigured} from '@/lib/positions/owner.server';
export const dynamic='force-dynamic';
export const metadata={title:'Owner access'};
export default async function Owner({searchParams}:{searchParams:Promise<{next?:string}>}){const {next}=await searchParams;let returnTo='/positions';try{const target=new URL(next??'/positions','http://owner-return.invalid');if(target.origin==='http://owner-return.invalid'&&/^\/positions(?:\/[a-z0-9-]+)?$/.test(target.pathname))returnTo=target.pathname+target.search;}catch{/* Unsupported redirects stay on Positions. */}const owner=await isOwner();return <section className="page-shell"><Link href="/positions"><I18nText>{"← Positions"}</I18nText></Link><h1><I18nText>{"Owner access"}</I18nText></h1>{ownerConfigured()?<OwnerAccess owner={owner} login returnTo={returnTo}/>:<p><I18nText>{"Owner login has not been configured. Positions remain available for viewing."}</I18nText></p>}</section>;}
