// Run only against the explicitly named isolated preview, never the working DB.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const origin=process.env.OWNER_TEST_ORIGIN;
if(origin!=='http://127.0.0.1:3120'||process.env.OWNER_TEST_ISOLATED!=='1')throw Error('Explicit isolated preview required.');
async function call(path,method='GET',body,token='',source=origin){const response=await fetch(origin+path,{method,headers:{origin:source,'Content-Type':'application/json',...(token?{cookie:token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return response;}
let response=await call('/positions/gold-17-sep-2026');assert.equal(response.status,200);assert.ok(!(await response.text()).includes('Edit dashboard'));
for(const [path,method] of [['/api/positions','POST'],['/api/positions/gold-17-sep-2026','PATCH'],['/api/positions/gold-17-sep-2026/attachments','POST']])assert.equal((await call(path,method,{})).status,403);
assert.equal((await call('/api/owner/login','POST',{password:'wrong'})).status,401);
response=await call('/api/owner/login','POST',{password:'fixture owner password'});assert.equal(response.status,200);const setCookie=response.headers.get('set-cookie');assert.match(setCookie,/HttpOnly/);assert.match(setCookie,/SameSite=Strict/);const token=setCookie.split(';')[0];
response=await call('/positions/gold-17-sep-2026','GET',undefined,token);assert.ok((await response.text()).includes('Edit dashboard'));
assert.equal((await call('/api/positions','POST',{},token,'https://foreign.example')).status,403);
response=await call('/api/positions','POST',{requestKey:randomUUID(),instrumentId:'eur-usd',content:{title:'Owner HTTP fixture',thesis:'Private write test'},status:'waiting'},token);assert.equal(response.status,201);const dashboard=await response.json();
response=await call(`/api/positions/${dashboard.slug}`,'PATCH',{requestKey:randomUUID(),version:1,action:'edit',content:{title:'Owner HTTP fixture',thesis:'Updated as owner'},status:'active'},token);assert.equal(response.status,200);
assert.equal((await call('/api/owner/logout','POST',{},token)).status,200);
assert.equal((await call(`/api/positions/${dashboard.slug}`,'PATCH',{},token)).status,403);
response=await call('/positions/gold-17-sep-2026','GET',undefined,token);assert.ok(!(await response.text()).includes('Edit dashboard'));
console.log('Owner HTTP acceptance passed: public read, all anonymous write endpoints denied, login cookie, owner create/edit, cross-origin denial, logout revocation and guest UI.');
