'use client';
import Link from 'next/link';
import {useLanguage} from '@/components/LanguageProvider';
import I18nText from '@/components/I18nText';
import {AuthorCopy,AuthorRecordNotice} from '@/components/journal/AuthorContent';
import type {RecentIdea} from '@/lib/public-site/recent-ideas';
import styles from './home.module.css';
export default function RecentIdeas({ideas,title='Recent ideas'}:{ideas:RecentIdea[];title?:string}){const {locale}=useLanguage();if(!ideas.length)return null;return <section className={styles.recent} aria-labelledby="recent-ideas"><h2 id="recent-ideas"><I18nText>{title}</I18nText></h2><ul>{ideas.map(({idea,instrument,href})=><li key={idea.id}><p className={styles.meta}><span>{instrument} · {idea.direction}</span><time dateTime={idea.at}>{new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',year:'numeric'}).format(new Date(idea.at))}</time></p><h3><Link href={href}><AuthorCopy record={idea} text={idea.title} name="title" english={locale==='en'} quiet/><span aria-hidden="true"> ↗</span></Link></h3><AuthorRecordNotice record={idea} fields={{title:idea.title}} english={locale==='en'}/></li>)}</ul></section>;}
