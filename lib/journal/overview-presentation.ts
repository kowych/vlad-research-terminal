// Presentation only: the source timestamp remains exact and always uses Warsaw.
export function overviewSavedDate(value:string,locale:'ru'|'en'){
 const parts=new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',year:'numeric'}).formatToParts(new Date(value));
 const part=(name:Intl.DateTimeFormatPartTypes)=>parts.find(p=>p.type===name)?.value??'';
 return `${part('day')} ${part('month')} ${part('year')}`;
}
