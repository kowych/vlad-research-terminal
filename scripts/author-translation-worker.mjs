import './macro-worker-env.mjs';
import {moduleUrl} from './server-module-loader.mjs';
const keys=process.argv.slice(2);
if(!keys.length||keys.some(k=>!k.startsWith('author-translation:task:')||k.length>500))throw Error('Invalid translation task');
try{const {processTranslation}=await import(moduleUrl(new URL('../lib/translation/author.server.ts',import.meta.url)));for(const key of keys)await processTranslation(key);}
finally{await globalThis.macroPool?.end();}
