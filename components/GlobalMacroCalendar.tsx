import EconomicCalendar from './EconomicCalendar';
import {readCalendarWindow} from '@/lib/calendar/service.server';
export default async function GlobalMacroCalendar({embedded=false}:{embedded?:boolean}){
 const initial=await readCalendarWindow().catch(()=>undefined);
 return <EconomicCalendar initial={initial} embedded={embedded}/>;
}
