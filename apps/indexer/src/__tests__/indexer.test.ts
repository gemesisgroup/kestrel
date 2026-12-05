import { describe, expect, it } from 'vitest';
import { encodeEventTopics, encodeAbiParameters, type Hex } from 'viem';
import { ELYSIUM_CONTRACTS, POOL_MANAGER_ABI } from '@kestrel/shared';
import {
  decodePoolManagerLog,
  isLpDrainEvent,
  resolveTraderAddress,
  sqrtPriceX96ToPrice,
} from '../decoder.js';
import { detectReorg } from '../reorg.js';
import { isPlatformTickerClone } from '../metadata-enricher.js';
import { shouldRecordFundingEdge } from '../funding-graph-sync.js';
import { computeBlocksSinceInit, isZeroBlockSniperWindow } from '../dev-detector.js';

describe('Elysium 99901 PoolManager Decoder & Indexer Core', () => {
  const poolId = ('0x' + 'ab'.repeat(32)) as Hex;

  it('decodes Uniswap v4 Initialize event accurately', () => {
    const topics = encodeEventTopics({
      abi: POOL_MANAGER_ABI,
      eventName: 'Initialize',
      args: {
        id: poolId,
        currency0: ELYSIUM_CONTRACTS.USDC,
        currency1: ELYSIUM_CONTRACTS.KNTQ,
      },
    });
    const data = encodeAbiParameters(
      [
        { type: 'uint24' },
        { type: 'int24' },
        { type: 'address' },
        { type: 'uint160' },
        { type: 'int24' },
      ],
      [3000, 60, ELYSIUM_CONTRACTS.ZERO, 79228162514264337593543950336n, 0]
    );

    const decoded = decodePoolManagerLog({ data, topics: topics as Hex[] });
    expect(decoded?.type).toBe('Initialize');
    if (decoded?.type === 'Initialize') {
      expect(decoded.poolId).toBe(poolId);
      expect(decoded.currency0).toBe(ELYSIUM_CONTRACTS.USDC);
      expect(decoded.currency1).toBe(ELYSIUM_CONTRACTS.KNTQ);
      expect(decoded.fee).toBe(3000);
      expect(sqrtPriceX96ToPrice(decoded.sqrtPriceX96)).toBeCloseTo(1, 5);
    }
  });

  it('decodes Uniswap v4 Swap event accurately', () => {
    const sender = '0x1111111111111111111111111111111111111111' as const;
    const topics = encodeEventTopics({
      abi: POOL_MANAGER_ABI,
      eventName: 'Swap',
      args: { id: poolId, sender },
    });
    const data = encodeAbiParameters(
      [
        { type: 'int128' },
        { type: 'int128' },
        { type: 'uint160' },
        { type: 'uint128' },
        { type: 'int24' },
        { type: 'uint24' },
      ],
      [-1000000000000000000n, 500000000000000000n, 79228162514264337593543950336n, 99999n, 10, 3000]
    );

    const decoded = decodePoolManagerLog({ data, topics: topics as Hex[] });
    expect(decoded?.type).toBe('Swap');
    if (decoded?.type === 'Swap') {
      expect(decoded.sender).toBe(sender);
      expect(decoded.amount0).toBe(-1000000000000000000n);
      expect(decoded.amount1).toBe(500000000000000000n);
    }
  });

  it('decodes ModifyLiquidity and detects >80% LP drain', () => {
    const sender = '0x2222222222222222222222222222222222222222' as const;
    const salt = ('0x' + '00'.repeat(32)) as Hex;
    const topics = encodeEventTopics({
      abi: POOL_MANAGER_ABI,
      eventName: 'ModifyLiquidity',
      args: { id: poolId, sender },
    });
    const data = encodeAbiParameters(
      [{ type: 'int24' }, { type: 'int24' }, { type: 'int256' }, { type: 'bytes32' }],
      [-600, 600, -9000n, salt]
    );

    const decoded = decodePoolManagerLog({ data, topics: topics as Hex[] });
    expect(decoded?.type).toBe('ModifyLiquidity');
    if (decoded?.type === 'ModifyLiquidity') {
      expect(isLpDrainEvent(10000n, decoded.liquidityDelta)).toBe(true);
      expect(isLpDrainEvent(10000n, -2000n)).toBe(false);
    }
  });

  it('detects chain reorg when parentHash mismatches last indexed blockHash', () => {
    const last = {
      blockNumber: 17422100n,
      blockHash: '0x' + 'aa'.repeat(32),
      parentHash: '0x' + '99'.repeat(32),
      blockTimestamp: new Date(),
    };
    const nextForked = {
      blockNumber: 17422101n,
      blockHash: '0x' + 'cc'.repeat(32),
      parentHash: '0x' + 'bb'.repeat(32),
      blockTimestamp: new Date(),
    };
    const res = detectReorg(last, nextForked);
    expect(res.reorgDetected).toBe(true);
    expect(res.rollbackFromBlock).toBe(17422100n);
  });

  it('resolves real trader behind router & flags platform ticker clones', () => {
    const router = '0x3333333333333333333333333333333333333333';
    const user = '0x4444444444444444444444444444444444444444';
    expect(
      resolveTraderAddress({
        txFrom: router,
        swapSender: router,
        transferRecipients: [user],
        knownRouters: new Set([router]),
      })
    ).toBe(user);

    expect(isPlatformTickerClone('KNTQ', ELYSIUM_CONTRACTS.KNTQ)).toBe(false);
    expect(isPlatformTickerClone('KNTQ', '0x9999999999999999999999999999999999999999')).toBe(true);
  });

  it('filters known bridges in funding graph and flags 0-block sniper window', () => {
    expect(
      shouldRecordFundingEdge({
        funderAddress: '0x0000000000000000000000000000000000000064',
        fundedAddress: '0x5555555555555555555555555555555555555555',
        assetSymbol: 'HYPE',
        amountUsd: 500,
        txHash: '0x' + '11'.repeat(32),
        blockTimestamp: new Date(),
      })
    ).toBe(false);

    expect(computeBlocksSinceInit(102n, 100n)).toBe(2);
    expect(isZeroBlockSniperWindow(2)).toBe(true);
    expect(isZeroBlockSniperWindow(15)).toBe(false);
  });
});
