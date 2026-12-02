import {JOURNAL_INSTRUMENTS} from './instruments';

// Owner decision 2026-12-02: Notion accepts every Journal instrument (was a short list of 11, then 12).
export const NOTION_JOURNAL_PAIRS=JOURNAL_INSTRUMENTS.map(({label,id})=>({label,id}));

export const NOTION_QUEUE_FLAG='Очередь Research';
