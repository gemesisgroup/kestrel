import type Redis from 'ioredis';
import { eq } from 'drizzle-orm';
import { indexedBlocks, pools, swaps, tokens, type KestrelDb } from '@kestrel/db';
import {
  ELYSIUM_CONTRACTS,
  normalizeAddress,
  REDIS_CHANNELS,
  REDIS_KEYS,
  type RpcPoolManager,
} from '@kestrel/shared';
import {
  decodePoolManagerLog,
  detectLaunchpadTag,
  isLpDrainEvent,
  resolveTraderAddress,
  sqrtPriceX96ToPrice,
} from './decoder.js';
import { computeBlocksSinceInit } from './dev-detector.js';

export interface PoolManagerSyncOptions {
  poolManagerAddress: `0x${string}`;
  hypePriceUsd?: number;
  initialBlockRange?: bigint;
}

const QUOTE_SET = new Set<string>([
  ELYSIUM_CONTRACTS.ZERO,
  ELYSIUM_CONTRACTS.USDC,
  ELYSIUM_CONTRACTS.KNTQ,
  ELYSIUM_CONTRACTS.KHYPE,
]);

/**
 * Stream A: Syncs Uniswap v4 PoolManager events (Initialize, Swap, ModifyLiquidity)
 * with adaptive blockRange backoff and Redis PubSub live broadcasting.
 */
