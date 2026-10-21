// Explicit isolated preview only. Never run this against the owner's working store.
import assert from 'node:assert/strict';
const origin=process.env.OWNER_TEST_ORIGIN;
if(origin!=='http://127.0.0.1:3120'||process.env.OWNER_TEST_ISOLATED!=='1')throw Error('Isolated owner preview required');
async function call(path,method='GET',body,token='',source=origin){return fetch(origin+path,{method,headers:{origin:source,'Content-Type':'application/json',...(token?{cookie:token}:{})},body:body===undefined?undefined:JSON.stringify(body)});}
assert.equal((await call('/api/session')).status,403);assert.equal((await call('/api/session','POST',{})).status,403);
const login=await call('/api/owner/login','POST',{password:'fixture owner password'});assert.equal(login.status,200);const token=login.headers.get('set-cookie').split(';')[0];
const r=await call('/api/session','GET',undefined,token);assert.equal(r.status,200);const p=await r.json();
assert.equal((await call('/api/session','POST',p,token,'https://foreign.example')).status,403);
assert.equal((await call('/api/session','POST',{...p,day:'2000-01-01'},token)).status,409);
assert.equal((await call('/api/session','POST',{...p,content:{maxTrades:-1}},token)).status,400);
const same=await call('/api/session','POST',p,token);assert.equal(same.status,200);assert.equal((await same.json()).version,p.version);
assert.equal((await call('/api/session','POST',{...p,version:p.version-1},token)).status,409);
const page=await call('/daily','GET',undefined,token);assert.equal(page.status,200);assert((await page.text()).includes('Loss limit · R'));
assert.equal((await call('/api/owner/logout','POST',{},token)).status,200);assert.equal((await call('/api/session','GET',undefined,token)).status,403);
console.log('PASS session HTTP: guest privacy, authenticated read/form, cross-origin denial, invalid-day/value/version rejection, unchanged save and logout revocation');
