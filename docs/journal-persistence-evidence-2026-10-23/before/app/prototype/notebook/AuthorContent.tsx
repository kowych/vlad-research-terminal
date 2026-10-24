'use client';
import {useState} from 'react';
import {authorText,preparedTranslation,type AuthorVersion} from './journal-model';
import s from './MonthlyJournal.module.css';
export function ContentLanguage({english,onChange,label='Author content language'}:{english:boolean;onChange:(value:boolean)=>void;label?:string}){
 return <div className="language-toggle" role="group" aria-label={label}><button type="button" aria-pressed={!english} onClick={()=>onChange(false)}>RU</button><button type="button" aria-pressed={english} onClick={()=>onChange(true)}>EN</button></div>;
}
export function AuthorCopy({record,text,name,english,heading=false}:{record:AuthorVersion;text:string;name:string;english:boolean;heading?:boolean}){
 const [showOriginal,setShowOriginal]=useState(false),view=authorText(record,text,name,english),source=record.sourceLanguage??'ru';
 if(view.text!==null)return <><span lang={view.lang} data-author-field={name}>{view.text}</span>{(view.status==='demo'||heading)&&<small className={s.translationState}>{view.status==='demo'?'Demo translation':'Original '+source.toUpperCase()} · source revision {record.revision??1}</small>}</>;
 const language=english?'English':'Russian';
 return <span data-translation-state={view.status} className={s.authorMissing}><small className={s.translationState}>{language} translation {view.status==='stale'?'outdated':'unavailable'}.</small><button type="button" className={s.textButton} aria-expanded={showOriginal} onClick={()=>setShowOriginal(v=>!v)}>{showOriginal?'Hide':'Show'} {source.toUpperCase()} original</button>{showOriginal&&<span lang={source} className={s.originalCopy}><small className={s.translationState}>Original {source.toUpperCase()} · revision {record.revision??1}</small><span data-author-field={name}>{text}</span></span>}</span>;
}
export function AuthorNavTitle({record,text,english}:{record:AuthorVersion;text:string;english:boolean}){
 const view=authorText(record,text,'title',english);return <span lang={view.text===null?'en':view.lang}>{view.text??((english?'EN':'RU')+' unavailable · original '+(record.sourceLanguage??'ru').toUpperCase())}</span>;
}
export type AuthorEditor={record:AuthorVersion;values:Record<string,string>;fields:{field:string;key:string;label:string}[];editing:boolean};
export function AuthorPreview({info,fields,english,onChange}:{info:AuthorEditor;fields:Record<string,string>;english:boolean;onChange:(value:boolean)=>void}){
 const source=(fields.sourceLanguage??info.record.sourceLanguage??'ru') as 'ru'|'en';
 const values=Object.fromEntries(info.fields.map(f=>[f.key,fields[f.field]??info.values[f.key]??'']));
 const changed=source!==(info.record.sourceLanguage??'ru')||Object.entries(values).some(([k,v])=>v!==(info.values[k]??''));
 const revision=(info.record.revision??1)+(info.editing&&changed?1:0);
 const record={...info.record,sourceLanguage:source,revision,translation:info.record.translation??(!info.editing?preparedTranslation({sourceLanguage:source,...values},revision):undefined)};
 return <section className={s.authorPreview} aria-label="Author language preview">
  <div className={s.contentLanguage}><strong>Editing {source.toUpperCase()} original</strong><ContentLanguage english={english} onChange={onChange} label="Editor content language"/></div>
  <p className={s.helper}>Text fields always edit the original. {english?'English':'Russian'} reading preview below never replaces it. Interface: English.</p>
  <details open={english}><summary>{english?'English':'Russian'} content preview</summary><div>{info.fields.filter(f=>(values[f.key]??'').length>0&&(f.key!=='pattern'||fields.patternKind!=='standard')).map(f=><div className={s.previewField} key={f.key}><strong>{f.label}</strong><p><AuthorCopy record={record} text={values[f.key]} name={f.key} english={english}/></p></div>)}</div></details>
 </section>;
}
