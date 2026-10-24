'use client';
import {useId,useState} from 'react';
import {PATTERNS,patternName,standardPattern,customPattern,type Pattern} from './journal-model';
import s from './MonthlyJournal.module.css';
export default function PatternPicker({initial}:{initial?:Pattern}){
 const id=useId(),[selected,setSelected]=useState<Pattern>(initial??standardPattern('Flag')),[open,setOpen]=useState(false),[active,setActive]=useState(-1);
 const name=patternName(selected);
 function choose(index:number){if(index<PATTERNS.length)setSelected(standardPattern(PATTERNS[index]));else setSelected(customPattern(name));setOpen(false);setActive(-1);}
 return <div className={s.patternPicker}>
  <label htmlFor={id}>Pattern</label>
  <input id={id} name="patternName" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={id+'-options'} aria-activedescendant={open&&active>=0?id+'-option-'+active:undefined} required maxLength={300} autoComplete="off" value={name} onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onBlur={()=>{setOpen(false);setActive(-1);}} onChange={e=>{setSelected(customPattern(e.target.value));setOpen(true);setActive(-1);}} onKeyDown={e=>{
   if(e.key==='Escape'&&open){e.stopPropagation();e.preventDefault();setOpen(false);}
   else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(a=>(a+(e.key==='ArrowDown'?1:-1)+4)%4);}
   else if(e.key==='Enter'&&open){e.preventDefault();if(active>=0)choose(active);else setOpen(false);}
  }}/>
  <input type="hidden" name="patternKind" value={selected.kind}/><input type="hidden" name="patternCode" value={selected.kind==='standard'?selected.code:''}/>
  {open&&<div id={id+'-options'} role="listbox" aria-label="Pattern choices" className={s.patternOptions}>{PATTERNS.map((code,i)=><button id={id+'-option-'+i} type="button" role="option" aria-selected={selected.kind==='standard'&&selected.code===code} key={code} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}>{code} · standard</button>)}<button id={id+'-option-3'} type="button" role="option" aria-selected={selected.kind==='custom'} disabled={!name.trim()} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(3)}>Use custom: {name||'type a name'}</button></div>}
  <small className={s.helper}>{selected.kind==='standard'?'Standard pattern · '+selected.code:'Custom pattern · stored separately, even if named Flag, BnR or TPF.'}</small>
 </div>;
}
