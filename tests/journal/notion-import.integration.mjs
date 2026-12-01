import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import {moduleUrl,sourceUrl} from '../research/runtime.mjs';
import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID} from 'node:crypto';

const db=await createCurrentTestDatabase();
process.env.DATABASE_URL=db.url;
process.env.NOTION_JOURNAL_IMPORT_ENABLED='1';
const load=path=>import(moduleUrl(sourceUrl(path)));
const {captureNotionImport,importNotionQueue,savedNotionIdea,readNotionImports,readNotionIdeaLinks,readNotionImport}=await load('lib/journal/notion-import.server.ts');
const {notionDrafts,notionThoughtTime}=await load('lib/journal/notion-import.ts');
const {readJournal}=await load('lib/journal/repository.server.ts');
const {POST}=await load('app/api/journal/notion/route.ts');
const {DAILY_AI_VERSION}=await load('lib/research/daily-ai.ts');

const source=randomUUID(),page=randomUUID(),unselected=randomUUID();
const markdown=`<mention-date start="2026-11-27" startTime="13:20" timeZone="Europe/Warsaw"/>

<table><tr><td>EUR/USD</td><td>LONG открыт</td><td>Вход 1.0967, стоп 1.0955, ориентир 1.1000.</td></tr></table>

### EUR/USD · Свип
Сначала хотел выход выше 1.0970.

### EUR/GBP · Поддержка
SHORT. Limit order 0.8353. Stop 0.8393. TP 0.8268.`;
const at='2026-11-27T12:20:00.000Z', past='2026-11-27T12:00:00.000Z', future='2026-11-27T13:00:00.000Z';
const sourceId=randomUUID();
function terminal(id,finishedAt,price,createdAt){
  const factId='h4-source',zoneId='zone-1';
  const state={id,finishedAt,status:'completed',snapshot:{asOf:{localFacts:past},sources:{[factId]:{id:factId}},
    instruments:{'eur-usd':{price:{H4:{close:price,closedAt:past,availableAt:past,factId}},levels:[{id:zoneId,kind:'support',timeframe:'H4',low:1.09,high:1.091,factId,confirmedAt:past}]}}},
    result:{instruments:[{instrumentId:'eur-usd',scenario:{zoneId},thesis:'Synthetic context'}]}};
  return db.pool.query('insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet,created_at) values($1,$2,$3,$4,$5)',
    [past,id.replaceAll('-','').repeat(2),DAILY_AI_VERSION,{version:DAILY_AI_VERSION,kind:'terminal',state},createdAt]);
}
try {
  assert.deepEqual(await readNotionImports(),[]);
  assert.equal(notionThoughtTime(markdown,undefined),at);
  assert.equal(notionThoughtTime('Today', '2026-11-27'),null);
  assert.equal(notionThoughtTime('<mention-date start="2026-10-25" startTime="02:20" timeZone="Europe/Warsaw"/>',undefined),null);
  const [filled,pending]=notionDrafts('Fixture',markdown);
  assert.deepEqual([filled.instrument,filled.execution,filled.entry.value,filled.rr],['eur-usd','filled',1.0967,2.75]);
  assert.equal(filled.trigger.value,1.097);
  assert.deepEqual([pending.instrument,pending.execution,pending.orderType,pending.entry.value],['eur-gbp','pending','limit',0.8353]);
  const [conflict]=notionDrafts('Fixture','### EUR/USD\nВошёл в лонг. Вход 1.09, стоп 1.08, стоп 1.07, TP 1.12');
  assert.equal(conflict.stop,null);
  assert.equal(conflict.rr,null);

  await terminal(sourceId,past,1.095,past);
  await terminal(randomUUID(),future,1.1,future);
  let patchCount=0, markdownReads=0, request='EUR/USD';
  const transport=async(url,options)=>{
    if (url.endsWith('/query')) {
      assert.equal(JSON.parse(options.body).filter.formula.string.equals,'К отправке');
      return Response.json({results:[
        {id:page,properties:{'Очередь Journal':{formula:{string:'К отправке'}},'Запрошенные пары':{rich_text:[{plain_text:request}]},'Пара для Journal':{select:{name:'EUR/GBP'}},Name:{type:'title',title:[{plain_text:'Fixture'}]}}},
        {id:unselected,properties:{'Очередь Journal':{formula:{string:''}},'Пара для Journal':{select:{name:'EUR/GBP'}}}},
      ]});
    }
    assert(!url.includes(unselected));
    if (url.endsWith('/markdown')) {markdownReads++;return Response.json({markdown});}
    assert.equal(options.method,'PATCH');
    assert.equal(JSON.parse(options.body).properties['Черновики Journal'].url,'http://127.0.0.1:9999/journal/notion?page='+page);
    assert.equal(JSON.parse(options.body).properties['Обработанные пары'].rich_text[0].text.content,request);
    return patchCount++===0?new Response(null,{status:503}):Response.json({});
  };
  const config={token:'fixture',source,appOrigin:'http://127.0.0.1:9999'};
  assert.equal((await importNotionQueue(config,transport)).failures,1);
  assert.equal((await importNotionQueue(config,transport)).failures,0);
  assert.equal(markdownReads,1);
  const copy=await captureNotionImport(page,'Different text','Edited after import',at,['EUR/USD']);
  assert.equal(copy.drafts.length,1);
  assert.match(copy.source_markdown,/1\.0967/);
  assert.doesNotMatch(copy.source_markdown,/0\.8353/);
  assert.equal(copy.drafts[0].daily.runId,sourceId);
  assert.equal(copy.drafts[0].daily.candles[0].close,1.095);
  assert.equal(copy.drafts[0].daily.zones[0].id,'zone-1');
  request='EUR/USD,EUR/GBP';
  assert.equal((await importNotionQueue(config,transport)).failures,0);
  const both=await captureNotionImport(page,'Different text','Edited after import',at,['EUR/USD','EUR/GBP']);
  assert.deepEqual(both.drafts.map(draft=>draft.instrument),['eur-usd','eur-gbp']);
  assert.equal(both.drafts[0].id,copy.drafts[0].id);
  assert.equal(both.drafts[1].daily,null);
  const unmatched=await captureNotionImport(randomUUID(),'No headings','EUR/GBP: 0.83. EUR/USD: 1.09.',null,['EUR/USD']);
  assert.equal(unmatched.drafts[0].instrument,'eur-usd');
  assert.equal(unmatched.source_markdown,'EUR/GBP: 0.83. EUR/USD: 1.09.');
  assert.equal(unmatched.drafts[0].issues[0],'No section for this pair; the whole note was used. Check the original.');
  assert.equal(unmatched.drafts[0].entry,null);
  const structured=await captureNotionImport(randomUUID(),'Other pair','### EUR/GBP\nSHORT вход 0.83',null,['EUR/USD']);
  assert.equal(structured.source_markdown,'');
  assert.deepEqual(structured.drafts[0].issues,['No section for this pair. Check the original Notion note.']);

  const partial=randomUUID();let ack='',partialPatches=0,partialReads=0;const logs=[],log=console.error;console.error=message=>logs.push(String(message));
  const paged=async(url,options)=>{
    if (url.endsWith('/query')) {
      const body=JSON.parse(options.body);
      if (!body.start_cursor) return Response.json({results:[],has_more:true,next_cursor:'second'});
      assert.equal(body.start_cursor,'second');
      return Response.json({results:[{id:partial,properties:{'Очередь Journal':{formula:{string:'К отправке'}},'Запрошенные пары':{rich_text:[{plain_text:' EUR/USD , NAS100'}]},'Обработанные пары':{rich_text:ack?[{plain_text:ack}]:[]},Name:{type:'title',title:[{plain_text:'Partial'}]}}}],has_more:false});
    }
    if (url.endsWith('/markdown')) {partialReads++;return Response.json({markdown:'### EUR/USD\nLONG вход 1.09 стоп 1.08 тейк 1.12'});}
    assert.equal(options.method,'PATCH');partialPatches++;ack=JSON.parse(options.body).properties['Обработанные пары'].rich_text[0].text.content;return Response.json({});
  };
  try {
    assert.deepEqual(await importNotionQueue(config,paged),{attempted:1,failures:0});
    assert.deepEqual(await importNotionQueue(config,paged),{attempted:1,failures:0});
  } finally {console.error=log;}
  assert.equal(ack,'EUR/USD');assert.equal(partialPatches,1);assert.equal(partialReads,1);
  assert.deepEqual((await readNotionImport(partial)).drafts.map(d=>d.instrument),['eur-usd']);
  assert.deepEqual(logs,['Notion Journal import, page '+partial+': not available in Journal: NAS100']);
  const [draft]=copy.drafts;
  const imageId=randomUUID();
  const command={action:'create',requestKey:randomUUID(),instrumentId:draft.instrument,month:'2026-11',input:{
    id:randomUUID(),title:draft.title,thought:draft.thought,direction:draft.direction,at,isPublic:true,images:[{id:imageId,name:'chart.png'}],sourceLanguage:'ru',invalidationLevel:null,
  }};
  process.env.OWNER_ORIGIN=config.appOrigin;
  process.env.POSITIONS_WRITES_ENABLED='1';
  process.env.OWNER_PASSWORD_HASH='scrypt$'+'a'.repeat(32)+'$'+'b'.repeat(128);
  const token=randomBytes(32).toString('base64url');
  const digest=value=>createHash('sha256').update(value).digest('hex');
  await db.pool.query("insert into owner_sessions(token_hash,credential_hash,expires_at) values($1,$2,clock_timestamp()+interval '1 hour')",
    [digest(token),digest(process.env.OWNER_PASSWORD_HASH)]);
  const submit=(cookie,origin=config.appOrigin,instrumentId=draft.instrument)=>{
    const body=new FormData();
    body.set('command',JSON.stringify({...command,instrumentId}));
    body.set('image:'+imageId,new Blob([Buffer.from('89504e470d0a1a0a','hex')]),'chart.png');
    return POST(new Request(config.appOrigin+'/api/journal/notion?'+new URLSearchParams({page,draft:draft.id}),{
      method:'POST',headers:{origin,...(cookie?{cookie:'mr_owner='+cookie}:{})},body,
    }));
  };
  assert.equal((await submit(null)).status,403);
  assert.equal((await submit(token,'http://127.0.0.1:1111')).status,403);
  assert.equal((await submit(token,config.appOrigin,'eur-gbp')).status,400);
  const response=await submit(token);
  assert.equal(response.status,200);
  const saved=await response.json();
  assert.equal(saved.publicationRequested,false);
  assert.equal(saved.idea.isPublic,false);
  assert.equal(saved.idea.images[0].publication.approved,false);
  assert.equal((await (await submit(token)).json()).idea.id,saved.idea.id);
  assert.equal((await savedNotionIdea(draft.id)).id,saved.idea.id);
  assert.deepEqual((await readJournal(draft.instrument,'2026-11',false)).ideas,[]);
  assert.equal((await db.pool.query("select count(*)::int n from fx_tracker_cache where transport='author-translation' or key='public:request'")).rows[0].n,0);
  const frozen=JSON.stringify(await readNotionImport(page));
  const rows=await readNotionImports(),row=rows.find(r=>r.draft.id===draft.id);
  assert.equal(row.idea.id,saved.idea.id);assert.equal(row.draft.instrument,draft.instrument);assert(row.captured_at instanceof Date);
  const links=await readNotionIdeaLinks([saved.idea.id]);assert(links[saved.idea.id].includes('draft='+draft.id));assert(links[saved.idea.id].endsWith('source=1'));
  const {GET}=await load('app/api/journal/route.ts'),url=config.appOrigin+'/api/journal?instrument=eur-usd&month=2026-11';
  const ownerRead=await GET(new Request(url,{headers:{cookie:'mr_owner='+token}}));assert.equal(ownerRead.status,200);assert.equal((await ownerRead.json()).notionImports[saved.idea.id],links[saved.idea.id]);
  const guestRead=await GET(new Request(url));assert.equal(guestRead.status,200);assert.equal(Object.hasOwn(await guestRead.json(),'notionImports'),false);
  const before=(await db.pool.query('select content from position_dashboards where create_key=$1',[draft.id])).rows;
  command.input.title+=' changed';assert.equal((await submit(token)).status,409);
  assert.deepEqual((await db.pool.query('select content from position_dashboards where create_key=$1',[draft.id])).rows,before);
  assert.equal(JSON.stringify(await readNotionImport(page)),frozen);
  console.log('Notion import PASS: pair selected at send, second pair added independently, no duplicates, known-time Daily, private idea.');
} finally {
  await db.close();
  await globalThis.macroPool?.end();
}
