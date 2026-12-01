// Artifact check only: no application reads, network, writes or font substitution.
import {readFile,readdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import path from 'node:path';import {pathToFileURL} from 'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex');
export async function inspectRuntimeFonts(runtime){
 const root=path.resolve(runtime),cssDir=path.join(root,'.next/static/css'),faces=[];const files=(await readdir(cssDir)).filter(f=>f.endsWith('.css'));
 for(const file of files){const css=await readFile(path.join(cssDir,file),'utf8');if(/font-family\s*:\s*[^;{}]*\bfixture\b/i.test(css))throw Error('Test font-family fixture in production artifact: '+file);
  for(const match of css.matchAll(/@font-face\s*\{([^{}]+)\}/g)){
   const fields=Object.fromEntries(match[1].split(';').filter(Boolean).map(d=>{const i=d.indexOf(':');return[d.slice(0,i).trim(),d.slice(i+1).trim()];}));const family=fields['font-family']?.replaceAll('"','').replaceAll("'",'');if(!['Geist','Geist Mono','Geist Fallback','Geist Mono Fallback'].includes(family))throw Error('Unexpected font family '+family);
   const urls=[...fields.src.matchAll(/url\(([^)]+)\)/g)].map(m=>m[1].replaceAll('"','').replaceAll("'",''));const assets=[];
   for(const url of urls){if(!/^\/_next\/static\/media\/[\w.-]+\.woff2$/.test(url))throw Error('Unexpected font asset URL');const bytes=await readFile(path.join(root,'.next',url.slice('/_next/'.length)));if(bytes.subarray(0,4).toString()!=='wOF2')throw Error('Invalid WOFF2');assets.push({url,sha256:sha(bytes),bytes:bytes.length});}
   faces.push({family,style:fields['font-style']??null,weight:fields['font-weight']??null,display:fields['font-display']??null,unicodeRange:fields['unicode-range']??null,metrics:Object.fromEntries(Object.entries(fields).filter(([k])=>['ascent-override','descent-override','line-gap-override','size-adjust'].includes(k))),assets});
  }
 }
 for(const family of ['Geist','Geist Mono'])if(!faces.some(f=>f.family===family&&f.assets.length&&f.style==='normal'&&f.weight==='100 900'))throw Error('Missing genuine variable family '+family);
 return {runtime:root,cssFiles:files,faces};
}
export async function checkRuntimeFonts(runtime,reference){const actual=await inspectRuntimeFonts(runtime),expected=await inspectRuntimeFonts(reference);const normalize=items=>items.map(({family,style,weight,display,unicodeRange,metrics,assets})=>({family,style,weight,display,unicodeRange,metrics,assets:assets.map(({sha256,bytes})=>({sha256,bytes}))})).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 if(JSON.stringify(normalize(actual.faces))!==JSON.stringify(normalize(expected.faces)))throw Error('Font faces/assets differ from saved Geist/Geist Mono reference');return {passed:true,reference:path.resolve(reference),...actual};}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{console.log(JSON.stringify(await checkRuntimeFonts(process.argv[2],process.argv[3]),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
