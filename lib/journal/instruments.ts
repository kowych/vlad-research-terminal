import {MARKET_CATALOG,resolveInstrument} from '../market/catalog';
// Selection is a subset of the shared catalog; existing DXY links remain readable.
export const JOURNAL_INSTRUMENTS=MARKET_CATALOG.instruments.filter(i=>(i.assetClass==='fx'&&i.id!=='dxy')||['btc-usd','eth-usd','xau-usd','xag-usd','wti-crude','nas100'].includes(i.id));
export function journalInstrument(value:string){const i=resolveInstrument(/^(?:nasdaq(?: 100)?|насдак|us100)$/iu.test(value.trim())?'nas100':value);return i&&(i.assetClass==='fx'||JOURNAL_INSTRUMENTS.some(x=>x.id===i.id))?i:null;}
const searchNames:Record<string,string[]>={'nas100':['Nasdaq','Насдак','US100'],'btc-usd':['Биткоин'],'eth-usd':['Ethereum','Эфир'],'xau-usd':['Золото'],'xag-usd':['Серебро'],'wti-crude':['WTI','USOIL','Нефть WTI']};
const searchKey=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function searchJournalInstruments(value:string){const key=searchKey(value);return JOURNAL_INSTRUMENTS.filter(i=>[i.id,i.label,i.name,...i.aliases,...(searchNames[i.id]??[])].some(s=>searchKey(s).includes(key)));}

export function journalInstrumentOption(i:{label:string;name:string}){const key=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');return key(i.label)===key(i.name)?i.label:i.label+' · '+i.name;}
