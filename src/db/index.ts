import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function buildPoolConfig(): PoolConfig {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const useSsl =
    process.env.PGSSLMODE === 'require' || process.env.SQL_SSL === 'true';

  if (databaseUrl) {
    return {
      connectionString: databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 4000,
    };
  }

  const host = process.env.SQL_HOST || process.env.PGHOST || 'localhost';
  const port = Number(process.env.SQL_PORT || process.env.PGPORT || 5432);
  const user = process.env.SQL_USER || process.env.PGUSER || 'postgres';
  const password = process.env.SQL_PASSWORD ?? process.env.PGPASSWORD;
  const database = process.env.SQL_DB_NAME || process.env.PGDATABASE || 'oni_dashboard';

  return {
    host,
    port: host.startsWith('/') ? undefined : port,
    user,
    password,
    database,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 4000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
