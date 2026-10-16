import {modelPacketView} from './fundamental-model-input';
import schemas from '@/data/fundamental-agent-schemas.json';
import {structuredCall,budgetEnabled,type AIConfig,type Budget} from './fundamental-ai';
import {hash,rubric,rubricHash,checkCandidate,reviewGate,ANALYST_PROMPT,VERIFIER_PROMPT,type Packet,type Candidate,type Review,type Claim} from './currency-ranking';
export async function runSeparateAgents(args:{packet:Packet;economy:string;config:AIConfig;key:string;analystPrompt:string;verifierPrompt:string;budget:Budget;transport?:typeof fetch;onCandidate?:(candidate:Candidate)=>Promise<void>}){
 if(!budgetEnabled(args.config))throw Error('AI disabled: zero budget or expired pricing.');
 if(!args.packet.universe.includes(args.economy)||args.packet.readiness[args.economy]?.length!==0)throw Error('AI withheld: source readiness is incomplete.');
 const evidenceView=modelPacketView(args.packet);
 const analyst=await structuredCall({...args,prompt:args.analystPrompt,input:{...evidenceView,economy:args.economy,rubric},schema:schemas.analyst,purpose:{economy:args.economy,role:'analyst'}});
 const candidate:Candidate={version:'currency-candidate-v1',economy:args.economy,cutoff:args.packet.cutoff,evidenceHash:hash(args.packet),rubricHash,invocation:{...analyst.invocation,promptVersion:ANALYST_PROMPT},claims:(analyst.payload as {claims:Claim[]}).claims};
 const deterministic=checkCandidate(args.packet,candidate);
 if(deterministic.length)throw Error('Candidate rejected: '+deterministic.join(', '));
 await args.onCandidate?.(candidate);
 const verifier=await structuredCall({...args,prompt:args.verifierPrompt,input:{...evidenceView,candidate,rubric,deterministicChecks:deterministic},schema:schemas.verifier,purpose:{economy:args.economy,role:'verifier'}});
 const review:Review={...(verifier.payload as Review),version:'currency-review-v1',evidenceHash:hash(args.packet),candidateHash:hash(candidate),rubricHash,invocation:{...verifier.invocation,promptVersion:VERIFIER_PROMPT}};
 return {candidate,review,gate:reviewGate(args.packet,candidate,review)};
}
