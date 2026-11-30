'use client';
import {useLanguage} from '@/components/LanguageProvider';
import {DEMO_AT} from '@/lib/public-site/demo';
export function DemoNotice({referenceTime=DEMO_AT}:{referenceTime?:string}){const {locale}=useLanguage(),ru=locale==='ru';return <aside className="public-demo-notice" role="note" data-synthetic="true"><strong>DEMO</strong><span>{ru?'Опорная дата: ':'Reference time: '}<PublicTime at={referenceTime}/>{' · Europe/Warsaw'}</span><small>{ru?'Синтетические данные. Не текущий рынок, не реальные сделки и не AI-review.':'Synthetic data. Not live markets, actual trades or an AI review.'}</small></aside>;}
export function PublicTime({at}:{at:string}){const {locale}=useLanguage();return <time dateTime={at}>{new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',dateStyle:'medium',timeStyle:'short'}).format(new Date(at))}</time>;}
export function SnapshotNotice({asOf}:{asOf:string}){const {locale}=useLanguage();return <p className="public-meta">{locale==='ru'?'Подготовка снимка':'Snapshot preparation'}{' · '}<PublicTime at={asOf}/>{' · Europe/Warsaw'}</p>;}
