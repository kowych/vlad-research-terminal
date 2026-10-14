// Explicit isolated preview only. No provider calls or working dashboard writes.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const origin=process.env.CONTEXT_TEST_ORIGIN;
if(origin!=='http://127.0.0.1:3120'||process.env.CONTEXT_TEST_ISOLATED!=='1')throw Error('Explicit isolated preview required');
async function read(path){const response=await fetch(origin+path);assert.equal(response.status,200);return response.json();}
const daily=await read('/api/fx-tracker');assert(daily.contextVersion.id);assert(daily.assessment.cards.length);
const selected=daily.assessment.cards.find(c=>c.instrumentId==='eur-usd');const same=await read(`/api/instruments/eur-usd?context=${daily.contextVersion.id}`);assert.deepEqual(same.card,selected);assert.equal(same.contextVersion.id,daily.contextVersion.id);assert.deepEqual(same.calendarReasons,daily.calendarReasons['eur-usd']);assert.deepEqual(same.newsReasons,daily.newsReasons['eur-usd']);assert.equal(same.macroVersions[0].id,daily.macroVersions[0].id);
assert.equal((await fetch(origin+'/api/instruments/not-a-pair')).status,404);assert.equal((await fetch(origin+'/api/instruments/eur-usd?context=not-a-context')).status,404);
const login=await fetch(origin+'/api/owner/login',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({password:'fixture owner password'})});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
const saved=await fetch(origin+'/api/positions',{method:'POST',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify({requestKey:randomUUID(),instrumentId:'eur-usd',contextId:daily.contextVersion.id,content:{title:'Shared context HTTP acceptance',description:'Pinned Daily note'},status:'waiting'})});assert.equal(saved.status,201);const {slug}=await saved.json();
const html=await (await fetch(origin+`/positions/${slug}`)).text();assert(html.includes(`context=${daily.contextVersion.id}`));assert(html.includes('Saved versus current'));assert(html.includes('Pinned Daily note'));for(const reason of same.calendarReasons.items){assert(html.includes(reason.title));assert(html.includes(encodeURIComponent(daily.contextVersion.asOf)));}
for(const reason of same.newsReasons.items){assert(html.includes(reason.title));assert(html.includes(`/macro/news/${same.newsReasons.versionId}`));}
const packet=await read(`/api/instruments/eur-usd/evidence?context=${daily.contextVersion.id}`);assert.deepEqual(packet.news,same.newsReasons);assert.equal(packet.macro[0].id,same.macroVersions[0].id);
const versionHtml=await (await fetch(origin+`/instruments/eur-usd?context=${daily.contextVersion.id}`)).text();assert(versionHtml.includes('Retained inputs and methodology'));assert(versionHtml.includes('D1 technical'));assert(versionHtml.includes('Calendar reasons'));
const macro=await fetch(origin+'/macro/us');assert.equal(macro.status,200);assert((await macro.text()).includes('/instruments/eur-usd'));
console.log('Shared-context HTTP acceptance passed: Daily/instrument identity, pinned Positions save, public retained evidence, invalid IDs, saved/live comparison and Macro navigation.');
console.log('Retained isolated dashboard:',slug,'context:',daily.contextVersion.id);
