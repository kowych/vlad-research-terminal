"use client";
import {confirmUnsavedNavigation} from './journal/useMemoryGuard';
import I18nText from "@/components/I18nText";
import {ownerReturnTo} from '@/lib/positions/return-to';

import {useState,useSyncExternalStore} from 'react';
import {useRouter} from 'next/navigation';
import styles from './Positions.module.css';
const subscribeHydration=()=>()=>{};
const clientReady=()=>true;
const serverReady=()=>false;
export default function OwnerAccess({owner=false,login=false,returnTo='/journal'}:{owner?:boolean;login?:boolean;returnTo?:string}){
 const ready=useSyncExternalStore(subscribeHydration,clientReady,serverReady);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);const router=useRouter();
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;if(owner&&!await confirmUnsavedNavigation(ownerReturnTo(returnTo)))return;setBusy(true);setError('');try{const response=await fetch(owner?'/api/owner/logout':'/api/owner/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(owner?{}:{password:new FormData(form).get('password')})});const result=await response.json();if(!response.ok)throw Error(result.message);form.reset();router.replace(ownerReturnTo(returnTo));router.refresh();}catch(e){setError(e instanceof Error?e.message:'Login unavailable');}finally{setBusy(false);}}
 if(!owner&&!login)return <a className={styles.button} href={`/owner?next=${encodeURIComponent(ownerReturnTo(returnTo))}`}><I18nText>{"Owner login"}</I18nText></a>;
 return <form method="post" action={owner?'/api/owner/logout':'/api/owner/login'} className={styles.form+' '+styles.ownerForm} aria-busy={busy} onSubmit={submit}>{!owner&&<label><I18nText>{"Password"}</I18nText><input name="password" type="password" autoComplete="current-password" required maxLength={1024} disabled={busy||!ready}/></label>}<button disabled={busy||!ready}><I18nText>{busy?(owner?'Signing out…':'Signing in…'):owner?'Owner logout':'Sign in'}</I18nText></button>{error&&<p role="alert"><I18nText>{error}</I18nText></p>}</form>;
}
