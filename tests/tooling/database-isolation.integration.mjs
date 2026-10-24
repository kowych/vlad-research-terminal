import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import pg from 'pg';
const client=new pg.Client({connectionString:process.env.TEST_DATABASE_URL});await client.connect();
try{
 const schema='role_accept_'+randomUUID().replaceAll('-','');
 await client.query('create schema '+schema);
 await client.query(`create table ${schema}.fixture(id int)`);
 await client.query(`insert into ${schema}.fixture values(1)`);
 await client.query(`alter table ${schema}.fixture add column note text`);
 assert.equal((await client.query(`select count(*)::int n from ${schema}.fixture`)).rows[0].n,1);
 await client.query(`drop table ${schema}.fixture`); // Only this test's newly created table.
 for(const sql of ["create role test_role_creation_must_be_denied",'create database test_database_creation_must_be_denied',
  'set role research_test_owner','delete from test_identity.instance','drop schema test_identity cascade',
  "select pg_read_file('/etc/passwd')","copy (select 1) to program 'true'"]){
  await assert.rejects(client.query(sql),error=>error.code==='42501');
 }
 // Raw independent clients test HBA inside this NEW server, never the operational endpoint.
 const probe=spawnSync(process.execPath,['--input-type=module','-e',`
  import pg from 'pg';import assert from 'node:assert/strict';
  for(const [db,user] of [['postgres','research_test_runner'],['research_test','research_test_admin']]){
   const url=new URL(process.env.TEST_DATABASE_URL);url.pathname='/'+db;url.username=user;
   const c=new pg.Client({connectionString:url.href,connectionTimeoutMillis:3000});
   await assert.rejects(c.connect(),error=>error.code==='28000');await c.end();
  }
 `],{encoding:'utf8',env:process.env,timeout:15000});
 assert.equal(probe.status,0,'Dedicated-server HBA failed');
 const bad=spawnSync(process.execPath,['--input-type=module','-e',"await import('./tests/_support/database-test.mjs')"],
  {encoding:'utf8',env:{...process.env,TEST_INSTANCE_ID:randomUUID()},timeout:10000});
 assert.notEqual(bad.status,0);assert.match(bad.stderr,/identity or role|connection\/identity/);
 console.log('PASS isolated test-role DDL, denied privileges, protected marker, HBA and wrong-instance rejection. Retained '+schema);
}finally{await client.end();}
