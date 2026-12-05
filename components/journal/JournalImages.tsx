'use client';
import dynamic from 'next/dynamic';
import {useEffect,useRef,useState,type ClipboardEvent} from 'react';
import {type DemoImage} from '@/lib/journal/model';
import Screenshot from './Screenshot';
import useJournalText from './useJournalText';
import s from './MonthlyJournal.module.css';
const Viewer=dynamic(()=>import('./ScreenshotViewer'),{ssr:false,loading:()=> <p role="status">…</p>});
export type PendingImage={id:string;file:File;error:string};
export function ImageGallery({images,onRemove,onPublicationChange,disabled=false}:{images:DemoImage[];onRemove?:(id:string)=>void;onPublicationChange?:(id:string,approved:boolean)=>void;disabled?:boolean}){
 const t=useJournalText(),dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLElement|null>(null),[selected,setSelected]=useState<number|null>(null);
 function close(){dialog.current?.close();setSelected(null);opener.current?.focus();}
 if(!images.length)return null;
 return <><div data-gallery className={s.gallery+(images.length===1&&!onRemove&&!onPublicationChange?' '+s.singleGallery:'')}>{images.map((img,index)=><figure key={img.id}><div className={s.thumbnail}><Screenshot key={img.url} url={img.url} index={index} disabled={disabled} onOpen={e=>{opener.current=e.currentTarget;setSelected(index);dialog.current?.showModal();}}/><span className={s.imageCaption}>{t('Screenshot')} {index+1} <span aria-hidden="true">↗</span></span></div>{(onRemove||onPublicationChange)&&<figcaption>{onPublicationChange&&<div className={s.imagePermission}><label><input type="checkbox" checked={img.publication?.approved===true} disabled={disabled} onChange={e=>onPublicationChange(img.id,e.target.checked)}/>{t('Publish image with this record')}</label>{!img.publication?.approved&&<small>{t(img.publicationReason==='file-changed'?'Not included: the file changed. Confirm permission for this image.':img.publicationReason==='unlinked'?'Not included: this image is no longer linked to the record.':'Not included in the public snapshot until you enable permission and save.')}</small>}</div>}{onRemove&&<button type="button" aria-label={t('Remove screenshot')+' '+(index+1)} disabled={disabled} onClick={()=>onRemove(img.id)}>{t('Remove')} ×</button>}</figcaption>}</figure>)}</div><dialog ref={dialog} aria-label={t('Screenshot viewer')} className={s.lightbox} onClose={()=>opener.current?.focus()} onCancel={e=>{e.stopPropagation();e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>{selected!==null&&images[selected]&&<Viewer images={images} initial={selected} onClose={close}/>}</dialog></>;
}
export default function JournalImages({images,onChange,onBusyChange,persistent=true,disabled=false,pendingImages=[],onQueueChange,showPublication=true}:{images:DemoImage[];onChange:(images:DemoImage[])=>void;onBusyChange?:(busy:boolean)=>void;persistent?:boolean;disabled?:boolean;showPublication?:boolean;pendingImages?:PendingImage[];onQueueChange?:(queue:PendingImage[])=>void}){
 const t=useJournalText(),[error,setError]=useState(''),[busy,setBusy]=useState(false),[reading,setReading]=useState<string[]>([]),[localQueue,setLocalQueue]=useState<PendingImage[]>([]),value=useRef(images),pending=useRef(false),queue=onQueueChange?pendingImages:localQueue;
 useEffect(()=>{value.current=images;},[images]);
 function setQueue(next:PendingImage[]){if(onQueueChange)onQueueChange(next);else setLocalQueue(next);}
 async function add(files:File[],retryId?:string){
  if(disabled||pending.current||!files.length)return;pending.current=true;setError('');setBusy(true);onBusyChange?.(true);
  const candidates=files.map(file=>({id:retryId??crypto.randomUUID(),file,error:''})),remaining=queue.filter(x=>x.id!==retryId);
  try{
   if(value.current.length+remaining.length+files.length>12){setError('Up to 12 images per record.');return;}
   setReading(candidates.map(x=>x.file.name||'Pasted image'));
   const results=await Promise.all(candidates.map(async item=>{
    try{if(!['image/png','image/jpeg','image/webp'].includes(item.file.type)||!item.file.size||item.file.size>8*1024*1024)throw Error('Use PNG, JPEG or WebP, up to 8 MB each.');
     const url=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('Image could not be read. Retry or remove this file.'));reader.onload=()=>resolve(String(reader.result));reader.readAsDataURL(item.file);});
     return {image:{id:item.id,name:item.file.name||'Pasted image',url},failed:null};
    }catch(e){return {image:null,failed:{...item,error:e instanceof Error?e.message:'Images unavailable.'}};}
   }));
   // Successful files remain even when a different file fails. The parent retains failures with its draft.
   setQueue([...remaining,...results.flatMap(x=>x.failed?[x.failed]:[])]);onChange([...value.current,...results.flatMap(x=>x.image?[x.image]:[])]);
  }finally{setReading([]);pending.current=false;setBusy(false);onBusyChange?.(false);}
 }
 function paste(event:ClipboardEvent){const files=Array.from(event.clipboardData.items).filter(x=>x.kind==='file').map(x=>x.getAsFile()).filter((f):f is File=>!!f);if(files.length){event.preventDefault();void add(files);}}
 async function readClipboard(){
  if(disabled||pending.current)return;
  try{if(!navigator.clipboard?.read)throw Error('clipboard');const items=await navigator.clipboard.read(),files:File[]=[];for(const item of items){const type=item.types.find(t=>['image/png','image/jpeg','image/webp'].includes(t));if(type)files.push(new File([await item.getType(type)],'Pasted image.png',{type}));}if(!files.length)setError('No supported images found. Focus this area and paste an image, or choose files.');else await add(files);}catch{setError('Clipboard access unavailable or denied. Focus this area and use ⌘V / Ctrl+V, or choose files.');}
 }
 return <div className={s.imageEditor}>
  <div className={s.dropzone} tabIndex={disabled?-1:0} role="group" aria-label={t('Screenshot drop and paste area')} onPaste={paste} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';}} onDrop={e=>{e.preventDefault();void add(Array.from(e.dataTransfer.files));}}>
   <strong>{t('Screenshots')}</strong><p>{t('Drop images here, or focus here and paste · PNG / JPG / WebP · 8 MB each')}</p>
   <div className={s.imageActions}><label className={s.fileButton}>{t('Choose images')}<input type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={busy||disabled} onChange={e=>{const files=Array.from(e.target.files??[]);if(files.length)void add(files);e.target.value='';}}/></label><button type="button" onClick={()=>void readClipboard()} disabled={busy||disabled}>{t('Paste images')}</button></div>
  </div>
  <div aria-live="polite">{reading.map((name,i)=><p key={i}>{name} · {t('Reading image…')}</p>)}</div>{error&&<p className={s.error} role="alert">{t(error)}</p>}
  {queue.map(item=><div className={s.imageQueueError} key={item.id}><p role="alert">{item.file.name} · {t(item.error)}</p><button type="button" disabled={busy||disabled} onClick={()=>void add([item.file],item.id)}>{t('Retry image')}</button><button type="button" disabled={busy||disabled} onClick={()=>setQueue(queue.filter(x=>x.id!==item.id))}>{t('Remove')}</button></div>)}
  <ImageGallery images={images} disabled={busy||disabled} onPublicationChange={showPublication?(id,approved)=>onChange(images.map(image=>image.id===id?{...image,publication:{approved,sha256:image.publication?.sha256??''},publicationReason:approved?undefined:'not-approved'}:image)):undefined} onRemove={id=>onChange(images.filter(x=>x.id!==id))}/>
  {!persistent&&<small>{t('Images stay in this demo view only. Nothing is uploaded.')}</small>}
 </div>;
}
