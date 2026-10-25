'use client';
import PageHeader from '@/components/PageHeader';
import useJournalText from './useJournalText';
import { useEffect, useState } from 'react';
import MonthlyJournal from './MonthlyJournal';
import type { JournalView } from '@/lib/journal/contracts';
// Private data is fetched only after hydration through the authenticated no-store API.
// No private aggregate is passed in SSR HTML/RSC, even in Next development mode.
export default function OwnerJournal({ instrumentId, month, writable, startNew=false }: {
    instrumentId: string;
    month: string;
    writable: boolean;
    startNew?: boolean;
}) {
    const t = useJournalText();
    const [data, setData] = useState<JournalView | null>(null), [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        let active = true;
        void fetch(`/api/journal?instrument=${instrumentId}&month=${month}`, { cache: 'no-store', credentials: 'same-origin', signal: controller.signal }).then(async (response) => { const result = await response.json(); if (!response.ok)
            throw Error(result.message ?? 'Saved journal could not be loaded.'); if (result.owner !== true)
            throw Error('Owner session expired. Sign in again.'); if (active)
            setData(result); }).catch(e => { if (active)
            setError(e instanceof Error ? e.message : 'Saved journal could not be loaded.'); });
        return () => { active = false; controller.abort(); };
    }, [instrumentId, month, attempt]);
    if (!data)
        return <section aria-label={t("Saved journal loading")} style={{minHeight:"65vh"}}><PageHeader eyebrow="RESEARCH / TRADING" title="Trading Journal"/><p role={error ? 'alert' : 'status'}>{error || t('Loading saved journal…')}</p>{error && <button type="button" onClick={() => { setError(''); setAttempt(n => n + 1); }}>{t("Retry loading")}</button>}</section>;
    return <MonthlyJournal initialMonth={month} instrumentId={instrumentId} initial={data} owner writable={writable} startNew={startNew}/>;
}
