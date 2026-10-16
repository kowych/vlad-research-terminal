import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {hash,rubric,rubricHash,checkCandidate,reviewGate,rankRatings}=await import(moduleUrl(new URL('../../lib/research/currency-ranking.ts',import.meta.url)));
const {releaseState}=await import(moduleUrl(new URL('../../lib/research/release-readiness.ts',import.meta.url)));
function fixture(){
 const packet={version:'currency-evidence-v1',cutoff:'2026-10-15T12:00:00Z',rubricHash,universe:['us','euro-area'],evidence:[{id:'observation-a',economies:['us','euro-area'],kind:'observation',value:'2.500',unit:'percent',period:'2026-09-01',availableAt:'2026-10-14T12:00:00Z',payload:{source:'synthetic test only'}}],readiness:{us:[],'euro-area':[]},fingerprint:'fixture'};
 const candidate={version:'currency-candidate-v1',economy:'us',cutoff:packet.cutoff,evidenceHash:hash(packet),rubricHash,invocation:{promptVersion:'currency-support-analyst-v1',model:'fixture-analyst',contextId:'a',invocationId:'a-call'},claims:rubric.factors.map((f,i)=>({id:f.id+'-claim',factor:f.id,support:[2,1,0,-1][i],mechanism:'Synthetic test mechanism, not a real economic conclusion.',assumptions:[],invalidation:'New contrary evidence.',evidenceIds:['observation-a'],contraryEvidenceIds:[],quotes:[{id:'observation-a',value:'2.500',unit:'percent',period:'2026-09-01'}]}))};
 const review={version:'currency-review-v1',evidenceHash:hash(packet),candidateHash:hash(candidate),rubricHash,invocation:{promptVersion:'currency-support-verifier-v1',model:'fixture-verifier',contextId:'v',invocationId:'v-call'},decision:'accept',rubricAccepted:true,claimReviews:candidate.claims.map(c=>({claimId:c.id,disposition:'supported',evidenceIds:c.evidenceIds,reason:'Synthetic test adjudication.',requiredLabel:null})),omittedContradictions:[],missingEvidence:[]};
 return {packet,candidate,review};
}
const rebind=(f)=>{f.candidate.evidenceHash=hash(f.packet);f.review.evidenceHash=hash(f.packet);f.review.candidateHash=hash(f.candidate);return f;};
test('fixed weights reproduce hand-worked 7.1/10; factor bounds stay0–10',()=>{
 const f=fixture(),g=reviewGate(f.packet,f.candidate,f.review);assert.equal(g.ok,true);assert.equal(g.rating.score,7.1);assert.equal(g.rating.factors.reduce((s,f)=>s+f.weight,0),100);
 for(const support of [-2,-1,0,1,2]){f.candidate.claims.forEach(c=>c.support=support);rebind(f);assert.equal(reviewGate(f.packet,f.candidate,f.review).rating.score,(support+2)*2.5);}
});
test('unknown/missing is never neutral; no hidden weight redistribution',()=>{
 for(const modify of [f=>f.candidate.claims.pop(),f=>f.candidate.claims[0].support=null,f=>f.packet.readiness.us.push({code:'source-gap',detail:'missing'}),f=>delete f.packet.readiness.us]){
  const f=fixture();modify(f);rebind(f);const g=reviewGate(f.packet,f.candidate,f.review);assert.equal(g.ok,false);assert.equal(g.rating,null);
 }
});
test('numeric/unit/period/identity errors and nonfinite scores reject independently of model acceptance',()=>{
 for(const modify of [f=>f.candidate.claims[0].quotes[0].value='2.5',f=>f.candidate.claims[0].quotes[0].unit='index',f=>f.candidate.claims[0].quotes[0].period='2026-08-01',f=>f.candidate.claims[0].evidenceIds=['unknown'],f=>f.candidate.claims[0].support=NaN,f=>f.candidate.claims[0].mechanism='Invented inflation 9 percent',f=>f.packet.evidence[0].availableAt='2026-10-16T00:00:00Z',f=>f.packet.evidence[0].economies=['fr']]){
  const f=fixture();modify(f);rebind(f);assert.equal(reviewGate(f.packet,f.candidate,f.review).ok,false);
 }
});
test('separate prompt/context/call, exact hashes and complete per-claim coverage are mandatory',()=>{
 for(const modify of [f=>f.review.invocation.contextId='a',f=>f.review.invocation.invocationId='a-call',f=>f.review.invocation.promptVersion='currency-support-analyst-v1',f=>f.review.claimReviews.pop(),f=>f.review.claimReviews[0]=f.review.claimReviews[1],f=>f.review.candidateHash='old',f=>f.review.evidenceHash='old',f=>f.review.rubricAccepted=false,f=>f.review.decision='request_changes',f=>f.review.missingEvidence=['expectations'],f=>f.review.omittedContradictions=['contrary']]){
  const f=fixture();modify(f);assert.equal(reviewGate(f.packet,f.candidate,f.review).ok,false);
 }
});
test('conditional conclusions need explicit assumptions and retained labels',()=>{
 const f=fixture();f.review.claimReviews[0].disposition='conditional';assert.equal(reviewGate(f.packet,f.candidate,f.review).ok,false);
 f.candidate.claims[0].assumptions=['Conditional policy response.'];f.review.claimReviews[0].requiredLabel='Depends on the policy response.';rebind(f);
 const g=reviewGate(f.packet,f.candidate,f.review);assert.equal(g.ok,true);assert.equal(g.rating.conditional,true);assert.deepEqual(g.rating.labels,['Depends on the policy response.']);
});
test('malformed payloads abstain instead of throwing or accepting partial review',()=>{
 const f=fixture();for(const input of [null,{},[],{...f.candidate,claims:[null]}, {...f.candidate,claims:[f.candidate.claims[0],f.candidate.claims[0]]}])assert.ok(checkCandidate(f.packet,input).length);
 for(const review of [null,{},[],{...f.review,claimReviews:[null]}])assert.equal(reviewGate(f.packet,f.candidate,review).ok,false);
});
test('canonical hashes ignore object key order; changed evidence/candidate/rubric needs review',()=>{
 assert.equal(hash({b:2,a:1}),hash({a:1,b:2}));const f=fixture();f.candidate.claims[0].support=0;assert.equal(reviewGate(f.packet,f.candidate,f.review).ok,false);
});
test('ranking order cannot change scores; ties share rank and inputs remain unchanged',()=>{
 const base={factors:[],conditional:false,labels:[]},rows=[{...base,economy:'us',score:7.5},{...base,economy:'euro-area',score:7.5},{...base,economy:'gb',score:5}];
 assert.deepEqual(rankRatings(rows).map(r=>r.rank),[1,1,3]);assert.equal(rows[0].economy,'us');assert.equal(rankRatings([...rows,{...base,economy:'jp',score:10}]).find(r=>r.economy==='us').score,7.5);
});
test('release watch catches due, delayed, failure, cutoff and unchanged checks without false official freshness',()=>{
 const e={revisionId:'r',currency:'USD',title:'CPI y/y',scheduledAt:'2026-10-15T10:00:00Z',knownAt:'2026-10-14T10:00:00Z',period:'2026-09-01'};
 const input={cutoff:'2026-10-15T12:00:00Z',checkedAt:'2026-10-15T09:00:00Z',period:'2026-08-01',errorCode:null,events:[e]};
 assert.equal(releaseState(input).status,'release-due');
 assert.equal(releaseState({...input,checkedAt:'2026-10-15T11:00:00Z'}).status,'acquisition-delayed');
 assert.equal(releaseState({...input,checkedAt:'2026-10-15T11:00:00Z',period:'2026-09-01'}).status,'official-release-unverified');
 assert.equal(releaseState({...input,errorCode:'http-error'}).status,'source-failed');
 assert.equal(releaseState({...input,events:[{...e,knownAt:'2026-10-16T00:00:00Z'}]}).due,null);
 assert.equal(releaseState({...input,checkedAt:'2026-10-16T00:00:00Z'}).status,'unchecked');
});

test('verifier labels cannot introduce unchecked numeric claims',()=>{
 const f=fixture();f.candidate.claims[0].assumptions=['Conditional policy response.'];f.review.claimReviews[0].disposition='conditional';f.review.claimReviews[0].requiredLabel='Inflation is 9 percent';rebind(f);assert.equal(reviewGate(f.packet,f.candidate,f.review).ok,false);
 f.review.claimReviews[0].requiredLabel='Inflation is ٩ percent';assert.equal(reviewGate(f.packet,f.candidate,f.review).ok,false);
});


test('the seven-currency rubric rejects an older rubric binding without rewriting the packet',async()=>{
 const {readFile}=await import('node:fs/promises');
 const old=JSON.parse(await readFile(new URL('../../data/currency-support-rubric-v1.json',import.meta.url),'utf8'));
 const f=fixture(),oldHash=hash(old);f.packet.rubricHash=oldHash;f.candidate.rubricHash=oldHash;f.review.rubricHash=oldHash;rebind(f);
 assert.ok(checkCandidate(f.packet,f.candidate).includes('candidate-binding'));
 assert.equal(reviewGate(f.packet,f.candidate,f.review).ok,false);assert.equal(f.packet.rubricHash,oldHash);
});
