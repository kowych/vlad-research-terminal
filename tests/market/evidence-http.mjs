// Read-only built HTTP acceptance, no private dashboard content or providers.
import assert from 'node:assert/strict';
const origin=process.env.MARKET_TEST_ORIGIN;if(!origin||!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))throw Error('Local preview required');
async function read(path){const r=await fetch(origin+path);assert.equal(r.status,200,path);return r.json();}
const daily=await read('/api/fx-tracker'),macro=await read('/api/macro/us'),tape=await read('/api/risk-signals');
assert(daily.macroVersions.length);assert.equal(daily.macroVersions[0].id,macro.macroContext.id);
assert.equal(daily.newsVersion.id,macro.newsVersionId);assert.equal(tape.newsVersionId,macro.newsVersionId);
for(const event of macro.events)assert(tape.events.some(e=>e.id===event.id));
const inflation=macro.macroContext.payload.dimensions.find(d=>d.key==='inflation');const series=macro.series.find(s=>s.slug==='core-cpi');
assert.equal(new Set(series.points.map(p=>p.date)).size,series.points.length,'One point per reference date');
if(inflation.status==='available'){const point=series.points.find(p=>p.date===inflation.period);assert(point);assert(Math.abs(point.value-inflation.latest)<1e-5,'Chart and descriptive context agree on exact YoY base');}
const id=daily.contextVersion.id,same=await read(`/api/instruments/eur-usd?context=${id}`);
assert.equal(same.macroVersions[0].id,macro.macroContext.id);assert.deepEqual(same.newsReasons,daily.newsReasons['eur-usd']);
const r=await fetch(origin+`/api/instruments/eur-usd/evidence?context=${id}`);assert.equal(r.status,200);assert.match(r.headers.get('content-disposition'),/^attachment;/);assert.equal(r.headers.get('cache-control'),'no-store');const packet=await r.json();assert.equal(packet.contextVersion.id,id);assert.deepEqual(packet.news,same.newsReasons);assert.equal(packet.macro[0].id,same.macroVersions[0].id);assert(packet.technical.inputRefs.length);assert.equal('positions' in packet,false);
assert.equal((await fetch(origin+'/api/instruments/eur-usd/evidence')).status,400);assert.equal((await fetch(origin+'/api/instruments/eur-usd/evidence?context=invalid')).status,404);
assert.equal((await fetch(origin+`/macro/us/assessments/${macro.macroContext.id}`)).status,200);assert.equal((await fetch(origin+`/macro/news/${daily.newsVersion.id}`)).status,200);
console.log('Evidence HTTP acceptance passed: identical Macro/Daily/news/instrument versions, chart YoY parity, exact immutable export IDs and retained evidence pages.');
