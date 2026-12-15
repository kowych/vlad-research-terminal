import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {applyDelta,commitTree,liveTree,mergeIntoLive,planDelta,publish,refuseProtected,releaseOptions} from '../../scripts/release.mjs';

const lines=(...changed)=>Array.from({length:12},(_,i)=>changed[i]??'line '+i).join('\n')+'\n';
async function put(root,files){for(const [f,text] of Object.entries(files)){await mkdir(path.dirname(path.join(root,f)),{recursive:true});await writeFile(path.join(root,f),text);}}
async function fixture(t,{base,target,live}){
 const dir=await mkdtemp(path.join(tmpdir(),'release-test-')),repo=dir+'/repo',runtime=dir+'/runtime';t.after(()=>rm(dir,{recursive:true,force:true}));
 await mkdir(repo);const git=(...args)=>execFileSync('git',['-c','user.name=t','-c','user.email=t@example.invalid','-c','commit.gpgsign=false',...args],{cwd:repo,encoding:'utf8'}).trim();git('init','-q');
 const commit=async files=>{for(const f of await readdir(repo))if(f!=='.git')await rm(path.join(repo,f),{recursive:true});await put(repo,files);git('add','-A');git('commit','-qm','x');return git('rev-parse','HEAD');};
 const [b,t2]=[await commit(base),await commit(target)];await put(runtime,live);
 const options={cwd:repo},tree=commitTree(t2,options);
 return {runtime,tree,options,plan:async take=>planDelta({base:commitTree(b,options),target:tree,live:await liveTree(runtime),take,merge:(...a)=>mergeIntoLive(runtime,...a,options)})};
}

test('delta: changed, new and deleted files go live; live-only edits are kept and named; records and tests are ignored',async t=>{
 const base={'app/a.ts':'a1','lib/gone.ts':'x','lib/same.ts':'s','lib/live-only.ts':'committed','lib/mix.ts':lines(),'tests/a.test.mjs':'1','docs/x.md':'1','docs/prompts/p.md':'p1'};
 const target={...base,'app/a.ts':'a2','lib/new dir/new.ts':'n','lib/mix.ts':lines('commit edit'),'tests/a.test.mjs':'2','docs/x.md':'2','docs/prompts/p.md':'p2'};delete target['lib/gone.ts'];
 const liveMix=lines(...Array(11),'live edit');
 const f=await fixture(t,{base,target,live:{...base,'lib/live-only.ts':'hotfix','lib/mix.ts':liveMix,'.env.local':'SECRET=1','var/state.json':'{}'}});
 const plan=await f.plan();
 assert.deepEqual(plan.changes.map(c=>[c.file,c.action]),[['app/a.ts','write'],['docs/prompts/p.md','write'],['lib/gone.ts','delete'],['lib/mix.ts','merge'],['lib/new dir/new.ts','write']]);
 assert.deepEqual(plan.drift,['lib/live-only.ts']);assert.deepEqual(plan.conflicts,[]);
 await applyDelta(f.runtime,plan.changes,f.tree,f.options);
 const read=file=>readFile(path.join(f.runtime,file),'utf8');
 assert.equal(await read('app/a.ts'),'a2');assert.equal(await read('lib/new dir/new.ts'),'n');await assert.rejects(stat(path.join(f.runtime,'lib/gone.ts')));
 assert.equal(await read('lib/mix.ts'),lines('commit edit',...Array(10),'live edit'));assert.equal(await read('lib/live-only.ts'),'hotfix');assert.equal(await read('.env.local'),'SECRET=1');
 const again=await f.plan();assert.deepEqual(again.changes.map(c=>c.file),[]);assert.deepEqual(again.drift,['lib/live-only.ts','lib/mix.ts']);
});

test('divergence that cannot be merged is a conflict, also for deleted, added and binary files; --take is explicit',async t=>{
 const base={'lib/edit.ts':'one\n','lib/removed.ts':'r','public/i.png':'\0a'},target={'lib/edit.ts':'commit\n','public/i.png':'\0b','lib/added.ts':'commit'};
 const f=await fixture(t,{base,target,live:{'lib/edit.ts':'live\n','lib/removed.ts':'live','public/i.png':'\0c','lib/added.ts':'live'}});
 const plan=await f.plan();assert.deepEqual(plan.changes,[]);assert.deepEqual(plan.conflicts,['lib/added.ts','lib/edit.ts','lib/removed.ts','public/i.png']);
 const taken=await f.plan(['lib/edit.ts']);assert.deepEqual(taken.changes.map(c=>[c.file,c.action]),[['lib/edit.ts','write']]);assert.equal(taken.conflicts.length,3);
 await assert.rejects(f.plan(['lib/typo.ts']),/нет такого расхождения/);
});

test('protected files and migrations stop without a named owner approval',()=>{
 assert.throws(()=>refuseProtected(['app/page.tsx','lib/database.ts']),/lib\/database\.ts/);
 assert.throws(()=>refuseProtected(['database/migrations/080_x.sql']),/080_x/);
 assert.throws(()=>refuseProtected(['app/globals.css','package-lock.json'],['app/globals.css']),/дельте: package-lock\.json\./);
 refuseProtected(['app/globals.css','app/page.tsx'],['app/globals.css']);
});

test('publication needs its own flag; without it the database is never opened',async()=>{
 const release=releaseOptions(['dfc48b5','home']);assert.equal(release.publish,false);assert.equal(release.dryRun,false);
 assert.equal(releaseOptions(['dfc48b5','home','--publish']).publish,true);assert.equal(releaseOptions(['--publish']).mode,'publish');
 assert.deepEqual([releaseOptions(['--rollback','--dry-run'])].map(o=>[o.mode,o.dryRun,o.publish]),[['rollback',true,false]]);
 await assert.rejects(publish(release,{live:{},connectDatabase:()=>assert.fail('database opened')}),/нет флага --publish/);
 for(const bad of [[],['dfc48b5'],['main','x'],['dfc48b5','../x'],['dfc48b5','x','--pubish'],['--rollback','--publish'],['--rollback','dfc48b5','x'],['--publish','--dry-run']])assert.throws(()=>releaseOptions(bad),Error,bad.join(' '));
});
