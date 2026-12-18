import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    (process.env['DATABASE_URL'] && process.env['DATABASE_URL'].trim()) ||
      (process.env['SQL_HOST'] && process.env['SQL_HOST'].trim()),
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = process.env['DATABASE_URL'];
    const poolConfig: PoolConfig = databaseUrl
      ? {
          connectionString: databaseUrl,
          max: 10,
          connectionTimeoutMillis: 8000,
          ssl: databaseUrl.includes('sslmode=disable')
            ? undefined
            : databaseUrl.includes('sslmode=') ||
                (!databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1'))
              ? { rejectUnauthorized: false }
              : undefined,
        }
      : {
          host: process.env['SQL_HOST'],
          user: process.env['SQL_USER'],
          password: process.env['SQL_PASSWORD'],
          database: process.env['SQL_DB_NAME'],
          max: 10,
          connectionTimeoutMillis: 8000,
        };

    global._postgresPool = new Pool(poolConfig);

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
export { pool };
