import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rewriteModuleSpecifiers} from '../../scripts/server-module-loader.mjs';
test('fixture loader rewrites imports/exports, never SQL or authored from text',()=>{
 const input=`import {read} from './module';\nexport {other} from './other';\nimport './side';\nconst sql=\"where content->>'kind' is distinct from 'journal-idea-v1'\";\nconst text=\"from 'private account'\";`;
 const calls=[],output=rewriteModuleSpecifiers(input,spec=>{calls.push(spec);return 'resolved:'+spec;});
 assert.deepEqual(calls,['./module','./other','./side']);assert(output.includes("is distinct from 'journal-idea-v1'"));assert(output.includes("from 'private account'"));assert(output.includes("from 'resolved:./module'"));
});
