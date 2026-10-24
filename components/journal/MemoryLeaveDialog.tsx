'use client';
import useJournalText from './useJournalText';
import { useEffect, useRef } from 'react';
import s from './MonthlyJournal.module.css';
export default function MemoryLeaveDialog({ kind, onDecision }: {
    kind: 'leave' | 'reset' | 'discard' | null;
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
    return <dialog ref={dialog} className={s.modal} aria-label={kind === 'reset' ? 'Reset demo changes' : kind === 'discard' ? 'Discard unsaved changes' : 'Unsaved changes warning'} onCancel={e => { e.preventDefault(); onDecision(false); }}>
  <div className={s.modalHeader}><div><h2>{kind === 'reset' ? t('Reset this demo?') : kind === 'discard' ? t('Discard this draft?') : t('Leave with unsaved changes?')}</h2><p>{t("Unsaved changes and images will be lost. Server-confirmed records are retained.")}</p></div></div>
  <div className={s.formFooter}><button type="button" className={s.outlineButton} onClick={() => onDecision(false)}>{t("Stay here")}</button><button type="button" className={s.solidButton} onClick={() => onDecision(true)}>{kind === 'reset' ? t('Reset demo data') : kind === 'discard' ? t('Discard draft') : t('Leave and lose changes')}</button></div>
 </dialog>;
}
