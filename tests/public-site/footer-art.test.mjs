import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {ART,footerArt}=await import(moduleUrl(new URL('../../lib/footer-art.ts',import.meta.url)));
const numbers=d=>d.match(/-?\d+(\.\d+)?/g).map(Number);

test('footer engraving is deterministic',()=>assert.deepEqual(footerArt(),footerArt()));

test('every accepted current ends at the decision, rejected ones end at a cross inside the frame',()=>{
 const art=footerArt(),accepted=art.flows.filter(f=>!f.rejected),rejected=art.flows.filter(f=>f.rejected);
 assert(accepted.length>=120&&rejected.length>=10&&rejected.length<=40,`${accepted.length}/${rejected.length}`);
 for(const f of accepted)assert.deepEqual(numbers(f.d).slice(-2),[ART.mergeX+18,ART.decision[1]]);
 assert.equal(numbers(art.crosses).length,rejected.length*8);
 for(const f of art.flows){const v=numbers(f.d);for(let i=0;i<v.length;i+=2){assert(v[i]>=0&&v[i]<=ART.width,f.d.slice(0,40));assert(v[i+1]>=20&&v[i+1]<=584,f.d.slice(0,40));}}
});

test('labels name the sources and the outcome',()=>{
 const labels=footerArt().labels;
 assert.deepEqual(labels.filter(l=>l.kind!=='source').map(l=>[l.kind,l.text]),[['decision','DECISION'],['review','REVIEWED']]);
 assert.equal(new Set(labels.map(l=>l.text)).size,labels.length);
});
