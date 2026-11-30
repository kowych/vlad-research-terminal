import { Pool, type QueryResultRow } from "pg";

const globalForDatabase = globalThis as unknown as { macroPool?: Pool };

function getPool() {
  if (globalForDatabase.macroPool) return globalForDatabase.macroPool;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required to read macro data. Copy .env.local.example to .env.local.");
  const pool = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 });
  // Status polling must reuse the pool in production as well as development.
  globalForDatabase.macroPool = pool;
  return pool;
}

export async function query<T extends QueryResultRow>(text: string, values: unknown[] = []) {
  return getPool().query<T>(text, values);
}

export async function databaseTransaction<T>(work: (client: import("pg").PoolClient) => Promise<T>) {
 const client=await getPool().connect();
 try{await client.query('begin');const result=await work(client);await client.query('commit');return result;}
 catch(error){await client.query('rollback');throw error;}finally{client.release();}
}

export async function withDatabaseConnection<T>(work:(client:import("pg").PoolClient)=>Promise<T>){const client=await getPool().connect();try{return await work(client);}finally{client.release();}}
