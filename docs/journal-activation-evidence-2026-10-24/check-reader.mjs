// Verification only: never starts a server or mutates source/data.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const root=process.argv[2]??process.cwd();
const expected={
  "lib/positions/repository.server.ts": "86062ba2c884a244c2d6fd54237cf0e00689948646c7422a64d0bb49ac7dfe7e",
  "lib/positions/session.server.ts": "14b1f385f0673abed157d459a5480c3f3cb9ee40b993926d17653715fcd02424",
  "app/api/position-files/[id]/route.ts": "e47c7b92289874239c686e7dd778742fd6fc810f5af914e62b45d8e3b386c97e"
};
try{for(const [file,sha] of Object.entries(expected)){
 const actual=createHash('sha256').update(await readFile(path.join(root,file))).digest('hex');
 if(actual!==sha)throw Error('Guarded reader mismatch: '+file);
}console.log('PASS: journal-aware legacy reader snapshot verified; no server was started.');}
catch(error){console.error(error.message);console.error('STOP before starting this checkout against a DB containing journal data.');process.exitCode=1;}
