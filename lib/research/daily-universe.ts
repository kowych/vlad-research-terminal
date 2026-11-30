import method from '@/data/monetary-support-v5.json';
import {MARKET_CATALOG} from '@/lib/market/catalog';
export const DAILY_MONETARY_METHOD=method.version;
export const DAILY_CURRENCIES=method.currencies;
export const PAUSED_DAILY_PAIRS=method.pausedPairs;
export const NZD_ANALYSIS_PAUSED='Analysis paused — NZD policy source unavailable';
export const isDailyPairPaused=(id:string|undefined)=>!!id&&PAUSED_DAILY_PAIRS.includes(id);
export const DAILY_FX_INSTRUMENTS=MARKET_CATALOG.instruments.filter(i=>i.assetClass==='fx'&&!!i.baseCurrency&&!!i.quoteCurrency&&DAILY_CURRENCIES.includes(i.baseCurrency)&&DAILY_CURRENCIES.includes(i.quoteCurrency)&&!isDailyPairPaused(i.id));
