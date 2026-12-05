'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {DEMO_ACCOUNTS} from '@/lib/journal/model';
import type {AccountSize} from '@/lib/journal/percent';
import s from './AccountSizes.module.css';

// Private account sizes behind the % results (owner only). A size applies to entries from its date on.
export default function AccountSizes({t,onSaved}:{t:(value:string)=>string;onSaved:()=>void}){
 const [sizes,setSizes]=useState<AccountSize[]|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let live=true;fetch('/api/journal/accounts').then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.message);return b;}).then(b=>{if(live)setSizes(b.sizes);},(e:Error)=>{if(live)setMessage(e.message||'Account sizes could not be loaded.');});return()=>{live=false;};},[]);
 async function send(input:Record<string,unknown>){
  setBusy(true);setMessage('');
  try{const r=await fetch('/api/journal/accounts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),b=await r.json();if(!r.ok)throw Error(b.message);setSizes(b.sizes);setMessage('Saved. Results use the new size.');onSaved();}
  catch(e){setMessage((e as Error).message||'Save failed.');}finally{setBusy(false);}
 }
 const submit=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);void send({accountId:f.get('accountId'),from:f.get('from'),usd:Number(f.get('usd'))});};
 const label=(id:string)=>t(DEMO_ACCOUNTS.find(a=>a.id===id)?.label??id);
 return <details className={s.box}><summary>{t('Account sizes · private')}</summary>
  <p className={s.note}>{t('Results are shown as % of the account: the recorded R × the entry’s USD risk ÷ the account size in force on the entry date.')}</p>
  {sizes&&(sizes.length?<table className={s.table}><thead><tr><th>{t('Account')}</th><th>{t('From')}</th><th>{t('Size, USD')}</th><th><span className={s.hidden}>{t('Remove')}</span></th></tr></thead>
   <tbody>{sizes.map(r=><tr key={r.accountId+r.from}><td>{label(r.accountId)}</td><td>{r.from}</td><td>{r.usd.toLocaleString('en-US')}</td><td><button type="button" disabled={busy} onClick={()=>void send({accountId:r.accountId,from:r.from,remove:true})}>{t('Remove')}</button></td></tr>)}</tbody></table>
   :<p className={s.note}>{t('No sizes yet: results stay unknown until a size covers the entry date.')}</p>)}
  <form className={s.form} onSubmit={submit}>
   <label>{t('Account')}<select name="accountId">{DEMO_ACCOUNTS.map(a=><option key={a.id} value={a.id}>{t(a.label)}</option>)}</select></label>
   <label>{t('From')}<input type="date" name="from" required/></label>
   <label>{t('Size, USD')}<input type="number" name="usd" min="0.01" step="any" required/></label>
   <button type="submit" disabled={busy}>{t('Save size')}</button>
  </form>
  {message&&<p className={s.note} role="status">{t(message)}</p>}
 </details>;
}
