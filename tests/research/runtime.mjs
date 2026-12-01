import {pathToFileURL} from 'node:url';import path from 'node:path';
export const sourceRoot=path.resolve(process.env.PILOT_TEST_RUNTIME??process.cwd());
export const sourceUrl=file=>pathToFileURL(path.join(sourceRoot,file));
export const {moduleUrl}=await import(sourceUrl('scripts/server-module-loader.mjs'));
