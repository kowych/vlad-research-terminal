// Read-only shared-data inventory; stdout contains public macro metadata only.
import {createRequire} from 'node:module';
import {collectFundamentalAudit} from '../lib/research/fundamental-audit.mjs';
const require = createRequire(import.meta.url);
if (process.argv.length !== 2) {
  console.error('Usage: npm run fundamental:audit');
  process.exitCode = 1;
} else {
  require('@next/env').loadEnvConfig(process.cwd(), false, {info(){}, error(){}});
  const {Client} = require('pg');
  const client = new Client({connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000});
  try {
    if (!process.env.DATABASE_URL) throw Error('missing');
    await client.connect();
    console.log(JSON.stringify(await collectFundamentalAudit(client), null, 2));
  } catch {
    // Driver/provider messages may contain credentials. Keep them out of logs.
    console.error('Fundamental audit failed. Check PostgreSQL/schema; connection details suppressed.');
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
