'use client';
import {NotionSourceLink,NotionLevels,NotionContext,NotionDestination,type NotionIdeaSource,type NotionMode} from './NotionReview';
import {notionTargetLabel} from '@/lib/journal/i18n';
import ConfidenceField from './ConfidenceField';
import {confidenceDetails,type ConfidenceBand} from '@/lib/journal/confidence';
import { createContext, useContext, useEffect, useRef, useState, useCallback, useId, type FormEvent, type ReactNode, type KeyboardEvent } from 'react';
import { useLanguage } from '@/components/LanguageProvider';
import useJournalText from './useJournalText';
import PageHeader from '@/components/PageHeader';
import PublicPublicationStatus from '@/components/PublicPublicationStatus';
import product from '@/components/Positions.module.css';
import PatternPicker from './PatternPicker';
import InstrumentPicker from './InstrumentPicker';
import {journalInstrument} from '@/lib/journal/instruments';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {monthlyOverviewReturn,newJournalIdeaHref} from '@/lib/journal/overview-navigation';
import {journalIdeaSelection,journalIdeasForView,journalIdeaHref} from '@/lib/journal/idea-navigation';
import { authorFieldLabel, assessmentFields, IdeaAssessment, AuthorRecordNotice, TranslationHistory, AuthorCopy, AuthorPreview, type AuthorEditor } from './AuthorContent';
import MemoryLeaveDialog from './MemoryLeaveDialog';
import useMemoryGuard,{confirmUnsavedNavigation} from './useMemoryGuard';
import JournalImages, { ImageGallery, type PendingImage } from './JournalImages';
import { completeObservation, resumeObservation, correctCloseEvent, saveReview, observation, currentReview, monthLabel, validMonth, shiftMonth, editTranslation, DEMO_ACCOUNTS, PATTERN_EXPANSIONS, standardPattern, customPattern, editPattern, correctEntry, removeEntry, restoreEntry, editFollowUp, addEntry, addFollowUp, captureDaily, continueIn, createIdea, editIdea, editorCancel, dateLabel, warsawInput, possibleInstants, execution, ideaLevel, instant, isCancelled, numberPrice, targets, type Change, type DailyEvidence, type DailyMode, type DemoImage, type Entry, type FollowUp, type Idea, type Pattern } from '@/lib/journal/model';
import {ideaRecordedResult} from '@/lib/journal/results';
import {percentLabel} from '@/lib/journal/percent';
import TimeMachine,{TimeMachineLink} from './TimeMachine';

