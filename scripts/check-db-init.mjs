import '../tests/_support/database-test.mjs';
// CI/bootstrap ONLY: explicit local *_test database, no existing user tables.
import pg from 'pg';
import {checkEnvironment} from './check-environment.mjs';
import {initializeCurrentSchema} from '../tests/_support/current-schema.mjs';
const env=checkEnvironment(process.env);
const value=env.TEST_DATABASE_URL;
const db=new pg.Pool({connectionString:value});
try{
 const client=await db.connect();
 try{await initializeCurrentSchema(client,value);}finally{client.release();}
 console.log('Empty dedicated test database initialized.');
}finally{await db.end();}
