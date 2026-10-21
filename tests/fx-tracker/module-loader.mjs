// Compile the pure domain modules and their local TS/JSON dependencies only.
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const cache=new Map();
export function moduleUrl(url) {
 if(cache.has(url.href))return cache.get(url.href);
 let code;
 if(url.pathname.endsWith('.json'))code=`export default ${readFileSync(url,'utf8')};`;
 else code=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
 code=code.replace(/from (["'])(\.[^"']+)\1/g,(_,quote,spec)=>{
  const path= /\.(json|js|mjs|ts)$/.test(spec)?spec:spec.endsWith('/calculations')?`${spec}.js`:`${spec}.ts`;
  return `from ${quote}${moduleUrl(new URL(path,url))}${quote}`;
 });
 const result=`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;cache.set(url.href,result);return result;
}
export const loadModule=relative=>import(moduleUrl(new URL(relative,import.meta.url)));
