'use client';
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import {useEffect,useRef,useState} from 'react';
type State={status:string;jobId:string|null;errorCode?:string|null;enabled:boolean;cooling:boolean;nextAllowedAt:string|null;result:{checked?:number;failed?:number;skipped?:number}};
const busy=(s?:State)=>!!s&&['queued','running'].includes(s.status);
export default function NewsRefresh({onComplete}:{onComplete?:()=>void}){
 const {t}=useLanguage();
 const [state,setState]=useState<State>();const [starting,setStarting]=useState(false);const [error,setError]=useState(false);
 const [readError,setReadError]=useState(false);
 const seen=useRef<string|null>(null);const complete=useRef(onComplete);
 const requesting=useRef(false);const generation=useRef(0);
 useEffect(()=>{complete.current=onComplete;},[onComplete]);
 useEffect(()=>{
  let active=true,timer:ReturnType<typeof setTimeout>;const controller=new AbortController();
  async function poll(){
   let running=false;const revision=generation.current;
   try{
    if(requesting.current){running=true;return;}
    const r=await fetch('/api/news/refresh',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error();const next=await r.json() as State;
    if(active&&revision===generation.current){setState(next);setReadError(false);running=busy(next);
     if(seen.current&&seen.current===next.jobId&&!running){seen.current=null;complete.current?.();}
     if(running)seen.current=next.jobId;
    }
   }catch{if(active&&revision===generation.current)setReadError(true);}
   finally{if(active)timer=setTimeout(poll,running?3000:60000);}
  }
  void poll();return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[starting]);
 async function refresh(){
  if(requesting.current||busy(state))return;requesting.current=true;generation.current++;setStarting(true);setError(false);
  try{const r=await fetch('/api/news/refresh',{method:'POST'});if(!r.ok)throw Error();const next=await r.json() as State;setState(next);if(busy(next))seen.current=next.jobId;}
  catch{setError(true);}finally{requesting.current=false;setStarting(false);}
 }
 return <div className="news-refresh">
  <button type="button" className="news-refresh-button" onClick={refresh} disabled={!state?.enabled||starting||busy(state)||state.cooling}
   title={t(state?.cooling?'Sources are checked on their own schedule.':undefined)}><I18nText>{starting||busy(state)?'Updating news…':'Refresh news'}</I18nText></button>
  {(error||readError||state?.status==='failed')&&<span role="status"><I18nText>{"News refresh unavailable. Saved reports retained."}</I18nText></span>}
  {state?.status==='partial'&&<span role="status"><I18nText>{state.errorCode==='cycle-already-running'?'Another news check is running.':'Some sources unavailable. Saved reports retained.'}</I18nText></span>}
 </div>;
}
