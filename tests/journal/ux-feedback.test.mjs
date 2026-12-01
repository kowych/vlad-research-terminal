import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {journalFormIssue:issue}=await import(moduleUrl(new URL('../../lib/journal/form-feedback.ts',import.meta.url)));
const {navigationSection}=await import(moduleUrl(new URL('../../lib/navigation-section.ts',import.meta.url)));
const {calendarUnitLabel}=await import(moduleUrl(new URL('../../lib/calendar/presentation.ts',import.meta.url)));
const idea={at:'2026-11-05T19:57:00Z',entries:[{id:'entry',at:'2026-11-06T08:12:00Z'}],followUps:[]};
test('F02 known chronology errors point to the time field and use the actual record in both languages',()=>{
 for(const language of ['ru','en']){const a=issue('A follow-up cannot predate its idea.',idea,'entry',language),b=issue('A follow-up cannot predate its entry.',idea,'entry',language);assert.equal(a.field,'at');assert.match(a.message,/20:57/);assert.match(b.message,/09:12/);assert.notEqual(a.message,b.message);const other=issue('A follow-up cannot predate its idea.',{...idea,at:'2028-02-29T10:43:00Z'},null,language);assert.match(other.message,/2028/);assert.match(other.message,/11:43/);assert(!other.message.includes('2026'));}
});
test('F02 idea upper bound comes from the earliest real entry/update; unknown messages are not guessed',()=>{
 const a=issue('The idea time cannot move after its first entry or follow-up.',idea,null,'en');assert.equal(a.field,'at');assert.match(a.message,/09:12/);assert.match(a.message,/earlier/);assert.deepEqual(issue('Unknown server failure',idea,null,'en'),{field:undefined,message:'Unknown server failure'});assert.equal(issue('Closing percentage exceeds the remaining original size.',idea,null,'ru').field,'percent');
});
test('F05 navigation identifies existing section routes without matching unrelated prefixes',()=>{
 for(const path of ['/journal','/journal/archive','/positions/id'])assert.equal(navigationSection(path),'/journal');for(const path of ['/macro','/macro/news/a','/calendar','/calendar/a'])assert.equal(navigationSection(path),'/macro');assert.equal(navigationSection('/daily'),'/daily');assert.equal(navigationSection('/'),null);assert.equal(navigationSection('/journalist'),null);
});
test('F06 calendar units are presentation labels without changing unknown source values',()=>{assert.equal(calendarUnitLabel('percent'),'%');assert.equal(calendarUnitLabel('index'),'index points');assert.equal(calendarUnitLabel('source-unit'),'source-unit');});
