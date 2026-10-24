'use client';
import { createContext, useContext, useEffect, useRef, useState, useCallback, type FormEvent, type ReactNode, type KeyboardEvent } from 'react';
import { useLanguage } from '@/components/LanguageProvider';
import useJournalText from './useJournalText';
import PageHeader from '@/components/PageHeader';
import product from '@/components/Positions.module.css';
import PatternPicker from './PatternPicker';
import InstrumentPicker from './InstrumentPicker';
import {journalInstrument} from '@/lib/journal/instruments';
import { authorFieldLabel, TranslationHistory, AuthorCopy, AuthorNavTitle, AuthorPreview, type AuthorEditor } from './AuthorContent';
import MemoryLeaveDialog from './MemoryLeaveDialog';
import useMemoryGuard from './useMemoryGuard';
import JournalImages, { ImageGallery, type PendingImage } from './JournalImages';
import { monthLabel, validMonth, shiftMonth, editTranslation, DEMO_ACCOUNTS, standardPattern, customPattern, editPattern, editFollowUp, addEntry, addFollowUp, captureDaily, continueIn, createIdea, editIdea, editorCancel, dateLabel, warsawInput, possibleInstants, execution, ideaLevel, instant, isCancelled, numberPrice, targets, type Change, type DailyEvidence, type DailyMode, type DemoImage, type Entry, type FollowUp, type Idea, type Pattern } from '@/lib/journal/model';