import {journalActivity,journalTimelineGroups,journalStatus,journalDate,journalRecordPreview,journalEntryRecords,closeR,entryStatus,eventLabel,price,type JournalActivity,type JournalTimelineItem} from '@/lib/journal/presentation';
import { journalDelta, saveJournalCommand, JournalConflict, latestRequest, reconcileDraftImages, journalHistoryChange } from '@/lib/journal/client';
import type { JournalView } from '@/lib/journal/contracts';
import { MARKET_CATALOG } from '@/lib/market/catalog';
import {ideaFormInput} from '@/lib/journal/idea-form-input';
import {ideaHeading} from '@/lib/journal/idea-focus';
import {journalFormIssue} from '@/lib/journal/form-feedback';
import {suggestCloseResult} from '@/lib/journal/close-result-input';
type Latest = {
    idea: Idea;
    version: number;
};
const Runtime = createContext<{
    demo: boolean;
    owner: boolean;
    writable: boolean;
    confidenceRules?:readonly ConfidenceBand[];
    targetId?: string;
    baseVersion?: number;
    baseIdea?: Idea;
    loadLatest?: () => Promise<Latest>;
    acceptLatest?: (latest: Latest) => void;
}>({ demo: false, owner: false, writable: false });
type Save = (idea: Idea) => void | Promise<void>;
import s from './MonthlyJournal.module.css';
function nowInput(month = '2026-10') { const now = warsawInput(new Date().toISOString()); return now.startsWith(month) ? now : month + '-02T10:00'; }
type FormDraft = { baseIdea?: Idea; conflict?: boolean; latest?: Latest | null; error?: string; pendingImages?: PendingImage[];
    baseVersion?: number;
    fields: Record<string, string>;
    images: DemoImage[];
    changed: boolean;
    baseline: {
        fields: Record<string, string>;
        imageIds: string[]; imagePermissions?: boolean[];
    };
};
type LanguageProps = {
    english: boolean;
};
type DraftProps = {
    draft?: FormDraft;
    onDraft: (draft: FormDraft | null) => void;
    onPending: (busy: boolean) => void;
};
function draftFields(form: HTMLFormElement) { return Object.fromEntries([...new FormData(form)].filter((p): p is [
    string,
    string
] => typeof p[1] === 'string')); }
function formInstant(data: FormData) { return instant(field(data, 'at'), field(data, 'atOffset') || undefined); }
function WarsawTime({ label, value, onChange, offsetValue, onOffsetChange, showZone=true }: {
    showZone?: boolean;
    label: string;
    value: string;
    onChange?: (value: string) => void;
    offsetValue?: string;
    onOffsetChange?: (offset: string) => void;
}) {
    const t = useJournalText();
    const [local, setLocal] = useState(value), [choice, setChoice] = useState(offsetValue ?? '');
    const ambiguous = possibleInstants(local).length === 2;
    const update = (value: string) => { if (value === local)
        return; setLocal(value); setChoice(''); onOffsetChange?.(''); onChange?.(value); };
    return <div className={s.timeField}><label>{t(label)}{showZone&&t(" (Warsaw)")}<input name="at" type="datetime-local" required defaultValue={value} onInput={e => update(e.currentTarget.value)} onChange={e => update(e.target.value)} onBlur={e => update(e.currentTarget.value)}/></label><small className={s.helper}>{t("Europe/Warsaw \u00B7 daylight saving applied")}</small>{ambiguous && <label>{t("Repeated hour \u00B7 choose offset")}<select name="atOffset" required onChange={e => { setChoice(e.target.value); onOffsetChange?.(e.target.value); }} value={choice}><option value="">{t("Choose which occurrence")}</option><option value="+02:00">{t("First \u00B7 CEST (UTC+02:00)")}</option><option value="+01:00">{t("Second \u00B7 CET (UTC+01:00)")}</option></select></label>}</div>;
}
const subscribeIdeaHash=(callback:()=>void)=>{window.addEventListener('hashchange',callback);window.addEventListener('popstate',callback);return()=>{window.removeEventListener('hashchange',callback);window.removeEventListener('popstate',callback);};};
const currentIdeaHash=()=>location.hash;
const field = (data: FormData, name: string) => String(data.get(name) ?? '');
export function DailyPanel({ evidence }: {
    evidence: DailyEvidence;
}) {
    const t = useJournalText(), { locale } = useLanguage();
    if (evidence.reason?.startsWith('Historical snapshot is resolved by the server'))
        return <div className={s.daily}><strong>{t("Daily at entry")}</strong><p>{t("Retained history is checked on save. Current context is never substituted and no acquisition is started.")}</p></div>;
    return <div className={s.daily}>
 <div className={s.dailyTitle}><strong>{t("Daily at entry")}</strong><span className={s.status}>{evidence.fixture ? t('Demo') : evidence.state === 'stale' ? t('Stale') : t('Retained history')}</span></div>
 <dl><div><dt>{t("Signal at entry")}</dt><dd>{evidence.state === 'unavailable' ? t('Historical data unavailable') : t(evidence.signal ?? 'No signal')}{evidence.disposition ? ' · ' + t(evidence.disposition) : ''}</dd></div><div><dt>{t("Explanation available then")}</dt><dd>{evidence.state === 'unavailable' ? t('No historical snapshot was saved for this time.') : (locale === 'ru' && evidence.explanationRu) || evidence.explanation || t('No explanation saved.')}</dd></div>
 {evidence.agreement && <div><dt>{t("Idea matches Daily")}</dt><dd>{t({ yes: 'Yes', no: 'No', none: 'No directional card' }[evidence.agreement])}</dd></div>}</dl>
 {typeof evidence.ageHours === 'number' && <small>{t("Daily age at entry")}: {evidence.ageHours} {t("h")}{evidence.runId ? ' · ' + t("run") + ' ' + evidence.runId.slice(0, 8) : ''}</small>}
 {evidence.reason && <p className={s.helper}>{t(evidence.reason)}</p>}{evidence.publishedAt && <small>{t("Known since: ")}{t(dateLabel(evidence.publishedAt))}</small>}{evidence.asOf && <small>{t("Snapshot: ")}{t(dateLabel(evidence.asOf))}</small>}
 </div>;
}
function keepEditorFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab' || (event.target as HTMLElement).closest('dialog') !== event.currentTarget)
        return;
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('button,input:not([type="hidden"]),select,textarea,a[href],summary,[tabindex="0"]')].filter(el => !el.hasAttribute('disabled') && el.getClientRects().length > 0);
    const first = items[0], last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
    }
    else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
    }
}
function FormFrame({ title, subtitle, children, onSubmit, onClose, submit, draft, onDraft, onPending, initialImages = [], english, author, allowImages = true, recordKey, secondarySubmit, page=false, submitDisabled=false, source, importConditions, importAdditional, importDestination, importPublicUpdate=false, importUpdate=false, skipDraft }: {
    source?:NotionIdeaSource;
    importUpdate?:boolean;
    importConditions?:ReactNode;
    importDestination?:ReactNode;
    importPublicUpdate?:boolean;
    skipDraft?:()=>void;
    importAdditional?:ReactNode;
    title: string;
    subtitle: string;
    children: ReactNode;
    onSubmit: (data: FormData, images: DemoImage[]) => void | Promise<void>;
    onClose: () => void;
    submit: string;
    initialImages?: DemoImage[];
    author: AuthorEditor;
    allowImages?: boolean;
    recordKey?: string;
    secondarySubmit?: string;
    submitDisabled?:boolean;
    page?: boolean;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    const runtime = useContext(Runtime);
    const baseVersion = useRef(draft?.baseVersion ?? runtime.baseVersion);
    const submitting = useRef(false);
    const [conflict, setConflict] = useState(draft?.conflict??false), [latest, setLatest] = useState<Latest | null>(draft?.latest??null), [reviewed, setReviewed] = useState(false);
    const form = useRef<HTMLFormElement>(null), initialDraft = useRef(draft), originalImages = useRef(initialImages), baseline = useRef<FormDraft['baseline'] | null>(null);
    const [restored] = useState(!!draft?.changed), [fields, setFields] = useState<Record<string, string>>(draft?.fields ?? {});
    const pendingQueue=useRef<PendingImage[]>(draft?.pendingImages??[]);
    const [pendingImages,setPendingImages]=useState<PendingImage[]>(draft?.pendingImages??[]);
    const [images, setImages] = useState<DemoImage[]>(draft?.images ?? initialImages), [error, setError] = useState(draft?.error??''), [busy, setBusy] = useState(false);
    const retained=useRef({baseIdea:draft?.baseIdea??runtime.baseIdea,conflict:draft?.conflict??false,latest:draft?.latest??null as Latest|null,error:draft?.error??''});
    const feedback=useRef<HTMLDivElement>(null),body=useRef<HTMLDivElement>(null),feedbackId=useId();
    const issue=journalFormIssue(error,draft?.baseIdea??runtime.baseIdea,runtime.targetId,english?'en':'ru');
    useEffect(()=>{if(!error||busy)return;const field=issue.field?form.current?.elements.namedItem(issue.field):null;if(field instanceof HTMLElement){field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',feedbackId);}feedback.current?.focus({preventScroll:true});if(page)feedback.current?.scrollIntoView({block:"center"});else if(body.current)body.current.scrollTop=0;return()=>{if(field instanceof HTMLElement){field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby');}};},[error,busy,issue.field,feedbackId,page]);
    useEffect(() => { if (!form.current)
        return; baseline.current = initialDraft.current?.baseline ?? { fields: draftFields(form.current), imageIds: originalImages.current.map(i => i.id), imagePermissions: originalImages.current.map(i=>i.publication?.approved??false) }; const values = initialDraft.current?.fields; if (values)
        for (const [name, value] of Object.entries(values)) {
            const input = form.current.elements.namedItem(name);
            if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement)
                input.value = value;
        } }, []);
    function remember(next = images) { if (!form.current || !baseline.current)
        return; const values = draftFields(form.current), prior = baseline.current; setFields(values); const changed = pendingQueue.current.length>0 || JSON.stringify(values) !== JSON.stringify(prior.fields) || next.map(i => i.id).join() !== prior.imageIds.join() || JSON.stringify(next.map(i=>i.publication?.approved??false))!==JSON.stringify(prior.imagePermissions??next.map(()=>false)); onDraft({...retained.current,pendingImages:pendingQueue.current, baseVersion: baseVersion.current, fields: values, images: next, changed, baseline: prior }); }
    function later() { queueMicrotask(() => remember()); }
    async function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (submitting.current || busy || conflict)
        return; if(pendingQueue.current.length){setError("Retry or remove failed images before saving.");return;} submitting.current = true; remember(); setError(''); setBusy(true); onPending(true); try {
        const data=new FormData(event.currentTarget);data.set('_intent',(event.nativeEvent as SubmitEvent).submitter instanceof HTMLButtonElement?((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement).value:'');
        await onSubmit(data, images);
        onDraft(null);
        onClose();
    }
    catch (e) {
        const message=e instanceof Error?e.message:'Record could not be saved. Your draft is retained.';
        retained.current={...retained.current,error:message,conflict:e instanceof JournalConflict||retained.current.conflict};
        setError(message);setConflict(retained.current.conflict);remember();
    }
    finally {
        submitting.current = false;
        setBusy(false);
        onPending(false);
    } }
    const [additionalOpen,setAdditionalOpen]=useState(!!draft?.error||['marketIntent','marketProgress','invalidation'].some(k=>!!draft?.fields[k]));
    const Heading=page?'h1':'h2';
    const languageField=author.fields.length>0&&<label>{t("Language")}<select name="sourceLanguage" defaultValue={draft?.fields.sourceLanguage ?? author.record.sourceLanguage ?? 'ru'}><option value="ru">{t("Russian")}</option><option value="en">{t("English")}</option></select></label>;
    const preview=author.fields.length>0&&<AuthorPreview info={author} fields={fields} english={english}/>;
    const screenshots=allowImages&&<details className={s.imageDisclosure+(source?' '+s.importImages:'')} open><summary>{t("Screenshots ")}<span>{t("optional · multiple images")}</span></summary><JournalImages showPublication={!source||importPublicUpdate} pendingImages={pendingImages} onQueueChange={queue=>{pendingQueue.current=queue;setPendingImages(queue);remember();}} disabled={busy} persistent={!runtime.demo} images={images} onChange={next=>{setImages(next);remember(next);}} onBusyChange={value=>{setBusy(value);onPending(value);}}/></details>;
    return <form ref={form} className={product.form+' '+s.form+(page?' '+s.pageForm:'')+(source?' '+s.importForm:'')} onSubmit={save} onInput={later} onChange={later} onInvalidCapture={source?e=>{const el=e.target as HTMLElement;const details=el.closest('details');if(details)details.open=true;setAdditionalOpen(true);}:undefined}>
  {recordKey&&<input type="hidden" name="_recordId" value={recordKey}/>}
  <header className={s.modalHeader}><div>{source?<><Heading id="journal-editor-title">{title}</Heading><p>{t(notionTargetLabel(importUpdate,importPublicUpdate))}</p><NotionSourceLink page={source.page}/></>:<><p className={s.miniLabel}>{runtime.demo?t('THIS VIEW ONLY / DEMO'):t('OWNER / JOURNAL')}</p><Heading id="journal-editor-title">{t(title)}</Heading>{subtitle&&<p>{t(subtitle)}</p>}</>}</div>{!source&&<button type="button" aria-label={t("Close editor")} disabled={busy} onClick={()=>{remember();onClose();}}>×</button>}</header>
  <div ref={body} className={s.formBody} inert={busy}>
   {error&&<div ref={feedback} id={feedbackId} tabIndex={-1} role="alert" className={s.formFeedback}><p>{t(issue.message)}</p>{issue.field&&<button type="button" onClick={()=>{const target=form.current?.elements.namedItem(issue.field!);if(target instanceof HTMLElement){target.focus();target.scrollIntoView({block:'center'});}}}>{t('Go to the field')}</button>}{conflict&&<a href="#journal-conflict" onClick={e=>{e.preventDefault();const panel=form.current?.querySelector<HTMLElement>('[data-conflict-panel]');panel?.focus();panel?.scrollIntoView({block:'start'});}}>{t('Resolve revision conflict')}</a>}</div>}
   {source&&<NotionLevels draft={source.draft}/>}
   {importDestination}
   <fieldset disabled={busy} style={{display:'contents'}}>
   {source?<div className={s.editorColumns}>
    <div className={s.importMain}>{restored&&<p className={s.helper}>{t('Unsaved draft restored in this view.')}</p>}{children}</div>
    {screenshots}<div className={s.importConditions}>{importConditions}</div><NotionContext source={source}/>
    <details className={s.importAdditional} open={additionalOpen||!!error} onToggle={e=>setAdditionalOpen(e.currentTarget.open)}><summary>{t('Additional')}</summary><div>{importAdditional}{languageField}{preview}</div></details>
   </div>:<div className={s.editorColumns}><div className={s.editorFields}>{restored&&<p className={s.helper}>{t('Unsaved draft restored in this view.')}</p>}{languageField}{children}</div><aside className={s.editorAside}>{preview}{screenshots}</aside></div>}
   {conflict && runtime.loadLatest && <section data-conflict-panel tabIndex={-1} className={s.conflictPanel} aria-label={t("Revision conflict")}><p>{t("Draft base version")}: {draft?.baseVersion??runtime.baseVersion}</p>
   <p>{t("Your draft and screenshots are retained. Compare the latest saved record before choosing a new base. Saving afterward applies your form values to that base; it can replace fields changed elsewhere.")}</p>
   <button type="button" onClick={async () => { setBusy(true); onPending(true); try {
            const saved=await runtime.loadLatest!();retained.current.latest=saved;setLatest(saved);remember();
            setReviewed(false);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Latest revision unavailable.');
        }
        finally {
            setBusy(false);
            onPending(false);
        } }}>{t("Load latest saved revision")}</button>
   {latest && <><details open><summary>{t("Latest saved version ")}{latest.version}</summary><h3>{latest.idea.title}</h3><p>{latest.idea.thought}</p><IdeaAssessment record={latest.idea} english={english}/><p>{t("Entry conditions: ")}{latest.idea.entryConditions}</p><p>{t("Cancellation: ")}{latest.idea.invalidation}</p>{latest.idea.observation&&<p>{t("Observation and review")}: {t(latest.idea.observation.state==='completed'?'Observation ended':'Observation resumed')} · {t(dateLabel(latest.idea.observation.at))}</p>}{latest.idea.review&&<div><h3>{t("Idea review")}</h3>{[latest.idea.review.expected,latest.idea.review.happened,latest.idea.review.next].map((text,n)=><p key={n}>{text}</p>)}</div>}<ImageGallery images={latest.idea.images}/>{latest.idea.entries.map(e => <div key={e.id}><p>{t("Entry \u00B7 ")}{e.at} · {e.pattern.kind === 'custom' ? e.pattern.name : e.pattern.code}{t(" \u00B7 price ")}{e.price}{t(" \u00B7 initial stop ")}{e.initialStop}</p><ImageGallery images={e.images}/></div>)}{latest.idea.followUps.map(f => <div key={f.id}><p>{f.at} · {f.note}</p><ImageGallery images={f.images}/></div>)}</details><label><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)}/>{t("I compared the latest record with my draft and will reconcile the form before saving.")}</label><button type="button" disabled={!reviewed} onClick={() => { const target = latest.idea.id === runtime.targetId ? latest.idea : latest.idea.entries.find(e=>e.id===runtime.targetId)??latest.idea.followUps.find(f => f.id === runtime.targetId); const combined = author.editing && allowImages && target ? reconcileDraftImages(images, baseline.current?.imageIds ?? [], target.images) : images; setImages(combined); baseVersion.current = latest.version; retained.current={baseIdea:latest.idea,conflict:false,latest:null,error:''}; remember(combined); runtime.acceptLatest?.(latest); setConflict(false); setLatest(null); setError(''); }}>{t("Use latest as base; keep my draft")}</button></>}
  </section>}</fieldset></div>
  <footer className={s.formFooter}><p>{runtime.demo ? t('Only in memory, including added records. Reload or leaving loses them.') : t('Unsaved changes stay here until the server confirms the complete save, including images.')}</p><div>{skipDraft&&<button type="button" disabled={busy} className={s.textButton} onClick={skipDraft}>{t('Skip draft')}</button>}<button type="button" disabled={busy} className={s.textButton} onClick={() => { remember(); onClose(); }}>{t("Cancel")}</button><>{secondarySubmit&&<button disabled={busy||conflict} type="submit" value="review" className={s.outlineButton}>{t(secondarySubmit)}</button>}<button disabled={busy || conflict || submitDisabled} type="submit" className={s.solidButton}>{busy ? t('Saving / reading images…') : t(submit)}</button></></div></footer>
 </form>;
}
const ideaFields = [{ field: 'title', key: 'title', label: 'Idea title' }, { field: 'thought', key: 'thought', label: 'Thought & reasoning' }, ...assessmentFields, { field: 'conditions', key: 'entryConditions', label: 'Entry conditions' }, { field: 'invalidation', key: 'invalidation', label: 'Cancellation conditions' }];
const noteFields = [{ field: 'note', key: 'note', label: 'Follow-up / reflection' }];
const patternFields = [{ field: 'patternName', key: 'pattern', label: 'Custom pattern' }];
const originalLanguage = (data: FormData) => field(data, 'sourceLanguage') as 'ru' | 'en';
function readPattern(data: FormData): Pattern { return field(data, 'patternKind') === 'standard' ? standardPattern(field(data, 'patternCode') as 'Flag' | 'BnR' | 'TPF') : customPattern(field(data, 'patternName')); }
function IdeaForm({ month, instrumentId, idea, onSave, onClose, draft, onDraft, onPending, english, page=false, imported=false, source, mode='create', onMode, onUpdate, skipDraft }: {
    source?:NotionIdeaSource;
    page?:boolean;
    imported?:boolean;
    mode?:NotionMode;
    skipDraft?:()=>void;
    onMode?:(mode:NotionMode)=>void;
    onUpdate?:(data:FormData,images:DemoImage[])=>Promise<void>;
    month: string;
    instrumentId: string;
    idea?: Idea;
    onSave: (idea:Idea,instrumentId?:string)=>void|Promise<void>;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    const [recordId] = useState(() => draft?.fields._recordId ?? crypto.randomUUID());
    const main=<>
  <label hidden={mode==='update'}>{t("Idea title")}<input name="title" required={mode!=='update'} maxLength={160} defaultValue={draft?.fields.title??idea?.title} placeholder={t("What is worth watching?")}/></label>
  <div className={s.twoFields}><label hidden={mode==='update'}>{t("Direction")}<select name="direction" required={imported&&mode!=='update'} defaultValue={draft?.fields.direction??idea?.direction ?? 'LONG'} disabled={!!idea?.entries.length}>{imported&&<option value="">{t("Choose direction")}</option>}<option value="LONG">{t("LONG")}</option><option value="SHORT">{t("SHORT")}</option></select>{!!idea?.entries.length && <input type="hidden" name="direction" value={idea.direction}/>}</label><WarsawTime showZone={false} label={mode==='update'?'Update time':"Idea Date & Time"} value={draft?.fields.at ?? (idea ? warsawInput(idea.at) : nowInput(month))} offsetValue={draft?.fields.atOffset ?? (idea?.at ? (possibleInstants(warsawInput(idea.at))[0] === instant(idea.at) ? '+02:00' : '+01:00') : undefined)}/></div>
  <label>{t("The thought & reasoning")}<textarea name="thought" required maxLength={10000} rows={4} defaultValue={draft?.fields.thought??idea?.thought} placeholder={t("Your original text, in Russian or English")}/></label>
</>;
    const conditions=<>  <label>{t("Entry conditions (optional)")}<textarea name="conditions" maxLength={10000} rows={2} defaultValue={draft?.fields.conditions??idea?.entryConditions}/></label>
</>;
    const assessments=<>  {assessmentFields.map(f=><label key={f.key}><span>{t(f.label)} <span className={s.optional}>({t('optional')})</span></span><textarea name={f.field} maxLength={10000} rows={2} defaultValue={draft?.fields[f.field]??idea?.[f.key]??''}/></label>)}
</>;
    const invalidation=<>  <label>{t("Cancellation conditions (optional)")}<textarea name="invalidation" maxLength={10000} rows={2} defaultValue={draft?.fields.invalidation??idea?.invalidation}/></label></>;
    const additional=<>{assessments}{invalidation}</>;
    return <FormFrame source={source} skipDraft={skipDraft} importPublicUpdate={mode==='update'&&source?.active[0]?.isPublic===true} importUpdate={mode==='update'} importDestination={source&&onMode?<NotionDestination source={source} mode={mode} onChange={onMode}/>:undefined} submitDisabled={(source?.active.length??0)>1} importConditions={imported?<div hidden={mode==='update'}>{conditions}</div>:undefined} importAdditional={imported?<div hidden={mode==='update'}>{additional}</div>:undefined} page={page} recordKey={recordId} author={{ record: idea ?? { sourceLanguage: 'ru', revision: 1 }, values: idea ? { title: idea.title, thought: idea.thought, marketIntent:idea.marketIntent??'',marketProgress:idea.marketProgress??'',entryConditions: idea.entryConditions, invalidation: idea.invalidation } : {}, fields: ideaFields, editing: !!idea }} onPending={onPending} english={english} title={imported?(journalInstrument(instrumentId)?.label??instrumentId):idea?'Edit idea':'New idea'} subtitle={idea ? 'Previous versions remain in history.' : ''} draft={draft} onDraft={onDraft} initialImages={idea?.images} onClose={onClose} submit={mode==='update'?(source?.active[0]?.isPublic?'Save public update':'Save private update'):mode==='replace'?'End observation and create a new idea':imported?'Save private idea':idea?'Save idea revision':'Save idea'} onSubmit={(data, images) => {
            if(mode==='update'&&onUpdate)return onUpdate(data,images);
            const input = ideaFormInput(data,images,idea);
            const target=idea?instrumentId:field(data,'instrumentId');
            if(!journalInstrument(target))throw Error('Choose a supported instrument.');
            return onSave(idea ? { ...editIdea(idea, input), isPublic: input.isPublic } : createIdea({
                ...input,originMonth:imported?warsawInput(input.at).slice(0,7):month,isPublic:imported?false:input.isPublic,
            }, recordId),target);
        }}>
  {!idea&&(imported?<input type="hidden" name="instrumentId" value={instrumentId}/>:<InstrumentPicker initial={draft?.fields.instrumentId||instrumentId}/>)}
  {idea?<label>{t("Visibility")}<select name="isPublic" defaultValue={draft?.fields.isPublic??(idea.isPublic === false ? 'private' : 'public')}><option value="public">{t("Public \u00B7 account and USD risk remain private")}</option><option value="private">{t("Owner only")}</option></select></label>:null}
  {main}{!imported&&<>{assessments}{conditions}{invalidation}</>}

 </FormFrame>;
}
// Full-page creation reuses the same form/draft/validator/command path. It does
// not read or create an aggregate until an explicit successful Save.
export function JournalIdeaEditor({month,instrumentId='',returnTo,writable,source}:{month:string;instrumentId?:string;returnTo:string;writable:boolean;source?:NotionIdeaSource}){
 const t=useJournalText(),{locale}=useLanguage(),[draft,setDraft]=useState<FormDraft|null>(()=>source?{fields:source.fields,images:[],changed:false,baseline:{fields:source.fields,imageIds:[]}}:null),[busy,setBusy]=useState(false),[skipError,setSkipError]=useState('');
 const guard=useMemoryGuard(!!draft?.changed||busy),requests=useRef(new Map<string,string>()),saved=useRef(false),host=useRef<HTMLElement>(null);
 useEffect(()=>{host.current?.querySelector<HTMLElement>('input[role="combobox"]')?.focus();},[]);
 const close=()=>{if(saved.current)return;guard.requestDiscard(()=>{guard.release();window.location.assign(returnTo);});};
 const [mode,setMode]=useState<NotionMode>(source?.active.length?'update':'create');
 const active=source?.active[0];
 const endpoint=source?'/api/journal/notion?'+new URLSearchParams({page:source.page,draft:source.id}):undefined;
 async function submit(input:Record<string,unknown>,images:DemoImage[],target:string){
  const result=await saveJournalCommand({...input,instrumentId:target,...(mode==='create'?{}:{target:active?.id,targetVersion:active?.version})},images,requests.current,endpoint);
  saved.current=true;guard.release();window.location.replace(journalIdeaHref(target,result.idea.originMonth,result.idea.id,returnTo));
 }
 async function save(idea:Idea,target=''){
  if(!journalInstrument(target))throw Error('Choose a supported instrument.');
  const delta=journalDelta(undefined,idea);
  await submit({action:mode,input:delta.input,month:source?warsawInput(idea.at).slice(0,7):month},delta.newImages,target);
 }
 async function update(data:FormData,images:DemoImage[]){
  const at=formInstant(data);
  await submit({action:'update',publicUpdate:active?.isPublic===true,input:{thought:field(data,'thought'),at,sourceLanguage:originalLanguage(data),images:images.map(({id,name,publication})=>({id,name,...(active?.isPublic&&publication?{publish:publication.approved}:{})}))}},images,instrumentId);
 }
 function skip(){
  if(!source||busy||!endpoint)return;
  guard.requestDiscard(()=>{void (async()=>{
   setBusy(true);setSkipError('');
   try{
    await saveJournalCommand({action:'skip',instrumentId},[],requests.current,endpoint);
    saved.current=true;guard.release();window.location.replace(returnTo);
   }catch(e){setSkipError(e instanceof Error?e.message:'Draft could not be skipped.');setBusy(false);}
  })();});
 }
 return <Runtime.Provider value={{demo:false,owner:true,writable}}><section ref={host} className={s.journal+' '+s.editorial+' '+s.createPage}>
  <a className={s.backLink} href={returnTo}>← {t(source?'Drafts':'Monthly overview')}</a>
  {skipError&&<p role="alert">{t(skipError)}</p>}
  {writable?<IdeaForm page skipDraft={source?skip:undefined} source={source} imported={!!source} mode={mode} onMode={setMode} onUpdate={update} month={month} instrumentId={instrumentId} onSave={save} onClose={close} draft={draft??undefined} onDraft={setDraft} onPending={setBusy} english={locale==='en'}/>:<p role="alert">{t('Journal writes are disabled.')}</p>}
  <MemoryLeaveDialog kind={guard.pending?.kind??null} onDecision={guard.decide}/>
 </section></Runtime.Provider>;
}
function EntryForm({ idea, instrumentId, month, mode, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    instrumentId: string;
    month: string;
    mode: DailyMode;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText(),runtime=useContext(Runtime);
    const [recordId] = useState(() => draft?.fields._recordId ?? crypto.randomUUID());
    const [accountId, setAccountId] = useState(draft?.fields.accountId ?? DEMO_ACCOUNTS[0].id), [riskValue, setRiskValue] = useState(draft?.fields.riskValue ?? '');
    const account = DEMO_ACCOUNTS.find(a => a.id === accountId)!;
    const [at, setAt] = useState(draft?.fields.at ?? nowInput(month)), [offset, setOffset] = useState(draft?.fields.atOffset ?? ''), first = idea.entries.length === 0;
    const [initial] = useState(() => first ? ideaLevel(idea, (() => { try {
        return instant(at);
    }
    catch {
        return idea.at;
    } })()) : null);
    let daily: DailyEvidence | null = null, when: string | null = null;
    try {
        when = instant(at, offset || undefined);
        daily = captureDaily(when, mode);
    }
    catch { }
    // Saved journal: show the Daily the server will record for this entry time (read-only; the save still resolves it again).
    const [retained, setRetained] = useState<{ at: string; evidence: DailyEvidence } | null>(null);
    useEffect(() => {
        if (runtime.demo || !when) return;
        const abort = new AbortController(), at = when;
        void fetch('/api/journal?' + new URLSearchParams({ view: 'entry-daily', instrument: instrumentId, at, direction: idea.direction }), { cache: 'no-store', signal: abort.signal })
            .then(async r => { const value = await r.json(); if (r.ok && value.daily && !abort.signal.aborted) setRetained({ at, evidence: value.daily }); }).catch(() => { });
        return () => abort.abort();
    }, [when, instrumentId, idea.direction, runtime.demo]);
    if (retained && retained.at === when) daily = retained.evidence;
    return <FormFrame recordKey={recordId} author={{ record: { sourceLanguage: 'ru', revision: 1 }, values: {}, fields: patternFields, editing: false }} onPending={onPending} english={english} title={`Entry ${idea.entries.length + 1}.`} subtitle="Initial parameters remain in history." draft={draft} onDraft={onDraft} onClose={onClose} submit="Save entry" onSubmit={(data, images) => onSave(addEntry(idea, { at: formInstant(data), pattern: readPattern(data), accountId: field(data, 'accountId'), risk: field(data, 'riskValue') ? { unit: account.riskUnit, value: numberPrice(field(data, 'riskValue')) } : null, price: numberPrice(field(data, 'price')), initialStop: numberPrice(field(data, 'stop')), initialTargets: targets(field(data, 'targets')),confidence:field(data,'confidence')===''?null:Number(field(data,'confidence')),expectedRR:field(data,'expectedRR')?Number(field(data,'expectedRR')):null, images, sourceLanguage: originalLanguage(data) }, mode, recordId))}>
  <p className={s.linkedIdea}>{idea.direction} · <AuthorCopy record={idea} text={idea.title} name="title" english={english} heading/></p>
  <div className={s.twoFields}><PatternPicker initial={draft?.fields.patternKind === 'custom' ? customPattern(draft.fields.patternName) : standardPattern((draft?.fields.patternCode ?? 'Flag') as 'Flag' | 'BnR' | 'TPF')}/><WarsawTime label="Entry time" value={at} onChange={value => { setAt(value); setOffset(''); }} offsetValue={draft?.fields.atOffset} onOffsetChange={setOffset}/></div>
  <div className={s.twoFields}><label>{t("Account")}<select name="accountId" value={accountId} onChange={e => { setAccountId(e.target.value as typeof accountId); setRiskValue(''); }}>{DEMO_ACCOUNTS.map(a => <option value={a.id} key={a.id}>{t(a.label)}{t(" \u00B7 risk ")}{t('USD')}</option>)}</select></label><label>{t("Planned risk (")}{t('USD')})<input name="riskValue" type="number" min="0.000001" step="any" value={riskValue} onChange={e => setRiskValue(e.target.value)} placeholder={t("Optional")}/><span className={s.helper}>{t('Private and optional. Manual results use the fixed initial 1R with or without USD risk.')}{t(" Changing account clears this amount.")}</span></label></div>
  <div className={s.twoFields}><label>{t("Entry price")}<input name="price" type="number" step="any" min="0.00000001" required/></label><label>{t("Initial stop-loss")}<input name="stop" type="number" step="any" min="0.00000001" required defaultValue={initial ?? ''}/><span className={s.helper}>{first && initial !== null ? t('Prefilled from idea cancellation. You can edit it without changing the idea.') : t('Record this entry’s stop manually.')}</span></label></div>
  <ConfidenceField rules={runtime.confidenceRules??[]} initial={draft?.fields.confidence!==undefined?(draft.fields.confidence===''?null:Number(draft.fields.confidence)):null}/>
  <label>{t('Expected RR (optional)')}<input name="expectedRR" type="number" step="any" min="0" defaultValue={draft?.fields.expectedRR}/><span className={s.helper}>{t('Manual plan, e.g. 3 for 1:3. Separate from the recorded result.')}</span></label>
  <label>{t("Initial targets")}<input name="targets" required/><span className={s.helper}>{t("Separate prices with commas; use a dot for decimals.")}</span></label>
  {daily ? <DailyPanel evidence={daily}/> : <p className={s.helper}>{t("Choose a valid, unambiguous Warsaw time to preview Daily.")}</p>}
 </FormFrame>;
}
function FollowUpForm({ idea, month, onSave, onClose, draft, onDraft, onPending, english, closeEntry, cancelIdea=false }: {
    closeEntry?: Entry;
    cancelIdea?: boolean;
    idea: Idea;
    month: string;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    const [recordId] = useState(() => draft?.fields._recordId ?? crypto.randomUUID());
    const [kind, setKind] = useState<Change['kind']>((draft?.fields.kind as Change['kind']) ?? (closeEntry?'close':cancelIdea?'cancel':'note')), [entryId, setEntryId] = useState(draft?.fields.entryId ?? closeEntry?.id ?? idea.entries.at(-1)?.id ?? '');
    const closingEntry=idea.entries.find(e=>e.id===entryId),remaining=closingEntry?execution(closingEntry,idea.followUps).remaining:100;
    const ideaOnly = kind === 'cancel' || kind === 'idea-level';
    return <FormFrame recordKey={recordId} author={{ record: { sourceLanguage: 'ru', revision: 1 }, values: {}, fields: noteFields, editing: false }} onPending={onPending} english={english} title={closeEntry?"Record close":"Add follow-up"} subtitle={closeEntry?"SL and TP record execution reasons. R is optional and entered manually.":""} draft={draft} onDraft={onDraft} onClose={onClose} submit={closeEntry?"Save close":"Save follow-up"} onSubmit={(data, images) => {
            const change: Change = kind === 'stop' ? { kind, value: numberPrice(field(data, 'value')) } : kind === 'targets' ? { kind, values: targets(field(data, 'values')) } : kind === 'close' ? { kind, percent: Number(field(data, 'percent')), price: numberPrice(field(data, 'value')), reason: field(data, 'reason') as 'manual' | 'target' | 'stop-loss', resultR: field(data, 'resultR') ? Number(field(data, 'resultR')) : null } : kind === 'idea-level' ? { kind, value: numberPrice(field(data, 'value')) } : { kind };
            return onSave(addFollowUp(idea, { at: formInstant(data), sourceLanguage: originalLanguage(data), entryId: ideaOnly ? null : entryId || null, note: field(data, 'note').trim() || (kind==='close'?'Recorded close':''), change, images }, recordId));
        }}>
  <p className={s.linkedIdea}><AuthorCopy record={idea} text={idea.title} name="title" english={english} heading/></p><div className={s.twoFields}><label>{t("Record type")}<select name="kind" disabled={!!closeEntry} value={kind} onChange={e => setKind(e.target.value as Change['kind'])}><option value="note">{t("Note / reflection")}</option>{!isCancelled(idea) && <><option value="idea-level">{t("Record idea cancellation level")}</option>{!!idea.entries.length && <><option value="stop">{t("Move stop")}</option><option value="targets">{t("Revise targets")}</option><option value="close">{t("Record partial / full close")}</option></>}</>}</select></label><WarsawTime label="Follow-up time" value={draft?.fields.at ?? nowInput(month)} offsetValue={draft?.fields.atOffset}/></div>
  <label>{t("Attach to")}<select name="entryId" value={ideaOnly ? '' : entryId} disabled={ideaOnly||!!closeEntry} onChange={e => {const form=e.currentTarget.form,entry=idea.entries.find(item=>item.id===e.target.value),left=entry?execution(entry,idea.followUps).remaining:100;if(kind==='close'&&form){const percent=form.elements.namedItem('percent');if(percent&&'value' in percent)percent.value=String(left);suggestCloseResult(form,entry?left:0);}setEntryId(e.target.value);}}><option value="">{t("Whole idea")}</option>{idea.entries.map((entry, i) => <option value={entry.id} key={entry.id}>{t("Entry ")}{i + 1} · {t(DEMO_ACCOUNTS.find(a => a.id === entry.accountId)?.label??"Not recorded")}</option>)}</select></label>
  {(kind === 'stop' || kind === 'idea-level' || kind === 'close') && <label>{kind === 'close' ? t('Execution price') : kind === 'stop' ? t('New stop level') : t('New idea cancellation level')}<input name="value" required type="number" step="any" min="0.00000001"/></label>}
  {kind === 'targets' && <label>{t("Revised target prices")}<input name="values" required/></label>}
  {kind === 'close' && <div className={s.twoFields}><label>{t("Close % of original size")}<input key={entryId} name="percent" type="number" min="0.000001" max={remaining} step="any" defaultValue={remaining} onInput={e=>{if(e.currentTarget.form)suggestCloseResult(e.currentTarget.form,closingEntry?remaining:0);}} required/><span className={s.helper}>{t("Remaining to record")}: {remaining}%</span></label><label>{t("Execution reason")}<select name="reason" onChange={e=>{if(e.currentTarget.form)suggestCloseResult(e.currentTarget.form,closingEntry?remaining:0);}}><option value="manual">{t("Manual")}</option><option value="target">TP</option><option value="stop-loss">SL</option></select></label></div>}
  {kind === 'close' && <label>{t("Recorded realized R contribution \u00B7 optional")}<input type="hidden" name="_closeRSource" defaultValue={draft?.fields._closeRSource??(draft?.fields.resultR!==undefined?'manual':'')}/><input name="resultR" type="number" step="any" onInput={e=>{if(e.currentTarget.form)suggestCloseResult(e.currentTarget.form,closingEntry?remaining:0,true);}} placeholder={t("Leave blank if unknown")}/><span className={s.helper}>{t("Contribution of this close to this entry\u2019s original 1R, including costs as recorded by you. No amount is inferred from prices. Close % still refers to this entry\u2019s original size.")}</span></label>}
  {kind === 'cancel' && <p className={s.helper}>{t("No entry, stop-loss or trade result will be created.")}</p>}
  <label>{t("Follow-up text")}<textarea required={kind!=='close'} name="note" maxLength={10000} rows={3} placeholder={t("What happened? What changed, or what will you do differently?")}/></label>
 </FormFrame>;
}
function PatternForm({ idea, entry, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    entry: Entry;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    return <FormFrame title="Edit pattern / screenshots" subtitle="Initial entry parameters remain unchanged." author={{ record: entry, values: { pattern: entry.pattern.kind === 'custom' ? entry.pattern.name : '' }, fields: patternFields, editing: true }} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} initialImages={entry.images} submit="Save pattern revision" onSubmit={(data,images) => {const next=editPattern(idea,entry.id,readPattern(data),originalLanguage(data));return onSave({...next,entries:next.entries.map(e=>e.id===entry.id?{...e,images}:e)});}}><PatternPicker initial={draft?.fields.patternKind === 'custom' ? customPattern(draft.fields.patternName) : draft?.fields.patternCode ? standardPattern(draft.fields.patternCode as 'Flag' | 'BnR' | 'TPF') : entry.pattern}/></FormFrame>;
}
function FollowUpEditForm({ idea, event, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    event: FollowUp;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    return <FormFrame title="Edit follow-up text" subtitle="The recorded execution remains unchanged." author={{ record: event, values: { note: event.note }, fields: noteFields, editing: true }} initialImages={event.images} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} submit="Save follow-up revision" onSubmit={(data, images) => onSave(editFollowUp(idea, event.id, field(data, 'note'), originalLanguage(data), images))}><p className={s.helper}>{t(dateLabel(event.at))} · {t(eventLabel(event))}</p><label>{t("Follow-up text")}<textarea required name="note" rows={4} maxLength={10000} defaultValue={draft?.fields.note??event.note}/></label></FormFrame>;
}
function EntryCorrectionForm({idea,entry,onSave,onClose,draft,onDraft,onPending,english}:{idea:Idea;entry:Entry;onSave:Save;onClose:()=>void}&DraftProps&LanguageProps){
 const t=useJournalText(),runtime=useContext(Runtime),locked=entry.daily.state==='available'||!!entry.daily.sourceId||!!entry.daily.asOf;
 const initialTime=warsawInput(entry.at),initialOffset=possibleInstants(initialTime).findIndex(d=>Math.floor(Date.parse(d)/60000)===Math.floor(Date.parse(entry.at)/60000))===0?'+02:00':'+01:00';
 return <FormFrame title="Edit entry" subtitle="Correct an input error. Later stop or target movements belong in a dated follow-up." author={{record:entry,values:{pattern:entry.pattern.kind==='custom'?entry.pattern.name:''},fields:patternFields,editing:true}} initialImages={entry.images} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} submit="Save entry correction" onSubmit={(data,images)=>{
  const wall=field(data,'at'),sameTime=wall===initialTime&&(possibleInstants(wall).length!==2||field(data,'atOffset')===initialOffset);
  return onSave(correctEntry(idea,entry.id,{...entry,at:locked||sameTime?entry.at:formInstant(data),pattern:readPattern(data),sourceLanguage:originalLanguage(data),price:numberPrice(field(data,'price')),initialStop:numberPrice(field(data,'stop')),initialTargets:targets(field(data,'targets')),confidence:field(data,'confidence')===''?null:Number(field(data,'confidence')),expectedRR:field(data,'expectedRR')?Number(field(data,'expectedRR')):null,images}));
 }}>
  <p className={s.helper}>{t("The original account, 1R base, manual R and historical Daily context are retained.")}</p>
  <PatternPicker initial={draft?.fields.patternKind==='custom'?customPattern(draft.fields.patternName):draft?.fields.patternCode?standardPattern(draft.fields.patternCode as 'Flag'):entry.pattern}/>
  {locked?<p>{t("Entry time")}: {t(dateLabel(entry.at))}<br/>{t("Time is linked to the retained Daily snapshot and cannot be moved.")}</p>:<WarsawTime label="Entry time" value={draft?.fields.at??initialTime} offsetValue={draft?.fields.atOffset??initialOffset}/>}
  <div className={s.twoFields}><label>{t("Entry price")}<input name="price" required type="number" step="any" min="0.00000001" defaultValue={draft?.fields.price??entry.price}/></label><label>{t("Initial stop-loss")}<input name="stop" required type="number" step="any" min="0.00000001" defaultValue={draft?.fields.stop??entry.initialStop}/></label></div>
  <label>{t("Initial targets")}<input name="targets" required defaultValue={draft?.fields.targets??entry.initialTargets.join(', ')}/></label>
  <ConfidenceField rules={runtime.confidenceRules??[]} initial={draft?.fields.confidence!==undefined?(draft.fields.confidence===''?null:Number(draft.fields.confidence)):entry.confidence??null}/>
  <label>{t('Expected RR (optional)')}<input name="expectedRR" type="number" step="any" min="0" defaultValue={draft?.fields.expectedRR??entry.expectedRR??''}/></label>
  <p className={s.helper}>{t("Account · private")}: {t(DEMO_ACCOUNTS.find(a=>a.id===entry.accountId)?.label??'Not recorded')} · {t("Planned risk · private")}: {entry.risk?entry.risk.value+' USD':t('Not recorded')}</p>
 </FormFrame>;
}
function EntryRemovalForm({idea,entryId,restore=false,onSave,onClose,draft,onDraft,onPending,english}:{idea:Idea;entryId:string;restore?:boolean;onSave:Save;onClose:()=>void}&DraftProps&LanguageProps){
 const t=useJournalText(),entry=restore?idea.removedEntries?.find(r=>r.entry.id===entryId)?.entry:idea.entries.find(e=>e.id===entryId),events=idea.followUps.filter(f=>f.entryId===entryId).length;
 return <FormFrame title={restore?'Restore entry':'Delete entry'} subtitle="" author={{record:{sourceLanguage:'ru'},values:{},fields:[],editing:false}} allowImages={false} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} submit={restore?'Restore entry':'Delete entry'} onSubmit={data=>{if(!restore&&field(data,'confirm')!=='on')throw Error('Confirm removal of this erroneous entry.');return onSave(restore?restoreEntry(idea,entryId):removeEntry(idea,entryId));}}>
  {entry&&<p>{t(dateLabel(entry.at))} · {price(entry.price)} · {entry.pattern.kind==='standard'?entry.pattern.code:entry.pattern.name}</p>}
  <p>{t(restore?'Restore the same entry, linked events, images and original context.':'This removes the entry and its linked events from current records. All versions and images remain in owner history; you can restore it.')}</p>
  {!restore&&<><p>{t('Linked events to archive')}: {events}</p><div className={s.imagePermission}><label><input type="checkbox" name="confirm" required/>{t("This entry was entered by mistake; remove it and its linked events.")}</label></div></>}
 </FormFrame>;
}
const reviewFields=[{field:'expected',key:'expected',label:'What I expected'},{field:'happened',key:'happened',label:'What happened'},{field:'next',key:'next',label:'What I will change next time'}];
function ObservationForm({idea,resume=false,onSave,onClose,onReview,onRecordClose,draft,onDraft,onPending,english}:{idea:Idea;resume?:boolean;onSave:Save;onClose:()=>void;onReview:(id:string)=>void;onRecordClose:(id:string)=>void}&DraftProps&LanguageProps){
 const t=useJournalText(),chain=useRef(false),[completionId]=useState(()=>draft?.fields._recordId??crypto.randomUUID());
 const incomplete=idea.entries.filter(e=>execution(e,idea.followUps).remaining>0);
 return <FormFrame title={resume?'Resume observation':'End observation'} subtitle="" author={{record:idea,values:{},fields:[],editing:false}} allowImages={false} recordKey={completionId} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={()=>chain.current?onReview(completionId):onClose()} submit={resume?'Resume observation':incomplete.length?'End without completing close records':'End observation'} secondarySubmit={resume?undefined:'End and add review'} onSubmit={async data=>{await onSave(resume?resumeObservation(idea):completeObservation(idea,completionId));chain.current=field(data,'_intent')==='review';}}>
 <p>{t(resume?'The idea will be marked as observed again. Entries, closes and the previous review remain unchanged.':'You will stop observing this idea. Entries and their results remain unchanged.')}</p>
 {resume&&isCancelled(idea)&&<p>{t('The cancellation stays in history. New entries become available after resumption.')}</p>}
 {!resume&&incomplete.length>0&&<div className={s.observationWarning}><strong>{t('Close records are incomplete')}: {incomplete.length}</strong><p>{t('This describes recorded data, not broker positions. Ending observation does not close entries.')}</p>{incomplete.map(e=><p key={e.id}>{t(dateLabel(e.at))} · {t('Recorded closed')}: {execution(e,idea.followUps).closed}% · {t('Remaining to record')}: {execution(e,idea.followUps).remaining}% <button type="button" className={s.textButton} onClick={()=>onRecordClose(e.id)}>{t('Record close')}</button></p>)}</div>}
 </FormFrame>;
}
function ReviewForm({idea,onSave,onClose,draft,onDraft,onPending,english}:{idea:Idea;onSave:Save;onClose:()=>void}&DraftProps&LanguageProps){
 const t=useJournalText(),review=currentReview(idea),prior=idea.review,seed=review??undefined;
 const [copyPrior,setCopyPrior]=useState(false);
 return <FormFrame title="Idea review" subtitle="Observation is already ended. Closing this form does not undo completion." author={{record:seed??{sourceLanguage:idea.sourceLanguage},values:seed?{expected:seed.expected,happened:seed.happened,next:seed.next}:{},fields:reviewFields,editing:!!seed}} allowImages={false} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} submit="Save review" onSubmit={data=>onSave(saveReview(idea,{completionId:observation(idea)!.completionId!,expected:field(data,'expected'),happened:field(data,'happened'),next:field(data,'next'),sourceLanguage:originalLanguage(data)}))}>
 <p className={s.linkedIdea}><AuthorCopy record={idea} text={idea.title} name="title" english={english} heading/></p><p className={s.helper}>{t('Public record. USD amounts are visible only to you.')}</p><p>{t('Entries')}: {idea.entries.length} · {t('Close records are incomplete')}: {idea.entries.filter(e=>execution(e,idea.followUps).remaining>0).length}</p>
 {!review&&prior&&<button type="button" className={s.textButton} onClick={e=>{const form=e.currentTarget.form!;for(const key of ['expected','happened','next'] as const){const input=form.elements.namedItem(key);if(input instanceof HTMLTextAreaElement)input.value=prior[key];}const lang=form.elements.namedItem('sourceLanguage');if(lang instanceof HTMLSelectElement)lang.value=prior.sourceLanguage??'ru';setCopyPrior(true);form.dispatchEvent(new Event('input',{bubbles:true}));}}>{t(copyPrior?'Previous review copied into draft; save explicitly.':'Use previous review as draft')}</button>}
 {reviewFields.map(f=><label key={f.field}>{t(f.label)}{f.field==='happened'?' *':' · '+t('Optional')}<textarea name={f.field} required={f.field==='happened'} rows={3} maxLength={10000} defaultValue={seed?.[f.field as 'expected'|'happened'|'next']??''}/></label>)}
 </FormFrame>;
}
function MoreActions({children}:{children:ReactNode}){
 const t=useJournalText();
 return <details className={s.moreActions} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus();}}} onClick={e=>{if((e.target as HTMLElement).closest('button')){e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus();}}}><summary>{t('More actions')}</summary><div>{children}</div></details>;
}
function ObservationDeleteForm({idea,onDeleted,onClose,onPending,english}:{idea:Idea;onDeleted:()=>void;onClose:()=>void;onPending:(busy:boolean)=>void;english:boolean}){
 const t=useJournalText(),[preview,setPreview]=useState<{title:string;instrument:string;version:number;ready:boolean;months:number;entries:number;updates:number;revisions:number;images:number}|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const abort=new AbortController();void fetch('/api/journal/ideas/'+idea.id,{cache:'no-store',signal:abort.signal}).then(async r=>{const value=await r.json();if(!r.ok)throw Error(value.message);setPreview(value);setError('');}).catch(e=>{if(!abort.signal.aborted)setError(e.message);});return()=>abort.abort();},[idea.id,attempt]);
 return <FormFrame key={attempt} title="Delete observation" subtitle="" english={english} author={{record:idea,values:{},fields:[],editing:false}} onDraft={()=>{}} onPending={onPending} onClose={onClose} submit="Delete permanently" submitDisabled={!preview?.ready} allowImages={false} onSubmit={async data=>{
  const r=await fetch('/api/journal/ideas/'+idea.id,{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({version:preview?.version,confirmation:field(data,'confirmation')})}),result=await r.json();if(!r.ok)throw Error(result.message??'Deletion refused. Nothing was deleted.');onDeleted();
 }}>
  <p>{preview?.instrument} · {preview?.title??idea.title}</p>
  <p>{t('All months, entries, updates, reviews, images and history will be permanently removed. No restore in this application. Backups and old published copies may remain; the current public copy changes only after successful publication.')}</p>
  {error&&<p role="alert">{t(error)}</p>}{!preview&&!error&&<p role="status">{t('Loading saved journal…')}</p>}
  {preview&&<><p>{t('Months')}: {preview.months} · {t('Entries')}: {preview.entries} · {t('Updates')}: {preview.updates} · {t('Revision')}: {preview.revisions} · {t('Screenshots')}: {preview.images}</p>{!preview.ready&&<p role="status">{t('Full deletion awaits database activation. Nothing was deleted.')}</p>}<label>{t('Type the exact original title to confirm deletion.')}<input name="confirmation" required autoComplete="off"/></label></>}
  <button type="button" className={s.textButton} onClick={()=>{setPreview(null);setAttempt(n=>n+1);}}>{t('Reload deletion preview')}</button>
 </FormFrame>;
}
function CloseCorrectionForm({idea,event,onSave,onClose,draft,onDraft,onPending,english}:{idea:Idea;event:FollowUp;onSave:Save;onClose:()=>void}&DraftProps&LanguageProps){
 const t=useJournalText();if(event.change.kind!=='close')return null;
 return <FormFrame title="Correct close record" subtitle="Correct recorded date and R; execution size, price and reason remain unchanged." author={{record:event,values:{},fields:[],editing:false}} allowImages={false} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} submit="Save correction" onSubmit={data=>onSave(correctCloseEvent(idea,event.id,{at:formInstant(data),resultR:field(data,'resultR')===''?null:Number(field(data,'resultR'))}))}>
  <p>{event.change.percent}% · {price(event.change.price)} · {t(event.change.reason==='target'?'TP':event.change.reason==='stop-loss'?'SL':'Manual')}</p>
  <WarsawTime label="Follow-up time" value={draft?.fields.at??warsawInput(event.at)} offsetValue={draft?.fields.atOffset??(possibleInstants(warsawInput(event.at))[0]===event.at?'+02:00':'+01:00')}/>
  <label>{t('Recorded realized R contribution · optional')}<input name="resultR" type="number" step="any" defaultValue={draft?.fields.resultR??event.change.resultR??''}/></label>
 </FormFrame>;
}
// `idea` is what the record shows (the time machine passes the idea as it stood at that step); `live` is the current idea that commands act on.
function ActivityRecord({activity,idea,live=idea,english,editable,onReview}:{activity:JournalActivity;idea:Idea;live?:Idea;english:boolean;editable:boolean;onReview:()=>void}){
 const t=useJournalText(),state=observation(idea),liveState=observation(live),date=(at:string)=>journalDate(at,english?'en':'ru');
 if(activity.kind==='observation'){
  const current=state?.state==='completed'&&state.completionId===activity.observation.completionId,liveCurrent=liveState?.state==='completed'&&liveState.completionId===activity.observation.completionId;
  const incomplete=idea.entries.filter(e=>execution(e,idea.followUps).remaining>0);
  return <div className={s.activityRecord}><h3>{t(activity.observation.state==='completed'?'Observation ended':'Observation resumed')}</h3>
   {current&&incomplete.length>0&&<p className={s.helper}>{t('Close records are incomplete')}: {incomplete.length}</p>}
   {liveCurrent&&editable&&<div className={s.ideaActions}>{!currentReview(live)&&<button className={s.outlineButton} onClick={onReview}>{t('Add review')}</button>}</div>}
  </div>;
 }
 const review=activity.review,current=state?.state==='completed'&&state.completionId===review.completionId&&idea.review?.completionId===review.completionId,liveCurrent=liveState?.state==='completed'&&liveState.completionId===review.completionId&&live.review?.completionId===review.completionId;
 return <div className={s.activityRecord}><h3>{t('Idea review')}</h3><AuthorRecordNotice record={review} fields={{expected:review.expected,happened:review.happened,next:review.next}} english={english}/>{reviewFields.map(f=>{const text=review[f.field as 'expected'|'happened'|'next'];return text?<div key={f.key}><h4>{t(f.label)}</h4><p className={s.reviewText+' '+s.followupCopy}><AuthorCopy record={review} text={text} name={f.key} english={english} quiet/></p></div>:null;})}
  {liveCurrent&&editable&&<button className={s.textButton} onClick={onReview}>{t('Edit review')}</button>}
  <details className={s.revisionHistory}><summary>{t('More')}</summary><p>{t('Original')} {(review.sourceLanguage??'ru').toUpperCase()}</p>{!current&&<p>{t('Review of previous completion')}</p>}{review.savedAt!==activity.at&&<p>{t('Last saved')}: {date(review.savedAt)}</p>}<TranslationHistory record={review}/>{review.history?.map((r,n)=><div key={n}><b>{t('Revision ')}{r.revision}</b>{reviewFields.map(f=><p key={f.key}><AuthorCopy record={r} text={r.fields[f.key]??''} name={f.key} english={english} compact/></p>)}</div>)}</details>
 </div>;
}
function earlierImages(images:DemoImage[],current:DemoImage[]){return images.filter(image=>!current.some(i=>i.id===image.id&&i.url===image.url));}
function EntryRecord({entry,idea,live=idea,english,onEditPattern,onTranslate,onEdit,onClose,onRemove}:{entry:Entry;idea:Idea;live?:Idea;english:boolean;onEditPattern:()=>void;onTranslate:()=>void;onEdit:()=>void;onClose:()=>void;onRemove:()=>void}){
 const t=useJournalText(),runtime=useContext(Runtime),index=idea.entries.findIndex(e=>e.id===entry.id),current=execution(entry,idea.followUps),closable=execution(entry,live.followUps).remaining>0,account=DEMO_ACCOUNTS.find(a=>a.id===entry.accountId);
 const confidence=runtime.owner?confidenceDetails(entry.confidence,runtime.confidenceRules??[],english?'en':'ru'):null;
 return <div className={s.entryRecord} data-entry-id={entry.id}>
  <header><span className={s.miniLabel}>{t('ENTRY ')}{index+1} / {entry.pattern.kind==='standard'?<>{entry.pattern.code} · {t(PATTERN_EXPANSIONS[entry.pattern.code])}</>:<AuthorCopy record={entry} text={entry.pattern.name} name="pattern" english={english} quiet/>}</span><div className={s.entryHeadingRight}>{confidence&&<strong className={s.confidenceBadge} aria-label={t('Confidence')+': '+confidence.score+'/10 · '+confidence.grade}>{confidence.score}/10 · {confidence.grade}</strong>}<span className={s.status}>{entryStatus(entry,idea,t)}</span></div></header>
  <h4 tabIndex={-1}>{idea.direction}{t(' at ')}{price(entry.price)}</h4>{entry.pattern.kind==='custom'&&<AuthorRecordNotice record={entry} fields={{pattern:entry.pattern.name}} english={english}/>}
  {runtime.owner&&runtime.writable&&<div className={s.ideaActions}><button type="button" className={s.outlineButton} onClick={onEdit}>{t('Edit entry')}</button><button type="button" className={s.outlineButton} onClick={onClose} disabled={!closable}>{t('Record close')}</button><button type="button" className={s.textButton} onClick={onRemove}>{t('Delete entry')}</button></div>}
  <dl className={s.facts}>{runtime.owner&&<><div><dt>{t('Account · private')}</dt><dd>{t(account?.label??'Not recorded')}</dd></div><div><dt>{t('Planned risk · private')}</dt><dd>{entry.risk?entry.risk.value+' USD':t('Not recorded')}</dd></div></>}
   {entry.expectedRR!=null&&<div><dt>{t('Expected RR')}</dt><dd>1:{entry.expectedRR}</dd></div>}<div><dt>{t('Realized result')}</dt><dd>{current.resultPct===null?t('Not recorded / insufficient data'):percentLabel(current.resultPct)}</dd></div><div><dt>{t('Initial stop')}</dt><dd>{price(entry.initialStop)}</dd></div><div><dt>{t('Initial targets')}</dt><dd>{entry.initialTargets.map(price).join(' / ')}</dd></div>
  </dl>
  {(current.stop!==entry.initialStop||current.targets.join()!==entry.initialTargets.join())&&<p className={s.currentLevels}>{t('Current stop ')}{price(current.stop)}{t(' · current targets ')}{current.targets.map(price).join(' / ')} <small>{t('from dated follow-ups below')}</small></p>}
  <ImageGallery images={entry.images}/><details className={s.revisionHistory}><summary>{t('More')}</summary>
  <p>{t('Initial risk')}: {t('1R · fixed initial base')}. {t('Recorded closes describe this entry only. SL and TP do not calculate money or R.')}</p>
  {confidence&&<p className={s.confidenceComment}><strong>{t('Confidence')}: {confidence.score}/10 · {confidence.grade}</strong><br/>{confidence.comment}</p>}
  <p>{t('Original')} {(entry.sourceLanguage??'ru').toUpperCase()}</p>
  <DailyPanel evidence={entry.daily}/>
  {runtime.owner&&!!entry.corrections?.length&&<details className={s.revisionHistory}><summary>{t('Entry corrections')}</summary>{entry.corrections.map((c,n)=><div key={n}><p>{t('Before correction')} {n+1} · {journalDate(c.at,english?'en':'ru')}</p><p>{t('Confidence')}: {confidenceDetails(c.previous.confidence,runtime.confidenceRules??[],english?'en':'ru')?`${c.previous.confidence}/10 · ${confidenceDetails(c.previous.confidence,runtime.confidenceRules??[],english?'en':'ru')!.grade}`:t('Not rated')}</p><p>{t('Entry price')}: {price(c.previous.price)}{c.previous.expectedRR!=null&&<> · {t('Expected RR')}: 1:{c.previous.expectedRR}</>} · {t('Initial stop')}: {price(c.previous.initialStop)} · {t('Initial targets')}: {c.previous.initialTargets.map(price).join(' / ')}</p><ImageGallery images={earlierImages(c.previous.images,[...entry.images,...(entry.corrections??[]).slice(0,n).flatMap(r=>r.previous.images)])}/></div>)}</details>}
  {runtime.owner&&runtime.writable&&<div className={s.ideaActions}><button type="button" className={s.textButton} onClick={onEditPattern}>{t('Edit pattern / screenshots')}</button>{entry.pattern.kind==='custom'&&<button type="button" className={s.textButton} onClick={onTranslate}>{t('Edit translation')}</button>}</div>}
  <TranslationHistory record={entry}/>{entry.history?.map((rev,n)=><p key={n}><AuthorCopy record={rev} text={rev.fields.pattern} name="pattern" english={english}/></p>)}
  </details>
 </div>;
}
function TranslationForm({ idea, targetId, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    targetId: string;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    const target = targetId==='review'?idea.review!:targetId === idea.id ? idea : [...idea.entries, ...idea.followUps].find(x => x.id === targetId)!;
    const fields: Record<string, string> = targetId==='review'?{expected:idea.review!.expected,happened:idea.review!.happened,next:idea.review!.next}:targetId === idea.id ? { title: idea.title, thought: idea.thought, marketIntent:idea.marketIntent??'',marketProgress:idea.marketProgress??'',entryConditions: idea.entryConditions, invalidation: idea.invalidation } : 'pattern' in target ? { pattern: target.pattern.kind === 'custom' ? target.pattern.name : target.pattern.code } : { note: (target as FollowUp).note };
    const language = (target.sourceLanguage ?? 'ru') === 'ru' ? 'English' : 'Russian';
    return <FormFrame title={language + ' translation.'} subtitle={'Manual version for original revision ' + (target.revision ?? 1) + '. Review the original; automatic RU→EN translation follows saving the original.'} author={{ record: target, values: fields, fields: [], editing: false }} allowImages={false} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} submit="Save translation revision" onSubmit={data => { const translated: Record<string, string> = {}; for (const key of Object.keys(fields)) {
        const value = field(data, 'translation:' + key);
        if (value.trim())
            translated[key] = value;
    } return onSave(editTranslation(idea, targetId, translated, target.revision ?? 1)); }}>
 <p className={s.helper}>{t("Original is read only. Inputs save a separate translation revision.")} ({(target.sourceLanguage??"ru").toUpperCase()} → {(target.sourceLanguage??"ru")==="ru"?"EN":"RU"})</p>
 {Object.entries(fields).map(([key, value]) => <label key={key}>{t(authorFieldLabel(key))}<span className={s.originalCopy} lang={target.sourceLanguage ?? 'ru'}>{value}</span><textarea name={'translation:' + key} defaultValue={target.translation?.fields[key] ?? ''} rows={3} maxLength={10000}/></label>)}
 </FormFrame>;
}
export default function MonthlyJournal({ initialMonth, instrumentId: initialInstrumentId, initial, owner = false, demo = false, writable = true, startNew = false, publicViews, publicPath = '/journal' }: {
    initialMonth: string;
    instrumentId: string;
    initial: JournalView;
    owner?: boolean;
    demo?: boolean;
    writable?: boolean;
    startNew?: boolean;
    publicViews?: Record<string,JournalView>;
    publicPath?:string;
}) {
    const t = useJournalText();
    const overviewParams=useSearchParams();
    const [ideaHash,setIdeaHash]=useState('');
    // Next client navigation can remove a historical hash through pushState
    // without a native hashchange. Re-read after search-param navigation too.
    useEffect(()=>{const sync=()=>setIdeaHash(currentIdeaHash());sync();return subscribeIdeaHash(sync);},[overviewParams]);
    const editorial=!demo&&publicPath==='/journal';
    const ideaSelection=journalIdeaSelection(editorial?overviewParams.get('idea'):null,editorial?ideaHash:'');
    const [instrumentId, setInstrumentId] = useState(initialInstrumentId), [loading, setLoading] = useState(false);

    const cache = useRef(new Map<string, Idea[]>([[initialInstrumentId, initial.ideas]])), loads = useRef(latestRequest()), loadAbort = useRef<AbortController | null>(null), context = useRef({ instrumentId: initialInstrumentId, month: initialMonth });
    const canEdit = owner && writable && !loading;
    const [notionImports,setNotionImports]=useState(initial.notionImports??{});
    const [ideas, setIdeas] = useState<Idea[]>(initial.ideas), [versions, setVersions] = useState(initial.versions), [month, setMonth] = useState(initialMonth), [mode] = useState<DailyMode>('unavailable');
    const overviewBack=monthlyOverviewReturn(overviewParams.get("overview"),month);
    const [editor, setEditor] = useState<{
        kind: 'idea' | 'edit' | 'entry' | 'followup' | 'pattern' | 'followup-edit' | 'translation' | 'entry-edit' | 'entry-close' | 'entry-delete' | 'entry-restore' | 'observation-complete' | 'observation-resume' | 'review' | 'idea-cancel' | 'observation-delete' | 'close-edit';
        id?: string;
        recordId?: string;
    } | null>(startNew && owner ? {kind:'idea'} : null), [notice, setNotice] = useState('');
    const [sessionChanged, setSessionChanged] = useState(false), [uploadsBusy, setUploadsBusy] = useState(false), [saving, setSaving] = useState(false);
    const savingRef = useRef(false), requests = useRef(new Map<string, string>());
    const { locale, setControlHost } = useLanguage();
    const english = locale === 'en';
    const [drafts, setDrafts] = useState<Record<string, FormDraft>>({});
    const draftKey = editor ? instrumentId + '-' + editor.kind + '-' + (editor.id ?? month) + '-' + (editor.recordId ?? '') : '';
    const draft = drafts[draftKey];
    const onDraft = (value: FormDraft | null) => setDrafts(current => { const previous = current[draftKey]; if (value && previous && JSON.stringify(previous.fields) === JSON.stringify(value.fields) && JSON.stringify(previous.images) === JSON.stringify(value.images) && previous.changed === value.changed && previous.baseVersion === value.baseVersion && previous.conflict===value.conflict && previous.error===value.error && previous.baseIdea===value.baseIdea && previous.latest===value.latest && JSON.stringify(previous.pendingImages?.map(x=>[x.id,x.error]))===JSON.stringify(value.pendingImages?.map(x=>[x.id,x.error])))
        return current; const next = { ...current }; if (value)
        next[draftKey] = value;
    else
        delete next[draftKey]; return next; });
    const memoryGuard = useMemoryGuard(sessionChanged || Object.values(drafts).some(d => d.changed) || uploadsBusy || saving, { safeDestination: url => !saving && !uploadsBusy && !!journalContext(url, demo) });
    const languageHost = useRef<HTMLDivElement>(null);
    useEffect(() => { setControlHost(editor ? languageHost.current : null); return () => setControlHost(null); }, [editor, setControlHost]);
    const lastIdea=useRef<string>(''),completedFocus=useRef<{ideaId:string;entryId?:string}|null>(null);
    const modal = useRef<HTMLDialogElement>(null), lastOpener = useRef<HTMLElement | null>(null);
    useEffect(()=>{if(startNew&&owner&&!demo){const url=new URL(location.href);url.searchParams.delete('new');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);}},[startNew,owner,demo]);
    useEffect(() => { if (editor) {
        lastOpener.current = document.activeElement as HTMLElement;lastIdea.current=lastOpener.current?.closest('[data-idea-id]')?.id??'';
        modal.current?.showModal();
        const field = editor.kind === 'entry-edit'?'input[name=price]':editor.kind==='entry-delete'?'input[name=confirm]':editor.kind==='entry-restore'?'button[type=submit]':editor.kind === 'idea' || editor.kind === 'edit' ? 'input[name="title"]' : editor.kind === 'entry' || editor.kind === 'pattern' ? 'input[role="combobox"]' : editor.kind === 'entry-close'?'input[name=value]':editor.kind === 'followup' ? 'select[name="kind"]' : 'textarea';
        modal.current?.querySelector<HTMLElement>(field)?.focus();
    }
    else {
        modal.current?.close();
        if(completedFocus.current){const done=completedFocus.current;completedFocus.current=null;const article=document.getElementById('idea-'+done.ideaId);const target=done.entryId?article?.querySelector<HTMLElement>('[data-entry-id="'+done.entryId+'"] h4'):ideaHeading(article);const record=target?.closest<HTMLDetailsElement>('details[data-record]');if(record)record.open=true;target?.focus();target?.scrollIntoView({block:'nearest'});}
        else if(lastOpener.current?.isConnected&&!lastOpener.current.matches(':disabled'))lastOpener.current.focus();else if(lastOpener.current?.isConnected)lastOpener.current.closest('[data-entry-id]')?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();else ideaHeading(document.getElementById(lastIdea.current))?.focus();
    } }, [editor]);
    // Record links (#record-…) and the replay link (#time-machine-…) belong to the time machine, which scrolls itself.
    useEffect(()=>{const id=ideaSelection.id??journalIdeaSelection(null,ideaHash).id;if(!id||/^#(record|time-machine)-/.test(location.hash))return;const article=document.getElementById('idea-'+id);ideaHeading(article)?.focus({preventScroll:true});article?.scrollIntoView({block:'start',behavior:'auto'});},[ideaSelection.id,ideaHash,ideas.length]);
    const viewed = journalIdeasForView(ideas,month,ideaSelection), selected = draft?.baseIdea??ideas.find(i => i.id === editor?.id);
    const instrument = MARKET_CATALOG.instruments.find(i => i.id === instrumentId)!;
    const chooseContext = useCallback(async (pair: string, value: string, ideaId?: string, historyMode: 'push' | 'none' = 'push') => {
        const ticket = loads.current.begin();
        loadAbort.current?.abort();
        const controller = new AbortController();
        loadAbort.current = controller;
        setEditor(null);
        context.current = { instrumentId: pair, month: value };
        setInstrumentId(pair);
        setMonth(value);
        setNotice('');
        if (historyMode === 'push') {
            const target = demo ? `/prototype/notebook?screen=trade&month=${value}` : `${publicPath}?instrument=${pair}&month=${value}`;
            if (location.pathname + location.search !== target)
                window.history.pushState(null, '', target);
        }
        if(publicViews){setIdeas(publicViews[pair+'|'+value]?.ideas??[]);setVersions({});}
        else if (!demo) {
            setLoading(true);
            setIdeas([]);
            try {
                const response = await fetch(`/api/journal?instrument=${pair}&month=${value}`, { cache: 'no-store', signal: controller.signal });
                const data = await response.json();
                if (!loads.current.current(ticket))
                    return;
                if (!response.ok)
                    throw Error(data.message);
                if (owner && !data.owner)
                    throw Error('Owner session expired. Unsaved drafts are retained. Sign in in another tab.');
                const next:Idea[] = data.ideas;
                cache.current.set(pair, next);
                setIdeas(next);
                setVersions(current => ({ ...current, ...data.versions }));

            }
            catch (e) {
                if (loads.current.current(ticket))
                    setNotice(e instanceof Error ? e.message : 'Month could not be loaded.');
                return false;
            }
            finally {
                if (loads.current.current(ticket))
                    setLoading(false);
            }
        }
        if (loads.current.current(ticket))
            setTimeout(() => { if (!loads.current.current(ticket))
                return; document.getElementById(ideaId ? 'idea-' + ideaId : 'journal-top')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth', block: 'start' }); }, 0);
        return true;
    }, [demo, owner, publicViews, publicPath, setEditor]);
    function chooseMonth(value: string, ideaId?: string) { return chooseContext(instrumentId, value, ideaId); }
    useEffect(() => { const pop = () => { const target = journalContext(new URL(location.href), demo); if(target){const change=journalHistoryChange(context.current,target,location.hash);if(change.reload)void chooseContext(target.instrumentId,target.month,change.ideaId,'none');} }; window.addEventListener('popstate', pop); return () => { window.removeEventListener('popstate', pop); loadAbort.current?.abort(); }; }, [chooseContext, demo]);
    // Language changes/focus read the latest saved EN; they never enqueue translation.
    useEffect(()=>{
        if(demo||publicViews||editor)return;
        const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;const stopAt=Date.now()+120000;
        const refresh=async()=>{try{
            const response=await fetch(`/api/journal?instrument=${instrumentId}&month=${month}`,{cache:'no-store',signal:controller.signal});
            if(!response.ok)return;const data=await response.json();
            if(!controller.signal.aborted&&context.current.instrumentId===instrumentId&&context.current.month===month){setIdeas(data.ideas);if(owner&&data.notionImports)setNotionImports(prior=>({...prior,...data.notionImports}));setVersions(data.versions??{});if(owner&&data.translationPending&&Date.now()<stopAt){clearTimeout(timer);timer=setTimeout(refresh,1500);}}
        }catch{/* Keep the last saved reading view on a read failure. */}};
        void refresh();window.addEventListener('focus',refresh);
        return()=>{controller.abort();clearTimeout(timer);window.removeEventListener('focus',refresh);};
    },[locale,instrumentId,month,demo,publicViews,editor,owner]);
    async function loadLatest(): Promise<Latest> {
        const response = await fetch(`/api/journal?instrument=${instrumentId}&month=${month}`, { cache: 'no-store' }), data = await response.json();
        if (!response.ok || data.owner !== true)
            throw Error(data.message ?? 'Owner login required; your draft is retained.');
        const idea = data.ideas.find((i: Idea) => i.id === editor?.id);
        if (!idea)
            throw Error('The record is unavailable. Your draft is retained.');
        return { idea, version: data.versions[idea.id] };
    }
    function acceptLatest(latest: Latest) { const next = (cache.current.get(instrumentId) ?? []).map(i => i.id === latest.idea.id ? latest.idea : i); cache.current.set(instrumentId, next); setIdeas(next); setVersions(current => ({ ...current, [latest.idea.id]: latest.version })); }
    async function persist(next: Idea, targetInstrument=instrumentId) {
        if (savingRef.current)
            throw Error('A save is already in progress.');
        if (demo) {
            setSessionChanged(true);
            setIdeas(current => current.some(i => i.id === next.id) ? current.map(i => i.id === next.id ? next : i) : [...current, next]);
            setNotice('Added in memory only.');
            return;
        }
        savingRef.current = true;
        setSaving(true);
        try {
            const previous = draft?.baseIdea?.id===next.id?draft.baseIdea:ideas.find(i => i.id === next.id), delta = journalDelta(previous, next), raw = { action: delta.action, input: delta.input, ...(previous ? { ideaId: next.id, version: draft?.baseVersion ?? versions[next.id] } : { instrumentId:targetInstrument, month }) };
            const result=await saveJournalCommand(raw,delta.newImages,requests.current);
            if(previous?.activity)result.idea.activity=journalActivity({...result.idea,activity:previous.activity});
            const updated = (cache.current.get(targetInstrument) ?? []);
            const nextIdeas = updated.some(i => i.id === result.idea.id) ? updated.map(i => i.id === result.idea.id ? result.idea : i) : [...updated, result.idea];
            cache.current.set(targetInstrument, nextIdeas);
            if (context.current.instrumentId === targetInstrument)
                setIdeas(nextIdeas);
            setVersions(current => ({ ...current, [result.idea.id]: result.version }));

            const opened=targetInstrument===instrumentId||await chooseContext(targetInstrument,month,result.idea.id);

            if(!previous&&opened&&editorial){const href=journalIdeaHref(targetInstrument,month,result.idea.id,overviewBack);window.history.replaceState(window.history.state,'',href);}
            if(delta.action==='entry-delete'||delta.action==='entry-restore'||delta.action==='observation-resume')completedFocus.current={ideaId:result.idea.id,entryId:delta.action==='entry-restore'?editor?.recordId:undefined};
            setNotice(delta.action==='entry-delete'?'Entry removed. Restore it under Removed entries.':delta.action==='entry-restore'?'Entry and linked updates restored.':opened?'Saved.':'Saved. Reload to open this instrument.');
        }
        catch (e) {
            throw e instanceof Error ? e : Error('Save failed. Your draft is retained.');
        }
        finally {
            savingRef.current = false;
            setSaving(false);
        }
    }
    function deletedObservation(id:string){
     for(const [key,values]of cache.current)cache.current.set(key,values.filter(i=>i.id!==id));
     setIdeas(values=>values.filter(i=>i.id!==id));setDrafts(values=>Object.fromEntries(Object.entries(values).filter(([key])=>!key.includes(id))));setEditor(null);
     setNotice('Deleted locally. The public copy changes after successful publication.');
     const back=monthlyOverviewReturn('/journal?month='+month,month);
     setTimeout(()=>{void confirmUnsavedNavigation(back).then(ok=>{if(ok)window.location.assign(back);});},0);
    }
    return <Runtime.Provider value={{ demo, owner, confidenceRules:owner?initial?.confidenceRules:undefined, writable: canEdit, targetId: editor?.recordId ?? editor?.id, baseVersion: editor?.id ? versions[editor.id] : undefined, baseIdea:selected, loadLatest: editor?.id ? loadLatest : undefined, acceptLatest }}><section className={s.journal+(editorial?' '+s.editorial:'')} id="journal-top">
    {demo&&<><PageHeader eyebrow="RESEARCH / TRADING" title="Trading Journal"/><p className={s.demoNotice}>{t("INTERACTIVE DEMO · Changes stay in memory.")}</p></>}
    {!demo&&<a className={s.backLink} href={owner&&publicPath==='/journal'?overviewBack:`${publicPath}?month=${month}`} onClick={async e=>{if(!editorial||!owner)return;e.preventDefault();if(await confirmUnsavedNavigation(overviewBack))window.location.assign(overviewBack);}}>← {t("Monthly overview")}</a>}
    {!ideaSelection.requested&&<header className={s.detailHeader}><div><p className={s.miniLabel}>{t("Trading Journal")}</p><h1>{instrument.label}{instrument.id==='wti-crude'&&<span> · WTI</span>}</h1></div>{canEdit && <Link className={s.solidButton} prefetch={false} href={newJournalIdeaHref(month,instrumentId,overviewBack)}>{t('New idea')} ＋</Link>}</header>}
    {!ideaSelection.requested&&<nav className={s.periodNav} aria-label={t("Journal months")}><button disabled={!validMonth(shiftMonth(month,-1))} onClick={()=>void chooseMonth(shiftMonth(month,-1))} aria-label={t("Previous month")}>←</button><span>{t(monthLabel(month))}</span><button disabled={!validMonth(shiftMonth(month,1))} onClick={()=>void chooseMonth(shiftMonth(month,1))} aria-label={t("Next month")}>→</button></nav>}

    <div className={s.stories}>
   {loading && <p role="status">{t("Loading month\u2026")}</p>}{notice && <p role="status" className={notice==='Saved.'?s.saveFeedback:s.notice}>{t(notice)}</p>}{!loading && (!notice||ideaSelection.requested) && !viewed.length && <p role={ideaSelection.requested?'alert':undefined}>{t(ideaSelection.requested?"Idea unavailable in this month.":"No ideas in this month.")}</p>}

    {viewed.map(idea => {
            const timeline=journalTimelineGroups(idea),state=observation(idea);
            const Title='h2';
            // The record as rendered in the feed; the time machine passes the idea as it stood at that step (`view`).
            // Buttons and editors always use the live idea and its latest version.
            const recordBody=(item:JournalTimelineItem,view:Idea=idea,replay=false):ReactNode=>item.kind==='entry'?<EntryRecord entry={item.entry} idea={view} live={idea} english={english} onEdit={()=>setEditor({kind:'entry-edit',id:idea.id,recordId:item.entry.id})} onClose={()=>setEditor({kind:'entry-close',id:idea.id,recordId:item.entry.id})} onRemove={()=>setEditor({kind:'entry-delete',id:idea.id,recordId:item.entry.id})} onEditPattern={()=>setEditor({kind:'pattern',id:idea.id,recordId:item.entry.id})} onTranslate={()=>setEditor({kind:'translation',id:idea.id,recordId:item.entry.id})}/>:
       item.kind==='activity'?<ActivityRecord activity={item.activity} idea={view} live={idea} english={english} editable={canEdit} onReview={()=>setEditor({kind:'review',id:idea.id,recordId:state?.completionId})}/>:
       <div className={s.followup}>{replay&&item.event.note.trim()&&<p><AuthorCopy record={item.event} text={item.event.note} name="note" english={english} quiet/></p>}{owner&&notionImports[item.event.id]&&<Link className={s.importProvenance} href={notionImports[item.event.id]}>{t('Source and Daily')} ↗</Link>}<AuthorRecordNotice record={item.event} fields={{note:item.event.note}} english={english}/>{item.event.change.kind!=='note'&&<h3>{t(eventLabel(item.event))}{closeR(item.event)&&<> · {closeR(item.event)}</>}</h3>}{!replay&&<p><AuthorCopy record={item.event} text={item.event.note} name="note" english={english} quiet/></p>}<ImageGallery images={item.event.images}/>
        {isCancelled(idea)&&item.event.id===state?.completionId&&canEdit&&<div className={s.ideaActions}>{!currentReview(idea)&&<button className={s.outlineButton} onClick={()=>setEditor({kind:'review',id:idea.id,recordId:state?.completionId})}>{t('Add review')}</button>}</div>}
        {canEdit&&<div className={s.ideaActions}><button type="button" className={s.outlineButton} onClick={()=>setEditor({kind:'followup-edit',id:idea.id,recordId:item.event.id})}>{t('Edit update')}</button>{item.event.change.kind==='close'&&<button type="button" className={s.outlineButton} onClick={()=>setEditor({kind:'close-edit',id:idea.id,recordId:item.event.id})}>{t('Correct close record')}</button>}</div>}
        <details className={s.revisionHistory}><summary>{t('More')}</summary><p>{t('Original')} {(item.event.sourceLanguage??'ru').toUpperCase()}</p>{item.event.entryId&&<p>{t('ENTRY ')}{view.entries.findIndex(e=>e.id===item.event.entryId)+1}</p>}<TranslationHistory record={item.event}/>{canEdit&&<div className={s.ideaActions}><button className={s.textButton} onClick={()=>setEditor({kind:'translation',id:idea.id,recordId:item.event.id})}>{t('Edit translation')}</button></div>}{item.event.closeHistory?.map((h,n)=><p key={'close-'+n}>{t('Before correction')}: {journalDate(h.at,english?'en':'ru')} · {h.change.resultPct==null?t('Not recorded'):percentLabel(h.change.resultPct)}</p>)}{item.event.history?.map((rev,n)=><p key={n}><AuthorCopy record={rev} text={rev.fields.note} name="note" english={english}/></p>)}</details>
       </div>;
            const record=(item:JournalTimelineItem,className:string):ReactNode=><div className={className} key={item.id} data-event-kind={item.kind==='activity'?item.activity.kind:item.kind}><details open data-record className={s.record}>
       <summary><time className={s.timestamp} dateTime={item.at}>{journalDate(item.at,english?'en':'ru')}</time><span className={s.recordPreview}>{journalRecordPreview(item,idea,english,t)}</span></summary>
       {recordBody(item,idea)}
      </details>
       {item.kind==='entry'&&!!journalEntryRecords(idea,item.entry.id).length&&<div className={s.entryChildren}>{journalEntryRecords(idea,item.entry.id).map(child=>record(child,s.timelineItem))}</div>}</div>;
            return <article key={idea.id} id={'idea-' + idea.id} data-idea-id={idea.id} className={s.idea}>

      <header className={s.cleanIdeaHeader}>
       {ideaSelection.requested&&<h1 className={s.instrumentTitle}><Link href={'/journal?'+new URLSearchParams({instrument:instrumentId,month,overview:overviewBack})}>{instrument.label}</Link></h1>}
       <Title data-idea-heading tabIndex={-1} className={s.ideaTitle}><AuthorCopy record={idea} text={idea.title} name="title" english={english} quiet/></Title>
       {owner&&notionImports[idea.id]&&<Link className={s.importProvenance} href={notionImports[idea.id]}>{t('Source and Daily')} ↗</Link>}
       <div className={s.headerFacts}><span>{idea.direction}</span><time dateTime={idea.at}>{journalDate(idea.at,english?'en':'ru')}</time><span title={t('Based on recorded entries and closes')}>{t(journalStatus(idea))}</span>{ideaRecordedResult(idea)!==null&&<span>{t('Realized result')} {percentLabel(ideaRecordedResult(idea)!)}</span>}</div>
       <TimeMachineLink idea={idea} english={english}/>
      </header>
      {canEdit&&<nav className={s.ideaActions+' '+s.ideaMainActions} aria-label={t('Idea actions')}>
       {state?.state!=='completed'&&<button type="button" className={s.solidButton} onClick={()=>setEditor({kind:'entry',id:idea.id})}>{t('Record entry')}</button>}
       <button type="button" className={s.outlineButton} onClick={()=>setEditor({kind:'followup',id:idea.id})}>{t('Add update')}</button>
       {state?.state!=='completed'&&<button type="button" className={s.outlineButton} onClick={()=>setEditor({kind:'observation-complete',id:idea.id})}>{t('End observation')}</button>}
       <button type="button" className={s.destructiveButton} onClick={()=>setEditor({kind:'observation-delete',id:idea.id})}>{t('Delete observation')}</button>
       <MoreActions><button type="button" onClick={()=>setEditor({kind:'edit',id:idea.id})}>{t('Edit idea')}</button>{state?.state==='completed'&&<button type="button" onClick={()=>setEditor({kind:'observation-resume',id:idea.id})}>{t('Resume observation')}</button>}</MoreActions>
      </nav>}

      <AuthorRecordNotice record={idea} fields={{title:idea.title,thought:idea.thought,marketIntent:idea.marketIntent??'',marketProgress:idea.marketProgress??'',entryConditions:idea.entryConditions,invalidation:idea.invalidation}} english={english}/><p className={s.thought}><AuthorCopy record={idea} text={idea.thought} name="thought" english={english} quiet/></p><IdeaAssessment record={idea} english={english} level={3}/>
      {(idea.entryConditions.trim()||idea.invalidation.trim()||ideaLevel(idea)!==null)&&<div className={s.conditions}>
       {idea.entryConditions.trim()&&<div><h3>{t('Entry conditions')}</h3><p><AuthorCopy record={idea} text={idea.entryConditions} name="entryConditions" english={english}/></p></div>}
       {(idea.invalidation.trim()||ideaLevel(idea)!==null)&&<div><h3>{t('Cancellation conditions')}</h3>{idea.invalidation.trim()&&<p><AuthorCopy record={idea} text={idea.invalidation} name="invalidation" english={english}/></p>}{ideaLevel(idea)!==null&&<p>{t('Cancellation level')}: {price(ideaLevel(idea)!)}</p>}</div>}
      </div>}<ImageGallery images={idea.images}/>


      {!!timeline.length&&<TimeMachine idea={idea} english={english} body={recordBody} list={<><div className={s.recordToggles}>{([['Collapse all',false],['Expand all',true]] as const).map(([label,open])=><button key={label} type="button" className={s.textButton} onClick={e=>e.currentTarget.closest('article')?.querySelectorAll<HTMLDetailsElement>('details[data-record]').forEach(d=>{d.open=open;})}>{t(label)}</button>)}</div>
      <div className={s.timeline}>{timeline.map(group=><div key={group.id} className={group.framed?s.timelineItem+' '+s.followup+' '+s.completionReview:undefined} data-completion-group={group.framed?group.id:undefined}>{group.items.map(item=>record(item,group.framed?s.groupedEvent:s.timelineItem))}</div>)}</div></>}/>}
      <details className={s.revisionHistory}><summary>{t('History and details')}</summary>
      {idea.originMonth !== month && <div className={s.continuation}><span>{t("Continued from ")}{t(monthLabel(idea.originMonth))}</span><button type="button" onClick={() => chooseMonth(idea.originMonth, idea.id)}>{t("Original \u00B7 ")}{t(monthLabel(idea.originMonth))} ↗</button></div>}
       <p>{t('Original')} {(idea.sourceLanguage??'ru').toUpperCase()} · {idea.direction}</p>

       <TranslationHistory record={idea}/>{idea.history?.map((rev,n)=><div key={n}><p>{t('Revision ')}{rev.revision} · {journalDate(rev.at,english?'en':'ru')}</p><h3><AuthorCopy record={rev} text={rev.title} name="title" english={english} heading/></h3><p><AuthorCopy record={rev} text={rev.thought} name="thought" english={english}/></p><IdeaAssessment record={rev} english={english}/><p><AuthorCopy record={rev} text={rev.entryConditions} name="entryConditions" english={english}/></p><p><AuthorCopy record={rev} text={rev.invalidation} name="invalidation" english={english}/></p><ImageGallery images={earlierImages(rev.images,[...idea.images,...(idea.history??[]).slice(0,n).flatMap(r=>r.images)])}/></div>)}
       {owner&&!!idea.removedEntries?.length&&<details><summary>{t('Removed entries')} · {idea.removedEntries.length}</summary>{idea.removedEntries.map(r=><div key={r.entry.id}><p>{t('Removed entry')} · {journalDate(r.entry.at,english?'en':'ru')} · {price(r.entry.price)}</p><p>{t('Archived linked events')}: {r.followUps.length}</p><ImageGallery images={r.entry.images}/>{r.followUps.map(f=><div key={f.id}><p>{journalDate(f.at,english?'en':'ru')} · {t(eventLabel(f))}</p><p><AuthorCopy record={f} text={f.note} name="note" english={english}/></p><ImageGallery images={f.images}/></div>)}{canEdit&&<button className={s.outlineButton} onClick={()=>setEditor({kind:'entry-restore',id:idea.id,recordId:r.entry.id})}>{t('Restore entry')}</button>}</div>)}</details>}
       {owner&&!demo&&<details><summary>{t('Other journal tools')}</summary><PublicPublicationStatus changed={JSON.stringify(versions)}/>{canEdit&&<div className={s.ideaActions}><button type="button" className={s.textButton} onClick={()=>setEditor({kind:'translation',id:idea.id,recordId:idea.id})}>{t('Edit translation')}</button>{idea.review&&<button type="button" className={s.textButton} onClick={()=>setEditor({kind:'translation',id:idea.id,recordId:'review'})}>{t('Idea review')} · {t('Edit translation')}</button>}<button type="button" className={s.textButton} disabled={saving} onClick={()=>void persist(continueIn(idea,shiftMonth(month,1))).then(()=>chooseMonth(shiftMonth(month,1),idea.id)).catch(e=>setNotice(e.message))}>{t('Continue in ')}{t(monthLabel(shiftMonth(month,1)))}</button></div>}</details>}
      </details>
     </article>;
        })}
  </div>
  <dialog className={s.modal} ref={modal} aria-labelledby="journal-editor-title" onKeyDown={keepEditorFocus} onCancel={e => editorCancel(e, () => { if (!uploadsBusy)
        setEditor(null); })}>
   <div ref={languageHost} className={s.languageHost}/>
   {editor?.kind==='close-edit'&&selected&&selected.followUps.find(f=>f.id===editor.recordId)&&<CloseCorrectionForm idea={selected} event={selected.followUps.find(f=>f.id===editor.recordId)!} onSave={persist} onClose={()=>setEditor(null)} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english}/>}
   {editor?.kind==='observation-delete'&&selected&&<ObservationDeleteForm idea={selected} onDeleted={()=>deletedObservation(selected.id)} onClose={()=>setEditor(null)} onPending={setUploadsBusy} english={english}/>}
   {(editor?.kind==='observation-complete'||editor?.kind==='observation-resume')&&selected&&<ObservationForm key={editor.kind+selected.id} idea={selected} resume={editor.kind==='observation-resume'} onSave={persist} onClose={()=>setEditor(null)} onReview={id=>setEditor({kind:'review',id:selected.id,recordId:id})} onRecordClose={id=>setEditor({kind:'entry-close',id:selected.id,recordId:id})} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english}/>}
   {editor?.kind==='review'&&selected&&<ReviewForm key={'review-'+selected.id} idea={selected} onSave={persist} onClose={()=>setEditor(null)} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english}/>}
   {editor?.kind === 'idea' && <IdeaForm key={'idea-' + instrumentId + '-' + month} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} instrumentId={instrumentId} month={month} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind === 'edit' && selected && <IdeaForm key={'edit-' + selected.id} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} instrumentId={instrumentId} idea={selected} month={selected.originMonth} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind==='entry-edit'&&selected&&selected.entries.find(e=>e.id===editor.recordId)&&<EntryCorrectionForm key={editor.recordId} idea={selected} entry={selected.entries.find(e=>e.id===editor.recordId)!} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={()=>setEditor(null)}/>}
   {editor?.kind==='entry-close'&&selected&&selected.entries.find(e=>e.id===editor.recordId)&&<FollowUpForm key={'close-'+editor.recordId} idea={selected} closeEntry={selected.entries.find(e=>e.id===editor.recordId)!} month={month} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={()=>setEditor(null)}/>}
   {(editor?.kind==='entry-delete'||editor?.kind==='entry-restore')&&selected&&<EntryRemovalForm key={editor.kind+editor.recordId} idea={selected} entryId={editor.recordId!} restore={editor.kind==='entry-restore'} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={()=>setEditor(null)}/>}
   {editor?.kind === 'pattern' && selected && selected.entries.find(e => e.id === editor.recordId) && <PatternForm key={'pattern-' + editor.recordId} idea={selected} entry={selected.entries.find(e => e.id === editor.recordId)!} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind === 'followup-edit' && selected && selected.followUps.find(e => e.id === editor.recordId) && <FollowUpEditForm key={'followup-edit-' + editor.recordId} idea={selected} event={selected.followUps.find(e => e.id === editor.recordId)!} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind === 'entry' && selected && <EntryForm draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} key={'entry-' + selected.id} idea={selected} instrumentId={instrumentId} month={month} mode={mode} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind==='idea-cancel'&&selected&&<FollowUpForm key={'cancel-'+selected.id} idea={selected} month={month} cancelIdea draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={()=>setEditor(null)}/>}
   {editor?.kind === 'followup' && selected && <FollowUpForm draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} key={'followup-' + selected.id} idea={selected} month={month} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind === 'translation' && selected && <TranslationForm key={'translation-' + editor.recordId} targetId={editor.recordId!} idea={selected} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={() => setEditor(null)}/>}
  </dialog>

  <MemoryLeaveDialog kind={memoryGuard.pending?.kind ?? null} onDecision={memoryGuard.decide}/>
 </section></Runtime.Provider>;
}
function journalContext(url: URL, demo: boolean) {
    if (url.origin !== location.origin)
        return null;
    if (demo) {
        const month = url.searchParams.get('month');
        return url.pathname === '/prototype/notebook' && url.searchParams.get('screen') === 'trade' && month && validMonth(month) ? { instrumentId: 'eur-usd', month } : null;
    }
    const pair = url.searchParams.get('instrument') ?? '', month = url.searchParams.get('month') ?? journalMonthNow();
    return url.pathname === '/journal' && !!journalInstrument(pair) && validMonth(month) ? { instrumentId: pair, month } : null;
}
function journalMonthNow() { return warsawInput(new Date().toISOString()).slice(0, 7); }
