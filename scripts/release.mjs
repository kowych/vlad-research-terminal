// One owner command: release a commit to the working :3000, optionally publish the site, or roll back.
//   node scripts/release.mjs <sha> <name> [--dry-run] [--publish] [--allow <file>]... [--take <file>]...
//   node scripts/release.mjs --publish              publish the site from the running release
//   node scripts/release.mjs --rollback [--dry-run] return to the previous build
// --allow: the owner approves a change to a protected file. --take: replace a live-only difference with the commit's version.
import {existsSync,mkdtempSync,openSync,closeSync,appendFileSync,writeFileSync,rmSync} from 'node:fs';
import {readFile,writeFile,readdir,mkdir,rm,chmod,realpath,copyFile} from 'node:fs/promises';
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';
import path from 'node:path';
import {checkRuntimeFonts} from './check-runtime-fonts.mjs';
import {checkDailySmaRuntime} from './check-daily-sma-runtime.mjs';

const PORT=3000,ORIGIN='http://localhost:'+PORT,DATABASE={db:'muklanovich_research',port:5432};
const scripts=path.dirname(fileURLToPath(import.meta.url)),require=createRequire(import.meta.url);
const sha256=b=>createHash('sha256').update(b).digest('hex'),pause=ms=>new Promise(r=>setTimeout(r,ms));
const json=async file=>JSON.parse(await readFile(file,'utf8')),save=(file,value,options)=>writeFile(file,JSON.stringify(value,null,2),options);
const git=(args,options={})=>execFileSync('git',args,{cwd:scripts,maxBuffer:1<<28,stdio:['ignore','pipe','pipe'],...options});
// Backups, private env files and node_modules belong to the main checkout, whichever worktree runs this.
const mainCheckout=()=>path.dirname(git(['rev-parse','--path-format=absolute','--git-common-dir']).toString().trim());

// ---------- options ----------
export function releaseOptions(argv){
 const {values,positionals}=parseArgs({args:argv,allowPositionals:true,options:{publish:{type:'boolean'},'dry-run':{type:'boolean'},rollback:{type:'boolean'},allow:{type:'string',multiple:true},take:{type:'string',multiple:true}}});
 const o={publish:values.publish===true,dryRun:values['dry-run']===true,allow:values.allow??[],take:values.take??[]};
 const usage='Использование: release.mjs <sha> <имя> [--dry-run] [--publish] [--allow файл] [--take файл] | --publish | --rollback [--dry-run]';
 if(values.rollback||!positionals.length){
  if(positionals.length||o.allow.length||o.take.length||Boolean(values.rollback)===o.publish||o.publish&&o.dryRun)throw Error(usage);
  return {...o,mode:values.rollback?'rollback':'publish'};
 }
 const [commit,name]=positionals;
 if(positionals.length!==2||!/^[0-9a-f]{7,40}$/.test(commit)||!/^[a-z0-9][a-z0-9-]{1,50}$/.test(name))throw Error(usage);
 return {...o,mode:'release',commit,name};
}

// ---------- delta ----------
// Only docs/prompts is read by the application; tests and records never change a running build.
const isRuntimeFile=f=>f.startsWith('docs/prompts/')||!/^(docs|reports|prototypes|tests|\.github)\//.test(f)&&!['.env.local.example','.gitignore','AGENTS.md','CLAUDE.md','README.md','compose.test.yml','docker-compose.yml'].includes(f);
const ENV_FILES=['.env.local','.env.openai.local','.env.production.local','ingestion/.env'];
const isLocalFile=f=>ENV_FILES.includes(f)||path.basename(f)==='next-env.d.ts'||f.endsWith('tsconfig.tsbuildinfo');

