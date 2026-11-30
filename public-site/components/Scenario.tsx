'use client';
import PairResearch from '@/components/PairResearch';
import {isDailyPairPaused} from '@/lib/research/daily-universe';
import {useLanguage} from '@/components/LanguageProvider';
import {demoDaily,DEMO_AT} from '@/lib/public-site/demo';
export default function Scenario({instrumentId}:{instrumentId:string}){const ru=useLanguage().locale==='ru',s=demoDaily(),card=s.assessment.cards.find(c=>c.instrumentId===instrumentId)!,review=s.pairResearch?.[instrumentId],point=s.priceLocation?.rows.find(r=>r.instrumentId===instrumentId)?.nearest,number=(v:number)=>v.toLocaleString(ru?'ru-RU':'en-GB',{maximumFractionDigits:4});return <>
{review||isDailyPairPaused(instrumentId)?<PairResearch instrumentId={instrumentId} research={review} now={DEMO_AT}/>:<p className="public-notice">{ru?'Диапазон. Учебный сценарий консолидации, без реальной рыночной или AI-оценки.':'Range. An illustrative consolidation scenario, without a real market or AI assessment.'}</p>}
<dl className="public-scenario-facts"><div><dt>{ru?'Учебная цена':'Illustrative quote'} · {card.pair}</dt><dd>{number(card.latest.c)}</dd></div><div><dt>{ru?'Свеча':'Candle'}</dt><dd>{card.latest.date} · D1</dd></div>{point&&<div><dt>{point.timeframe} · {point.kind}</dt><dd>{number(point.low)} – {number(point.high)}</dd></div>}</dl>
</>;}
