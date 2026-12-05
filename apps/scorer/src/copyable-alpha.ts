import type { ClosedPosition, CopyableAlphaWindow, PoolPricePoint } from './types.js';

const REFERENCE_COPY_ORDER_USD = 500;

/**
 * Exact slippage formula from docs/05-scoring-and-antiscam.md:
 * copy_entry_price(Δ) = price(t0 + Δ) * (1 + 500 / max(pool_lp_usd, 1000))
 * copy_exit_price(Δ)  = price(t1 + Δ) * (1 - 500 / max(pool_lp_usd, 1000))
 */
export function applyCopySlippage(
  priceUsd: number,
  poolLpUsd: number,
  side: 'BUY' | 'SELL'
): number {
  const slip = REFERENCE_COPY_ORDER_USD / Math.max(poolLpUsd, 1000);
  return side === 'BUY' ? priceUsd * (1 + slip) : Math.max(0, priceUsd * (1 - slip));
}

function lookupPoolPriceAt(
  points: PoolPricePoint[],
  targetTs: number,
  fallbackPrice: number,
  fallbackLp: number
): { priceUsd: number; poolLpUsd: number } {
  let best: PoolPricePoint | null = null;
  for (const pt of points) {
    if (pt.timestampSec <= targetTs) {
      if (!best || pt.timestampSec >= best.timestampSec) {
        best = pt;
      }
    }
  }
  return best
    ? { priceUsd: best.priceUsd, poolLpUsd: best.poolLpUsd }
    : { priceUsd: fallbackPrice, poolLpUsd: fallbackLp };
}

export function simulateCopyableAlpha(
  positions: ClosedPosition[],
  poolTimeline: PoolPricePoint[],
  delaySec: 5 | 15 | 60
): CopyableAlphaWindow {
  if (positions.length === 0) {
    return { delaySec, copyPnlUsd: 0, copyRoiPct: 0, copyWinratePct: 0 };
  }

  const byPool = new Map<string, PoolPricePoint[]>();
  for (const pt of poolTimeline) {
    const key = pt.poolId.toLowerCase();
    const list = byPool.get(key) ?? [];
    list.push(pt);
    byPool.set(key, list);
  }

  let totalCopyPnl = 0;
  let totalCost = 0;
  let wins = 0;

  for (const pos of positions) {
    const pts = byPool.get(pos.poolId.toLowerCase()) ?? [];
    const entryRef = lookupPoolPriceAt(
      pts,
      pos.entryTs + delaySec,
      pos.entryPriceUsd,
      pos.entryPoolLpUsd
    );
    const exitRef = lookupPoolPriceAt(
      pts,
      pos.exitTs + delaySec,
      pos.exitPriceUsd,
      pos.exitPoolLpUsd
    );

    const copyEntryPrice = applyCopySlippage(entryRef.priceUsd, entryRef.poolLpUsd, 'BUY');
    const copyExitPrice = applyCopySlippage(exitRef.priceUsd, exitRef.poolLpUsd, 'SELL');

    if (copyEntryPrice <= 0) continue;
    const copyReturnRatio = (copyExitPrice - copyEntryPrice) / copyEntryPrice;
    const copyPnl = pos.costUsd * copyReturnRatio;

    totalCopyPnl += copyPnl;
    totalCost += pos.costUsd;
    if (copyPnl > 0) wins += 1;
  }

  return {
    delaySec,
    copyPnlUsd: totalCopyPnl,
    copyRoiPct: totalCost > 0 ? (totalCopyPnl / totalCost) * 100 : 0,
    copyWinratePct: (wins / positions.length) * 100,
  };
}
