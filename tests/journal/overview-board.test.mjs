import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import ts from 'typescript';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {moduleUrl,rewriteModuleSpecifiers} from '../../scripts/server-module-loader.mjs';
const req=createRequire(import.meta.url),data=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
function ui(file){let code=ts.transpileModule(readFileSync(new URL('../../components/journal/'+file,import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 return data(rewriteModuleSpecifiers(code,s=>s.endsWith('.css')?data('export default {}'):s==='./useJournalText'?data('export default ()=>x=>x'):s==='./AuthorContent'?ui('AuthorContent.tsx'):s==='next/link'?data('import React from '+JSON.stringify(pathToFileURL(req.resolve('react')).href)+';export default function Link({prefetch,...props}){return React.createElement("a",props)}'):s.startsWith('@/lib/')?moduleUrl(new URL('../../'+s.slice(2)+'.ts',import.meta.url)):pathToFileURL(req.resolve(s)).href));}
const {default:Board}=await import(ui('JournalIdeaBoard.tsx'));
const {overviewSavedDate}=await import(moduleUrl(new URL('../../lib/journal/overview-presentation.ts',import.meta.url)));
const {journalRussian}=await import(moduleUrl(new URL('../../lib/journal/i18n.ts',import.meta.url)));
const row=(group,n,sourceLanguage='en')=>({id:'11111111-1111-4111-8111-11111111111'+n,instrumentId:'eur-usd',sourceLanguage,revision:2,title:'Title '+n,excerpt:'Thought '+n,translation:{sourceRevision:2,targetLanguage:sourceLanguage==='en'?'ru':'en',fields:{title:sourceLanguage==='en'?'Заголовок '+n:'Translated title '+n,thought:sourceLanguage==='en'?'Мысль '+n:'Translated thought '+n}},direction:'LONG',savedAt:'2026-11-08T15:29:00.123456Z',entryCount:2,updateCount:3,group,observationState:'finished',reviewed:true});
const items=[row('closed',1),row('open',2,'ru'),row('observing',3)];
const page={ideas:items,groupTotals:{open:1,observing:1,closed:1}};
const render=(p=page,locale='en')=>renderToStaticMarkup(React.createElement(Board,{data:p,month:'2026-11',returnTo:'/journal?month=2026-11&filter=eur-usd&q=needle&after=cursor',locale,t:x=>locale==='ru'?journalRussian[x]??x:x}));
test('cards are grouped once in Observing → Open → Closed and keep only author/card essentials',()=>{
 const html=render();assert(html.indexOf('data-journal-group="observing"')<html.indexOf('data-journal-group="open"'));assert(html.indexOf('data-journal-group="open"')<html.indexOf('data-journal-group="closed"'));
 assert.equal((html.match(/<article/g)||[]).length,3);assert(html.includes('Translated title 2'));assert(!html.includes('Translated thought 2'));assert(html.includes('8 Nov 2026'));assert(html.includes('Entries: 2'));assert(html.includes('Updates: 3'));assert(html.includes('LONG'));assert(html.includes('EUR/JPY')===false);
 for(const text of ['Original EN','Original RU','Observation ended','Review recorded','Completion not recorded','Last saved','Europe/Warsaw'])assert(!html.includes(text),text);
 assert(html.includes('overview=%2Fjournal%3Fmonth%3D2026-11'));assert(html.includes('idea='+items[0].id));
 const ru=render(page,'ru');assert(ru.includes('Заголовок 1'));assert(!ru.includes('Мысль 1'));assert(ru.includes('Наблюдение'));assert(ru.includes('8 нояб. 2026'));
});
test('section totals cover filters, including groups located on a different page and empty months',()=>{
 const html=render({ideas:[],groupTotals:{open:12,observing:0,closed:0}});assert(!html.includes('No ideas in this section'));assert(html.includes('12</span>'));assert.equal((html.match(/data-journal-group=/g)||[]).length,3);
});
test('save-date presentation has exact compact form and Warsaw DST without changing source',()=>{
 assert.equal(overviewSavedDate('2026-11-08T15:29:00.123456Z','en'),'8 Nov 2026');
 assert.equal(overviewSavedDate('2026-11-08T23:29:00Z','en'),'9 Nov 2026');assert.equal(overviewSavedDate('2026-07-08T15:29:00.123456Z','en'),'8 Jul 2026');
 assert.equal(overviewSavedDate('2026-10-25T00:29:00Z','en'),'25 Oct 2026');assert.equal(overviewSavedDate('2026-10-25T01:29:00Z','en'),'25 Oct 2026');
});

test('Closed P/L is absent for no-entry/missing and visible for known zero or signed R only',()=>{
 const closed=row('closed',1);let html=render({ideas:[{...closed,entryCount:0,resultR:0}],groupTotals:{open:0,observing:0,closed:1}});assert(!html.includes('P/L'));
 for(const resultR of [undefined,null])assert(!render({ideas:[{...closed,resultR}],groupTotals:{open:0,observing:0,closed:1}}).includes('P/L'));
 assert(render({ideas:[{...closed,resultR:0}],groupTotals:{open:0,observing:0,closed:1}}).includes('P/L 0R'));assert(render({ideas:[{...closed,resultR:3.2}],groupTotals:{open:0,observing:0,closed:1}}).includes('P/L +3.2R'));
});