export async function syncPoolManagerWindow(
  rpc: RpcPoolManager,
  db: KestrelDb,
  redis: Redis | null,
  fromBlock: bigint,
  toBlock: bigint,
  opts: PoolManagerSyncOptions
): Promise<{ eventsProcessed: number; swapsInserted: number; poolsInitialized: number }> {
  let current = fromBlock;
  let step = opts.initialBlockRange ?? 500n;
  let eventsProcessed = 0;
  let swapsInserted = 0;
  let poolsInitialized = 0;

  while (current <= toBlock) {
    const end = current + step - 1n > toBlock ? toBlock : current + step - 1n;
    try {
      const logs = await rpc.execute((client) =>
        client.getLogs({
          address: opts.poolManagerAddress,
          fromBlock: current,
          toBlock: end,
        })
      );

      for (const rawLog of logs) {
        const decoded = decodePoolManagerLog({
          data: rawLog.data,
          topics: rawLog.topics,
        });
        if (!decoded || rawLog.blockNumber === null || !rawLog.transactionHash) continue;
        eventsProcessed += 1;

        const block = await rpc.execute((client) =>
          client.getBlock({ blockNumber: rawLog.blockNumber! })
        );
        const blockTs = new Date(Number(block.timestamp) * 1000);

        await db
          .insert(indexedBlocks)
          .values({
            blockNumber: rawLog.blockNumber,
            blockHash: block.hash ?? '0x'.padEnd(66, '0'),
            parentHash: block.parentHash,
            blockTimestamp: blockTs,
          })
          .onConflictDoNothing();

        if (decoded.type === 'Initialize') {
          const quoteIs0 = QUOTE_SET.has(decoded.currency0);
          const tokenAddress = quoteIs0 ? decoded.currency1 : decoded.currency0;
          const quoteAddress = quoteIs0 ? decoded.currency0 : decoded.currency1;
          const launchpadTag = detectLaunchpadTag(decoded.hooks);

          await db
            .insert(tokens)
            .values({
              address: tokenAddress,
              createdBlock: rawLog.blockNumber,
              createdAt: blockTs,
            })
            .onConflictDoNothing();

          await db
            .insert(pools)
            .values({
              poolId: decoded.poolId,
              tokenAddress,
              quoteAddress,
              hookAddress: decoded.hooks,
              launchpadTag,
              feeTier: decoded.fee,
              tickSpacing: decoded.tickSpacing,
              initBlock: rawLog.blockNumber,
              initTimestamp: blockTs,
              initTxHash: rawLog.transactionHash.toLowerCase(),
            })
            .onConflictDoNothing();

          poolsInitialized += 1;

          if (redis) {
            await redis.publish(
              REDIS_CHANNELS.DEV_MODE_POOLS,
              JSON.stringify({
                event: 'DEV_POOL_INIT',
                poolId: decoded.poolId,
                token: tokenAddress,
                quote: quoteAddress,
                hook: decoded.hooks,
                launchpad: launchpadTag,
                initBlock: rawLog.blockNumber.toString(),
                timestamp: blockTs.toISOString(),
              })
            );
          }
        } else if (decoded.type === 'Swap') {
          const [poolRow] = await db
            .select()
            .from(pools)
            .where(eq(pools.poolId, decoded.poolId))
            .limit(1);
          if (!poolRow) continue;

          const tx = await rpc.execute((client) =>
            client.getTransaction({ hash: rawLog.transactionHash! })
          );
          const trader = resolveTraderAddress({
            txFrom: tx.from,
            swapSender: decoded.sender,
          });

          const priceQuote = sqrtPriceX96ToPrice(decoded.sqrtPriceX96);
          const hypeUsd = opts.hypePriceUsd ?? 24;
          const priceUsd =
            poolRow.quoteAddress === ELYSIUM_CONTRACTS.USDC ? priceQuote : priceQuote * hypeUsd;
          const side = decoded.amount0 < 0n ? 'BUY' : 'SELL';
          const amountToken = Math.abs(Number(decoded.amount0)) / 1e18;
          const amountQuote = Math.abs(Number(decoded.amount1)) / 1e18;
          const amountUsd = amountQuote * (poolRow.quoteAddress === ELYSIUM_CONTRACTS.USDC ? 1 : hypeUsd);
          const blocksSinceInit = computeBlocksSinceInit(rawLog.blockNumber, poolRow.initBlock);

          await db
            .insert(swaps)
            .values({
              txHash: rawLog.transactionHash.toLowerCase(),
              logIndex: Number(rawLog.logIndex ?? 0),
              blockNumber: rawLog.blockNumber,
              blockTimestamp: blockTs,
              poolId: decoded.poolId,
              tokenAddress: normalizeAddress(poolRow.tokenAddress),
              traderAddress: trader,
              side,
              amountToken: amountToken.toFixed(18),
              amountQuote: amountQuote.toFixed(18),
              amountUsd: amountUsd.toFixed(4),
              priceUsd: priceUsd.toFixed(18),
              poolLpUsd: poolRow.liquidityUsd,
              blocksSinceInit,
            })
            .onConflictDoNothing();

          swapsInserted += 1;

          if (redis) {
            await redis.sadd(REDIS_KEYS.DIRTY_WALLETS, trader);
            await redis.publish(
              REDIS_CHANNELS.CLEAN_SWAPS,
              JSON.stringify({
                event: 'SWAP',
                poolId: decoded.poolId,
                tokenAddress: poolRow.tokenAddress,
                traderAddress: trader,
                side,
                amountUsd,
                priceUsd,
                blocksSinceInit,
                timestamp: blockTs.toISOString(),
              })
            );
          }
        } else if (decoded.type === 'ModifyLiquidity') {
          const [poolRow] = await db
            .select()
            .from(pools)
            .where(eq(pools.poolId, decoded.poolId))
            .limit(1);
          if (!poolRow) continue;

          const approxBefore = BigInt(Math.max(1, Math.round(Number(poolRow.liquidityUsd))));
          if (isLpDrainEvent(approxBefore, decoded.liquidityDelta)) {
            await db
              .update(pools)
              .set({ lpDrained: true, lpDrainedAt: blockTs, updatedAt: new Date() })
              .where(eq(pools.poolId, decoded.poolId));
          }
        }
      }

      current = end + 1n;
    } catch (err) {
      if (step > 50n) {
        step = step / 2n;
        continue;
      }
      throw err;
    }
  }

  return { eventsProcessed, swapsInserted, poolsInitialized };
}
