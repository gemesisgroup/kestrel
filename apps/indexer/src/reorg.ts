import { gte } from 'drizzle-orm';
import { fundingEdges, indexedBlocks, swaps, type KestrelDb } from '@kestrel/db';

export interface BlockHeaderRef {
  blockNumber: bigint;
  blockHash: string;
  parentHash: string;
  blockTimestamp: Date;
}

export interface ReorgCheckResult {
  reorgDetected: boolean;
  rollbackFromBlock?: bigint;
}

/**
 * Pure reorg detector: compares incoming block's parentHash against our last indexed block's hash.
 */
export function detectReorg(
  lastIndexed: BlockHeaderRef | null,
  incoming: BlockHeaderRef
): ReorgCheckResult {
  if (!lastIndexed) return { reorgDetected: false };
  if (
    incoming.blockNumber === lastIndexed.blockNumber + 1n &&
    incoming.parentHash.toLowerCase() !== lastIndexed.blockHash.toLowerCase()
  ) {
    return {
      reorgDetected: true,
      rollbackFromBlock: lastIndexed.blockNumber,
    };
  }
  return { reorgDetected: false };
}

/**
 * Rolls back swaps, funding_edges, and indexed_blocks from rollbackFromBlock onward.
 */
export async function rollbackFromBlock(db: KestrelDb, fromBlock: bigint, fromTimestamp: Date) {
  await db.delete(swaps).where(gte(swaps.blockNumber, fromBlock));
  await db.delete(fundingEdges).where(gte(fundingEdges.blockTimestamp, fromTimestamp));
  await db.delete(indexedBlocks).where(gte(indexedBlocks.blockNumber, fromBlock));
}
