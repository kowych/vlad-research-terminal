import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {modelPacketView,restoreModelPacket}=await import(moduleUrl(new URL('../../lib/research/fundamental-model-input.ts',import.meta.url)));
const {hash}=await import(moduleUrl(new URL('../../lib/research/currency-ranking.ts',import.meta.url)));
const fixture=()=>{
 const e={id:'observation',economies:['nz'],kind:'observation',value:'-3.2',unit:'percent, trailing-year flows',period:'2026-04-01',availableAt:'2026-10-16T07:00:00Z'};
 e.payload={sourceSlug:'stats-nz',observationId:e.id,value:e.value,unit:e.unit,period:e.period,availableAt:e.availableAt,externalId:'native-code',periodEnd:'2026-06-30',sourceMetadata:{nativeValue:'-3.2',nativeStatus:'R'},definition:{geography:'NZ'},officialRelease:{id:'original-check',snapshotIds:['original-snapshot'],proof:{identity:'native-code',latestPeriod:e.period,latestPeriodEnd:'2026-06-30',latestValue:e.value,publishedAt:'2026-09-15T22:45:00+00:00',sourceUrl:'https://www.stats.govt.nz'}}};
 return {version:'currency-evidence-v1',cutoff:'2026-10-16T07:01:00Z',rubricHash:'rubric',universe:['nz'],evidence:[e,{id:'news',kind:'news',economies:['nz'],availableAt:'2026-10-16T06:00:00Z',payload:{title:'Original publisher text',text:'Keep untrusted source content exactly as retained.',numbers:['0.00','1e2'],nested:{unknown:null}}}],readiness:{nz:[]},fingerprint:'frozen'};
};
test('compact evidence reconstructs the exact original packet without mutation or dropped news',()=>{
 const original=fixture(),before=structuredClone(original),view=modelPacketView(original);
 assert.equal(view.packetEncoding.version,'observation-root-aliases-v2');assert.equal(view.packetEncoding.sourcePacketHash,hash(original));
 assert.deepEqual(restoreModelPacket(view),original);assert.deepEqual(original,before);
 const v1=structuredClone(view);v1.packetEncoding.version='observation-root-aliases-v1';delete v1.packetEncoding.sharedNestedPayloadFields;assert.deepEqual(restoreModelPacket(v1),original);
 assert.deepEqual(view.packet.evidence[1],original.evidence[1]);assert.equal(view.packet.evidence[0].value,'-3.2');
 assert.equal(view.packet.evidence[0].payload.value,undefined);assert.equal(view.packet.evidence[0].payload.officialRelease.proof.latestValue,undefined);
});
test('unequal metadata is never treated as an alias or silently normalized',()=>{
 const packet=fixture();packet.evidence[0].payload.value='-3.20';packet.evidence[0].payload.officialRelease.proof.latestValue='-3.200';
 const view=modelPacketView(packet);assert.deepEqual(view.packet,packet);assert.equal(view.packetEncoding,undefined);assert.deepEqual(restoreModelPacket(view),packet);
});
test('changed encoded facts, indexes or alias rules fail the original-hash check',()=>{
 const view=modelPacketView(fixture());
 for(const change of [v=>v.packet.evidence[0].value='4',v=>v.packet.evidence[1].payload.title='Changed',v=>v.packetEncoding.observationIndexes=[1],v=>v.packetEncoding.releaseProofIndexes=[99],v=>v.packetEncoding.observationPayloadAliases.value='unit']){
  const bad=structuredClone(view);change(bad);assert.throws(()=>restoreModelPacket(bad));
 }
});
test('packet compaction retains every original observation and its numeric string at larger input sizes',()=>{
 const packet=fixture();packet.evidence=Array.from({length:100},(_,i)=>{
  const e=structuredClone(fixture().evidence[0]);e.id='observation-'+i;e.payload.observationId=e.id;return e;
 });
 const view=modelPacketView(packet);assert.ok(Buffer.byteLength(JSON.stringify(view))<Buffer.byteLength(JSON.stringify(packet)));
 assert.equal(view.packet.evidence.length,100);assert.equal(hash(restoreModelPacket(view)),hash(packet));
});

test('source and edition defaults retain unequal metadata and reject collisions or unbound indexes',()=>{
 const packet=fixture();packet.evidence=Array.from({length:12},(_,i)=>{
  const e=structuredClone(fixture().evidence[0]);e.id='o'+i;e.payload.observationId=e.id;
  e.payload.sourceMetadata={cell:'A'+i,publicationPrecision:'minute',publisherTimezone:'Pacific/Auckland',publicationBasis:'Current edition, with original historical release times unknown',fileUrl:'https://www.stats.govt.nz/'+(i<6?'edition-a':'edition-b')+'.xlsx'};
  Object.assign(e.payload.officialRelease.proof,{sourceUrl:'https://www.stats.govt.nz/'+(i<6?'edition-a':'edition-b'),publisherTimezone:'Pacific/Auckland',publicationPrecision:'minute',method:'statsnz-latest-release-v1'});
  return e;
 });
 const original=structuredClone(packet),view=modelPacketView(packet);
 assert.ok(view.packetEncoding.sharedNestedPayloadFields.length>0);assert.deepEqual(restoreModelPacket(view),original);assert.deepEqual(packet,original);
 assert.ok(Buffer.byteLength(JSON.stringify(view))<Buffer.byteLength(JSON.stringify(packet)));
 for(const mutation of [v=>v.packetEncoding.sharedNestedPayloadFields[0].indexes.push(999),v=>v.packetEncoding.sharedNestedPayloadFields[0].fields.publisherTimezone='Changed']){
  const bad=structuredClone(view);mutation(bad);assert.throws(()=>restoreModelPacket(bad));
 }
});

test('typed external calculations and original inputs survive lossless model transport',()=>{
 const packet=fixture();packet.externalPositions=[{version:'external-position-v1',economy:'nz',status:'calculated',issues:[],inputs:[{observationId:'observation',value:'-3.2',multiplier:'1'}],result:{currentAccountGdpPercent:'-3.2'}}];
 const view=modelPacketView(packet);assert.deepEqual(restoreModelPacket(view),packet);
 view.packet.externalPositions[0].result.currentAccountGdpPercent='3.2';assert.throws(()=>restoreModelPacket(view),/lost or changed/);
});
