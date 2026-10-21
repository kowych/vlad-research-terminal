import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {sourceTiming}=await import(moduleUrl(new URL('../../lib/research/source-provenance.ts',import.meta.url)));
const {buildSourceAudit}=await import(moduleUrl(new URL('../../lib/research/source-audit.server.ts',import.meta.url)));
const known='2026-10-16T08:00:00Z',published='2026-10-15T00:30:00Z';
test('source latency uses retained publication precision and keeps first acquisition separate',()=>{
 const input={availableAt:known,publishedAt:published,sourceMetadata:{publicationPrecision:'minute'},lineage:{firstObservation:{id:'original',knownAt:'2026-10-15T00:31:00Z',publishedAt:published,publicationPrecision:'minute'}}};
 assert.equal(sourceTiming(input).selectedVersionDelaySeconds,113400);
 assert.equal(sourceTiming(input).firstObservationDelaySeconds,60);
 for(const publicationPrecision of ['date',null,'unknown'])assert.equal(sourceTiming({...input,sourceMetadata:{publicationPrecision}}).selectedVersionDelaySeconds,null);
 for(const publishedAt of [null,'bad','2026-10-17T00:00:00Z'])assert.equal(sourceTiming({...input,publishedAt}).selectedVersionDelaySeconds,null);
});
test('an available labour release belongs to the assessment packet but not the current rate-only score',()=>{
 const fact={seriesId:'au-labour',sourceSlug:'abs',externalId:'A84423050A',observationId:'labour',period:'2026-09-01',periodEnd:'2026-09-30',value:'4.7',unit:'percent, SA',availableAt:known,publishedAt:published,sourceMetadata:{publicationPrecision:'minute'},snapshotIds:['workbook']};
 const packet={cutoff:known,fingerprint:'original-packet',evidence:[{id:'labour',kind:'observation',economies:['au'],value:fact.value,period:fact.period,payload:fact}],readiness:{au:[{code:'source-contract-gap',detail:'guidance'},{code:'history-context-gap',detail:'short',seriesId:'au-labour'}]},history:{basis:'latest-known-vintage',series:[{economy:'au',seriesId:'au-labour',observationIds:['labour']}]}};
 const board={status:'reviewed',publicationId:'original-review',issues:[],method:{scope:'monetary-policy-only'},rows:[{economy:'au',source:'bis-policy-rates',sourceUrl:'https://www.bis.org',evidence:[{id:'policy',value:4.6}]}]};
 const audit=buildSourceAudit(packet,board),au=audit.economies.find(e=>e.economy==='au');
 assert.equal(audit.economies.length,7);assert.equal(audit.packetFingerprint,'original-packet');
 const calculated=buildSourceAudit(packet,{...board,status:'calculated',publicationId:null,review:{status:'inputs-changed',publicationId:'original-review',publishedAt:known}});assert.equal(calculated.score.status,'calculated');assert.equal(calculated.score.publicationId,null);assert.equal(calculated.score.review.status,'inputs-changed');assert.deepEqual(calculated.economies.find(e=>e.economy==='au').currentScoreInputs.map(e=>e.id),['policy']);
 const labour=au.requiredSeries.find(s=>s.external==='A84423050A');
 assert.equal(labour.includedInAssessmentPacket,true);assert.equal(labour.usedInCurrentScore,false);assert.equal(labour.history.periods,1);assert.equal(labour.history.issues.length,1);
 assert.deepEqual(au.currentScoreInputs.map(p=>p.id),['policy']);assert.equal(au.assessmentInputStatus,'blocked');
 assert.equal(au.requiredSeries.find(s=>s.external==='A130393721F').observationId,null);
 const exact=structuredClone(board);exact.rows[0].evidence=[{id:'labour'}];assert.equal(buildSourceAudit(packet,exact).economies.find(e=>e.economy==='au').requiredSeries.find(s=>s.external==='A84423050A').usedInCurrentScore,true);
 const empty=buildSourceAudit(packet,{...board,status:'pending',publicationId:null,rows:[]});assert.equal(empty.economies.find(e=>e.economy==='au').currentScoreInputs.length,0);
});

test('a registered series without an observation still exposes its collection failure and source ID',()=>{
 const packet={cutoff:known,fingerprint:'missing',evidence:[],readiness:{nz:[{code:'source-failed',seriesId:'registered',detail:'CPI'}]},history:{series:[]}};
 const board={status:'pending',publicationId:null,issues:['unavailable'],method:{scope:'monetary-policy-only'},rows:[]};
 const profiles=[{slug:'nz',facts:[{seriesId:'registered',sourceSlug:'stats-nz',externalId:'CPIQ.SE9AAC',observationId:null,value:null,sourceUrl:'https://www.stats.govt.nz',collectionStatus:'failed',errorCode:'http-503'}]}];
 const cpi=buildSourceAudit(packet,board,profiles).economies.find(e=>e.economy==='nz').requiredSeries.find(s=>s.external==='CPIQ.SE9AAC');
 assert.equal(cpi.seriesId,'registered');assert.equal(cpi.observationId,null);assert.equal(cpi.errorCode,'http-503');assert.equal(cpi.issues[0].code,'source-failed');assert.equal(cpi.includedInAssessmentPacket,false);
});
