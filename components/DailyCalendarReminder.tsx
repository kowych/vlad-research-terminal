'use client';
import Link from 'next/link';
import {useLanguage} from './LanguageProvider';
import {dailyReminderTime,type DailyReminder} from '@/lib/fx-tracker/daily-calendar';
import styles from './FxTracker.module.css';

export default function DailyCalendarReminder({reminders}:{reminders:DailyReminder[]}){
 const {t,locale}=useLanguage(),first=reminders[0];if(!first)return null;
 const titles=[...new Set(first.events.map(e=>e.title))].map(title=>t(title)??title).join(' / '),more=reminders.length-1;
 const hint=t('Time from FF export; not verified')+' · Europe/Warsaw';
 return <span className={styles.calendarReminder} data-daily-calendar-reminder data-currency={first.currency}>
  <Link prefetch={false} href="/macro#economic-calendar" title={titles+' · '+hint} onClick={e=>e.stopPropagation()}><time dateTime={first.at}>{t(first.day)} · {dailyReminderTime(first.at)}</time> · {first.currency} · {titles}</Link>
  {more>0&&<Link prefetch={false} href="/macro#economic-calendar" className={styles.calendarMore} onClick={e=>e.stopPropagation()}>{locale==='ru'?`ещё ${more}`:`+${more} more`}</Link>}
 </span>;
}
