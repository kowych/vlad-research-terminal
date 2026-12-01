// Run after the real isolated UI regression; no operational writes or source-string assertions.
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const receipt=process.env.JOURNAL_UX_RECEIPT;
test('F01 unresolved conflict survives remount after an actual async reread', {skip:!receipt},async()=>{
 const {f01After:a,f01Conflict:c}=JSON.parse(await readFile(receipt));assert.equal(a.thought,'UX final A — preserves image deletion and original base.');assert.equal(a.submitDisabled,true);assert.equal(a.conflict,true);assert.equal(a.base,c.base);assert.equal(c.activeRole,'alert');assert(c.errorRect.top>=0&&c.errorRect.bottom<=c.footerTop);
});
test('F02 real mobile error is visible above footer, focused and associated with the unchanged field', {skip:!receipt},async()=>{
 const {f02Ru:e,closeReopen:d}=JSON.parse(await readFile(new URL('f02-viewer.json','file://'+receipt)));
 assert.equal(e.active,'alert');assert.equal(e.invalid,'true');assert(e.describedBy);assert(e.top>=0&&e.bottom<=e.footerTop);assert.equal(e.scrollWidth,e.viewport);assert.equal(d.fileRetained,true);assert.equal(d.price,'1.07');assert.equal(d.reason,'stop-loss');
});
