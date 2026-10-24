'use client';
import {useId,useState} from 'react';
import {PATTERNS,patternName,standardPattern,customPattern,type Pattern} from '@/lib/journal/model';
import useJournalText from './useJournalText';
import s from './MonthlyJournal.module.css';
export default function PatternPicker({initial}:{initial?:Pattern}){
 const t=useJournalText(),id=useId(),[selected,setSelected]=useState<Pattern>(initial??standardPattern('Flag')),[open,setOpen]=useState(false),[active,setActive]=useState(-1),[filter,setFilter]=useState(false);
 const name=patternName(selected),options=PATTERNS.filter(code=>!filter||code.toLowerCase().includes(name.toLowerCase())),count=options.length+(name.trim()?1:0);
 function choose(index:number){if(index<options.length)setSelected(standardPattern(options[index]));else setSelected(customPattern(name));setOpen(false);setActive(-1);setFilter(false);}
 return <div className={s.patternPicker}>
  <label htmlFor={id}>{t('Pattern')}</label>
  <input id={id} name="patternName" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={open?id+'-options':undefined} aria-activedescendant={open&&active>=0?id+'-option-'+active:undefined} required maxLength={300} autoComplete="off" value={name} onFocus={()=>{setOpen(true);setFilter(false);}} onClick={()=>setOpen(true)} onBlur={()=>{setOpen(false);setActive(-1);}} onChange={e=>{setSelected(customPattern(e.target.value));setFilter(true);setOpen(true);setActive(-1);}} onKeyDown={e=>{
   if(e.key==='Escape'&&open){e.stopPropagation();e.preventDefault();setOpen(false);}
   else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&count){e.preventDefault();setOpen(true);setActive(a=>a<0?(e.key==='ArrowDown'?0:count-1):(a+(e.key==='ArrowDown'?1:-1)+count)%count);}
   else if(e.key==='Enter'&&open){e.preventDefault();if(active>=0)choose(active);else setOpen(false);}
  }}/>
  <input type="hidden" name="patternKind" value={selected.kind}/><input type="hidden" name="patternCode" value={selected.kind==='standard'?selected.code:''}/>
  {open&&<div id={id+'-options'} role="listbox" aria-label={t('Pattern choices')} className={s.patternOptions}>{options.map((code,i)=><button tabIndex={-1} id={id+'-option-'+i} type="button" role="option" data-active={active===i} aria-selected={selected.kind==='standard'&&selected.code===code} key={code} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}>{code} · {t('Standard')}</button>)}{name.trim()&&<button tabIndex={-1} id={id+'-option-'+options.length} type="button" role="option" data-active={active===options.length} aria-selected={selected.kind==='custom'} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(options.length)}>{t('Use custom')}: {name}</button>}</div>}
  <small className={s.helper}>{selected.kind==='standard'?t('Standard pattern')+' · '+selected.code:t('Custom pattern')}</small>
 </div>;
}
