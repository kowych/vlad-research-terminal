import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {reconcileMonth,latestRequest,reconcileDraftImages,journalHistoryChange}=await import(moduleUrl(new URL('../../lib/journal/client.ts',import.meta.url)));
const {publicPositionContent}=await import(moduleUrl(new URL('../../lib/positions/public.ts',import.meta.url)));
const {ownerReturnTo}=await import(moduleUrl(new URL('../../lib/positions/return-to.ts',import.meta.url)));
test('authoritative month removes withdrawn ideas and their image references across cached months',()=>{
 const a={id:'a',months:['2026-10','2026-11'],images:[{url:'private-image'}]},b={id:'b',months:['2026-12']};
 const out=reconcileMonth([a,b],[],'2026-11');assert.deepEqual(out,[b]);assert(!JSON.stringify(out).includes('private-image'));
});
test('continuation refresh updates the single canonical idea, retaining unrelated months',()=>{
 const a={id:'a',months:['2026-10','2026-11'],title:'old'},next={...a,title:'latest'},b={id:'b',months:['2026-12']};
 assert.deepEqual(reconcileMonth([a,b],[next],'2026-11'),[next,b]);
});
test('late responses cannot publish after a newer context request, including errors',()=>{
 const guard=latestRequest(),old=guard.begin(),next=guard.begin();assert(!guard.current(old));assert(guard.current(next));guard.begin();assert(!guard.current(next));
});
test('legacy guest projection drops financial/session/unknown fields and retains explicit R and authored text',()=>{
 const source={title:'Author text',description:'Unedited USD text',risk:'PRIVATE',accountId:'PRIVATE',balance:'PRIVATE',sessionPlan:{lossLimitR:'PRIVATE'},reflection:{resultR:0.8,riskUsd:'PRIVATE',onPlan:false},legacyCanvas:{src:'/authored.svg',width:1,height:1,label:'Author label',account:'PRIVATE'}};
 const before=structuredClone(source),out=publicPositionContent(source);assert.deepEqual(source,before);assert.equal(out.description,source.description);assert.equal(out.reflection.resultR,0.8);for(const v of ['PRIVATE','risk','accountId','balance','sessionPlan'])assert(!JSON.stringify(out).includes(v));assert.equal(out.legacyCanvas.src,'/authored.svg');assert.equal(publicPositionContent({...source,reflection:undefined}).reflection,undefined);
});
test('owner returnTo retains local journal context and rejects external or unsupported redirects',()=>{
 const value='/journal?instrument=gbp-usd&month=2025-11';assert.equal(ownerReturnTo(value),value);assert.equal(ownerReturnTo('/positions/old-slug?x=1'),'/positions/old-slug?x=1');
 for(const bad of ['https://foreign.example','//foreign.example','/\\foreign.example','/owner?next=https://foreign.example','/%2f%2fforeign.example','javascript:alert(1)','/journal\n'])assert.equal(ownerReturnTo(bad),'/journal');
});

test('conflict reconciliation retains local uploads and unseen server images without undoing intentional local removals',()=>{
 const old={id:'old',url:'/old'},uploaded={id:'upload',url:'data:local'},addedElsewhere={id:'new',url:'/new'};
 assert.deepEqual(reconcileDraftImages([uploaded],['old'],[old,addedElsewhere]),[uploaded,addedElsewhere]);
 assert.deepEqual(reconcileDraftImages([old,uploaded],['old'],[old,addedElsewhere]),[old,uploaded,addedElsewhere]);
});

test('native anchor popstate does not reload a month or clear its reading position',()=>{
 const current={instrumentId:'eur-usd',month:'2026-11'};
 assert.deepEqual(journalHistoryChange(current,current,'#idea-canonical'),{reload:false,ideaId:'canonical'});
 assert.deepEqual(journalHistoryChange(current,current,''),{reload:false,ideaId:undefined});
 assert.deepEqual(journalHistoryChange(current,{...current,month:'2026-10'},'#idea-canonical'),{reload:true,ideaId:'canonical'});
 assert.equal(journalHistoryChange(current,{...current,instrumentId:'gbp-usd'},'').reload,true);
});
