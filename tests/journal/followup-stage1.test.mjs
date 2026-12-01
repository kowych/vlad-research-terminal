import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import ts from 'typescript';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {moduleUrl,rewriteModuleSpecifiers} from '../../scripts/server-module-loader.mjs';
const req=createRequire(import.meta.url),data=c=>'data:text/javascript;base64,'+Buffer.from(c).toString('base64');
const localeModule=data(`import {translate} from ${JSON.stringify(moduleUrl(new URL('../../lib/i18n.ts',import.meta.url)))};export default ()=>value=>translate(value,globalThis.assessmentLocale??'en');`);
let code=ts.transpileModule(readFileSync(new URL('../../components/journal/AuthorContent.tsx',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
code=rewriteModuleSpecifiers(code,s=>s.endsWith('.css')?data('export default {}'):s==='./useJournalText'?localeModule:s==='@/lib/journal/model'?moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)):pathToFileURL(req.resolve(s)).href);
const {AuthorRecordNotice}=await import(data(code));const render=(record,fields,english)=>renderToStaticMarkup(React.createElement(AuthorRecordNotice,{record,fields,english}));
test('one record-level notice covers missing/stale/partial/wrong target in either direction',()=>{
 const fields={title:'Original',thought:'Original thought',marketIntent:'Up'},record={sourceLanguage:'en',revision:2};
 for(const r of [record,{...record,translation:{sourceRevision:1,targetLanguage:'ru',fields:{title:'Старый'}}},{...record,translation:{sourceRevision:2,targetLanguage:'en',fields:{title:'Wrong'}}},{...record,translation:{sourceRevision:2,targetLanguage:'ru',fields:{title:'Заголовок'}}}]){const html=render(r,fields,false);assert.equal((html.match(/data-author-notice/g)||[]).length,1);assert(/недоступен|устарел/.test(html));}
 assert.equal(render(record,fields,true),'');assert.equal(render({...record,translation:{sourceRevision:2,targetLanguage:'ru',fields:{title:'Заголовок',thought:'Мысль',marketIntent:'Вверх'}}},fields,false),'');
 assert(render({sourceLanguage:'ru',revision:1},{note:'Заметка'},true).includes('English translation unavailable'));
});
const {ideaHeading}=await import(moduleUrl(new URL('../../lib/journal/idea-focus.ts',import.meta.url)));
test('heading priority is separate from DOM order; absent usable target is null',()=>{
 const author={focus(){},name:'author'},pair={name:'pair'},queries=[];
 assert.equal(ideaHeading({querySelector(q){queries.push(q);return q==='[data-idea-heading]'?author:pair;}}),author);assert.deepEqual(queries,['[data-idea-heading]']);assert.equal(ideaHeading(null),null);assert.equal(ideaHeading({querySelector:()=>null}),null);
});
const t=await import(moduleUrl(new URL('../../lib/translation/text.ts',import.meta.url)));
test('task pair/revision/field identity is explicit and stable after JSONB ordering',()=>{
 const a={kind:'journal',id:'x',recordId:'root',sourceLanguage:'en',targetLanguage:'ru',revision:1,fields:{title:'Title',thought:'Thought'}};
 assert.equal(t.taskKey(a),t.taskKey({...a,fields:{thought:'Thought',title:'Title'}}));assert.notEqual(t.taskKey(a),t.taskKey({...a,sourceLanguage:'ru',targetLanguage:'en'}));assert.notEqual(t.taskKey(a),t.taskKey({...a,revision:2}));assert(t.translationPrompt(a).includes('professional Russian'));
});