const blobId=bytes=>createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
export function commitTree(commit,options){
 const tree=new Map();
 for(const entry of git(['ls-tree','-r','-z','--full-tree',commit],options).toString().split('\0').filter(Boolean)){
  const [info,file]=entry.split('\t'),[mode,,blob]=info.split(' ');if(isRuntimeFile(file))tree.set(file,{mode,blob});
 }
 return tree;
}
export async function liveTree(runtime){
 const tree=new Map();
 for(const file of await listFiles(runtime,SOURCE_SKIP))if(isRuntimeFile(file)&&!isLocalFile(file)){
  const bytes=await readFile(path.join(runtime,file));tree.set(file,{blob:blobId(bytes)});
 }
 return tree;
}
// Three-way: what the commit range changed goes live; what only live has is kept and reported, never overwritten silently.
// shortcut: a mode-only change is not seen, add it if an executable bit ever matters at runtime.
export function planDelta({base,target,live,take=[],merge}){
 const changes=[],drift=[],conflicts=[],taken=new Set(take);
 for(const file of [...new Set([...base.keys(),...target.keys(),...live.keys()])].sort()){
  const b=base.get(file)?.blob,t=target.get(file)?.blob,l=live.get(file)?.blob,apply={file,action:t?'write':'delete'};
  if(l===t)continue;
  if(taken.delete(file)||b!==t&&l===b){changes.push(apply);continue;}
  if(b===t){drift.push(file);continue;}
  const content=b&&t&&l?merge(file,b,t):null;
  if(!content)conflicts.push(file);else if(blobId(content)===l)drift.push(file);else changes.push({file,action:'merge',content});
 }
 if(taken.size)throw Error('--take: нет такого расхождения: '+[...taken].join(', '));
 const special=changes.find(c=>c.action!=='delete'&&!/^100/.test(target.get(c.file).mode));
 if(special)throw Error('Ссылка или подмодуль в дельте не поддерживается: '+special.file);
 return {changes,drift,conflicts};
}
export function mergeIntoLive(runtime,file,baseBlob,targetBlob,options){
 const dir=mkdtempSync(path.join(tmpdir(),'release-merge-'));
 try{
  for(const [name,blob] of [['base',baseBlob],['target',targetBlob]])writeFileSync(path.join(dir,name),git(['cat-file','blob',blob],options));
  return git(['merge-file','-p',path.join(runtime,file),path.join(dir,'base'),path.join(dir,'target')],options);
 }catch{return null;}finally{rmSync(dir,{recursive:true,force:true});}
}
export async function applyDelta(runtime,changes,target,options){
 for(const {file,action,content} of changes){
  const destination=path.join(runtime,file);
  if(action==='delete'){await rm(destination);continue;}
  await mkdir(path.dirname(destination),{recursive:true});
  await writeFile(destination,content??git(['cat-file','blob',target.get(file).blob],options));
  if(target.get(file).mode==='100755')await chmod(destination,0o755);
 }
}
// Changes here reach data, privacy, the model setup or the shared node_modules, so each needs the owner's --allow.
const PROTECTED=['app/globals.css','lib/public-site/export.server.ts','lib/translation/text.ts','lib/research/daily-ai-model.ts','data/daily-ai-model.json','instrumentation.ts','lib/database.ts','package.json','package-lock.json'];
const PROTECTED_FUNCTIONS=[['lib/journal/notion-import.server.ts','knownBy'],['lib/journal/notion-apply.server.ts','applyNotionDraft']];
export function refuseProtected(files,allow=[]){
 const blocked=files.filter(f=>(PROTECTED.includes(f)||f.startsWith('database/migrations/'))&&!allow.includes(f));
 if(blocked.length)throw Error('Защищённые файлы в дельте: '+blocked.join(', ')+'. Нужно отдельное решение владельца: --allow <файл>. Миграции и зависимости команда не применяет.');
}
function functionText(ts,text,name){const ast=ts.createSourceFile('module.ts',text,ts.ScriptTarget.Latest,true);return ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text===name)?.getText(ast);}

// ---------- files ----------
const SOURCE_SKIP=['.next','node_modules','.venv','.wrangler','var','public-site/.next','public-site/out'],ARTIFACT_SKIP=['cache','diagnostics'];
async function listFiles(root,skip){
 const files=[];
 async function walk(prefix){for(const e of await readdir(path.join(root,prefix),{withFileTypes:true})){const f=prefix+e.name;if(e.isDirectory()){if(!skip.includes(f))await walk(f+'/');}else if(e.isFile()&&!f.endsWith('tsconfig.tsbuildinfo'))files.push(f);}}
 await walk('');return files;
}
async function inventory(root,skip){const files={};for(const f of await listFiles(root,skip))files[f]=sha256(await readFile(path.join(root,f)));return files;}
async function verifyFiles(root,manifest,label){for(const [f,h] of Object.entries(manifest))assert.equal(sha256(await readFile(path.join(root,f))),h,label+' изменён после выпуска: '+f);}
const buildId=async runtime=>(await readFile(runtime+'/.next/BUILD_ID','utf8')).trim();

// ---------- output: short lines on screen, everything in one log ----------
let logFile=null;
// node:assert appends a value diff to every message; that part belongs in the log only.
const brief=e=>e.code==='ERR_ASSERTION'?e.message.split('\n')[0]:e.message;
const note=text=>{if(logFile)appendFileSync(logFile,text+'\n');},say=text=>{console.log(text);note(text);};
async function logged(command,args,options){
 const out=openSync(logFile,'a');
 try{const child=spawn(command,args,{...options,stdio:['ignore',out,out]});return await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code??1));});}finally{closeSync(out);}
}