import { journalDelta, JournalConflict, latestRequest, reconcileDraftImages, journalHistoryChange } from '@/lib/journal/client';
import type { JournalView } from '@/lib/journal/contracts';
import { MARKET_CATALOG } from '@/lib/market/catalog';
type Latest = {
    idea: Idea;
    version: number;
};
const Runtime = createContext<{
    demo: boolean;
    owner: boolean;
    writable: boolean;
    targetId?: string;
    baseVersion?: number;
    loadLatest?: () => Promise<Latest>;
    acceptLatest?: (latest: Latest) => void;
}>({ demo: false, owner: false, writable: false });
type Save = (idea: Idea) => void | Promise<void>;
import s from './MonthlyJournal.module.css';
function nowInput(month = '2026-10') { const now = warsawInput(new Date().toISOString()); return now.startsWith(month) ? now : month + '-02T10:00'; }
type FormDraft = { pendingImages?: PendingImage[];
    baseVersion?: number;
    fields: Record<string, string>;
    images: DemoImage[];
    changed: boolean;
    baseline: {
        fields: Record<string, string>;
        imageIds: string[];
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
function WarsawTime({ label, value, onChange, offsetValue, onOffsetChange }: {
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
    return <div className={s.timeField}><label>{t(label)}{t(" (Warsaw)")}<input name="at" type="datetime-local" required defaultValue={value} onInput={e => update(e.currentTarget.value)} onChange={e => update(e.target.value)} onBlur={e => update(e.currentTarget.value)}/></label><small className={s.helper}>{t("Europe/Warsaw \u00B7 daylight saving applied")}</small>{ambiguous && <label>{t("Repeated hour \u00B7 choose offset")}<select name="atOffset" required onChange={e => { setChoice(e.target.value); onOffsetChange?.(e.target.value); }} value={choice}><option value="">{t("Choose which occurrence")}</option><option value="+02:00">{t("First \u00B7 CEST (UTC+02:00)")}</option><option value="+01:00">{t("Second \u00B7 CET (UTC+01:00)")}</option></select></label>}</div>;
}
const price = (v: number) => v.toLocaleString('en-US',{useGrouping:false,maximumFractionDigits:8});
const field = (data: FormData, name: string) => String(data.get(name) ?? '');
function DailyPanel({ evidence }: {
    evidence: DailyEvidence;
}) {
    const t = useJournalText();
    if (evidence.reason?.startsWith('Historical snapshot is resolved by the server'))
        return <div className={s.daily}><strong>{t("Daily at entry")}</strong><p>{t("Retained history is checked on save. Current context is never substituted and no acquisition is started.")}</p></div>;
    return <div className={s.daily}>
 <div className={s.dailyTitle}><strong>{t("Daily at entry")}</strong><span className={s.status}>{evidence.fixture ? t('Demo') : t('Retained history')}</span></div>
 <dl><div><dt>{t("Signal at entry")}</dt><dd>{evidence.state === 'unavailable' ? t('Historical data unavailable') : t(evidence.signal ?? 'No signal')}</dd></div><div><dt>{t("Explanation available then")}</dt><dd>{evidence.state === 'unavailable' ? t('No historical snapshot was saved for this time.') : evidence.explanation ?? t('No explanation saved.')}</dd></div></dl>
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
function FormFrame({ title, subtitle, children, onSubmit, onClose, submit, draft, onDraft, onPending, initialImages = [], english, author, allowImages = true, recordKey }: {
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
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    const runtime = useContext(Runtime);
    const baseVersion = useRef(draft?.baseVersion ?? runtime.baseVersion);
    const submitting = useRef(false);
    const [conflict, setConflict] = useState(false), [latest, setLatest] = useState<Latest | null>(null), [reviewed, setReviewed] = useState(false);
    const form = useRef<HTMLFormElement>(null), initialDraft = useRef(draft), originalImages = useRef(initialImages), baseline = useRef<FormDraft['baseline'] | null>(null);
    const [restored] = useState(!!draft?.changed), [fields, setFields] = useState<Record<string, string>>(draft?.fields ?? {});
    const pendingQueue=useRef<PendingImage[]>(draft?.pendingImages??[]);
    const [pendingImages,setPendingImages]=useState<PendingImage[]>(draft?.pendingImages??[]);
    const [images, setImages] = useState<DemoImage[]>(draft?.images ?? initialImages), [error, setError] = useState(''), [busy, setBusy] = useState(false);
    useEffect(() => { if (!form.current)
        return; baseline.current = initialDraft.current?.baseline ?? { fields: draftFields(form.current), imageIds: originalImages.current.map(i => i.id) }; const values = initialDraft.current?.fields; if (values)
        for (const [name, value] of Object.entries(values)) {
            const input = form.current.elements.namedItem(name);
            if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement)
                input.value = value;
        } }, []);
    function remember(next = images) { if (!form.current || !baseline.current)
        return; const values = draftFields(form.current), prior = baseline.current; setFields(values); const changed = pendingQueue.current.length>0 || JSON.stringify(values) !== JSON.stringify(prior.fields) || next.map(i => i.id).join() !== prior.imageIds.join(); onDraft({pendingImages:pendingQueue.current, baseVersion: baseVersion.current, fields: values, images: next, changed, baseline: prior }); }
    function later() { queueMicrotask(() => remember()); }
    async function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (submitting.current || busy || conflict)
        return; if(pendingQueue.current.length){setError("Retry or remove failed images before saving.");return;} submitting.current = true; remember(); setError(''); setBusy(true); onPending(true); try {
        await onSubmit(new FormData(event.currentTarget), images);
        onDraft(null);
        onClose();
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Record could not be saved. Your draft is retained.');
        if (e instanceof JournalConflict)
            setConflict(true);
    }
    finally {
        submitting.current = false;
        setBusy(false);
        onPending(false);
    } }
    return <form ref={form} className={product.form + ' ' + s.form} onSubmit={save} onInput={later} onChange={later} onClick={later}>
  {recordKey && <input type="hidden" name="_recordId" value={recordKey}/>}<header className={s.modalHeader}><div><p className={s.miniLabel}>{runtime.demo ? t('THIS VIEW ONLY / DEMO') : t('OWNER / JOURNAL')}</p><h2 id="journal-editor-title">{t(title)}</h2>{subtitle && <p>{t(subtitle)}</p>}</div><button type="button" aria-label={t("Close editor")} disabled={busy} onClick={() => { remember(); onClose(); }}>×</button></header>
  <div className={s.formBody} inert={busy}><fieldset disabled={busy} style={{ display: 'contents' }}>{restored && <p className={s.helper}>{t("Unsaved draft restored in this view.")}</p>}{author.fields.length > 0 && <><label>{t("Original content language")}<select name="sourceLanguage" defaultValue={draft?.fields.sourceLanguage ?? author.record.sourceLanguage ?? 'ru'}><option value="ru">{t("Russian \u00B7 original (mixed text allowed)")}</option><option value="en">{t("English \u00B7 original (mixed text allowed)")}</option></select></label><AuthorPreview info={author} fields={fields} english={english}/></>}{children}{allowImages && <details className={s.imageDisclosure} open><summary>{t("Screenshots ")}<span>{t("optional \u00B7 multiple images")}</span></summary><JournalImages pendingImages={pendingImages} onQueueChange={queue=>{pendingQueue.current=queue;setPendingImages(queue);remember();}} disabled={busy} persistent={!runtime.demo} images={images} onChange={next => { setImages(next); remember(next); }} onBusyChange={value => { setBusy(value); onPending(value); }}/></details>}{error && <p role="alert" className={s.error}>{t(error)}</p>}{conflict && runtime.loadLatest && <section aria-label={t("Revision conflict")}>
   <p>{t("Your draft and screenshots are retained. Compare the latest saved record before choosing a new base. Saving afterward applies your form values to that base; it can replace fields changed elsewhere.")}</p>
   <button type="button" onClick={async () => { setBusy(true); onPending(true); try {
            setLatest(await runtime.loadLatest!());
            setReviewed(false);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Latest revision unavailable.');
        }
        finally {
            setBusy(false);
            onPending(false);
        } }}>{t("Load latest saved revision")}</button>
   {latest && <><details open><summary>{t("Latest saved version ")}{latest.version}</summary><h3>{latest.idea.title}</h3><p>{latest.idea.thought}</p><p>{t("Entry conditions: ")}{latest.idea.entryConditions}</p><p>{t("Cancellation: ")}{latest.idea.invalidation}</p><ImageGallery images={latest.idea.images}/>{latest.idea.entries.map(e => <div key={e.id}><p>{t("Entry \u00B7 ")}{e.at} · {e.pattern.kind === 'custom' ? e.pattern.name : e.pattern.code}{t(" \u00B7 price ")}{e.price}{t(" \u00B7 initial stop ")}{e.initialStop}</p><ImageGallery images={e.images}/></div>)}{latest.idea.followUps.map(f => <div key={f.id}><p>{f.at} · {f.note}</p><ImageGallery images={f.images}/></div>)}</details><label><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)}/>{t("I compared the latest record with my draft and will reconcile the form before saving.")}</label><button type="button" disabled={!reviewed} onClick={() => { const target = latest.idea.id === runtime.targetId ? latest.idea : latest.idea.followUps.find(f => f.id === runtime.targetId); const combined = author.editing && allowImages && target ? reconcileDraftImages(images, baseline.current?.imageIds ?? [], target.images) : images; setImages(combined); baseVersion.current = latest.version; remember(combined); runtime.acceptLatest?.(latest); setConflict(false); setLatest(null); setError(''); }}>{t("Use latest as base; keep my draft")}</button></>}
  </section>}</fieldset></div>
  <footer className={s.formFooter}><p>{runtime.demo ? t('Only in memory, including added records. Reload or leaving loses them.') : t('Unsaved changes stay here until the server confirms the complete save, including images.')}</p><div><button type="button" disabled={busy} className={s.textButton} onClick={() => { remember(); onClose(); }}>{t("Cancel")}</button><button disabled={busy || conflict} type="submit" className={s.solidButton}>{busy ? t('Saving / reading images…') : t(submit)}</button></div></footer>
 </form>;
}
const ideaFields = [{ field: 'title', key: 'title', label: 'Idea title' }, { field: 'thought', key: 'thought', label: 'Thought & reasoning' }, { field: 'conditions', key: 'entryConditions', label: 'Entry conditions' }, { field: 'invalidation', key: 'invalidation', label: 'Cancellation conditions' }];
const noteFields = [{ field: 'note', key: 'note', label: 'Follow-up / reflection' }];
const patternFields = [{ field: 'patternName', key: 'pattern', label: 'Custom pattern' }];
const originalLanguage = (data: FormData) => field(data, 'sourceLanguage') as 'ru' | 'en';
function readPattern(data: FormData): Pattern { return field(data, 'patternKind') === 'standard' ? standardPattern(field(data, 'patternCode') as 'Flag' | 'BnR' | 'TPF') : customPattern(field(data, 'patternName')); }
function IdeaForm({ month, instrumentId, idea, onSave, onClose, draft, onDraft, onPending, english }: {
    month: string;
    instrumentId: string;
    idea?: Idea;
    onSave: (idea:Idea,instrumentId?:string)=>void|Promise<void>;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    const [recordId] = useState(() => draft?.fields._recordId ?? crypto.randomUUID());
    return <FormFrame recordKey={recordId} author={{ record: idea ?? { sourceLanguage: 'ru', revision: 1 }, values: idea ? { title: idea.title, thought: idea.thought, entryConditions: idea.entryConditions, invalidation: idea.invalidation } : {}, fields: ideaFields, editing: !!idea }} onPending={onPending} english={english} title={idea ? 'Edit idea' : 'New idea'} subtitle={idea ? 'Previous versions remain in history.' : ''} draft={draft} onDraft={onDraft} initialImages={idea?.images} onClose={onClose} submit={idea ? 'Save idea revision' : 'Save idea'} onSubmit={(data, images) => {
            const input = { sourceLanguage: originalLanguage(data), isPublic: field(data, 'isPublic') !== 'private', title: field(data, 'title'), direction: field(data, 'direction') as Idea['direction'], at: formInstant(data), thought: field(data, 'thought'), entryConditions: field(data, 'conditions'), invalidation: field(data, 'invalidation'), invalidationLevel: field(data, 'level') ? numberPrice(field(data, 'level')) : null, images };
            const target=idea?instrumentId:field(data,'instrumentId');
            if(!journalInstrument(target))throw Error('Choose a supported instrument.');
            return onSave(idea ? { ...editIdea(idea, input), isPublic: input.isPublic } : createIdea({ ...input, originMonth: month }, recordId),target);
        }}>
  {!idea && <InstrumentPicker initial={draft?.fields.instrumentId || instrumentId}/>}
  <label>{t("Visibility")}<select name="isPublic" defaultValue={idea?.isPublic === false ? 'private' : 'public'}><option value="public">{t("Public \u00B7 account and USD risk remain private")}</option><option value="private">{t("Owner only")}</option></select></label>
  <label>{t("Idea title")}<input name="title" required maxLength={160} defaultValue={idea?.title} placeholder={t("What is worth watching?")}/></label>
  <div className={s.twoFields}><label>{t("Direction")}<select name="direction" defaultValue={idea?.direction ?? 'LONG'} disabled={!!idea?.entries.length}><option value="LONG">{t("LONG")}</option><option value="SHORT">{t("SHORT")}</option></select>{!!idea?.entries.length && <input type="hidden" name="direction" value={idea.direction}/>}</label><WarsawTime label="Idea noted at" value={draft?.fields.at ?? (idea ? warsawInput(idea.at) : nowInput(month))} offsetValue={draft?.fields.atOffset ?? (idea?.at ? (possibleInstants(warsawInput(idea.at))[0] === instant(idea.at) ? '+02:00' : '+01:00') : undefined)}/></div>
  <label>{t("The thought & reasoning")}<textarea name="thought" required maxLength={10000} rows={4} defaultValue={idea?.thought} placeholder={t("Your original text, in Russian or English")}/></label>
  <label>{t("Entry conditions")}<textarea name="conditions" required maxLength={10000} rows={2} defaultValue={idea?.entryConditions}/></label>
  <label>{t("Cancellation conditions")}<textarea name="invalidation" required maxLength={10000} rows={2} defaultValue={idea?.invalidation}/></label>
  <label>{t("Cancellation level ")}<span className={s.helper}>{t("Optional. This is separate from each entry\u2019s stop-loss.")}{!!idea?.entries.length && t(' After entry, record level changes in a follow-up.')}</span><input name="level" inputMode="decimal" type="number" step="any" min="0.00000001" defaultValue={idea?.invalidationLevel ?? ''} readOnly={!!idea?.entries.length}/></label>
 </FormFrame>;
}
function EntryForm({ idea, month, mode, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    month: string;
    mode: DailyMode;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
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
    let daily: DailyEvidence | null = null;
    try {
        daily = captureDaily(instant(at, offset || undefined), mode);
    }
    catch { }
    return <FormFrame recordKey={recordId} author={{ record: { sourceLanguage: 'ru', revision: 1 }, values: {}, fields: patternFields, editing: false }} onPending={onPending} english={english} title={`Entry ${idea.entries.length + 1}.`} subtitle="Initial parameters remain in history." draft={draft} onDraft={onDraft} onClose={onClose} submit="Save entry" onSubmit={(data, images) => onSave(addEntry(idea, { at: formInstant(data), pattern: readPattern(data), accountId: field(data, 'accountId'), risk: field(data, 'riskValue') ? { unit: account.riskUnit, value: numberPrice(field(data, 'riskValue')) } : null, price: numberPrice(field(data, 'price')), initialStop: numberPrice(field(data, 'stop')), initialTargets: targets(field(data, 'targets')), images, sourceLanguage: originalLanguage(data) }, mode, recordId))}>
  <p className={s.linkedIdea}>{idea.direction} · <AuthorCopy record={idea} text={idea.title} name="title" english={english} heading/></p>
  <div className={s.twoFields}><PatternPicker initial={draft?.fields.patternKind === 'custom' ? customPattern(draft.fields.patternName) : standardPattern((draft?.fields.patternCode ?? 'Flag') as 'Flag' | 'BnR' | 'TPF')}/><WarsawTime label="Entry time" value={at} onChange={value => { setAt(value); setOffset(''); }} offsetValue={draft?.fields.atOffset} onOffsetChange={setOffset}/></div>
  <div className={s.twoFields}><label>{t("Account")}<select name="accountId" value={accountId} onChange={e => { setAccountId(e.target.value as typeof accountId); setRiskValue(''); }}>{DEMO_ACCOUNTS.map(a => <option value={a.id} key={a.id}>{t(a.label)}{t(" \u00B7 risk ")}{t('USD')}</option>)}</select></label><label>{t("Planned risk (")}{t('USD')})<input name="riskValue" type="number" min="0.000001" step="any" value={riskValue} onChange={e => setRiskValue(e.target.value)} placeholder={t("Optional")}/><span className={s.helper}>{t('Private. Initial planned risk is the fixed 1R base.')}{t(" Changing account clears this amount.")}</span></label></div>
  <div className={s.twoFields}><label>{t("Entry price")}<input name="price" type="number" step="any" min="0.00000001" required/></label><label>{t("Initial stop-loss")}<input name="stop" type="number" step="any" min="0.00000001" required defaultValue={initial ?? ''}/><span className={s.helper}>{first && initial !== null ? t('Prefilled from idea cancellation. You can edit it without changing the idea.') : t('Record this entry’s stop manually.')}</span></label></div>
  <label>{t("Initial targets")}<input name="targets" required/><span className={s.helper}>{t("Separate prices with commas; use a dot for decimals.")}</span></label>
  {daily ? <DailyPanel evidence={daily}/> : <p className={s.helper}>{t("Choose a valid, unambiguous Warsaw time to preview Daily.")}</p>}
 </FormFrame>;
}
function FollowUpForm({ idea, month, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    month: string;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    const [recordId] = useState(() => draft?.fields._recordId ?? crypto.randomUUID());
    const [kind, setKind] = useState<Change['kind']>((draft?.fields.kind as Change['kind']) ?? 'note'), [entryId, setEntryId] = useState(draft?.fields.entryId ?? idea.entries.at(-1)?.id ?? '');
    const ideaOnly = kind === 'cancel' || kind === 'idea-level';
    return <FormFrame recordKey={recordId} author={{ record: { sourceLanguage: 'ru', revision: 1 }, values: {}, fields: noteFields, editing: false }} onPending={onPending} english={english} title="Add follow-up" subtitle="" draft={draft} onDraft={onDraft} onClose={onClose} submit="Save follow-up" onSubmit={(data, images) => {
            const change: Change = kind === 'stop' ? { kind, value: numberPrice(field(data, 'value')) } : kind === 'targets' ? { kind, values: targets(field(data, 'values')) } : kind === 'close' ? { kind, percent: Number(field(data, 'percent')), price: numberPrice(field(data, 'value')), reason: field(data, 'reason') as 'manual' | 'target' | 'stop-loss', resultR: field(data, 'resultR') ? Number(field(data, 'resultR')) : null } : kind === 'idea-level' ? { kind, value: numberPrice(field(data, 'value')) } : { kind };
            return onSave(addFollowUp(idea, { at: formInstant(data), sourceLanguage: originalLanguage(data), entryId: ideaOnly ? null : entryId || null, note: field(data, 'note'), change, images }, recordId));
        }}>
  <p className={s.linkedIdea}><AuthorCopy record={idea} text={idea.title} name="title" english={english} heading/></p><div className={s.twoFields}><label>{t("Record type")}<select name="kind" value={kind} onChange={e => setKind(e.target.value as Change['kind'])}><option value="note">{t("Note / reflection")}</option>{!isCancelled(idea) && <><option value="idea-level">{t("Record idea cancellation level")}</option>{!!idea.entries.length && <><option value="stop">{t("Move stop")}</option><option value="targets">{t("Revise targets")}</option><option value="close">{t("Record partial / full close")}</option></>}{!idea.entries.length && <option value="cancel">{t("Cancel before entry")}</option>}</>}</select></label><WarsawTime label="Follow-up time" value={draft?.fields.at ?? nowInput(month)} offsetValue={draft?.fields.atOffset}/></div>
  <label>{t("Attach to")}<select name="entryId" value={ideaOnly ? '' : entryId} disabled={ideaOnly} onChange={e => setEntryId(e.target.value)}><option value="">{t("Whole idea")}</option>{idea.entries.map((entry, i) => <option value={entry.id} key={entry.id}>{t("Entry ")}{i + 1} · {t(DEMO_ACCOUNTS.find(a => a.id === entry.accountId)?.label??"Not recorded")}</option>)}</select></label>
  {(kind === 'stop' || kind === 'idea-level' || kind === 'close') && <label>{kind === 'close' ? t('Execution price') : kind === 'stop' ? t('New stop level') : t('New idea cancellation level')}<input name="value" required type="number" step="any" min="0.00000001"/></label>}
  {kind === 'targets' && <label>{t("Revised target prices")}<input name="values" required/></label>}
  {kind === 'close' && <div className={s.twoFields}><label>{t("Close % of original size")}<input name="percent" type="number" min="0.000001" max="100" step="any" required placeholder={t("e.g. 40")}/></label><label>{t("Execution reason")}<select name="reason"><option value="manual">{t("Manual")}</option><option value="target">{t("Target")}</option><option value="stop-loss">{t("Stop-loss")}</option></select></label></div>}
  {kind === 'close' && <label>{t("Recorded realized R contribution \u00B7 optional")}<input name="resultR" type="number" step="any" placeholder={t("Leave blank if unknown")}/><span className={s.helper}>{t("Contribution of this close to this entry\u2019s original 1R, including costs as recorded by you. No amount is inferred from prices. Close % still refers to this entry\u2019s original size.")}</span></label>}
  {kind === 'cancel' && <p className={s.helper}>{t("No entry, stop-loss or trade result will be created.")}</p>}
  <label>{t("Follow-up text")}<textarea required name="note" maxLength={10000} rows={3} placeholder={t("What happened? What changed, or what will you do differently?")}/></label>
 </FormFrame>;
}
function PatternForm({ idea, entry, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    entry: Entry;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    return <FormFrame title="Edit pattern" subtitle="Initial entry parameters remain unchanged." author={{ record: entry, values: { pattern: entry.pattern.kind === 'custom' ? entry.pattern.name : '' }, fields: patternFields, editing: true }} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} allowImages={false} submit="Save pattern revision" onSubmit={data => onSave(editPattern(idea, entry.id, readPattern(data), originalLanguage(data)))}><PatternPicker initial={draft?.fields.patternKind === 'custom' ? customPattern(draft.fields.patternName) : draft?.fields.patternCode ? standardPattern(draft.fields.patternCode as 'Flag' | 'BnR' | 'TPF') : entry.pattern}/></FormFrame>;
}
function FollowUpEditForm({ idea, event, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    event: FollowUp;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    return <FormFrame title="Edit follow-up text" subtitle="The recorded execution remains unchanged." author={{ record: event, values: { note: event.note }, fields: noteFields, editing: true }} initialImages={event.images} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} submit="Save follow-up revision" onSubmit={(data, images) => onSave(editFollowUp(idea, event.id, field(data, 'note'), originalLanguage(data), images))}><p className={s.helper}>{t(dateLabel(event.at))} · {t(eventLabel(event))}</p><label>{t("Follow-up text")}<textarea required name="note" rows={4} maxLength={10000} defaultValue={event.note}/></label></FormFrame>;
}
function EntryRecord({ entry, idea, english, onEditPattern, onTranslate }: {
    entry: Entry;
    idea: Idea;
    english: boolean;
    onEditPattern: () => void;
    onTranslate: () => void;
}) {
    const t = useJournalText();
    const runtime = useContext(Runtime);
    const index = idea.entries.findIndex(e => e.id === entry.id), current = execution(entry, idea.followUps), account = DEMO_ACCOUNTS.find(a => a.id === entry.accountId);
    return <div className={s.entryRecord} data-entry-id={entry.id}>
  <header><span className={s.miniLabel}>{t("ENTRY ")}{index + 1} / {entry.pattern.kind === 'standard' ? entry.pattern.code : t('Custom pattern')}</span><span className={s.status}>{current.closed === 0 ? t('No close recorded') : current.remaining === 0 ? t('Fully closed') : t(`Open share: ${current.remaining}% of original entry`)}</span></header>
  <h4>{idea.direction}{t(" at ")}{price(entry.price)}</h4>{entry.pattern.kind === 'custom' && <p className={s.entryLabel}><AuthorCopy record={entry} text={entry.pattern.name} name="pattern" english={english}/></p>}<div className={s.ideaActions}>{runtime.writable && <><button type="button" className={s.textButton} onClick={onEditPattern}>{t("Edit pattern")}</button>{entry.pattern.kind === 'custom' && <button type="button" className={s.textButton} onClick={onTranslate}>{t("Edit translation")}</button>}</>}</div><p className={s.helper}>{t("Open share is based on manually recorded closes, each as % of this entry\u2019s original size. Actual volume is not recorded.")}</p>
  <dl className={s.facts}><>{runtime.owner && <><div><dt>{t("Account \u00B7 private")}</dt><dd>{t(account?.label ?? 'Not recorded')}</dd></div><div><dt>{t("Planned risk \u00B7 private")}</dt><dd>{entry.risk ? entry.risk.value + ' USD' : t('Not recorded')}</dd></div></>}<div><dt>{t("Initial risk")}</dt><dd>{entry.risk?.value || entry.riskR === 1 ? t('1R · fixed initial base') : t('Not recorded')}</dd></div><div><dt>{t("Realized result")}</dt><dd>{current.resultR === null ? t('Not recorded / insufficient data') : t(current.resultR.toFixed(3) + 'R · manually recorded')}</dd></div></><div><dt>{t("Initial stop")}</dt><dd>{price(entry.initialStop)}</dd></div><div><dt>{t("Initial targets")}</dt><dd>{entry.initialTargets.map(price).join(' / ')}</dd></div></dl>
  {(current.stop !== entry.initialStop || current.targets.join() !== entry.initialTargets.join()) && <p className={s.currentLevels}>{t("Current stop ")}{price(current.stop)}{t(" \u00B7 current targets ")}{current.targets.map(price).join(' / ')} <small>{t("from dated follow-ups below")}</small></p>}
  <details className={s.dailyDisclosure}><summary>{t("Daily at entry ")}<span>{entry.daily.state === 'unavailable' ? t('Historical snapshot unavailable') : t(entry.daily.signal ?? 'No signal')}</span></summary><DailyPanel evidence={entry.daily}/></details>
  <ImageGallery images={entry.images}/><TranslationHistory record={entry}/>{!!entry.history?.length && <details className={s.revisionHistory}><summary>{t("Earlier pattern revisions")}</summary>{entry.history.map(rev => <p key={rev.revision}><AuthorCopy record={rev} text={rev.fields.pattern} name="pattern" english={english}/></p>)}</details>}
 </div>;
}
function eventLabel(event: FollowUp) { const change = event.change; switch (change.kind) {
    case 'stop': return 'Stop moved to ' + price(change.value);
    case 'targets': return 'Targets revised to ' + change.values.map(price).join(' / ');
    case 'close': return `${change.percent}% closed at ${price(change.price)} · ${change.reason}`;
    case 'cancel': return 'Cancelled before entry · no trade result';
    case 'idea-level': return 'Idea cancellation level recorded: ' + price(change.value);
    default: return 'Follow-up / reflection';
} }
function TranslationForm({ idea, targetId, onSave, onClose, draft, onDraft, onPending, english }: {
    idea: Idea;
    targetId: string;
    onSave: Save;
    onClose: () => void;
} & DraftProps & LanguageProps) {
    const t = useJournalText();
    const target = targetId === idea.id ? idea : [...idea.entries, ...idea.followUps].find(x => x.id === targetId)!;
    const fields: Record<string, string> = targetId === idea.id ? { title: idea.title, thought: idea.thought, entryConditions: idea.entryConditions, invalidation: idea.invalidation } : 'pattern' in target ? { pattern: target.pattern.kind === 'custom' ? target.pattern.name : target.pattern.code } : { note: (target as FollowUp).note };
    const language = (target.sourceLanguage ?? 'ru') === 'ru' ? 'English' : 'Russian';
    return <FormFrame title={language + ' translation.'} subtitle={'Manual version for original revision ' + (target.revision ?? 1) + '. Review the original; no automatic translation is connected.'} author={{ record: target, values: fields, fields: [], editing: false }} allowImages={false} draft={draft} onDraft={onDraft} onPending={onPending} english={english} onClose={onClose} submit="Save translation revision" onSubmit={data => { const translated: Record<string, string> = {}; for (const key of Object.keys(fields)) {
        const value = field(data, 'translation:' + key);
        if (value.trim())
            translated[key] = value;
    } return onSave(editTranslation(idea, targetId, translated, target.revision ?? 1)); }}>
 <p className={s.helper}>{t("Original is read only. Inputs save a separate translation revision.")} ({(target.sourceLanguage??"ru").toUpperCase()} → {(target.sourceLanguage??"ru")==="ru"?"EN":"RU"})</p>
 {Object.entries(fields).map(([key, value]) => <label key={key}>{t(authorFieldLabel(key))}<span className={s.originalCopy} lang={target.sourceLanguage ?? 'ru'}>{value}</span><textarea name={'translation:' + key} defaultValue={target.translation?.fields[key] ?? ''} rows={3} maxLength={10000}/></label>)}
 </FormFrame>;
}
export default function MonthlyJournal({ initialMonth, instrumentId: initialInstrumentId, initial, owner = false, demo = false, writable = true }: {
    initialMonth: string;
    instrumentId: string;
    initial: JournalView;
    owner?: boolean;
    demo?: boolean;
    writable?: boolean;
}) {
    const t = useJournalText();
    const [instrumentId, setInstrumentId] = useState(initialInstrumentId), [loading, setLoading] = useState(false);
    const [available,setAvailable]=useState(initial.instruments??[]),[added,setAdded]=useState<string[]>(initial.instrumentChoices??[]),[adding,setAdding]=useState(false),[continuingIds,setContinuingIds]=useState(initial.continuingIds??[]);
    const cache = useRef(new Map<string, Idea[]>([[initialInstrumentId, initial.ideas]])), loads = useRef(latestRequest()), loadAbort = useRef<AbortController | null>(null), context = useRef({ instrumentId: initialInstrumentId, month: initialMonth });
    const canEdit = owner && writable && !loading;
    const [ideas, setIdeas] = useState<Idea[]>(initial.ideas), [versions, setVersions] = useState(initial.versions), [journal, setJournal] = useState(initial.journal), [month, setMonth] = useState(initialMonth), [mode] = useState<DailyMode>('unavailable');
    const [editor, setEditor] = useState<{
        kind: 'idea' | 'edit' | 'entry' | 'followup' | 'pattern' | 'followup-edit' | 'translation';
        id?: string;
        recordId?: string;
    } | null>(null), [notice, setNotice] = useState('');
    const [sessionChanged, setSessionChanged] = useState(false), [uploadsBusy, setUploadsBusy] = useState(false), [saving, setSaving] = useState(false);
    const savingRef = useRef(false), requests = useRef(new Map<string, string>());
    const { locale, setControlHost } = useLanguage();
    const english = locale === 'en';
    const [drafts, setDrafts] = useState<Record<string, FormDraft>>({});
    const draftKey = editor ? instrumentId + '-' + editor.kind + '-' + (editor.id ?? month) + '-' + (editor.recordId ?? '') : '';
    const draft = drafts[draftKey];
    const onDraft = (value: FormDraft | null) => setDrafts(current => { const previous = current[draftKey]; if (value && previous && JSON.stringify(previous.fields) === JSON.stringify(value.fields) && previous.images.map(i => i.id).join() === value.images.map(i => i.id).join() && previous.changed === value.changed && previous.baseVersion === value.baseVersion && JSON.stringify(previous.pendingImages?.map(x=>[x.id,x.error]))===JSON.stringify(value.pendingImages?.map(x=>[x.id,x.error])))
        return current; const next = { ...current }; if (value)
        next[draftKey] = value;
    else
        delete next[draftKey]; return next; });
    const memoryGuard = useMemoryGuard(sessionChanged || Object.values(drafts).some(d => d.changed) || uploadsBusy || saving, { safeDestination: url => !saving && !uploadsBusy && !!journalContext(url, demo) });
    const languageHost = useRef<HTMLDivElement>(null);
    useEffect(() => { setControlHost(editor ? languageHost.current : null); return () => setControlHost(null); }, [editor, setControlHost]);
    const modal = useRef<HTMLDialogElement>(null), lastOpener = useRef<HTMLElement | null>(null);
    useEffect(() => { if (editor) {
        lastOpener.current = document.activeElement as HTMLElement;
        modal.current?.showModal();
        const field = editor.kind === 'idea' || editor.kind === 'edit' ? 'input[name="title"]' : editor.kind === 'entry' || editor.kind === 'pattern' ? 'input[role="combobox"]' : editor.kind === 'followup' ? 'select[name="kind"]' : 'textarea';
        modal.current?.querySelector<HTMLElement>(field)?.focus();
    }
    else {
        modal.current?.close();
        lastOpener.current?.focus();
    } }, [editor]);
    useEffect(()=>{if(location.hash.startsWith('#idea-'))document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start',behavior:'auto'});},[]);
    const viewed = ideas.filter(idea => idea.months.includes(month)||continuingIds.includes(idea.id)), selected = ideas.find(i => i.id === editor?.id);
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
            const target = demo ? `/prototype/notebook?screen=trade&month=${value}` : `/journal?instrument=${pair}&month=${value}`;
            if (location.pathname + location.search !== target)
                window.history.pushState(null, '', target);
        }
        if (!demo) {
            setLoading(true);
            setIdeas([]);
            setJournal(null);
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
                setJournal(data.journal);
                setAvailable(data.instruments??[]);setAdded(current=>[...new Set([...current,...(data.instrumentChoices??[])])]);setContinuingIds(data.continuingIds??[]);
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
    }, [demo, owner]);
    function chooseMonth(value: string, ideaId?: string) { return chooseContext(instrumentId, value, ideaId); }
    useEffect(() => { const pop = () => { const target = journalContext(new URL(location.href), demo); if(target){const change=journalHistoryChange(context.current,target,location.hash);if(change.reload)void chooseContext(target.instrumentId,target.month,change.ideaId,'none');} }; window.addEventListener('popstate', pop); return () => { window.removeEventListener('popstate', pop); loadAbort.current?.abort(); }; }, [chooseContext, demo]);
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
            const previous = ideas.find(i => i.id === next.id), delta = journalDelta(previous, next), raw = { action: delta.action, input: delta.input, ...(previous ? { ideaId: next.id, version: draft?.baseVersion ?? versions[next.id] } : { instrumentId:targetInstrument, month }) };
            const signature = JSON.stringify(raw) + JSON.stringify(delta.newImages.filter(i => i.url.startsWith('data:')));
            let requestKey = requests.current.get(signature);
            if (!requestKey) {
                requestKey = crypto.randomUUID();
                requests.current.set(signature, requestKey);
            }
            const body = new FormData();
            body.set('command', JSON.stringify({ ...raw, requestKey }));
            let total = 0;
            for (const image of delta.newImages) {
                if (!image.url.startsWith('data:'))
                    continue;
                const blob = await (await fetch(image.url)).blob();
                total += blob.size;
                if (total > 24 * 1024 * 1024)
                    throw Error('Up to 24 MB of screenshots per save. Your draft is retained.');
                body.append('image:' + image.id, blob, image.name);
            }
            const response = await fetch('/api/journal/ideas', { method: 'POST', body });
            const result = await response.json();
            if (!response.ok)
                throw response.status === 409 && previous ? new JournalConflict(result.message) : Error(result.message ?? 'Save failed. Your draft is retained.');
            const updated = (cache.current.get(targetInstrument) ?? []);
            const nextIdeas = updated.some(i => i.id === result.idea.id) ? updated.map(i => i.id === result.idea.id ? result.idea : i) : [...updated, result.idea];
            cache.current.set(targetInstrument, nextIdeas);
            if (context.current.instrumentId === targetInstrument)
                setIdeas(nextIdeas);
            setVersions(current => ({ ...current, [result.idea.id]: result.version }));
            setAdded(current=>[...new Set([...current,targetInstrument])]);
            const opened=targetInstrument===instrumentId||await chooseContext(targetInstrument,month,result.idea.id);
            if(targetInstrument===instrumentId)setJournal(current => current ?? { id: 'confirmed', instrumentId, month, isPublic: true });
            setAvailable(current=>[...new Set([...current,targetInstrument])]);
            setNotice(opened?'Saved.':'Saved. Reload to open this instrument.');
            requests.current.delete(signature);
        }
        catch (e) {
            throw e instanceof Error ? e : Error('Save failed. Your draft is retained.');
        }
        finally {
            savingRef.current = false;
            setSaving(false);
        }
    }
    async function addInstrument(id:string){setSaving(true);try{const r=await fetch('/api/journal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({instrumentId:id,month,requestKey:crypto.randomUUID()})});const data=await r.json();if(!r.ok)throw Error(data.message);setAdded(current=>[...new Set([...current,id])]);await chooseContext(id,month);}catch(e){setNotice(e instanceof Error?e.message:'Journal was not created.');}finally{setSaving(false);}}
    async function createJournal() { setSaving(true); try {
        const r = await fetch('/api/journal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ instrumentId, month, requestKey: crypto.randomUUID() }) });
        const v = await r.json();
        if (!r.ok)
            throw Error(v.message);
        setJournal({ ...v, isPublic: true });
        setNotice('Monthly journal saved.');
    }
    catch (e) {
        setNotice(e instanceof Error ? e.message : 'Journal was not created.');
    }
    finally {
        setSaving(false);
    } }
    return <Runtime.Provider value={{ demo, owner, writable: canEdit, targetId: editor?.recordId ?? editor?.id, baseVersion: editor?.id ? versions[editor.id] : undefined, loadLatest: editor?.id ? loadLatest : undefined, acceptLatest }}><section className={s.journal} id="journal-top">
    <div className={s.monthHeading}><PageHeader eyebrow="RESEARCH / TRADING" title="Trading Journal"/></div>
  <div className={s.journalToolbar}><div><strong>{instrument.label} · {t(monthLabel(month))}</strong><span>{t("Europe/Warsaw")}</span></div>{canEdit && <button className={s.solidButton} type="button" onClick={() => setEditor({ kind: 'idea' })}>{t("New idea \uFF0B")}</button>}</div>
  {(demo||owner)&&<div className={s.demoNotice}><span>{demo ? t('INTERACTIVE DEMO · Changes stay in memory.') : owner ? t('Account and USD risk are private.') : ''}</span>{canEdit && !demo && !journal && <button type="button" disabled={saving} onClick={() => void createJournal()}>{t("Create monthly journal")}</button>}</div>}
  <nav className={s.monthNav} aria-label={t("Journal months")}><button type="button" onClick={() => void chooseMonth(shiftMonth(month, -1))}>← {t(monthLabel(shiftMonth(month, -1)))}</button><span>{t(monthLabel(month))}</span><button type="button" onClick={() => void chooseMonth(shiftMonth(month, 1))}>{t(monthLabel(shiftMonth(month, 1)))} →</button></nav>
  {!demo && <div className={s.instrumentSection}><nav className={s.instrumentStrip} aria-label={t("Journal instruments")}>{[...new Set([...available,...added,instrumentId])].filter(id=>id!=='dxy'||id===instrumentId).map(id=>{const i=journalInstrument(id);return i&&<a key={id} aria-current={id===instrumentId?'page':undefined} href={`/journal?instrument=${id}&month=${month}`} onClick={e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();void chooseContext(id,month);}}}>{i.label}{available.includes(id)&&<span className={s.recordDot} role="img" aria-label={t("Has journal records")}>●</span>}</a>;})}{canEdit&&<button type="button" aria-expanded={adding} onClick={()=>setAdding(v=>!v)}>{t("Add instrument")}</button>}</nav>{adding&&canEdit&&<div className={s.addInstrument}><InstrumentPicker initial={instrumentId} onChoose={id=>{setAdding(false);void addInstrument(id);}}/></div>}</div>}


  <div className={s.journalLayout}><aside className={s.rail}><span className={s.miniLabel}>{t("IN THIS MONTH")}</span><nav aria-label={t("Ideas in this month")}>{viewed.map((idea, index) => <a key={idea.id} href={'#idea-' + idea.id}><span>{String(index + 1).padStart(2, '0')}</span><AuthorNavTitle record={idea} text={idea.title} english={english}/></a>)}</nav></aside><div className={s.stories}>
   {loading && <p role="status">{t("Loading month\u2026")}</p>}{notice && <p role="status" className={s.notice}>{t(notice)}</p>}{!loading && !notice && !viewed.length && <p>{t("No ideas in this month.")}</p>}
   <div className={s.storyHeading}><span className={s.miniLabel}>{viewed.length}{t(" IDEAS / ")}{t(monthLabel(month))}</span></div>
    {viewed.map((idea, index) => {
            const timeline = [...idea.entries.map(e => ({ at: e.at, id: e.id, entry: e })), ...idea.followUps.map(f => ({ at: f.at, id: f.id, event: f }))].sort((a, b) => a.at.localeCompare(b.at));
            return <article key={idea.id} id={'idea-' + idea.id} data-idea-id={idea.id} className={s.idea}>
      {idea.originMonth !== month && <div className={s.continuation}><span>{t("Continued from ")}{t(monthLabel(idea.originMonth))}</span><button type="button" onClick={() => chooseMonth(idea.originMonth, idea.id)}>{t("Original \u00B7 ")}{t(monthLabel(idea.originMonth))} ↗</button></div>}
      <div className={s.ideaMeta}><span>{t("IDEA ")}{String(index + 1).padStart(2, '0')} · {idea.direction}</span><span className={`${s.status} ${isCancelled(idea) ? s.cancelled : ''}`}>{isCancelled(idea) ? t('Cancelled before entry') : idea.entries.length ? t('Following the idea') : t('Watching')}</span></div>
      <h2><AuthorCopy record={idea} text={idea.title} name="title" english={english} heading/></h2><time className={s.timestamp} dateTime={idea.at}>{t(dateLabel(idea.at))}{t(" \u00B7 original thought")}</time><p className={s.thought}><AuthorCopy record={idea} text={idea.thought} name="thought" english={english}/></p>
      <div className={s.conditions}><div><h3>{t("Before an entry")}</h3><p><AuthorCopy record={idea} text={idea.entryConditions} name="entryConditions" english={english}/></p></div><div><h3>{t("What cancels the idea")}</h3><p><AuthorCopy record={idea} text={idea.invalidation} name="invalidation" english={english}/></p><span>{t("Original level: ")}{idea.invalidationLevel === null ? t('not recorded') : price(idea.invalidationLevel)}</span>{ideaLevel(idea) !== idea.invalidationLevel && <span>{t("Current level: ")}{ideaLevel(idea) === null ? t('not recorded') : price(ideaLevel(idea)!)}</span>}</div></div>
      <ImageGallery images={idea.images}/><TranslationHistory record={idea}/>{!!idea.history?.length && <details className={s.revisionHistory}><summary>{t("Revision ")}{idea.revision}{t(" \u00B7 original thought preserved")}</summary>{idea.history.map(rev => <div key={rev.revision}><b>{t("Revision ")}{rev.revision} · {t(dateLabel(rev.at))}</b><h3><AuthorCopy record={rev} text={rev.title} name="title" english={english} heading/></h3><p><AuthorCopy record={rev} text={rev.thought} name="thought" english={english}/></p><p>{t("Entry conditions: ")}<AuthorCopy record={rev} text={rev.entryConditions} name="entryConditions" english={english}/></p><p>{t("Cancellation: ")}<AuthorCopy record={rev} text={rev.invalidation} name="invalidation" english={english}/></p><ImageGallery images={rev.images}/></div>)}</details>}
      <div className={s.timeline}>{timeline.map(item => <div className={s.timelineItem} key={item.id}><time className={s.timestamp} dateTime={item.at}>{t(dateLabel(item.at))}</time>{'entry' in item ? <EntryRecord entry={item.entry} idea={idea} english={english} onEditPattern={() => setEditor({ kind: 'pattern', id: idea.id, recordId: item.entry.id })} onTranslate={() => setEditor({ kind: 'translation', id: idea.id, recordId: item.entry.id })}/> : <details className={s.followup}><summary>{t(eventLabel(item.event))}</summary>{item.event.entryId && <span className={s.miniLabel}>{t("ENTRY ")}{idea.entries.findIndex(e => e.id === item.event.entryId) + 1}</span>}<p><AuthorCopy record={item.event} text={item.event.note} name="note" english={english}/></p><ImageGallery images={item.event.images}/><TranslationHistory record={item.event}/><div className={s.ideaActions}>{canEdit && <><button type="button" className={s.textButton} onClick={() => setEditor({ kind: 'followup-edit', id: idea.id, recordId: item.event.id })}>{t("Edit follow-up text")}</button><button type="button" className={s.textButton} onClick={() => setEditor({ kind: 'translation', id: idea.id, recordId: item.event.id })}>{t("Edit translation")}</button></>}</div>{!!item.event.history?.length && <details className={s.revisionHistory}><summary>{t("Earlier text revisions")}</summary>{item.event.history.map(rev => <p key={rev.revision}><AuthorCopy record={rev} text={rev.fields.note} name="note" english={english}/></p>)}</details>}</details>}</div>)}</div>
      {isCancelled(idea) && <p className={s.cancellationNote}>{t("No entry was taken. This is not a stop-loss or a losing trade.")}</p>}
      {canEdit && <div className={s.ideaActions}><button type="button" className={s.textButton} onClick={() => setEditor({ kind: 'edit', id: idea.id })}>{t("Edit idea")}</button><button type="button" className={s.textButton} onClick={() => setEditor({ kind: 'translation', id: idea.id, recordId: idea.id })}>{t("Edit translation")}</button>{!isCancelled(idea) && <button type="button" className={s.outlineButton} onClick={() => setEditor({ kind: 'entry', id: idea.id })}>{idea.entries.length ? t('Record another entry') : t('Record first entry')} ↗</button>}<button type="button" className={s.textButton} onClick={() => setEditor({ kind: 'followup', id: idea.id })}>{t("Add follow-up \uFF0B")}</button><button type="button" className={s.textButton} disabled={saving} onClick={() => { void persist(continueIn(idea, shiftMonth(month, 1))).then(() => chooseMonth(shiftMonth(month, 1), idea.id)).catch(e => setNotice(e.message)); }}>{t("Continue in ")}{t(monthLabel(shiftMonth(month, 1)))} →</button></div>}

     </article>;
        })}
  </div></div>
  <dialog className={s.modal} ref={modal} aria-labelledby="journal-editor-title" onKeyDown={keepEditorFocus} onCancel={e => editorCancel(e, () => { if (!uploadsBusy)
        setEditor(null); })}>
   <div ref={languageHost} className={s.languageHost}/>
   {editor?.kind === 'idea' && <IdeaForm key={'idea-' + instrumentId + '-' + month} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} instrumentId={instrumentId} month={month} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind === 'edit' && selected && <IdeaForm key={'edit-' + selected.id} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} instrumentId={instrumentId} idea={selected} month={selected.originMonth} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind === 'pattern' && selected && selected.entries.find(e => e.id === editor.recordId) && <PatternForm key={'pattern-' + editor.recordId} idea={selected} entry={selected.entries.find(e => e.id === editor.recordId)!} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind === 'followup-edit' && selected && selected.followUps.find(e => e.id === editor.recordId) && <FollowUpEditForm key={'followup-edit-' + editor.recordId} idea={selected} event={selected.followUps.find(e => e.id === editor.recordId)!} draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} onSave={persist} onClose={() => setEditor(null)}/>}
   {editor?.kind === 'entry' && selected && <EntryForm draft={draft} onDraft={onDraft} onPending={setUploadsBusy} english={english} key={'entry-' + selected.id} idea={selected} month={month} mode={mode} onSave={persist} onClose={() => setEditor(null)}/>}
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
    const pair = url.searchParams.get('instrument') ?? 'eur-usd', month = url.searchParams.get('month') ?? journalMonthNow();
    return url.pathname === '/journal' && !!journalInstrument(pair) && validMonth(month) ? { instrumentId: pair, month } : null;
}
function journalMonthNow() { return warsawInput(new Date().toISOString()).slice(0, 7); }
