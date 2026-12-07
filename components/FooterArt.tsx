'use client';
import {useSyncExternalStore} from 'react';
import {ART,footerArt,type FooterArt as Art} from '@/lib/footer-art';
import styles from './Footer.module.css';

// Drawn only in the browser: ~270 KB of path data would otherwise be inlined into every page's HTML and RSC payload.
const subscribe=()=>()=>{};
let cached:Art|undefined;
export default function FooterArt(){
 const ready=useSyncExternalStore(subscribe,()=>true,()=>false);
 const art=ready?cached??=footerArt():undefined,[dx,dy]=ART.decision,[rx,ry]=ART.review;
 return <div className={styles.art} aria-hidden="true">{art&&<svg viewBox={`0 0 ${ART.width} ${ART.height}`} preserveAspectRatio="xMidYMax meet" focusable="false">
  <path className={styles.specks} d={art.specks}/>
  <g>{art.flows.map((flow,i)=><path key={i} strokeWidth={flow.width} opacity={flow.opacity} d={flow.d}/>)}</g>
  <path className={styles.starts} d={art.starts}/>
  <path className={styles.crosses} d={art.crosses}/>
  <g>
   <path className={styles.merge} d={art.merge}/>
   <circle className={styles.node} cx={dx} cy={dy} r={7.5}/><circle className={styles.ring} cx={dx} cy={dy} r={19}/>
   <path className={styles.axis} d={art.axis}/><path className={styles.major} d={art.major}/><path className={styles.minor} d={art.minor}/>
   <path className={styles.review} d={`M${rx-9} ${ry-9}h18v18h-18zM${rx-4.5} ${ry}l3.5 3.8l6-7.6`}/>
  </g>
  {art.labels.map(label=><text key={label.text} className={label.kind==='source'?styles.source:`${styles.key} ${label.kind==='decision'?styles.decision:''}`} x={label.x} y={label.y}>{label.text}</text>)}
 </svg>}</div>;
}
