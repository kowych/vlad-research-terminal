// Display labels only; source contracts, receipts and comparison eligibility stay exact.
export function calendarUnitLabel(unit:string){return ({percent:'%',thousands:'thousands',millions:'millions',index:'index points',billions:'billions'} as Record<string,string>)[unit]??unit;}
