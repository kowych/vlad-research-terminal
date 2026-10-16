import EconomicCalendar from './EconomicCalendar';
import {readCalendarWindow} from '@/lib/calendar/service.server';
export default async function GlobalMacroCalendar(){
 const initial=await readCalendarWindow().catch(()=>undefined);
 return <EconomicCalendar initial={initial}/>;
}
