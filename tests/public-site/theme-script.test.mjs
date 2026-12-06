import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {THEME_KEY,themeScript}=await import(moduleUrl(new URL('../../lib/theme.ts',import.meta.url)));
// Runs the inline <head> script against a fake document: saved choice wins, otherwise the system preference.
function run({saved,systemLight=false,storageThrows=false}){
 const root={dataset:{},style:{}};
 const localStorage={getItem:key=>{if(storageThrows)throw Error('blocked');assert.equal(key,THEME_KEY);return saved??null;}};
 const matchMedia=query=>({matches:query==='(prefers-color-scheme: light)'&&systemLight});
 new Function('document','localStorage','window','matchMedia',themeScript)({documentElement:root},localStorage,{matchMedia},matchMedia);
 return [root.dataset.theme,root.style.colorScheme];
}
test('the saved theme is applied before paint',()=>{
 assert.deepEqual(run({saved:'light'}),['light','light']);
 assert.deepEqual(run({saved:'dark',systemLight:true}),['dark','dark']);
});
test('without a valid saved theme the system preference decides, dark by default',()=>{
 assert.deepEqual(run({systemLight:true}),['light','light']);
 assert.deepEqual(run({saved:'sepia'}),['dark','dark']);
 assert.deepEqual(run({storageThrows:true,systemLight:true}),['light','light']);
});
