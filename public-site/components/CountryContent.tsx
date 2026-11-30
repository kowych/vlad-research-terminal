'use client';
import {useLanguage} from '@/components/LanguageProvider';
import EconomicCalendar from '@/components/EconomicCalendar';
import type {PublicStatistic} from '@/lib/public-site/snapshot';
import {demoCalendar,demoMacro} from '@/lib/public-site/demo';
import {DemoNotice} from './Notices';
import Statistics from './Statistics';
import News from './News';
export default function CountryContent({rows}:{rows:PublicStatistic[]}){const {locale}=useLanguage(),ru=locale==='ru';return <>
<section className="public-country-section"><h2>{ru?'Официальная статистика · сохранённые данные':'Official statistics · saved data'}</h2><p className="public-meta">{ru?'BIS / ECB · дата публикации снимка не обновляет наблюдения.':'BIS / ECB · publishing the snapshot does not refresh observations.'}</p>{rows.length?<Statistics rows={rows}/>:<p className="public-notice">{ru?'Для этой страны в разрешённой части снимка нет сохранённых рядов. Ниже — отдельный учебный пример интерфейса.':'This snapshot has no permitted saved series for this country. A separate interface demonstration follows.'}</p>}</section>
<section className="public-country-section public-demo-desk" data-synthetic="true"><h2>{ru?'Как работает Macro · учебный профиль':'Explore Macro · fictional profile'}</h2><DemoNotice/><p className="public-meta">{ru?'Эти шесть рядов показывают возможности интерфейса. Они одинаковы на страницах всех стран и не описывают выбранную страну.':'These six series demonstrate the interface. They are identical on every country page and do not describe the selected country.'}</p><Statistics rows={demoMacro()}/><h3>{ru?'Календарь · вымышленные события':'Calendar · fictional events'}</h3><EconomicCalendar initial={demoCalendar()} publicSnapshot/><h3>{ru?'Новости · вымышленный сценарий':'News · fictional scenario'}</h3><News/></section>
</>;}
