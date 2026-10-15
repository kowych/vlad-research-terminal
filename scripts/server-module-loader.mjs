import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const require=createRequire(import.meta.url),root=new URL('../',import.meta.url),compiled=new Map();
export function moduleUrl(file){
 if(compiled.has(file.href))return compiled.get(file.href);
 let code=file.pathname.endsWith('.json')?`export default ${readFileSync(file,'utf8')};`:ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText.replace(/import ["']server-only["'];?/g,'');
 code=code.replace(/from (["'])([^"']+)\1/g,(full,q,spec)=>{
  if(spec.startsWith('node:'))return full;
  if(spec==='pg'){const wrapper=`import pg from ${JSON.stringify(pathToFileURL(require.resolve('pg')).href)};export const Pool=pg.Pool;`;return `from ${q}data:text/javascript;base64,${Buffer.from(wrapper).toString('base64')}${q}`;}
  if(!spec.startsWith('.')&&!spec.startsWith('@/'))return `from ${q}${pathToFileURL(require.resolve(spec)).href}${q}`;
  let target=spec.startsWith('@/')?new URL(spec.slice(2),root):new URL(spec,file);
  if(!/\.(ts|js|mjs|json)$/.test(target.pathname))target=new URL(target.href+(target.pathname.endsWith('/calculations')?'.js':'.ts'));
  return `from ${q}${moduleUrl(target)}${q}`;
 });
 const output=`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;compiled.set(file.href,output);return output;
}
