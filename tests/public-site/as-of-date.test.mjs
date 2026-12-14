import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const src=f=>readFile(new URL('../../'+f,import.meta.url),'utf8');

// The home globe caption and the page footer must name the same date: the snapshot asOf, never a mid-sweep date.
test('globe caption shows the snapshot date and is not rewritten by the sweep',async()=>{
 const globe=await src('public-site/components/home/GlobeCanvas.tsx');
 assert.match(globe,/<time dateTime=\{new Date\(asOf\)\.toISOString\(\)\}>\{format\(asOf\)\}<\/time>/);
 assert.doesNotMatch(globe,/textContent/);
 assert.match(await src('public-site/components/home/GlobeHero.tsx'),/asOf=\{Date\.parse\(data\.asOf\)\}/);
 assert.match(await src('public-site/components/home/HomeView.tsx'),/<SnapshotNotice asOf=\{data\.asOf\}\/>/);
});

test('public date notices use plain words',async()=>{
 const notices=await src('public-site/components/Notices.tsx');
 assert.match(notices,/'Data as of'/);assert.match(notices,/'Example date: '/);
 assert.doesNotMatch(notices,/Snapshot preparation|Reference time/);
});
