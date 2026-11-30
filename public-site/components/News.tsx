'use client';
import NewsTimeline from '@/components/NewsTimeline';import {useLanguage} from '@/components/LanguageProvider';import {demoNews,DEMO_AT} from '@/lib/public-site/demo';
export default function News(){const {t}=useLanguage();return <NewsTimeline occurrences={demoNews().map(e=>({...e,title:t(e.title)!,summary:t(e.summary)!}))} asOf={DEMO_AT} publicationId="synthetic-news" countryView/>;}
