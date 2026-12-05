import 'dotenv/config';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const { db, pool } = createDb();
  const migrationsFolder = path.resolve(__dirname, '../drizzle');
  console.log(`[kestrel/db] Running migrations from ${migrationsFolder}...`);
  await migrate(db, { migrationsFolder });
  console.log('[kestrel/db] Migrations completed successfully.');
  await pool.end();
}

main().catch((err) => {
  console.error('[kestrel/db] Migration failed:', err);
  process.exit(1);
});
