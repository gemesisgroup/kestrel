import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';

export type KestrelDb = ReturnType<typeof createDb>['db'];

export function createDb(connectionString?: string) {
  const pool = new pg.Pool({
    connectionString:
      connectionString ?? process.env.DATABASE_URL ?? 'postgresql://kestrel:kestrel@localhost:5432/kestrel',
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  const db = drizzle(pool, { schema });
  return { db, pool };
}

export * from './schema.js';
