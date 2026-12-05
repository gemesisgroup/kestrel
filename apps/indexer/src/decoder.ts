import { decodeEventLog, type Hex } from 'viem';
import {
  ELYSIUM_CONTRACTS,
  normalizeAddress,
  POOL_MANAGER_ABI,
} from '@kestrel/shared';

export interface DecodedInitialize {
  type: 'Initialize';
  poolId: Hex;
  currency0: `0x${string}`;
  currency1: `0x${string}`;
  fee: number;
  tickSpacing: number;
  hooks: `0x${string}`;
  sqrtPriceX96: bigint;
  tick: number;
}

export interface DecodedSwap {
  type: 'Swap';
  poolId: Hex;
  sender: `0x${string}`;
  amount0: bigint;
  amount1: bigint;
  sqrtPriceX96: bigint;
  liquidity: bigint;
  tick: number;
  fee: number;
}

export interface DecodedModifyLiquidity {
  type: 'ModifyLiquidity';
  poolId: Hex;
  sender: `0x${string}`;
  tickLower: number;
  tickUpper: number;
  liquidityDelta: bigint;
  salt: Hex;
}

export type DecodedPoolEvent = DecodedInitialize | DecodedSwap | DecodedModifyLiquidity;

export function decodePoolManagerLog(log: {
  data: Hex;
  topics: readonly Hex[];
}): DecodedPoolEvent | null {
  if (log.topics.length === 0) return null;
  try {
    const decoded = decodeEventLog({
      abi: POOL_MANAGER_ABI,
      data: log.data,
      topics: log.topics as [Hex, ...Hex[]],
      strict: false,
    });

    if (decoded.eventName === 'Initialize') {
      const a = decoded.args as {
        id: Hex;
        currency0: string;
        currency1: string;
        fee: number;
        tickSpacing: number;
        hooks: string;
        sqrtPriceX96: bigint;
        tick: number;
      };
      return {
        type: 'Initialize',
        poolId: a.id.toLowerCase() as Hex,
        currency0: normalizeAddress(a.currency0),
        currency1: normalizeAddress(a.currency1),
        fee: Number(a.fee),
        tickSpacing: Number(a.tickSpacing),
        hooks: normalizeAddress(a.hooks),
        sqrtPriceX96: BigInt(a.sqrtPriceX96),
        tick: Number(a.tick),
      };
    }

    if (decoded.eventName === 'Swap') {
      const a = decoded.args as {
        id: Hex;
        sender: string;
        amount0: bigint;
        amount1: bigint;
        sqrtPriceX96: bigint;
        liquidity: bigint;
        tick: number;
        fee: number;
      };
      return {
        type: 'Swap',
        poolId: a.id.toLowerCase() as Hex,
        sender: normalizeAddress(a.sender),
        amount0: BigInt(a.amount0),
        amount1: BigInt(a.amount1),
        sqrtPriceX96: BigInt(a.sqrtPriceX96),
        liquidity: BigInt(a.liquidity),
        tick: Number(a.tick),
        fee: Number(a.fee),
      };
    }

    if (decoded.eventName === 'ModifyLiquidity') {
      const a = decoded.args as {
        id: Hex;
        sender: string;
        tickLower: number;
        tickUpper: number;
        liquidityDelta: bigint;
        salt: Hex;
      };
      return {
        type: 'ModifyLiquidity',
        poolId: a.id.toLowerCase() as Hex,
        sender: normalizeAddress(a.sender),
        tickLower: Number(a.tickLower),
        tickUpper: Number(a.tickUpper),
        liquidityDelta: BigInt(a.liquidityDelta),
        salt: a.salt.toLowerCase() as Hex,
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Converts Uniswap v4 sqrtPriceX96 into token1-per-token0 decimal-adjusted price.
 */
export function sqrtPriceX96ToPrice(
  sqrtPriceX96: bigint,
  decimals0 = 18,
  decimals1 = 18
): number {
  if (sqrtPriceX96 <= 0n) return 0;
  const q96 = 2 ** 96;
  const ratio = Number(sqrtPriceX96) / q96;
  const rawPrice = ratio * ratio;
  const decimalAdjust = 10 ** (decimals0 - decimals1);
  return rawPrice * decimalAdjust;
}

/**
 * Detects LP_DRAINED when >80% of pool liquidity is removed in a single ModifyLiquidity event.
 */
export function isLpDrainEvent(liquidityBefore: bigint, liquidityDelta: bigint): boolean {
  if (liquidityBefore <= 0n || liquidityDelta >= 0n) return false;
  const removed = -liquidityDelta;
  return removed * 100n >= liquidityBefore * 80n;
}

/**
 * Resolves the real end-user trader address for a Uniswap v4 Swap.
 * Prefers ERC-20 Transfer recipient when tx.from is a known AA bundler / router,
 * otherwise uses tx.from directly.
 */
export function resolveTraderAddress(params: {
  txFrom: string;
  swapSender: string;
  transferRecipients?: string[];
  knownRouters?: Set<string>;
}): `0x${string}` {
  const from = normalizeAddress(params.txFrom);
  const routers = params.knownRouters ?? new Set<string>();

  if (routers.has(from) && params.transferRecipients && params.transferRecipients.length > 0) {
    const candidate = params.transferRecipients
      .map(normalizeAddress)
      .find((addr) => addr !== ELYSIUM_CONTRACTS.ZERO && !routers.has(addr));
    if (candidate) return candidate;
  }
  return from;
}

export function detectLaunchpadTag(hookAddress: string): string {
  const h = hookAddress.toLowerCase();
  if (h === ELYSIUM_CONTRACTS.ZERO) return 'vanilla_v4';
  if (h.startsWith('0x0000')) return 'hook_custom';
  return `hook_${h.slice(2, 8)}`;
}
