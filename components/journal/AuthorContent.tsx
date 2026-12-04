'use client';
import {authorText,type AuthorVersion} from '@/lib/journal/model';
import useJournalText from './useJournalText';
import s from './MonthlyJournal.module.css';
export const assessmentFields=[{field:'marketIntent',key:'marketIntent',label:'Which way is the market trying to go?'},{field:'marketProgress',key:'marketProgress',label:'Is it doing a good job in its attempt to go that way?'}] as const;
const labels:Record<string,string>={title:'Idea title',thought:'Thought & reasoning',marketIntent:'Which way is the market trying to go?',marketProgress:'Is it doing a good job in its attempt to go that way?',entryConditions:'Entry conditions',invalidation:'Cancellation conditions',pattern:'Custom pattern',note:'Follow-up / reflection'};
export const authorFieldLabel=(key:string)=>labels[key]??key;
export function AuthorRecordNotice({record,fields,english}:{record:AuthorVersion;fields:Record<string,string>;english:boolean}){
 const states=Object.entries(fields).filter(([,text])=>text.trim()).map(([name,text])=>authorText(record,text,name,english));
 if(!states.some(s=>s.text===null))return null;
 const stale=states.some(s=>s.status==='stale'),source=(record.sourceLanguage??'ru').toUpperCase();
 return <p className={s.translationState} role="note" data-author-notice>{english?(stale?`Translation outdated · showing ${source} original`:`${source} original · English translation unavailable`):(stale?`Перевод устарел · показан оригинал ${source}`:`Оригинал ${source} · русский перевод пока недоступен`)}</p>;
}
export function AuthorCopy({record,text,name,english,heading=false,compact=false,quiet=false}:{record:AuthorVersion;text:string;name:string;english:boolean;heading?:boolean;compact?:boolean;quiet?:boolean}){
 const view=authorText(record,text,name,english),source=record.sourceLanguage??'ru';
 const values=record as AuthorVersion&Record<string,unknown>;
 const partial=heading&&['title','thought','entryConditions','invalidation','summary','thesis'].some(k=>typeof values[k]==='string'&&(values[k] as string).trim()&&authorText(record,values[k] as string,k,english).text===null);
 return <><span lang={view.text===null?source:view.lang} data-author-field={name} data-translation-state={view.status}>{view.text??text}</span>{!quiet&&(partial||view.text===null&&(heading||compact||name==='note'||name==='pattern'))&&<small className={s.translationState}>{english?'Russian original · English translation pending or unavailable':'Оригинал на английском · перевод недоступен'}</small>}</>;
}
export function IdeaAssessment({record,english,level=4}:{record:AuthorVersion&{marketIntent?:string;marketProgress?:string};english:boolean;level?:3|4}){
 const t=useJournalText();const fields=assessmentFields.filter(f=>record[f.key]?.trim());
 if(!fields.length)return null;
 const Heading=level===3?'h3':'h4';
 return <div className={s.initialAssessment}>{fields.map(f=><section key={f.key}><Heading>{t(f.label)}</Heading><p className={s.reviewText+' '+s.followupCopy}><AuthorCopy record={record} text={record[f.key]!} name={f.key} english={english} quiet/></p></section>)}</div>;
}
export function AuthorNavTitle({record,text,english}:{record:AuthorVersion;text:string;english:boolean}){
 const view=authorText(record,text,'title',english);return <span lang={view.text===null?(record.sourceLanguage??'ru'):view.lang}>{view.text??text}</span>;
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
