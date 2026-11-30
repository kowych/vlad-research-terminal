import {readdirSync} from 'node:fs';
import path from 'node:path';

export function testFiles(){
 return ['tests','app/prototype'].flatMap(root=>readdirSync(root,{recursive:true})
  .map(name=>path.join(root,name).replaceAll(path.sep,'/')))
  .filter(file=>!file.split('/').some(part=>['_support','fixtures','worker-fixture','__pycache__'].includes(part)))
  .filter(file=>/\.test\.(mjs|py)$|\/test_[^/]+\.py$|\.integration\.mjs$|(?:^|\/)(?:integration|[^/]+-http)\.mjs$/.test(file)).sort();
}
