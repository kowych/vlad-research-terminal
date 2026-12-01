// Safe SQL reproduction of the 27 October retained inputs. No provider/model transport.
import {randomUUID} from 'node:crypto';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const api=await import(moduleUrl(new URL('../../lib/research/monetary-support.server.ts',import.meta.url)));
const {calendarMonthShift}=await import('../../lib/research/fundamental-pair-study.mjs');
export async function manual27Policy(db,at=new Date()){
 const today=at.toISOString().slice(0,10),shift=n=>calendarMonthShift(today,n),old=new Date(+at-18*3600000).toISOString(),known=new Date(+at-3600000).toISOString(),stale=new Date(+at-6*86400000).toISOString();
 const ago=n=>new Date(Date.parse(today+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
 const sourceIds={};for(const slug of ['bis-policy-rates','ecb-data-portal','reserve-bank-australia-data','reserve-bank-new-zealand-data'])sourceIds[slug]=(await db.query("insert into sources(slug,name,tier,source_type,base_url) values($1,$1,1,'official','https://fixture.invalid') returning id",[slug])).rows[0].id;
 const indicator=(await db.query("insert into indicators(slug,name,category,unit,frequency) values('policy-benchmark-rate','Policy rate','policy','percent per annum','daily') returning id")).rows[0].id;
 const series={};
 for(const [index,[country,currency]] of [['US','USD'],['GB','GBP'],['NZ','NZD'],['JP','JPY'],['AU','AUD'],['CA','CAD'],['CH','CHF'],['PL','PLN'],[null,'EUR']].entries()){
  const cid=country?(await db.query('insert into countries(iso2,name,currency_code) values($1::text,$1::text,$2) returning id',[country,currency])).rows[0].id:null;
  const economy=(await db.query('insert into economies(slug,name,kind,country_id,currency_code) values($1,$1,$2,$3,$4) returning id',[country?.toLowerCase()??'euro-area',country?'country':'currency-union',cid,currency])).rows[0].id;
  const source=currency==='EUR'?'ecb-data-portal':currency==='AUD'?'reserve-bank-australia-data':'bis-policy-rates',external=currency==='EUR'?'FM.B.U2.EUR.4F.KR.DFR.LEV':currency==='AUD'?'FIRMMCRTD':'D.'+country,dataset=currency==='EUR'?'ecb:dfr':currency==='AUD'?'rba:https://www.rba.gov.au/statistics/tables/csv/f1-data.csv':'bis:cbpol:'+country;
  const create=async(src,ext,key,check,status,latest)=>{
   const sid=(await db.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) values($1,$2,$3,$4,'percent per annum','daily') returning id",[sourceIds[src],indicator,cid,ext])).rows[0].id;
   await db.query('insert into economy_source_series(source_series_id,economy_id) values($1,$2)',[sid,economy]);
   await db.query("insert into macro_series_refresh_state(source_series_id,dataset_key,status,checked_at) values($1,$2,$3,$4)",[sid,key,status,check]);
   await db.query("insert into macro_dataset_refresh_state(dataset_key,status,checked_at,attempted_at,next_check_at) values($1,$2,$3,$3,$4)",[key,status,check,new Date(Date.parse(check)+86400000).toISOString()]);
   const snapshot=(await db.query("insert into macro_dataset_snapshots(dataset_key,source_url,content_hash,payload,known_at) values($1,'https://fixture.invalid',$2,'{}',$3) returning id",[key,randomUUID().replaceAll('-','').repeat(2),known])).rows[0].id;
   for(const date of [latest,shift(-1),shift(-6),shift(-7),shift(-12)])await db.query('insert into observations(source_series_id,period_start,value,ingested_at,raw_payload) values($1,$2,$3,$4,$5)',[sid,date,1+index*.5,known,{snapshotIds:[snapshot]}]);
   return sid;
  };
  series[currency]=await create(source,external,dataset,old,'unchanged',currency==='NZD'?ago(11):ago(1));
  if(currency==='NZD')series.nativeNZ=await create('reserve-bank-new-zealand-data','INM.DP1.N','rbnz:b2-daily-ocr',stale,'failed',ago(7));
 }
 return {
  board:()=>api.readMonetaryBoardFromClient(db),
  reset:async()=>{await db.query("update macro_dataset_refresh_state set failures=0,status='unchanged',attempted_at=$1,checked_at=$1,next_check_at=$2 where dataset_key='bis:cbpol:NZ'",[old,new Date(Date.parse(old)+86400000).toISOString()]);},
  renew:async success=>{const checked=new Date(Date.now()-1000).toISOString();await db.query("update macro_dataset_refresh_state set attempted_at=$1,checked_at=$1,status='unchanged',failures=0,next_check_at=$1::timestamptz+interval '1 day' where dataset_key='bis:cbpol:NZ'",[checked]);await db.query("update macro_series_refresh_state set checked_at=$2,status='unchanged' where source_series_id=$1",[series.NZD,checked]);if(success)await db.query('insert into observations(source_series_id,period_start,value,ingested_at,raw_payload) select source_series_id,$2,value,$3,raw_payload from observations where source_series_id=$1 order by period_start desc limit 1',[series.NZD,ago(1),checked]);},
  publish:async()=>{const p=await api.collectMonetaryPacket(db);if(p.issues.length)throw Error('AI must not run with blocked real policy inputs');await db.query("insert into fundamental_ranking_publications(run_id,content_hash,payload,published_at) values($1,$2,$3,$4)",[randomUUID(),randomUUID().replaceAll('-','').repeat(2),{kind:'monetary-support',methodHash:p.methodHash,fingerprint:p.fingerprint,rows:p.rows},new Date(Date.now()-1000).toISOString()]);}
 };
}
