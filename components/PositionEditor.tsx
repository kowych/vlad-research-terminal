"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import Link from 'next/link';
import {useState,useRef} from 'react';
import useMemoryGuard from './journal/useMemoryGuard';
import MemoryLeaveDialog from './journal/MemoryLeaveDialog';
import {useRouter} from 'next/navigation';
import {STATUSES,type DashboardContent} from '@/lib/positions/contracts';
import styles from './Positions.module.css';
import {VIOLATIONS,type Reflection} from '@/lib/positions/process';
const EMPTY_REFLECTION:Reflection={onPlan:null,violation:null,nextTime:'',resultR:null};
const EMPTY:DashboardContent={title:'',thesis:'',description:'',invalidation:'',risk:'',horizon:'',direction:'',notes:''};
export default function PositionEditor({instrumentId,instrumentLabel=instrumentId,contextId,initial,slug,version=0,status='waiting',enabled}:{instrumentId:string;instrumentLabel?:string;contextId?:string;initial?:DashboardContent;slug?:string;version?:number;status?:string;enabled:boolean}) {
 const {t}=useLanguage();
 const [pair,setPair]=useState(instrumentLabel),[content,setContent]=useState(initial??EMPTY),[state,setState]=useState(status),[error,setError]=useState(''),[busy,setBusy]=useState(false),[editing,setEditing]=useState(!slug);
 const [baseline,setBaseline]=useState(()=>JSON.stringify({pair:instrumentLabel,content:initial??EMPTY,status}));
 const guard=useMemoryGuard(editing&&(busy||JSON.stringify({pair,content,status:state})!==baseline));
 const requestKey=useRef<string|null>(null);const baseVersion=useRef(version);const router=useRouter();
 async function save(event:React.FormEvent){event.preventDefault();if(busy)return;setBusy(true);setError('');requestKey.current??=crypto.randomUUID();
 try{const response=await fetch(slug?`/api/positions/${slug}`:'/api/positions',{method:slug?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestKey:requestKey.current,instrument:pair,contextId:pair===instrumentLabel?contextId:undefined,version:baseVersion.current,action:'edit',content,status:state})});const result=await response.json();if(!response.ok)throw Error(result.message);requestKey.current=null;setBaseline(JSON.stringify({pair,content,status:state}));guard.release();if(slug){baseVersion.current=result.version;setEditing(false);router.refresh();}else router.push(`/positions/${result.slug}`);}
 catch(e){setError(e instanceof Error?e.message:'Save unavailable');}finally{setBusy(false);}}
 function changed(){requestKey.current=null;}
 if(!editing)return <button className={styles.button} disabled={!enabled} onClick={()=>{baseVersion.current=version;setContent(initial??EMPTY);setState(status);setBaseline(JSON.stringify({pair:instrumentLabel,content:initial??EMPTY,status}));setError('');setEditing(true);}}><I18nText>{"Edit position"}</I18nText></button>;
 return <><MemoryLeaveDialog kind={guard.pending?.kind??null} onDecision={guard.decide}/><form className={styles.form} onSubmit={save}><fieldset className={styles.editorFields} disabled={busy}>
 <div className={styles.fields}><div className={styles.instrumentPrice}><label><I18nText>{"Instrument"}</I18nText><input autoFocus={!slug} required readOnly={!!slug} maxLength={80} placeholder={t("e.g. EUR/USD")} value={pair} onChange={e=>{changed();setPair(e.target.value);}} autoComplete="off" autoCapitalize="characters"/></label><label><I18nText>{"Price"}</I18nText><input inputMode="decimal" maxLength={40} placeholder={t("Entry price")} value={content.entryPrice??''} onChange={e=>{changed();setContent({...content,entryPrice:e.target.value});}}/></label></div><label><I18nText>{"Title "}</I18nText>{!slug&&<span className={styles.optional}><I18nText>{"Optional"}</I18nText></span>}<input maxLength={160} placeholder={t("Position name")} required={!!slug} value={content.title} onChange={e=>{changed();setContent({...content,title:e.target.value});}}/></label></div>
 <div className={styles.tradeFields}><label><I18nText>{"Status"}</I18nText><select value={state} onChange={e=>{changed();setState(e.target.value);}}>{STATUSES.map(s=><option key={s} value={s}><I18nText>{s[0].toUpperCase()+s.slice(1)}</I18nText></option>)}</select></label><label><I18nText>{"Direction"}</I18nText><select value={content.direction} onChange={e=>{changed();setContent({...content,direction:e.target.value});}}>{['','TBC','LONG','SHORT','NEUTRAL'].map(s=><option key={s} value={s}><I18nText>{s||'Undecided'}</I18nText></option>)}</select></label><label><I18nText>{"Risk"}</I18nText><input maxLength={10000} placeholder={t("e.g. 0.5%")} value={content.risk} onChange={e=>{changed();setContent({...content,risk:e.target.value});}}/></label></div>
 {(['description','notes'] as const).map(key=><label key={key}><I18nText>{key}</I18nText><textarea rows={3} maxLength={10000} value={content[key]} onChange={e=>{changed();setContent({...content,[key]:e.target.value});}}/></label>)}
 {state==='completed'&&<div className={styles.processFields}>
 <label><I18nText>On plan?</I18nText><select value={content.reflection?.onPlan===true?'yes':content.reflection?.onPlan===false?'no':''} onChange={e=>{changed();const r:Reflection=content.reflection??{onPlan:null,violation:null,nextTime:'',resultR:null};setContent({...content,reflection:{...r,onPlan:e.target.value===''?null:e.target.value==='yes',violation:e.target.value==='yes'?'none':r.violation==='none'?null:r.violation}});}}><option value="">—</option><option value="yes"><I18nText>Yes</I18nText></option><option value="no"><I18nText>No</I18nText></option></select></label>
 <label><I18nText>Rule broken</I18nText><select disabled={content.reflection?.onPlan===true} value={content.reflection?.violation??''} onChange={e=>{changed();setContent({...content,reflection:{...EMPTY_REFLECTION,...content.reflection,violation:e.target.value as Reflection['violation']||null}});}}><option value="">—</option>{VIOLATIONS.filter(v=>v!=='none').map(v=><option key={v} value={v}><I18nText>{({fomo:'FOMO',revenge:'Revenge',risk:'Risk',time:'Time',setup:'Setup',other:'Other'} as Record<string,string>)[v]}</I18nText></option>)}</select></label>
 <label><I18nText>Result · R</I18nText><input type="number" step="any" min="-10000" max="10000" value={content.reflection?.resultR??''} onChange={e=>{changed();setContent({...content,reflection:{...EMPTY_REFLECTION,...content.reflection,resultR:e.target.value===''?null:Number(e.target.value)}});}}/></label>
 <label className={styles.nextAction}><I18nText>Next time</I18nText><input maxLength={500} value={content.reflection?.nextTime??''} onChange={e=>{changed();setContent({...content,reflection:{...EMPTY_REFLECTION,...content.reflection,nextTime:e.target.value}});}}/></label>
 </div>}
 {error&&<p role="alert"><I18nText>{error}</I18nText></p>}<div className={styles.actions}><button className={styles.primaryButton} disabled={busy||!enabled}><I18nText>{busy?'Saving…':slug?'Save changes':'Create position'}</I18nText></button>{slug?<button type="button" disabled={busy} onClick={()=>{guard.requestDiscard(()=>{setEditing(false);setError('');requestKey.current=null;});}}><I18nText>{"Cancel"}</I18nText></button>:<Link className={styles.button} href="/positions"><I18nText>{"Cancel"}</I18nText></Link>}</div></fieldset></form></>;
}
