"use client";
import I18nText from "@/components/I18nText";

import {useState,useRef} from 'react';
import useMemoryGuard from './journal/useMemoryGuard';
import MemoryLeaveDialog from './journal/MemoryLeaveDialog';
import {useRouter} from 'next/navigation';
import styles from './Positions.module.css';
export default function PositionActions({slug,version,enabled,contextAvailable=true}:{slug:string;version:number;enabled:boolean;contextAvailable?:boolean}) {
 const [noteDirty,setNoteDirty]=useState(false),[fileDirty,setFileDirty]=useState(false);
 const router=useRouter();const [error,setError]=useState(''),[busy,setBusy]=useState(false);const pending=useRef<{intent:string;body:Record<string,unknown>}|null>(null);
 const guard=useMemoryGuard(noteDirty||fileDirty||busy);
 async function mutate(action:string,title?:string,note?:string){if(busy)return;setBusy(true);setError('');const intent=JSON.stringify({action,title,note});if(pending.current?.intent!==intent)pending.current={intent,body:{requestKey:crypto.randomUUID(),version,action,title,note}};
 try{const r=await fetch(`/api/positions/${slug}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(pending.current.body)});const data=await r.json();if(!r.ok)throw Error(data.message);pending.current=null;router.refresh();return true;}
 catch(e){setError(e instanceof Error?e.message:'Update unavailable');return false;}finally{setBusy(false);}}
 async function upload(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(busy)return;const form=event.currentTarget;const file=new FormData(form).get('file');if(!(file instanceof File)||!file.size)return;setBusy(true);setError('');
 try{const r=await fetch(`/api/positions/${slug}/attachments?filename=${encodeURIComponent(file.name)}`,{method:'POST',headers:{'x-position-version':String(version)},body:file});const data=await r.json();if(!r.ok)throw Error(data.message);form.reset();setFileDirty(false);if(!noteDirty)guard.release();router.refresh();}catch(e){setError(e instanceof Error?e.message:'Upload unavailable');}finally{setBusy(false);}}
 return <section className={styles.form}><MemoryLeaveDialog kind={guard.pending?.kind??null} onDecision={guard.decide}/>{contextAvailable&&<><button disabled={busy||!enabled} onClick={()=>void mutate('capture')}><I18nText>{"Capture latest context"}</I18nText></button><p className={styles.muted}><I18nText>{"Adds a new saved snapshot. Earlier snapshots remain intact."}</I18nText></p></>}
 <h2><I18nText>{"Add follow-up"}</I18nText></h2><form onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;const values=new FormData(form);if(await mutate('follow-up',String(values.get('title')),String(values.get('note')))){form.reset();setNoteDirty(false);if(!fileDirty)guard.release();}}} onChange={e=>{pending.current=null;const f=e.currentTarget;setNoteDirty([...new FormData(f).values()].some(v=>typeof v==='string'&&v.length>0));}}><fieldset className={styles.editorFields} disabled={busy}><label><I18nText>{"Follow-up title"}</I18nText><input name="title" required maxLength={160}/></label><label><I18nText>{"Follow-up note"}</I18nText><textarea name="note" required maxLength={10000} rows={4}/></label><button disabled={busy||!enabled}><I18nText>{"Add follow-up"}</I18nText></button></fieldset></form>
 <h2><I18nText>{"Attach canvas or image"}</I18nText></h2><form onSubmit={upload} onChange={e=>setFileDirty(!!(new FormData(e.currentTarget).get('file') as File)?.size)}><fieldset className={styles.editorFields} disabled={busy}><label><I18nText>{"Attachment"}</I18nText><input type="file" name="file" accept=".png,.jpg,.jpeg,.svg,.drawio,.xml" required/></label><p className={styles.muted}><I18nText>{"PNG, JPEG or SVG export; draw.io/XML source retained separately. Maximum 8 MB per file."}</I18nText></p><button disabled={busy||!enabled}><I18nText>{"Attach file"}</I18nText></button></fieldset></form>{error&&<p role="alert"><I18nText>{error}</I18nText></p>}</section>;
}
