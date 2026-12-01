import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import ts from 'typescript';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {moduleUrl,rewriteModuleSpecifiers} from '../../scripts/server-module-loader.mjs';
const req=createRequire(import.meta.url),data=c=>'data:text/javascript;base64,'+Buffer.from(c).toString('base64');
const localeModule=data(`import {translate} from ${JSON.stringify(moduleUrl(new URL('../../lib/i18n.ts',import.meta.url)))};export default ()=>value=>translate(value,globalThis.assessmentLocale??'en');`);
let code=ts.transpileModule(readFileSync(new URL('../../components/journal/AuthorContent.tsx',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
code=rewriteModuleSpecifiers(code,s=>s.endsWith('.css')?data('export default {}'):s==='./useJournalText'?localeModule:s==='@/lib/journal/model'?moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)):pathToFileURL(req.resolve(s)).href);
const {IdeaAssessment}=await import(data(code));const render=(record,locale)=>{globalThis.assessmentLocale=locale;return renderToStaticMarkup(React.createElement(IdeaAssessment,{record,english:locale==='en'}));};
test('actual assessment component renders both page languages/current translations and omits legacy/empty sections',()=>{
 assert.equal(render({sourceLanguage:'ru'},'en'),'');assert.equal(render({marketIntent:'  ',marketProgress:''},'ru'),'');
 const ru={sourceLanguage:'ru',revision:2,marketIntent:'Вверх',marketProgress:'Нет',translation:{sourceRevision:2,targetLanguage:'en',fields:{marketIntent:'Up',marketProgress:'No'}}};
 let html=render(ru,'en');assert(html.includes('Which way is the market trying to go?'));assert(html.includes('Is it doing a good job in its attempt to go that way?'));assert(html.includes('>Up<'));assert(html.includes('>No<'));
 html=render(ru,'ru');assert(html.includes('В какую сторону пытается двигаться рынок?'));assert(html.includes('Удаётся ли ему двигаться в этом направлении?'));assert(html.includes('>Вверх<'));
 const en={sourceLanguage:'en',revision:1,marketIntent:'Down',marketProgress:'Yes',translation:{sourceRevision:1,targetLanguage:'ru',fields:{marketIntent:'Вниз',marketProgress:'Да'}}};assert(render(en,'ru').includes('>Вниз<'));assert(render(en,'en').includes('>Down<'));
 assert(!render({...ru,revision:3,translation:{...ru.translation,fields:{marketIntent:'STALE_TRANSLATION'}}},'en').includes('STALE_TRANSLATION'));
 html=render({sourceLanguage:'en',marketIntent:'Up'},'en');assert.equal((html.match(/<section/g)??[]).length,1);assert(!html.includes('Is it doing a good job'));
});
