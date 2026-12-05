import type Redis from 'ioredis';
import { fundingEdges, type KestrelDb } from '@kestrel/db';
import { KNOWN_BRIDGES, normalizeAddress, REDIS_CHANNELS } from '@kestrel/shared';

export interface FundingTransferInput {
  funderAddress: string;
  fundedAddress: string;
  assetSymbol: 'HYPE' | 'WHYPE' | 'USDC' | 'KNTQ';
  amountUsd: number;
  txHash: string;
  blockTimestamp: Date;
}

export function shouldRecordFundingEdge(input: FundingTransferInput): boolean {
  const funder = normalizeAddress(input.funderAddress);
  const funded = normalizeAddress(input.fundedAddress);
  if (funder === funded) return false;
  if (KNOWN_BRIDGES.has(funder)) return false;
  if (input.amountUsd < 5) return false;
  return true;
}

/**
 * Stream C: records incoming HYPE / WHYPE / USDC / KNTQ funding edges
 * and publishes fresh-wallet events to Redis PubSub.
 */
export async function recordFundingEdge(
  db: KestrelDb,
  redis: Redis | null,
  input: FundingTransferInput
): Promise<boolean> {
  if (!shouldRecordFundingEdge(input)) return false;

  const funder = normalizeAddress(input.funderAddress);
  const funded = normalizeAddress(input.fundedAddress);

  await db
    .insert(fundingEdges)
    .values({
      funderAddress: funder,
      fundedAddress: funded,
      assetSymbol: input.assetSymbol,
      amountUsd: input.amountUsd.toFixed(2),
      txHash: input.txHash.toLowerCase(),
      blockTimestamp: input.blockTimestamp,
    })
    .onConflictDoNothing();

  if (redis) {
    await redis.publish(
      REDIS_CHANNELS.FRESH_WALLETS,
      JSON.stringify({
        event: 'FUNDING_EDGE',
        funderAddress: funder,
        fundedAddress: funded,
        assetSymbol: input.assetSymbol,
        amountUsd: input.amountUsd,
        txHash: input.txHash.toLowerCase(),
        timestamp: input.blockTimestamp.toISOString(),
      })
    );
  }

  return true;
}
