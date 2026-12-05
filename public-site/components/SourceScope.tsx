'use client';
import {useLanguage} from '@/components/LanguageProvider';
export default function SourceScope(){const ru=useLanguage().locale==='ru';return <>
<p>{ru?'Реальные данные: ставки центробанков из BIS и ECB и справочные курсы валют ECB. У каждой цифры указаны источник и дата. Курсы справочные — по ним нельзя совершить сделку.':'Real data: central-bank policy rates from BIS and ECB, and ECB reference exchange rates. Every figure shows its source and date. The exchange rates are reference values, not prices you can trade at.'}</p>
<p>{ru?'Другие источники, например World Bank и Eurostat, на этом сайте не публикуются.':'Other sources, such as World Bank and Eurostat, are not published on this site.'}</p>
<p>{ru?'Разделы с меткой DEMO построены на выдуманных примерах. Daily показывает синтетические рыночные данные на фиксированный момент 2024 года, а страницы стран в Macro — одну и ту же вымышленную экономику, а не реальную статистику.':'Sections marked DEMO use made-up examples. Daily shows synthetic market data at a fixed moment in 2024, and the country pages in Macro all show the same fictional economy, not real statistics.'}</p>
</>;}
