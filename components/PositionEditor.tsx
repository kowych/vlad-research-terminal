"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import Link from 'next/link';
import {useState,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {STATUSES,type DashboardContent} from '@/lib/positions/contracts';
import styles from './Positions.module.css';
const EMPTY:DashboardContent={title:'',thesis:'',description:'',invalidation:'',risk:'',horizon:'',direction:'',notes:''};
export default function PositionEditor({instrumentId,instrumentLabel=instrumentId,contextId,initial,slug,version=0,status='waiting',enabled}:{instrumentId:string;instrumentLabel?:string;contextId?:string;initial?:DashboardContent;slug?:string;version?:number;status?:string;enabled:boolean}) {
 const {t}=useLanguage();
 const [pair,setPair]=useState(instrumentLabel),[content,setContent]=useState(initial??EMPTY),[state,setState]=useState(status),[error,setError]=useState(''),[busy,setBusy]=useState(false),[editing,setEditing]=useState(!slug);
 const requestKey=useRef<string|null>(null);const baseVersion=useRef(version);const router=useRouter();
 async function save(event:React.FormEvent){event.preventDefault();if(busy)return;setBusy(true);setError('');requestKey.current??=crypto.randomUUID();
 try{const response=await fetch(slug?`/api/positions/${slug}`:'/api/positions',{method:slug?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestKey:requestKey.current,instrument:pair,contextId:pair===instrumentLabel?contextId:undefined,version:baseVersion.current,action:'edit',content,status:state})});const result=await response.json();if(!response.ok)throw Error(result.message);requestKey.current=null;if(slug){baseVersion.current=result.version;setEditing(false);router.refresh();}else router.push(`/positions/${result.slug}`);}
 catch(e){setError(e instanceof Error?e.message:'Save unavailable');}finally{setBusy(false);}}
 function changed(){requestKey.current=null;}
 if(!editing)return <button className={styles.button} disabled={!enabled} onClick={()=>{baseVersion.current=version;setContent(initial??EMPTY);setState(status);setError('');setEditing(true);}}><I18nText>{"Edit position"}</I18nText></button>;
 return <form className={styles.form} onSubmit={save}><fieldset className={styles.editorFields} disabled={busy}>
 <div className={styles.fields}><div className={styles.instrumentPrice}><label><I18nText>{"Instrument"}</I18nText><input autoFocus={!slug} required readOnly={!!slug} maxLength={80} placeholder={t("e.g. EUR/USD")} value={pair} onChange={e=>{changed();setPair(e.target.value);}} autoComplete="off" autoCapitalize="characters"/></label><label><I18nText>{"Price"}</I18nText><input inputMode="decimal" maxLength={40} placeholder={t("Entry price")} value={content.entryPrice??''} onChange={e=>{changed();setContent({...content,entryPrice:e.target.value});}}/></label></div><label><I18nText>{"Title "}</I18nText>{!slug&&<span className={styles.optional}><I18nText>{"Optional"}</I18nText></span>}<input maxLength={160} placeholder={t("Position name")} required={!!slug} value={content.title} onChange={e=>{changed();setContent({...content,title:e.target.value});}}/></label></div>
 <div className={styles.tradeFields}><label><I18nText>{"Status"}</I18nText><select value={state} onChange={e=>{changed();setState(e.target.value);}}>{STATUSES.map(s=><option key={s} value={s}><I18nText>{s[0].toUpperCase()+s.slice(1)}</I18nText></option>)}</select></label><label><I18nText>{"Direction"}</I18nText><select value={content.direction} onChange={e=>{changed();setContent({...content,direction:e.target.value});}}>{['','TBC','LONG','SHORT','NEUTRAL'].map(s=><option key={s} value={s}><I18nText>{s||'Undecided'}</I18nText></option>)}</select></label><label><I18nText>{"Risk"}</I18nText><input maxLength={10000} placeholder={t("e.g. 0.5%")} value={content.risk} onChange={e=>{changed();setContent({...content,risk:e.target.value});}}/></label></div>
 {(['description','notes'] as const).map(key=><label key={key}><I18nText>{key}</I18nText><textarea rows={3} maxLength={10000} value={content[key]} onChange={e=>{changed();setContent({...content,[key]:e.target.value});}}/></label>)}
 {error&&<p role="alert"><I18nText>{error}</I18nText></p>}<div className={styles.actions}><button className={styles.primaryButton} disabled={busy||!enabled}><I18nText>{busy?'Saving…':slug?'Save changes':'Create position'}</I18nText></button>{slug?<button type="button" disabled={busy} onClick={()=>{setEditing(false);setError('');requestKey.current=null;}}><I18nText>{"Cancel"}</I18nText></button>:<Link className={styles.button} href="/positions"><I18nText>{"Cancel"}</I18nText></Link>}</div></fieldset></form>;
}
