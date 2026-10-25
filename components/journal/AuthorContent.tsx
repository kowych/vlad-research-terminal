'use client';
import {useState} from 'react';
import {authorText,type AuthorVersion} from '@/lib/journal/model';
import useJournalText from './useJournalText';
import s from './MonthlyJournal.module.css';
const labels:Record<string,string>={title:'Idea title',thought:'Thought & reasoning',entryConditions:'Entry conditions',invalidation:'Cancellation conditions',pattern:'Custom pattern',note:'Follow-up / reflection'};
export const authorFieldLabel=(key:string)=>labels[key]??key;
export function AuthorCopy({record,text,name,english,heading=false,compact=false}:{record:AuthorVersion;text:string;name:string;english:boolean;heading?:boolean;compact?:boolean}){
 const t=useJournalText(),[showOriginal,setShowOriginal]=useState(false),view=authorText(record,text,name,english),source=record.sourceLanguage??'ru';
 if(view.text!==null)return <><span lang={view.lang} data-author-field={name}>{view.text}</span>{!compact&&(view.status==='demo'||view.status==='translated'||heading)&&<small className={s.translationState}>{t(view.status==='demo'?'Demo translation':view.status==='translated'?'Manual translation':'Original')} {view.status==='original'?source.toUpperCase():''} · {t('Source revision')} {record.revision??1}</small>}</>;
 return <span data-translation-state={view.status} className={s.authorMissing}><small className={s.translationState}>{t(english?'English translation':'Russian translation')} · {t(view.status==='stale'?'Outdated':'Unavailable')}</small><button type="button" className={s.textButton} aria-expanded={showOriginal} onClick={()=>setShowOriginal(v=>!v)}>{t(showOriginal?'Hide original':'Show original')} ({source.toUpperCase()})</button>{showOriginal&&<span lang={source} className={s.originalCopy}><small className={s.translationState}>{t('Original')} {source.toUpperCase()} · {t('Revision')} {record.revision??1}</small><span data-author-field={name}>{text}</span></span>}</span>;
}
export function AuthorNavTitle({record,text,english}:{record:AuthorVersion;text:string;english:boolean}){
 const t=useJournalText(),view=authorText(record,text,'title',english);return <span lang={view.text===null?undefined:view.lang}>{view.text??((english?'EN':'RU')+' · '+t(view.status==='stale'?'Outdated':'Unavailable'))}</span>;
}
export type AuthorEditor={record:AuthorVersion;values:Record<string,string>;fields:{field:string;key:string;label:string}[];editing:boolean};
export function AuthorPreview({info,fields,english}:{info:AuthorEditor;fields:Record<string,string>;english:boolean}){
 const t=useJournalText(),source=(fields.sourceLanguage??info.record.sourceLanguage??'ru') as 'ru'|'en';
 const values=Object.fromEntries(info.fields.map(f=>[f.key,fields[f.field]??info.values[f.key]??'']));
 const changed=source!==(info.record.sourceLanguage??'ru')||Object.entries(values).some(([k,v])=>v!==(info.values[k]??''));
 const revision=(info.record.revision??1)+(info.editing&&changed?1:0),record={...info.record,sourceLanguage:source,revision};
 return <section className={s.authorPreview} aria-label={t('Author language preview')}>
  <strong>{t('Editing original')} ({source.toUpperCase()})</strong>
  <details><summary>{t('Reading preview')} ({english?'EN':'RU'})</summary><div>{info.fields.filter(f=>(values[f.key]??'').length>0&&(f.key!=='pattern'||fields.patternKind!=='standard')).map(f=><div className={s.previewField} key={f.key}><strong>{t(f.label)}</strong><p><AuthorCopy record={record} text={values[f.key]} name={f.key} english={english}/></p></div>)}</div></details>
 </section>;
}
export function TranslationHistory({record}:{record:AuthorVersion}){
 const t=useJournalText();if(!record.translationHistory?.length)return null;
 return <details className={s.revisionHistory}><summary>{t('Earlier translation revisions')}</summary>{record.translationHistory.map((v,index)=><div key={index}><b>{v.targetLanguage.toUpperCase()} · {t('Revision')} {v.revision??index+1} · {t('Source revision')} {v.sourceRevision} · {t('Historical')}</b>{Object.entries(v.fields).map(([key,value])=><p key={key}><small>{t(authorFieldLabel(key))}</small><br/><span lang={v.targetLanguage}>{value}</span></p>)}</div>)}</details>;
}
