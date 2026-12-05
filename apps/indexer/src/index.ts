import 'dotenv/config';
import Redis from 'ioredis';
import { createDb } from '@kestrel/db';
import {
  ELYSIUM_CHAIN_ID,
  ELYSIUM_CONTRACTS,
  normalizeAddress,
  parseRpcUrls,
  RpcPoolManager,
} from '@kestrel/shared';
import { syncPoolManagerWindow } from './pool-manager-sync.js';

async function main() {
  const rpcUrls = parseRpcUrls(process.env.ELYSIUM_RPC_URLS);
  const rpc = new RpcPoolManager(rpcUrls);
  const health = await rpc.verifyAll();

  console.log(
    `[kestrel/indexer] Verified Elysium ${ELYSIUM_CHAIN_ID} RPCs: ${health
      .filter((h) => h.healthy)
      .map((h) => `${h.url} (block ${h.lastBlockNumber})`)
      .join(', ')}`
  );

  const { db } = createDb();
  const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
  const poolManagerAddress = normalizeAddress(
    process.env.ELYSIUM_POOL_MANAGER ?? ELYSIUM_CONTRACTS.POOL_MANAGER_DEFAULT
  );

  let cursor = await rpc.execute((client) => client.getBlockNumber());
  console.log(`[kestrel/indexer] Starting live 500ms loop from block ${cursor}...`);

  setInterval(async () => {
    try {
      const head = await rpc.execute((client) => client.getBlockNumber());
      if (head <= cursor) return;
      const stats = await syncPoolManagerWindow(rpc, db, redis, cursor + 1n, head, {
        poolManagerAddress,
      });
      cursor = head;
      if (stats.eventsProcessed > 0) {
        console.log(
          `[kestrel/indexer] block=${head} events=${stats.eventsProcessed} swaps=${stats.swapsInserted} pools=${stats.poolsInitialized}`
        );
      }
    } catch (err) {
      console.error('[kestrel/indexer] Live loop error:', err);
    }
  }, 500);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error('[kestrel/indexer] Fatal startup error:', err);
    process.exit(1);
  });
}

export * from './decoder.js';
export * from './reorg.js';
export * from './metadata-enricher.js';
export * from './funding-graph-sync.js';
export * from './dev-detector.js';
export * from './pool-manager-sync.js';
