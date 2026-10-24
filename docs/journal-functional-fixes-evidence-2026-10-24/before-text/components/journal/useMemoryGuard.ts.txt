'use client';
import {useEffect,useState} from 'react';
import {bindMemoryGuard} from './memory-guard';
type Pending={kind:'leave'|'reset';decide:(allow:boolean)=>void};
export default function useMemoryGuard(dirty:boolean){
 const [pending,setPending]=useState<Pending|null>(null);
 useEffect(()=>{
  if(!dirty)return;
  return bindMemoryGuard({
   before(handler){const listener=(event:BeforeUnloadEvent)=>handler(event);window.addEventListener('beforeunload',listener);return ()=>window.removeEventListener('beforeunload',listener);},
   links(handler){
    const listener=(event:MouseEvent)=>{
     if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
     const anchor=(event.target as Element)?.closest<HTMLAnchorElement>('a[href]');if(!anchor||anchor.hasAttribute('download')||(anchor.target&&anchor.target!=='_self'))return;
     const url=new URL(anchor.href,location.href);if(!['http:','https:'].includes(url.protocol))return;
     if(url.origin===location.origin&&url.pathname===location.pathname&&url.search===location.search)return;
     event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();handler(url.href);
    };
    document.addEventListener('click',listener,true);return ()=>document.removeEventListener('click',listener,true);
   },
   traversals(handler){
    const navigation=(window as Window&{navigation?:EventTarget&{traverseTo:(key:string)=>unknown}}).navigation;
    const listener=(event:Event)=>{const e=event as Event&{navigationType:string;hashChange:boolean;destination:{sameDocument:boolean;key:string}};if(e.navigationType==='traverse'&&e.destination.sameDocument&&!e.hashChange&&e.cancelable)handler({preventDefault:()=>e.preventDefault(),resume:()=>navigation?.traverseTo(e.destination.key)});};
    navigation?.addEventListener('navigate',listener);return ()=>navigation?.removeEventListener('navigate',listener);
   },
   confirm:decide=>setPending({kind:'leave',decide}),
   navigate:destination=>window.location.assign(destination)
  });
 },[dirty]);
 return {pending,decide:(allow:boolean)=>{const callback=pending?.decide;setPending(null);callback?.(allow);},requestReset:(reset:()=>void)=>setPending({kind:'reset',decide:allow=>{if(allow)reset();}})};
}
