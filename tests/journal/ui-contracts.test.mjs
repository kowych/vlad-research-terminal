import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {translate}=await import(moduleUrl(new URL('../../lib/i18n.ts',import.meta.url)));
const {authorText}=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)));
const source=readFileSync(new URL('../../components/journal/MonthlyJournal.tsx',import.meta.url),'utf8');
const tree=ts.createSourceFile('MonthlyJournal.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
test('localised select labels cannot change saved canonical values',()=>{
 let count=0;function visit(n){if(ts.isJsxElement(n)&&n.openingElement.tagName.getText(tree)==='option'){
  count++;assert(n.openingElement.attributes.properties.some(p=>ts.isJsxAttribute(p)&&p.name.text==='value'),'Every translated option has an explicit value: '+n.getText(tree));
 }ts.forEachChild(n,visit);}visit(tree);assert(count>15);
});
test('journal service copy is translated while technical symbols and timestamps retain their values',()=>{
 for(const text of ['Instrument','Add instrument','Saved.','Invalid password.','New idea ＋','Idea noted at','Entry time','Follow-up time','English translation','Outdated','Show original','Retry image','Saved to the server, including all linked images.','The idea changed elsewhere. Your draft is retained. Load the latest saved revision and reconcile before saving.']){
  assert.notEqual(translate(text,'ru'),text,text);assert.equal(translate(text,'en'),text);
 }
 assert.equal(translate('October 2026','ru'),'Октябрь 2026');assert.equal(translate('Entry 12.','ru'),'Вход 12.');
 assert.equal(translate('40% closed at 1.09000 · target','ru'),'Закрыто 40% по 1.09000 · цель');assert.equal(translate('USD','ru'),'USD');
 assert.equal(translate('0.800R · manually recorded','ru'),'0.800R · записано вручную');assert.equal(translate('2026-10-24T13:00:00Z','ru'),'2026-10-24T13:00:00Z');
});
test('preferred reading cannot relabel an original or stale translation as an English translation',()=>{
 const original='Русский / Flag / 1.08000',record={sourceLanguage:'ru',revision:2,translation:{sourceRevision:1,targetLanguage:'en',fields:{thought:'Demonstration only'}}};
 assert.equal(authorText(record,original,'thought',true).status,'stale');assert.equal(authorText(record,original,'thought',true).text,null);
 assert.equal(authorText({...record,translation:undefined},original,'thought',true).status,'missing');
 assert.equal(authorText(record,original,'thought',false).text,original);assert.equal(record.sourceLanguage,'ru');assert.equal(record.translation.sourceRevision,1);
 const current={...record,translation:{...record.translation,sourceRevision:2}};assert.equal(authorText(current,original,'thought',true).text,'Demonstration only');
});
test('static service labels of the production journal have RU copy',()=>{
 const technical=new Set(['USD','LONG','SHORT','1.08800, 1.09600','1.09000, 1.10000','e.g. 40']);let count=0;
 function visit(n){if(ts.isCallExpression(n)&&n.expression.getText(tree)==='t'&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0])){const text=n.arguments[0].text.trim();if(/[A-Za-z]/.test(text)&&!technical.has(text)){assert.notEqual(translate(text,'ru'),text,text);count++;}}ts.forEachChild(n,visit);}visit(tree);assert(count>90);
});

test('owner credentials have a POST-only native fallback before hydration',()=>{
 const owner=readFileSync(new URL('../../components/OwnerAccess.tsx',import.meta.url),'utf8'),ast=ts.createSourceFile('OwnerAccess.tsx',owner,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let forms=0;
 function visit(n){if((ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n))&&n.tagName.getText(ast)==='form'){
 forms++;const method=n.attributes.properties.find(p=>ts.isJsxAttribute(p)&&p.name.text==='method');assert.equal(method?.initializer?.text,'post');
 }ts.forEachChild(n,visit);}visit(ast);assert.equal(forms,1);
});
