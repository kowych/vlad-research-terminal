'use client';
import useJournalText from './useJournalText';
import { useEffect, useRef } from 'react';
import s from './MonthlyJournal.module.css';
// `skip-drafts` confirms Clear drafts in the Notion queue (count = drafts shown); Cancel stays the first, focused button.
export default function MemoryLeaveDialog({ kind, count = 0, onDecision }: {
    kind: 'leave' | 'reset' | 'discard' | 'skip-drafts' | null;
    count?: number;
    onDecision: (allow: boolean) => void;
}) {
    const t = useJournalText();
    const dialog = useRef<HTMLDialogElement>(null), opener = useRef<HTMLElement | null>(null);
    useEffect(() => { if (kind) {
        opener.current = document.activeElement as HTMLElement;
        dialog.current?.showModal();
        dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }
    else {
        dialog.current?.close();
        opener.current?.focus();
    } }, [kind]);
    return <dialog ref={dialog} className={s.modal} aria-label={kind === 'skip-drafts' ? t('Skip drafts') : kind === 'reset' ? 'Reset demo changes' : kind === 'discard' ? 'Discard unsaved changes' : 'Unsaved changes warning'} onCancel={e => { e.preventDefault(); onDecision(false); }}>
  <div className={s.modalHeader}><div>{kind === 'skip-drafts' ? <><h2>{t('Skip {count}?').replace('{count}', t(count + (count === 1 ? ' draft' : ' drafts')))}</h2><p>{t('The original notes will be kept.')}</p></> : <><h2>{kind === 'reset' ? t('Reset this demo?') : kind === 'discard' ? t('Discard this draft?') : t('Leave with unsaved changes?')}</h2><p>{t("Unsaved changes and images will be lost. Server-confirmed records are retained.")}</p></>}</div></div>
  <div className={s.formFooter}><button type="button" className={s.outlineButton} onClick={() => onDecision(false)}>{t(kind === 'skip-drafts' ? 'Cancel' : "Stay here")}</button><button type="button" className={s.solidButton} onClick={() => onDecision(true)}>{kind === 'skip-drafts' ? t('Skip drafts') : kind === 'reset' ? t('Reset demo data') : kind === 'discard' ? t('Discard draft') : t('Leave and lose changes')}</button></div>
 </dialog>;
}
