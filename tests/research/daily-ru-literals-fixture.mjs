import {readFile} from 'node:fs/promises';import {pathToFileURL} from 'node:url';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
export const dir='backups/daily-ai-ru-literals-20261115',load=f=>import(moduleUrl(pathToFileURL(process.cwd()+'/'+f)));
export const expected=JSON.parse(await readFile(dir+'/original-target.json')),review=JSON.parse(await readFile('backups/daily-ai-editorial-live-review-20261115/offline-review.json')).translations,state=expected.cache.payload.state,text=await load('lib/research/daily-ai-text-check.ts'),language=await load('lib/research/daily-ai-language.ts');
export const reasons={
 'eur-usd:reasons.0':'Реальная потеря смысла: role-flipped resistance переведено как зона S/R без указания сопротивления. Не раскрывать.',
 'gbp-usd:reconsider.0':'Ложный отказ: форма поддержек и будущая условная структура H4 после D1; порядок слов не меняет связи.',
 'usd-jpy:contradictions.0':'Ложный отказ: +2.9834 pp = +2,9834 п.п.; дата и ориентация USD-minus-JPY сохранены.',
 'usd-jpy:risks.0':'Ложный отказ: 0.5–0.75 = 0,5–0,75, оба конца диапазона и OIS сохранены.',
 'nzd-usd:risks.0':'Ложный отказ: исходное NZD inflation expectations однозначно соответствует инфляционным ожиданиям Новой Зеландии; USD отдельно сохранён.',
 'eur-jpy:reconsider.0':'Ложный отказ: поддержек — обычная форма support; сопротивление и условность сохранены.',
 'aud-jpy:reconsider.0':'Ложный отказ: условие пересмотра, а не утверждение текущей D1/H4 структуры; восходящая структура от D1 сохранена.',
};
export const fieldReview=review.map(f=>({...f,classification:f.id==='eur-usd'?'real-meaning-loss':'false-rejection',reason:reasons[f.id+':'+f.path]??'Ложный отказ: коэффициент down-/up-0.5 — словесное обозначение направления, не отрицательное число; десятичная запятая и порядок H4/D1 не меняют смысл.',rechecked:text.dailyTextChecks(f.en,f.ru)}));
