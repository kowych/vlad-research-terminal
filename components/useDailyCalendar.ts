'use client';
import {useEffect,useReducer,useState} from 'react';
import {dailyCalendarResponse,type DailyCalendar} from '@/lib/fx-tracker/daily-calendar';

// One saved-DB calendar read per Daily board, never per card or disclosure.
export default function useDailyCalendar(enabled:boolean){
 const [state,setState]=useState<{data:DailyCalendar|null;error:boolean}>({data:null,error:false});
 const [revision,reload]=useReducer((value:number)=>value+1,0);
 useEffect(()=>{
  if(!enabled)return;
  let disposed=false,reading=false;let timer:ReturnType<typeof setTimeout>;const abort=new AbortController();
  async function read(){
   if(reading||disposed)return;reading=true;clearTimeout(timer);
   try{const response=await fetch('/api/calendar',{cache:'no-store',signal:abort.signal});if(!response.ok)throw Error();const data=dailyCalendarResponse(await response.json());if(!disposed)setState({data,error:false});}
   catch{if(!disposed)setState(previous=>({...previous,error:true}));}
   finally{reading=false;if(!disposed)timer=setTimeout(()=>void read(),60000);}
  }
  const trigger=()=>{if(document.visibilityState!=='hidden')void read();};
  void read();window.addEventListener('focus',trigger);window.addEventListener('pageshow',trigger);document.addEventListener('visibilitychange',trigger);
  return()=>{disposed=true;abort.abort();clearTimeout(timer);window.removeEventListener('focus',trigger);window.removeEventListener('pageshow',trigger);document.removeEventListener('visibilitychange',trigger);};
 },[enabled,revision]);
 return {...state,reload};
}
