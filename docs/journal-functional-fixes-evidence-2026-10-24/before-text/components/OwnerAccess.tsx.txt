"use client";
import I18nText from "@/components/I18nText";

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import styles from './Positions.module.css';
export default function OwnerAccess({owner=false,login=false,returnTo='/positions'}:{owner?:boolean;login?:boolean;returnTo?:string}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);const router=useRouter();
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;setBusy(true);setError('');try{const response=await fetch(owner?'/api/owner/logout':'/api/owner/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(owner?{}:{password:new FormData(form).get('password')})});const result=await response.json();if(!response.ok)throw Error(result.message);form.reset();router.replace(owner?'/positions':returnTo);router.refresh();}catch(e){setError(e instanceof Error?e.message:'Login unavailable');}finally{setBusy(false);}}
 if(!owner&&!login)return <a className={styles.button} href={`/owner?next=${encodeURIComponent(returnTo)}`}><I18nText>{"Owner login"}</I18nText></a>;
 return <form className={styles.form} onSubmit={submit}>{!owner&&<label><I18nText>{"Password"}</I18nText><input name="password" type="password" autoComplete="current-password" required maxLength={1024} disabled={busy}/></label>}<button disabled={busy}><I18nText>{owner?'Owner logout':busy?'Signing in…':'Sign in'}</I18nText></button>{error&&<p role="alert"><I18nText>{error}</I18nText></p>}</form>;
}
