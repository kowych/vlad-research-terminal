import {journalTranslation} from './journal/i18n';
import {russian} from './i18n-ru';
export type Language='en'|'ru';
export const LANGUAGE_COOKIE='muklanovich-language';
export const language=(value:unknown):Language=>value==='ru'?'ru':'en';
const uppercase=new Map(Object.entries(russian).map(([key,value])=>[key.toUpperCase(),value.toUpperCase()]));
export function frequencyLabel(value:string|undefined,locale:Language){
 if(!value)return undefined;
 const labels:Record<string,string>={daily:'ЕЖЕДНЕВНО',weekly:'ЕЖЕНЕДЕЛЬНО',monthly:'ЕЖЕМЕСЯЧНО',quarterly:'ЕЖЕКВАРТАЛЬНО',annual:'ЕЖЕГОДНО',event:'ПРИ ИЗМЕНЕНИИ'};
 return locale==='ru'?labels[value]??value:value.toUpperCase();
}
export function translate(value:string,locale:Language):string{
 if(locale==='en')return value;
 const journal=journalTranslation(value);if(journal!==undefined)return journal;
 const key=value.trim(),exact=russian[key];
 if(exact!==undefined)return value.replace(key,exact);
 if(key.includes(' · '))return key.split(' · ').map(part=>translate(part,locale)).join(' · ');
 if(uppercase.has(key))return uppercase.get(key)!;
 const quarter=key.match(/^Q([1-4]) (\d{4})$/);if(quarter)return `${quarter[1]} КВ. ${quarter[2]}`;
 const chart=key.match(/^(.+) chart range$/);if(chart)return `${translate(chart[1],locale)} · период графика`;
 const history=key.match(/^Historical trend from (\d{4}) to (\d{4})$/);if(history)return `Историческая динамика: ${history[1]}–${history[2]}`;
 if(key.startsWith('Country series:'))return key.replace('Country series:','Данные стран:').replace(/(\d+) checked/g,'проверено $1').replace(/(\d+) failed/g,'ошибки $1').replace(/(\d+) skipped/g,'пропущено $1').replace('assessment unavailable','оценка недоступна');
 if(key.startsWith('Market data · '))return key.replace('Market data','Рыночные данные').replace(/fresh|stale|missing|mixed/g,word=>russian[word]??word);
 if(/^(?:Momentum |DXY |USD breadth|Risk breadth|Legacy risk heuristic)/.test(key)){
  const terms:Record<string,string>={'USD breadth excluding this pair':'Сила USD без этой пары','USD breadth':'Сила USD','Risk breadth unavailable':'Данные риск-активов недоступны','Risk breadth':'Динамика риск-активов','Momentum':'Импульс','above':'выше','below':'ниже','by':'на','MA20 unavailable':'MA20 недоступна','persistent trend':'устойчивый тренд','noisy market':'шумный рынок','mixed structure':'смешанная структура','headwind for metals':'давление на металлы','supportive for metals':'поддержка металлов','neutral backdrop':'нейтральный фон','supports upside in the pair':'поддерживает рост пары','pressures the pair':'давит на пару','neutral for the pair':'нейтрально для пары','unavailable':'недоступно','rank':'место','20D correlation':'корреляция за 20Д','Legacy risk heuristic':'Прежняя эвристика риска','legacy risk heuristic':'прежняя эвристика риска','regime':'режим'};
  let result=value;for(const [original,translated] of Object.entries(terms))result=result.replaceAll(original,translated);return result;
 }
 const count=key.match(/^(\d+) (EVENTS?|TOPICS?|SOURCES|reports?|publishers?|markets|drafts?)$/i);
 if(count){const labels:Record<string,[string,string,string]>={draft:['черновик','черновика','черновиков'],event:['событие','события','событий'],topic:['тема','темы','тем'],source:['источник','источника','источников'],report:['сообщение','сообщения','сообщений'],publisher:['источник','источника','источников'],market:['инструмент','инструмента','инструментов']};const forms=labels[count[2].toLowerCase().replace(/s$/,'')];const form=new Intl.PluralRules('ru').select(Number(count[1]));return `${count[1]} ${forms[form==='one'?0:form==='few'?1:2]}`;}
 const date=key.match(/^(MON|TUE|WED|THU|FRI|SAT|SUN) (\d{2}) (JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)$/);
 if(date)return `${russian[date[1]]??date[1]} ${date[2]} ${russian[date[3]]??date[3]}`;
 // Localise displayed date words only; canonical timestamps remain unchanged.
 if(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|MON|TUE|WED|THU|FRI|SAT|SUN|Warsaw)\b/i.test(value)&&/\d/.test(value))
  return value.replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|MON|TUE|WED|THU|FRI|SAT|SUN|Warsaw)\b/gi,word=>russian[word]??russian[word.toUpperCase()]??word);
 return value;
}
