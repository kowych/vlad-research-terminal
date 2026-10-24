import {MARKET_CATALOG,resolveInstrument} from '../market/catalog';
// Selection is a subset of the shared catalog; existing DXY links remain readable.
export const JOURNAL_INSTRUMENTS=MARKET_CATALOG.instruments.filter(i=>(i.assetClass==='fx'&&i.id!=='dxy')||['btc-usd','eth-usd','xau-usd','xag-usd','wti-crude'].includes(i.id));
export function journalInstrument(value:string){const i=resolveInstrument(value);return i&&(i.assetClass==='fx'||JOURNAL_INSTRUMENTS.some(x=>x.id===i.id))?i:null;}
const searchNames:Record<string,string[]>={'btc-usd':['Биткоин'],'eth-usd':['Ethereum','Эфир'],'xau-usd':['Золото'],'xag-usd':['Серебро'],'wti-crude':['WTI','USOIL','Нефть WTI']};
const searchKey=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function searchJournalInstruments(value:string){const key=searchKey(value);return JOURNAL_INSTRUMENTS.filter(i=>[i.id,i.label,i.name,...i.aliases,...(searchNames[i.id]??[])].some(s=>searchKey(s).includes(key)));}
