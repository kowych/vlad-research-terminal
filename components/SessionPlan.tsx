'use client';
import {useState} from 'react';
import I18nText from './I18nText';
import type {SavedSessionPlan} from '@/lib/positions/process';
import styles from './SessionPlan.module.css';
export default function SessionPlan({initial}:{initial:SavedSessionPlan}){
 const [plan,setPlan]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(plan)}),data=await r.json();if(!r.ok)throw Error(data.message);setPlan(data);setSaved(true);}catch(e){setError(e instanceof Error?e.message:'Save unavailable');}finally{setBusy(false);}}
 const change=(key:keyof SavedSessionPlan['content'],value:number|string|null)=>{setSaved(false);setPlan(p=>({...p,content:{...p.content,[key]:value}}));};
 return <details className={styles.session}><summary><I18nText>Session plan</I18nText><time>{plan.day}</time></summary><form onSubmit={save} className={styles.form}>
 <label><I18nText>Loss limit · R</I18nText><input aria-label="Loss limit · R" type="number" min="0.01" max="1000" step="any" value={plan.content.lossLimitR??''} onChange={e=>change('lossLimitR',e.target.value===''?null:Number(e.target.value))}/></label>
 <label><I18nText>Max trades</I18nText><input aria-label="Max trades" type="number" min="1" max="1000" step="1" value={plan.content.maxTrades??''} onChange={e=>change('maxTrades',e.target.value===''?null:Number(e.target.value))}/></label>
 <label><I18nText>Last entry · Warsaw</I18nText><input aria-label="Last entry · Warsaw" type="time" value={plan.content.lastEntryTime??''} onChange={e=>change('lastEntryTime',e.target.value||null)}/></label>
 <button disabled={busy}><I18nText>{busy?'Saving…':saved?'Saved':'Save'}</I18nText></button>{error&&<p role="alert"><I18nText>{error}</I18nText></p>}
 </form></details>;
}