// ---------- working database: read-only, except the one publication request ----------
const shellEnv=Object.fromEntries(['PATH','HOME','USER','LANG','TMPDIR','SSL_CERT_FILE','NODE_EXTRA_CA_CERTS'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
async function connect({write=false}={}){
 require('@next/env').loadEnvConfig(mainCheckout(),false,{info(){},error(){}});
 const url=new URL(process.env.DATABASE_URL);assert(['localhost','127.0.0.1'].includes(url.hostname),'Рабочая БД должна быть локальной');
 const db=new(require('pg').Client)({connectionString:url.href,options:write?'-c lock_timeout=3000 -c statement_timeout=15000':'-c default_transaction_read_only=on -c statement_timeout=30000'});
 await db.connect();
 try{assert.deepEqual((await db.query('select current_database() db,inet_server_port() port')).rows[0],DATABASE,'Подключена не рабочая БД');}catch(e){await db.end();throw e;}
 return db;
}
const DIGEST="select count(*)::int n,md5(string_agg(md5(row_to_json(t)::text),'' order by md5(row_to_json(t)::text))) digest from ";
const TABLES=['owner_sessions','position_dashboards','position_revisions','position_attachments','position_follow_ups','position_commands','journal_months','journal_memberships','journal_image_links','fundamental_agent_responses','fundamental_ai_budget_events','daily_pair_research_runs','fx_tracker_refresh_jobs','daily_session_plans','news_context_versions','macro_refresh_runs','calendar_source_snapshots','calendar_occurrences','calendar_event_revisions','calendar_event_results','calendar_refresh_state','calendar_snapshot_members','calendar_result_source_snapshots','journal_notion_imports','journal_notion_sources','journal_notion_item_results','fundamental_assessment_runs'];
async function protectedState(db,tables=TABLES){
 const data={};for(const t of tables)data[t]=(await db.query(DIGEST+t+' t')).rows[0];
 if(tables!==TABLES)return data;
 data.fx_tracker_cache=(await db.query("select count(*)::int n,md5(string_agg(key||payload::text,'' order by key)) digest from fx_tracker_cache where key<>'public:publication'")).rows[0];
 data.inputs=(await db.query("select (select count(*) from market_input_revisions where cache_key<>'public:publication') inputs,(select count(*) from market_interval_bar_revisions) bars")).rows[0];
 return data;
}
// The app polls Notion every two minutes and keeps that connection for about five seconds: wait it out.
// Jobs are checked again on every step, so real work still stops the release at once.
export async function waitQuiet(check,connected,{limit=60000,step=1000,tell=say}={}){
 const deadline=Date.now()+limit;
 for(let told=false;;told=true){
  await check();if(!connected())return;
  if(Date.now()>=deadline)throw Error(`Приложение держит внешнее HTTPS-соединение дольше ${limit/1000} с. Повторите позже.`);
  if(!told)tell(`Приложение обменивается данными с внешним сервисом, жду до ${limit/1000} с`);
  await pause(step);
 }
}
const assertQuiet=(db,runtime)=>waitQuiet(()=>assertNoJobs(db),()=>Boolean(runtime)&&holdsHttps(runtime));
function holdsHttps(runtime){
 const pid=listener(runtime);if(!pid)return false;
 let sockets='';try{sockets=execFileSync('lsof',['-nP','-a','-p',String(pid),'-iTCP','-sTCP:ESTABLISHED','-Fn'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});}catch{}
 return sockets.split('\n').some(l=>/^n.*->.*:443$/.test(l));
}
async function assertNoJobs(db){
 const root=mainCheckout();
 const jobs=(await db.query("select 'daily' kind from fx_tracker_refresh_jobs where status in ('queued','running') union all select 'pair' from daily_pair_research_runs where status='running' union all select 'macro' from macro_refresh_runs where status='started' union all select 'news' from news_refresh_state where status in ('queued','running') union all select 'calendar' from calendar_refresh_state where status in ('queued','running')")).rows;
 assert.equal(jobs.length,0,'Идёт фоновая задача, её нельзя прерывать: '+jobs.map(j=>j.kind).join(', '));
 const busy=(await db.query(`select exists(select 1 from pg_locks where locktype='advisory' and classid=27102026 and objid=1 and objsubid=2 and granted and database=(select oid from pg_database where datname=current_database())) publication,
  exists(select 1 from fx_tracker_cache where provider='OpenAI' and transport='author-translation' and payload->>'status' in ('queued','running') and generated_at>clock_timestamp()-interval '5 minutes') translation,
  exists(select 1 from fundamental_assessment_runs r where r.packet->>'kind'='control' and not exists(select 1 from fundamental_assessment_runs t where t.packet->>'kind'='control-terminal' and t.packet->>'rootId'=r.id::text)) control,
  exists(select 1 from fx_tracker_cache where ((key like 'ai-context-pilot:request:%' or key like 'daily-ai:request:%') and payload->'state'->>'status'='running' or key like 'daily-ai:translation:%' and payload->>'status'='running')) ai`)).rows[0];
 for(const [name,active] of Object.entries(busy))assert(!active,'Сейчас активно: '+name);
 const worker=/(?:scripts\/(?:daily-full-worker|daily-worker|macro-worker|news-worker|calendar-worker|monetary-support|daily-pair-research|public-site-build|public-site-deploy|author-translation-worker)|ingestion\/[^\s]+)\.(?:mjs|py)/;
 for(const line of execFileSync('ps',['-axo','pid=,args='],{encoding:'utf8',maxBuffer:1<<26}).split('\n').filter(l=>/^\s*\d+\s+(?:\S*\/)?(?:node|python[\d.]*)(?:\s|$)/i.test(l)&&worker.test(l))){
  let cwd='';try{cwd=processCwd(line.trim().split(/\s+/)[0]);}catch{continue;}
  assert(!cwd.startsWith(root),'Работает фоновый процесс проекта');
 }
}

// ---------- the running application ----------
function processCwd(pid){return execFileSync('lsof',['-a','-p',String(pid),'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').find(l=>l.startsWith('n'))?.slice(1)??'';}
function listener(expected){
 let ids;try{ids=execFileSync('lsof',['-nP','-t','-iTCP:'+PORT,'-sTCP:LISTEN'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{return null;}
 assert(/^\d+$/.test(ids),'На :'+PORT+' не один процесс');
 if(expected)assert.equal(processCwd(ids),expected,'На :'+PORT+' работает неожиданный runtime');
 return Number(ids);
}
async function liveRelease(){
 const pid=listener();assert(pid,'На :'+PORT+' ничего не запущено');
 const runtime=processCwd(pid),dir=path.dirname(runtime);
 assert(path.basename(runtime)==='runtime'&&path.dirname(dir)===path.join(mainCheckout(),'backups'),'Приложение запущено не из папки выпуска: '+runtime);
 const delta=await json(dir+'/delta.json'),commit=delta.commit??delta.source.match(/\b[0-9a-f]{7,40}\b/)?.[0];
 assert(commit,'В delta.json работающего выпуска нет коммита');
 return {pid,runtime,dir,delta,build:await buildId(runtime),commit:git(['rev-parse','--verify',commit+'^{commit}']).toString().trim()};
}
async function assertServed(runtime,id){
 assert.equal(await buildId(runtime),id);
 const r=await fetch(`${ORIGIN}/_next/static/${id}/_buildManifest.js`,{signal:AbortSignal.timeout(5000)});assert.equal(r.status,200,'Приложение отдаёт не тот build');
 assert.equal(sha256(Buffer.from(await r.arrayBuffer())),sha256(await readFile(`${runtime}/.next/static/${id}/_buildManifest.js`)));
}
async function status(url,expected,options){const r=await fetch(ORIGIN+url,{signal:AbortSignal.timeout(10000),redirect:'manual',...options});await r.arrayBuffer();assert.equal(r.status,expected,url+' отвечает '+r.status);return r.status;}
async function stop(runtime){
 const pid=listener(runtime);assert(pid);process.kill(pid,'SIGTERM');
 for(let i=0;i<80;i++){if(listener(runtime)===null)return pid;await pause(100);}
 throw Error('Приложение не остановилось');
}
async function launch(runtime){
 const {PATH,HOME,TMPDIR}=shellEnv,out=openSync(logFile,'a');
 const child=spawn('npm',['start','--','--hostname','127.0.0.1','--port',String(PORT)],{cwd:runtime,env:{PATH,HOME,TMPDIR,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1'},detached:true,stdio:['ignore',out,out]});
 closeSync(out);child.on('error',()=>{});child.unref();
 for(let i=0;i<80;i++){try{const pid=listener(runtime);if(pid){const r=await fetch(ORIGIN+'/',{signal:AbortSignal.timeout(1500)});await r.arrayBuffer();if(r.status===200)return pid;}}catch{}await pause(300);}
 try{process.kill(-child.pid,'SIGTERM');}catch{}
 throw Error('Главная не ответила после запуска');
}
// Home reads versions/<version>/snapshot.json named by current.json, so both must move together.
async function carryPublicVersion(from,to){
 const current=from+'/var/public-site/current.json';if(!existsSync(current))return;
 const {version}=await json(current);assert(/^[\w-]+$/.test(version));
 const folder='/var/public-site/versions/'+version;
 if(existsSync(from+folder)&&!existsSync(to+folder)){await mkdir(to+'/var/public-site/versions',{recursive:true});execFileSync('cp',['-cR',from+folder,to+folder]);}
 await copyFile(current,to+'/var/public-site/current.json');
}

// ---------- release folder ----------
// Until the switch starts, a stopped release is only a leftover copy: the same command may replace it. The log stays.
const switchStarted=dir=>dir+'/switch-started.json';
export async function claimReleaseDir(dir,liveRuntime){
 const runtime=dir+'/runtime',refuse=why=>{throw Error(`${why}, возьмите другое имя: ${dir}`);};
 if(runtime===liveRuntime)refuse('Из этой папки работает приложение');
 if(existsSync(dir+'/deployment.json'))refuse('Такой выпуск уже есть');
 if(existsSync(switchStarted(dir)))refuse('Этот выпуск прервался во время переключения');
 if(existsSync(runtime)){
  const delta=await json(dir+'/delta.json').catch(()=>null);if(!delta?.commit)refuse('Папка создана не этой командой');
  let owner='';try{owner=execFileSync('ps',['-p',String(delta.pid),'-o','args='],{encoding:'utf8',stdio:['ignore','pipe','ignore']});}catch{}
  if(owner.includes('release.mjs'))refuse('Этот выпуск сейчас готовится');
  await rm(runtime,{recursive:true});
 }
 await mkdir(dir+'/evidence',{recursive:true});
}
export async function dropUnswitched(dir){if(!existsSync(switchStarted(dir)))await rm(dir+'/runtime',{recursive:true,force:true});}

// ---------- prepare ----------
async function build(runtime,trace){
 if(Object.keys(process.env).some(k=>/^NEXT_FONT_.*MOCK/i.test(k)))throw Error('Сборка с тестовыми шрифтами запрещена');
 const root=mainCheckout(),profile=`(version 1)(allow default)(deny network-outbound (remote ip "localhost:5432") (remote ip "localhost:55432"))(deny file-read* file-write* (subpath "${root}/var/providers") (subpath "${process.env.HOME}/Documents/Brain"))`;
 const env={PATH:shellEnv.PATH,HOME:shellEnv.HOME,TMPDIR:shellEnv.TMPDIR,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',DATABASE_URL:'postgresql://build:no-access@127.0.0.1:55432/build_no_access',AUTO_DATA_REFRESH_ENABLED:'0',NOTION_JOURNAL_IMPORT_ENABLED:'0',NOTION_JOURNAL_TOKEN:'',NOTION_JOURNAL_SOURCE:'',NOTION_JOURNAL_ORIGIN:'',MT5_JOURNAL_IMPORT_ENABLED:'0',MT5_JOURNAL_UI_ENABLED:'0',RESEARCH_TEST_ISOLATED:'1',OPENAI_API_KEY:'',TWELVEDATA_API_KEY:'',FRED_API_KEY:'',RESEARCH_PUBLIC_DEPLOY:'0',NODE_OPTIONS:'--import='+pathToFileURL(path.join(scripts,'release-font-network.mjs')).href,FONT_BUILD_TRACE:trace};
 const code=await logged('/usr/bin/sandbox-exec',['-p',profile,process.execPath,require.resolve('next/dist/bin/next'),'build','--webpack'],{cwd:runtime,env});
 if(code!==0)throw Error('Сборка не прошла, код '+code);
 // The compiler cache is the bulk of a release (about 280 MB) and is never read by `next start`.
 await rm(runtime+'/.next/cache',{recursive:true,force:true});
}
async function prepare(db,options,live,plan,target,dir){
 const runtime=dir+'/runtime',files=plan.changes.map(c=>c.file);
 say('2/5 Копия runtime и дельта');
 execFileSync('cp',['-cR',live.runtime,runtime]);
 for(const f of ['.next','public-site/.next','public-site/out'])await rm(path.join(runtime,f),{recursive:true,force:true});
 const previous=await inventory(live.runtime,SOURCE_SKIP);
 await applyDelta(runtime,plan.changes,target);
 await checkDailySmaRuntime(runtime);
 say('3/5 Сборка (около минуты)');
 await build(runtime,dir+'/evidence/font-build-requests.jsonl');
 say('4/5 Проверки: дельта, шрифты, защищённые функции, env, данные');
 await checkRuntimeFonts(runtime,live.runtime);
 const current=await inventory(runtime,SOURCE_SKIP);
 assert.deepEqual([...new Set([...Object.keys(previous),...Object.keys(current)])].filter(f=>previous[f]!==current[f]).sort(),[...files].sort(),'Дельта runtime не совпала с расчётом');
 for(const f of ENV_FILES)assert.equal(current[f],previous[f],f+' изменился');
 assert(!Object.keys(current).some(f=>f.startsWith('lib/journal/mt5/')||f.includes('074_notion_journal_deliveries')),'В runtime попал незаконченный MT5-код');
 const {default:ts}=await import('typescript');
 for(const [f,name] of PROTECTED_FUNCTIONS){
  const [before,after]=await Promise.all([live.runtime,runtime].map(async r=>functionText(ts,await readFile(path.join(r,f),'utf8'),name)));
  assert(after,'Не найдена функция '+name);if(!options.allow.includes(f+'#'+name))assert.equal(after,before,`Изменена защищённая функция ${name}. Нужно --allow ${f}#${name}`);
 }
 await save(dir+'/source-manifest.json',current);await save(dir+'/previous-source-manifest.json',previous);
 await save(dir+'/build-artifact-manifest.json',await inventory(runtime+'/.next',ARTIFACT_SKIP));await save(dir+'/previous-build-artifact-manifest.json',await inventory(live.runtime+'/.next',ARTIFACT_SKIP));
 await assertQuiet(db,live.runtime);await assertServed(live.runtime,live.build);
 return {build:await buildId(runtime),data:await protectedState(db)};
}

// ---------- switch :3000, both directions ----------
export async function switchRuntime(db,{dir,from,to,fromBuild,toBuild,expected,release,checkOnly}){
 const manifest=(name,previous)=>json(`${dir}/${previous?'previous-':''}${name}-manifest.json`),target=await manifest('source',!release);
 let stopped=false,claim=false,price=false;
 const ignore=()=>console.log('Идёт переключение, дождитесь конца.'),signals=['SIGINT','SIGTERM','SIGHUP'];
 try{
  await assertQuiet(db,from);assert(listener(from));
  await verifyFiles(from,await manifest('source',release),'Работающий код');await verifyFiles(to,target,'Новый код');
  await checkDailySmaRuntime(to);await assertServed(from,fromBuild);
  await verifyFiles(to+'/.next',await manifest('build-artifact',!release),'Сборка');
  for(const f of ENV_FILES)assert.equal(sha256(await readFile(path.join(from,f))),sha256(await readFile(path.join(to,f))),'Разные '+f);
  const provider=await realpath(from+'/var/providers/twelvedata');assert.equal(await realpath(to+'/var/providers/twelvedata'),provider);
  const credits=sha256(await readFile(provider+'/credits.json'));
  if(checkOnly)return null;
  claim=(await db.query("select pg_try_advisory_lock(hashtextextended('ai-context-pilot:claim',0)) held")).rows[0].held;assert(claim,'Идёт AI-задача');
  price=(await db.query('select pg_try_advisory_lock(87203941) held')).rows[0].held;assert(price,'Идёт загрузка цен');
  await assertQuiet(db,from);
  const before=await protectedState(db);if(expected)assert.deepEqual(before,expected,'Рабочие данные изменились во время подготовки, повторите выпуск');
  for(const s of signals)process.on(s,ignore);
  await carryPublicVersion(from,to);
  if(release)await save(switchStarted(dir),{at:new Date().toISOString(),from,to});
  const previousListener=await stop(from);stopped=true;await assertQuiet(db);
  const pid=await launch(to);await assertServed(to,toBuild);await verifyFiles(to,target,'Новый код');
  const pages={};for(const p of ['/','/daily','/journal','/macro','/about'])pages[p]=await status(p,200);
  pages['/journal/notion']=await status('/journal/notion',307);
  const closed={dailyAi:await status('/api/daily-ai',403),notion:await status('/api/journal/notion',403,{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json'},body:'{}'}),mt5:await status('/api/journal/broker',404)};
  if(release){
   const fonts=await checkRuntimeFonts(to,from);
   for(const a of new Map(fonts.faces.flatMap(f=>f.assets).map(a=>[a.url,a])).values()){const r=await fetch(ORIGIN+a.url);assert.equal(r.status,200);assert.equal(sha256(Buffer.from(await r.arrayBuffer())),a.sha256,'Отдаётся другой шрифт '+a.url);}
  }
  assert.deepEqual(await protectedState(db),before,'Защищённые данные изменились');
  for(const f of ENV_FILES)assert.equal(sha256(await readFile(path.join(from,f))),sha256(await readFile(path.join(to,f))),'Разные '+f);
  assert.equal(sha256(await readFile(provider+'/credits.json')),credits,'Изменились кредиты Twelve Data');
  // Model calls are written to the protected ledgers, so an unchanged state proves zero.
  const record={at:new Date().toISOString(),applied:Boolean(release),build:toBuild,runtime:to,listener:pid,previousRuntime:from,previousBuild:fromBuild,previousListener,pages,closed,protectedDataUnchanged:true,envAndCreditsUnchanged:true,realModelCalls:0};
  await save(dir+(release?'/deployment.json':'/recovery-executed.json'),record);note(JSON.stringify(record));return record;
 }catch(error){
  if(!stopped)throw error;
  note(error.stack);
  try{if(listener(to))await stop(to);await launch(from);await assertServed(from,fromBuild);}
  catch(e){throw Error(`${brief(error)}\n!!! Прежнее приложение НЕ восстановлено: ${brief(e)}. Запустите вручную из ${from}: npm start -- --hostname 127.0.0.1 --port ${PORT}`);}
  throw Error(brief(error)+`\nВозвращён прежний build ${fromBuild}, :${PORT} работает. Сама команда в БД не писала.`);
 }finally{
  for(const s of signals)process.removeListener(s,ignore);
  if(price)await db.query('select pg_advisory_unlock(87203941)');if(claim)await db.query("select pg_advisory_unlock(hashtextextended('ai-context-pilot:claim',0))");
 }
}

// ---------- public site: only with the separate flag ----------
const publicationState=async db=>(await db.query("select payload from fx_tracker_cache where key='public:publication'")).rows[0]?.payload??{};
export async function publish(options,{connectDatabase=connect,live}={}){
 if(options.publish!==true)throw Error('Публикация не разрешена: нет флага --publish');
 const db=await connectDatabase({write:true}),ledgers=['fundamental_ai_budget_events','fundamental_agent_responses'];
 try{
  await assertQuiet(db,live.runtime);
  const before=await protectedState(db,ledgers),{requestPublication}=await import(pathToFileURL(live.runtime+'/lib/public-site/coordination.mjs').href);
  const revision=await requestPublication(db,'journal-update');
  const code=await logged(process.execPath,['scripts/public-site-build.mjs','--pending'],{cwd:live.runtime,env:{...shellEnv,OPENAI_API_KEY:''}});
  const state=await publicationState(db);
  // Exit 0 alone is not proof: the worker also exits 0 when it only prepared a build or joined another one.
  if(code!==0||state.status!=='published'||!(state.publishedRevision>=revision))throw Error(`rev ${revision}, код ${code}, состояние ${state.status}${state.reason?' ('+state.reason+')':''}`);
  assert.deepEqual(await protectedState(db,ledgers),before,'Во время публикации был вызов модели');
  await rm(live.runtime+'/public-site/.next/cache',{recursive:true,force:true});
  return {revision:state.publishedRevision,version:state.version};
 }finally{await db.end();}
}
async function publishAndReport(options,live){
 say('Публикация сайта');
 try{const p=await publish(options,{live});say(`Сайт опубликован: rev ${p.revision}, ${p.version}`);}
 catch(e){note(e.stack);say('САЙТ НЕ ОПУБЛИКОВАН: '+brief(e));say(`:${PORT} работает на build ${live.build}. Повторить только публикацию: ${command('--publish')}`);process.exitCode=2;}
}

// ---------- commands ----------
const command=(...args)=>['node',path.join(scripts,'release.mjs'),...args].join(' ');
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(new Date()).replaceAll('-','');
const list=(title,files)=>{if(files.length)say(`${title} (${files.length}):\n  ${files.join('\n  ')}`);};
async function releaseCommand(options){
 const live=await liveRelease();let commit;
 try{commit=git(['rev-parse','--verify',options.commit+'^{commit}']).toString().trim();}catch{throw Error('Нет такого коммита: '+options.commit);}
 const dir=path.join(mainCheckout(),'backups',`${options.name}-${options.dryRun?'dry-run':'release'}-${today()}`),runtime=dir+'/runtime';
 await claimReleaseDir(dir,live.runtime);logFile=dir+'/evidence/release.log';note('=== '+new Date().toISOString());
 say(`1/5 Сравнение: live ${live.commit.slice(0,7)} (${live.build}) → ${commit.slice(0,7)}${options.dryRun?' — проверка без изменений':''}`);
 const target=commitTree(commit),plan=planDelta({base:commitTree(live.commit),target,live:await liveTree(live.runtime),take:options.take,merge:(...a)=>mergeIntoLive(live.runtime,...a)}),files=plan.changes.map(c=>c.file);
 list('Дельта',plan.changes.map(c=>({write:'~ ',delete:'- ',merge:'± (live-правка сохранена) '})[c.action]+c.file));
 list('Live отличается от коммита, оставлено как есть',plan.drift);
 if(plan.conflicts.length)throw Error('Коммит меняет файлы, которые в live правили отдельно, и автоматически они не сливаются: '+plan.conflicts.join(', ')+'. Внесите live-правку в коммит или укажите --take <файл>.');
 refuseProtected(files,options.allow);
 let ancestor=true;try{git(['merge-base','--is-ancestor',live.commit,commit]);}catch{ancestor=false;}
 const stops=[!files.length&&'Выпускать нечего: дельта пустая.',!ancestor&&'Коммит не продолжает выпущенный: часть работающего кода пропала бы. Для возврата есть --rollback.'].filter(Boolean);
 if(stops.length&&!options.dryRun)throw Error(stops.join(' '));
 for(const s of stops)say('ВНИМАНИЕ, настоящий выпуск остановится: '+s);
 await save(dir+'/delta.json',{pid:process.pid,baseRuntime:live.runtime,previousBuild:live.build,baseCommit:live.commit,commit,source:git(['log','-1','--format=%h %s',commit]).toString().trim(),files,merged:plan.changes.filter(c=>c.action==='merge').map(c=>c.file),drift:plan.drift,allow:options.allow,take:options.take});
 const db=await connect();
 try{
  const ready=await prepare(db,options,live,plan,target,dir);
  if(options.dryRun){
   await switchRuntime(db,{dir,from:live.runtime,to:runtime,fromBuild:live.build,toBuild:ready.build,release:true,checkOnly:true});
   await rm(runtime,{recursive:true,force:true});
   assert.deepEqual([listener(live.runtime),await buildId(live.runtime)],[live.pid,live.build],':3000 изменился во время проверки');
   say(`5/5 Готово: ничего не менялось. :${PORT} — build ${live.build}, listener ${live.pid}. Пробная сборка ${ready.build} удалена.`);
   say(options.publish?'Настоящий запуск также опубликует сайт.':'Сайт не публикуется: нет --publish.');
  }else{
   say(`5/5 Переключение :${PORT}`);
   const r=await switchRuntime(db,{dir,from:live.runtime,to:runtime,fromBuild:live.build,toBuild:ready.build,expected:ready.data,release:true});
   say(`Выпущено: ${commit.slice(0,7)}, build ${r.build}, listener ${r.listener}`);
   if(options.publish)await publishAndReport(options,{...live,runtime,build:r.build});
   else{const s=await publicationState(db);say(`Сайт не менялся: rev ${s.publishedRevision}. Опубликовать: ${command('--publish')}`);}
   say('Откат: '+command('--rollback'));
  }
 }catch(e){await dropUnswitched(dir);throw e;}
 finally{await db.end();}
}
async function rollbackCommand(options){
 const live=await liveRelease(),{baseRuntime:to,previousBuild}=live.delta;if(!options.dryRun)logFile=live.dir+'/evidence/release.log';
 assert(existsSync(to+'/.next/BUILD_ID'),'Прошлая сборка удалена, откатиться нельзя: '+to);
 const db=await connect();
 try{
  const r=await switchRuntime(db,{dir:live.dir,from:live.runtime,to,fromBuild:live.build,toBuild:previousBuild,release:false,checkOnly:options.dryRun});
  say(r?`Откат выполнен: build ${r.build}, listener ${r.listener}. Сайт не откатывается, вернуть его: ${command('--publish')}`:`Откат возможен: ${live.build} → ${previousBuild}. Ничего не менялось.`);
 }finally{await db.end();}
}
async function main(argv){
 const options=releaseOptions(argv);
 if(options.mode==='release')await releaseCommand(options);
 else if(options.mode==='rollback')await rollbackCommand(options);
 else{const live=await liveRelease();logFile=live.dir+'/evidence/release.log';await publishAndReport(options,live);}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{await main(process.argv.slice(2));}catch(e){note(e.stack);console.error('СТОП: '+brief(e));process.exitCode=1;}
 if(logFile)console.log('Лог: '+logFile);
}
