// Explicit owner policy. Provider High alone cannot veto an instrument.
export const RED_NEWS_RULES='red-news-v1';
const inflation=new Set(['cpi','core cpi','cpi flash estimate','core cpi flash estimate','national cpi','national core cpi','trimmed mean cpi','cpi trimmed','cpi median','cpi common','pce price index','core pce price index']);
const rates=new Set(['federal funds rate','main refinancing rate','deposit facility rate','official cash rate','cash rate','overnight rate','bank rate','official bank rate','snb policy rate','boj policy rate','boj interest rate decision','interest rate decision','monetary policy rate']);
const payrolls=new Set(['nonfarm employment change','non-farm employment change','nonfarm payrolls','non-farm payrolls']);
const currencies=new Set(['USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD','CNY']);
export function redNewsCategory(event:{title:string;currency:string;impact:string}):'inflation'|'nfp'|'rate'|null{
 if(event.impact!=='High'||!currencies.has(event.currency))return null;
 const title=event.title.toLowerCase().trim().replace(/\s+/g,' ').replace(/\s+(?:m\/m|y\/y|q\/q)$/,'');
 if(inflation.has(title))return 'inflation';
 if(rates.has(title))return 'rate';
 return event.currency==='USD'&&payrolls.has(title)?'nfp':null;
}
export const isRedNews=(event:{title:string;currency:string;impact:string})=>redNewsCategory(event)!==null;
