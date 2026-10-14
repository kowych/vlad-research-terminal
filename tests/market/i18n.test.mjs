import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {loadModule} from '../fx-tracker/module-loader.mjs';
const {language,translate,frequencyLabel}=await loadModule('../../lib/i18n.ts');
test('locale validates the cookie and keeps English/original content exact',()=>{
 assert.equal(language('ru'),'ru');for(const v of ['RU','xx',null,undefined])assert.equal(language(v),'en');
 for(const text of ['Refresh news','EUR/USD','CPI rises 3.1% in France','2026-10-13T14:30:00Z'])assert.equal(translate(text,'en'),text);
 assert.equal(translate('CPI rises 3.1% in France','ru'),'CPI rises 3.1% in France');
});
test('Russian labels, country fields, counts and cadence preserve their meaning',()=>{
 assert.equal(translate('Refresh news','ru'),'Обновить новости');assert.equal(translate('United States','ru'),'США');
 assert.equal(translate('UNITED STATES','ru'),'США');assert.equal(translate('Consumer · Technology','ru'),'Потребление · Технологии');
 assert.equal(translate('1 EVENT','ru'),'1 событие');assert.equal(translate('2 EVENTS','ru'),'2 события');assert.equal(translate('11 EVENTS','ru'),'11 событий');
 assert.equal(frequencyLabel('daily','ru'),'ЕЖЕДНЕВНО');assert.equal(translate('DAILY','ru'),'ОБЗОР');assert.equal(frequencyLabel('monthly','en'),'MONTHLY');
 assert.equal(translate('Q2 2026','ru'),'2 КВ. 2026');assert.equal(translate('MON 05 OCT','ru'),'ПН 05 ОКТ');
});
test('display translation leaves canonical direction, URLs and form values in handlers',()=>{
 const form=readFileSync(new URL('../../components/PositionEditor.tsx',import.meta.url),'utf8');
 assert.match(form,/value=\{state\}/);assert.match(form,/status:state/);assert.match(form,/value=\{content\.direction\}/);
 assert.match(form,/entryPrice:e\.target\.value/);
 const toggle=readFileSync(new URL('../../components/LanguageProvider.tsx',import.meta.url),'utf8');
 assert.match(toggle,/document\.cookie=/);assert.doesNotMatch(toggle,/location\.reload|router\.refresh/);
});
