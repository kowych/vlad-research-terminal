import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const require=createRequire(import.meta.url),root=new URL('../',import.meta.url),compiled=new Map();
// Rewrite syntactic module specifiers only. SQL `is distinct from 'x'` is data.
export function rewriteModuleSpecifiers(code,rewrite){
 const source=ts.createSourceFile('fixture.mjs',code,ts.ScriptTarget.ES2022,true,ts.ScriptKind.JS),edits=[];
 for(const statement of source.statements){
  if(!ts.isImportDeclaration(statement)&&!ts.isExportDeclaration(statement))continue;
  const spec=statement.moduleSpecifier;if(!spec||!ts.isStringLiteral(spec))continue;
  edits.push({start:spec.getStart(source)+1,end:spec.getEnd()-1,value:rewrite(spec.text)});
 }
 for(const edit of edits.sort((a,b)=>b.start-a.start))code=code.slice(0,edit.start)+edit.value+code.slice(edit.end);
 return code;
}
export function moduleUrl(file){
 if(compiled.has(file.href))return compiled.get(file.href);
 let code=file.pathname.endsWith('.json')?`export default ${readFileSync(file,'utf8')};`:ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText.replace(/import ["']server-only["'];?/g,'');
 code=rewriteModuleSpecifiers(code,spec=>{
  if(spec.startsWith('node:'))return spec;
  if(spec==='pg'){const wrapper=`import pg from ${JSON.stringify(pathToFileURL(require.resolve('pg')).href)};export const Pool=pg.Pool;`;return `data:text/javascript;base64,${Buffer.from(wrapper).toString('base64')}`;}
  if(!spec.startsWith('.')&&!spec.startsWith('@/'))return pathToFileURL(require.resolve(spec)).href;
  let target=spec.startsWith('@/')?new URL(spec.slice(2),root):new URL(spec,file);
  if(!/\.(ts|js|mjs|json)$/.test(target.pathname))target=new URL(target.href+(target.pathname.endsWith('/calculations')?'.js':'.ts'));
  return moduleUrl(target);
 });
 const output=`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;compiled.set(file.href,output);return output;
}
