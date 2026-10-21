import assert from 'node:assert/strict';import {test} from 'node:test';
import {selectDecisions,evaluateDecision,nextEntry,summarize} from '../../lib/research/daily-bias-study.mjs';
const at='2026-10-12T08:01:00Z',day=86400000,H4=14400000;
const bar=(start,width,open,close,availableAt)=>({start,end:new Date(Date.parse(start)+width).toISOString(),open,close,availableAt:availableAt??new Date(Date.parse(start)+width).toISOString()});
const decision={pair:'aud-nzd',at,date:'2026-10-12',direction:'long',sign:1,arms:{score:true,d1:true,d1h4:false,full:false}};
const h=[bar('2026-10-12T12:00:00.000Z',H4,100,101)],d=[bar('2026-10-12T00:00:00.000Z',day,100,102)];
test('entry uses next boundary; Friday closure and Sunday reopening stay explicit',()=>{assert.equal(nextEntry(at),'2026-10-12T12:00:00.000Z');assert.equal(nextEntry('2026-10-16T21:00Z'),'2026-10-18T20:00:00.000Z');assert.equal(nextEntry('2026-10-12T08:00Z'),'2026-10-12T12:00:00.000Z');});
test('publication timing wins over earlier assessment; repeated versions do not multiply one pair-day',()=>{
 const b={direction:'long',state:'wait',grade:null,layers:{technical:'aligned',graphical:'aligned'}};
 const c={id:'a',as_of:'2026-10-12T08:00Z',published_at:'2026-10-12T08:03Z',daily_bias:{'aud-nzd':b,'xau-usd':b},structures:{}};
 const out=selectDecisions([c,{...c,id:'b',published_at:'2026-10-12T09:00Z'}],['aud-nzd']);assert.equal(out.length,1);assert.equal(Date.parse(out[0].at),Date.parse(c.published_at));assert.equal(out[0].arms.d1h4,false);assert.equal(out[0].arms.full,false);
});
test('unclosed/unacquired entry bar and future outcomes remain pending',()=>{
 assert.equal(evaluateDecision(decision,h,d,'2026-10-12T14:00Z',1).status,'pending-entry');assert.equal(evaluateDecision(decision,h,d,'2026-10-12T20:00Z',1).status,'pending-outcome');
 assert.equal(evaluateDecision(decision,[{...h[0],availableAt:'2026-10-14T00:00Z'}],d,'2026-10-13T01:00Z',1).status,'missing-entry');
});
test('signed return mirrors pair direction and zero is not a win',()=>{
 const up=evaluateDecision(decision,h,d,'2026-10-13T01:00Z',1),down=evaluateDecision({...decision,sign:-1},h,d,'2026-10-13T01:00Z',1);assert.equal(up.status,'matured');assert.equal(up.hit,true);assert.equal(down.hit,false);assert.equal(up.signedLogReturnPct,-down.signedLogReturnPct);
 assert.equal(evaluateDecision(decision,h,[{...d[0],close:100}],'2026-10-13T01:00Z',1).hit,false);
});
test('missing weekday outcomes cannot jump to a convenient later close',()=>{
 const result=evaluateDecision(decision,h,[d[0],bar('2026-10-14T00:00:00.000Z',day,100,120)],'2026-10-20T00:00Z',5);assert.equal(result.status,'missing-outcome');assert.equal(result.signedLogReturnPct,null);
});
test('empty ready arm has no invented win rate, no review substitution',()=>{
 const rows=[evaluateDecision(decision,h,d,'2026-10-13T01:00Z',1)],s=summarize(rows);assert.equal(s.find(r=>r.arm==='full'&&r.horizon===1).hitRate,null);assert.equal(s.find(r=>r.arm==='score'&&r.horizon===1).matured,1);
});

test('absent past entry bar is missing, not a zero return or an everlasting pending signal',()=>{const r=evaluateDecision(decision,[],d,'2026-10-13T01:00Z',1);assert.equal(r.status,'missing-entry');assert.equal(r.hit,null);assert.equal(summarize([r])[0].missing,1);});

test('PostgreSQL microseconds are preserved and control ordering within one millisecond',()=>{
 const b={direction:'long',state:'wait',layers:{technical:'unknown',graphical:'unknown'}};
 const c={id:'z',as_of:'2026-10-12 08:00:00.000001+00',published_at:'2026-10-12 08:03:00.123451+00',daily_bias:{'aud-nzd':b}};
 const out=selectDecisions([{...c,id:'a',published_at:'2026-10-12 08:03:00.123459+00'},c],['aud-nzd']);assert.equal(out[0].contextId,'z');assert.equal(out[0].at,c.published_at);
});
