import {createRequire} from 'node:module';
import {access} from 'node:fs/promises';
import path from 'node:path';
// Resolve installed dependencies through Node's normal parent lookup. The site,
// imports and assets stay under the selected coherent runtime, never root WIP.
export async function publicBuildRuntime(root,input,env=process.env){
 const site=path.join(root,'public-site');
 for(const file of ['package.json','next.config.mjs','tsconfig.json','app/layout.tsx'])await access(path.join(site,file));
 const cli=createRequire(path.join(root,'package.json')).resolve('next/dist/bin/next');
 const clean=Object.fromEntries(['PATH','HOME','USER','LANG','TMPDIR','SSL_CERT_FILE','NODE_EXTRA_CA_CERTS'].filter(k=>env[k]).map(k=>[k,env[k]]));
 if(env.RESEARCH_TEST_ISOLATED==='1'&&env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES)clean.NEXT_FONT_GOOGLE_MOCKED_RESPONSES=env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES;
 return {cli,site,env:{...clean,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',RESEARCH_PUBLIC_INPUT:input}};
}
