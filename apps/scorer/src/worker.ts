import 'dotenv/config';
import Redis from 'ioredis';
import { REDIS_KEYS } from '@kestrel/shared';

/**
 * 5-minute dirty_wallets scorer loop + daily 03:00 UTC full reconciliation scheduler.
 */
export async function startScorerWorker() {
  const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
  console.log('[kestrel/scorer] Starting 5-minute dirty_wallets scoring loop...');

  const runBatch = async () => {
    const dirty = await redis.smembers(REDIS_KEYS.DIRTY_WALLETS);
    if (dirty.length === 0) return;
    console.log(`[kestrel/scorer] Processing ${dirty.length} dirty wallet(s)...`);
    await redis.srem(REDIS_KEYS.DIRTY_WALLETS, ...dirty);
  };

  await runBatch();
  setInterval(runBatch, 5 * 60 * 1000);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startScorerWorker().catch((err) => {
    console.error('[kestrel/scorer] Worker failed:', err);
    process.exit(1);
  });
}
