'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {bindMemoryGuard} from './memory-guard';
type Pending={kind:'leave'|'reset'|'discard';decide:(allow:boolean)=>void};
type Options={safeDestination?:(url:URL)=>boolean};
let permitted=false;
const ACTION='research:unsaved-navigation';
export function confirmUnsavedNavigation(destination:string):Promise<boolean>{return new Promise(resolve=>{const event=new CustomEvent(ACTION,{cancelable:true,detail:{destination,decide:resolve}});if(window.dispatchEvent(event))resolve(true);});}
const INDEX='__researchHistoryIndex';
let tracked=false;
function trackHistory(){
 if(tracked)return;tracked=true;
 const push=history.pushState.bind(history),replace=history.replaceState.bind(history);
 replace({...history.state,[INDEX]:history.state?.[INDEX]??0},'',location.href);
 history.pushState=(state,unused,url)=>push({...state,[INDEX]:(history.state?.[INDEX]??0)+1},unused,url);
 history.replaceState=(state,unused,url)=>replace({...state,[INDEX]:history.state?.[INDEX]??0},unused,url);
}
export default function useMemoryGuard(dirty:boolean,options:Options={}){
 const [pending,setPending]=useState<Pending|null>(null),active=useRef(dirty),settings=useRef(options);
 useLayoutEffect(()=>{active.current=dirty;settings.current=options;});
 useEffect(()=>{if(!('navigation' in window))trackHistory();},[]);
 useEffect(()=>{if(dirty||pending?.kind!=='leave')return;const timer=setTimeout(()=>{pending.decide(false);setPending(null);},0);return ()=>clearTimeout(timer);},[dirty,pending]);
 useEffect(()=>{
  if(!dirty)return;permitted=false;
  const safe=(url:string)=>settings.current.safeDestination?.(new URL(url,location.href))===true;
  const action=(event:Event)=>{const e=event as CustomEvent<{destination:string;decide:(allow:boolean)=>void}>;if(!active.current||permitted||safe(e.detail.destination))return;e.preventDefault();e.stopImmediatePropagation();setPending({kind:'leave',decide:allow=>{if(allow)permitted=true;e.detail.decide(allow);}});};window.addEventListener(ACTION,action);
  const unbind=bindMemoryGuard({
   before(handler){const listener=(event:BeforeUnloadEvent)=>{if(active.current&&!permitted)handler(event);};window.addEventListener('beforeunload',listener);return ()=>window.removeEventListener('beforeunload',listener);},
   links(handler){
    const listener=(event:MouseEvent)=>{
     if(!active.current||permitted||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
     const anchor=(event.target as Element)?.closest<HTMLAnchorElement>('a[href]');if(!anchor||anchor.hasAttribute('download')||(anchor.target&&anchor.target!=='_self'))return;
     const url=new URL(anchor.href,location.href);if(!['http:','https:'].includes(url.protocol))return;
     if(url.origin===location.origin&&url.pathname===location.pathname&&url.search===location.search||safe(url.href))return;
     event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();handler(url.href);
    };
    document.addEventListener('click',listener,true);return ()=>document.removeEventListener('click',listener,true);
   },
   traversals(handler){
    const navigation=(window as Window&{navigation?:EventTarget&{traverseTo:(key:string)=>unknown}}).navigation;
    if(navigation){const listener=(event:Event)=>{const e=event as Event&{navigationType:string;hashChange:boolean;destination:{sameDocument:boolean;key:string;url:string}};
     if(active.current&&!permitted&&!e.defaultPrevented&&e.navigationType==='traverse'&&e.destination.sameDocument&&!e.hashChange&&e.cancelable&&!safe(e.destination.url))handler({preventDefault:()=>e.preventDefault(),resume:()=>{permitted=true;navigation.traverseTo(e.destination.key);}});
    };navigation.addEventListener('navigate',listener);return ()=>navigation.removeEventListener('navigate',listener);}
    // Older engines: restore the original entry before asking; retain Forward on cancellation.
    trackHistory();let current={url:location.href,index:history.state?.[INDEX]??0},restoring=false;
    const listener=(event:PopStateEvent)=>{
     if(restoring){restoring=false;event.stopImmediatePropagation();return;}
     if(!active.current||permitted||safe(location.href)){current={url:location.href,index:history.state?.[INDEX]??0};return;}
     const destination=location.href,delta=typeof event.state?.[INDEX]==='number'?event.state[INDEX]-current.index:-1;
     if(!delta)return;event.stopImmediatePropagation();restoring=true;history.go(-delta);
     handler({preventDefault:()=>{},resume:()=>{permitted=true;if(location.href===current.url)history.go(delta);else window.location.assign(destination);}});
    };
    window.addEventListener('popstate',listener,true);return ()=>window.removeEventListener('popstate',listener,true);
   },
   confirm:decide=>setPending({kind:'leave',decide}),
   navigate:destination=>{permitted=true;window.location.assign(destination);}
  });
  return ()=>{window.removeEventListener(ACTION,action);unbind();};
 },[dirty]);
 return {pending,release:()=>{active.current=false;},decide:(allow:boolean)=>{const callback=pending?.decide;setPending(null);callback?.(allow);},requestDiscard:(discard:()=>void)=>{if(!active.current){discard();return;}setPending({kind:'discard',decide:allow=>{if(allow){active.current=false;discard();}}});},requestReset:(reset:()=>void)=>setPending({kind:'reset',decide:allow=>{if(allow)reset();}})};
}
