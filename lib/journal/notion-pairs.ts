import {journalInstrument} from './instruments';

export const NOTION_JOURNAL_PAIRS=[
 'EUR/USD','GBP/USD','XAU/USD','NAS100','BTC/USD','XAG/USD','USD/JPY','USD/CHF','USD/CAD','AUD/USD','NZD/USD','EUR/AUD',
].map(label=>({label,id:journalInstrument(label)!.id}));

export const NOTION_QUEUE_FLAG='Очередь Research';
