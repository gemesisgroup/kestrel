import type { ClosedPosition, FifoPnlSummary, SwapRecord } from './types.js';

interface Lot {
  qty: number;
  unitCostUsd: number;
  entryTs: number;
  entryPriceUsd: number;
  entryPoolLpUsd: number;
  poolId: string;
  tokenHasLiveSite: boolean;
  tokenIsRugged: boolean;
}

/**
 * Honest FIFO PnL engine.
 * Sells exceeding bought FIFO lots are treated as UNTRACKED_INFLOW (airdrops/free transfers)
 * and NEVER inflate realized PnL.
 */
export function computeFifoPnl(swaps: SwapRecord[]): FifoPnlSummary {
  const sorted = [...swaps].sort(
    (a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex || a.timestampSec - b.timestampSec
  );

  const lotsByToken = new Map<string, Lot[]>();
  const closedPositions: ClosedPosition[] = [];
  let untrackedSellCount = 0;
  let totalBuyUsd = 0;
  let totalSellUsd = 0;
  const tokenPnl = new Map<string, number>();
  const uniqueTokens = new Set<string>();

  for (const s of sorted) {
    const token = s.tokenAddress.toLowerCase();
    uniqueTokens.add(token);

    if (s.side === 'BUY') {
      totalBuyUsd += s.amountUsd;
      if (s.amountToken <= 0) continue;
      const lots = lotsByToken.get(token) ?? [];
      lots.push({
        qty: s.amountToken,
        unitCostUsd: s.amountUsd / s.amountToken,
        entryTs: s.timestampSec,
        entryPriceUsd: s.priceUsd,
        entryPoolLpUsd: s.poolLpUsd,
        poolId: s.poolId,
        tokenHasLiveSite: s.tokenHasLiveSite,
        tokenIsRugged: s.tokenIsRugged,
      });
      lotsByToken.set(token, lots);
    } else {
      totalSellUsd += s.amountUsd;
      if (s.amountToken <= 0) continue;
      const lots = lotsByToken.get(token) ?? [];
      let remaining = s.amountToken;
      const unitSellUsd = s.amountUsd / s.amountToken;

      let matchedQty = 0;
      let fifoCostUsd = 0;
      let weightedEntryTs = 0;
      let weightedEntryPrice = 0;
      let weightedEntryLp = 0;
      let refPoolId = s.poolId;
      let refLiveSite = s.tokenHasLiveSite;
      let refRugged = s.tokenIsRugged;

      while (remaining > 1e-12 && lots.length > 0) {
        const lot = lots[0];
        const take = Math.min(remaining, lot.qty);
        fifoCostUsd += take * lot.unitCostUsd;
        weightedEntryTs += take * lot.entryTs;
        weightedEntryPrice += take * lot.entryPriceUsd;
        weightedEntryLp += take * lot.entryPoolLpUsd;
        refPoolId = lot.poolId;
        refLiveSite = lot.tokenHasLiveSite;
        refRugged = lot.tokenIsRugged;
        matchedQty += take;
        lot.qty -= take;
        remaining -= take;
        if (lot.qty <= 1e-12) {
          lots.shift();
        }
      }

      if (remaining > 1e-9) {
        // Untracked inflow (airdrop / free transfer) — intentionally ignored from PnL
        untrackedSellCount += 1;
      }

      if (matchedQty > 1e-12) {
        const matchedProceeds = matchedQty * unitSellUsd;
        const realized = matchedProceeds - fifoCostUsd;
        const avgEntryTs = Math.round(weightedEntryTs / matchedQty);
        closedPositions.push({
          tokenAddress: token,
          poolId: refPoolId,
          entryTs: avgEntryTs,
          exitTs: s.timestampSec,
          holdSec: Math.max(0, s.timestampSec - avgEntryTs),
          qty: matchedQty,
          costUsd: fifoCostUsd,
          proceedsUsd: matchedProceeds,
          realizedPnlUsd: realized,
          entryPriceUsd: weightedEntryPrice / matchedQty,
          exitPriceUsd: s.priceUsd,
          entryPoolLpUsd: weightedEntryLp / matchedQty,
          exitPoolLpUsd: s.poolLpUsd,
          tokenHasLiveSite: refLiveSite,
          tokenIsRugged: refRugged,
        });
        tokenPnl.set(token, (tokenPnl.get(token) ?? 0) + realized);
      }
    }
  }

  const realizedPnlUsd = closedPositions.reduce((acc, p) => acc + p.realizedPnlUsd, 0);
  const closedCostUsd = closedPositions.reduce((acc, p) => acc + p.costUsd, 0);
  const roiPct = closedCostUsd > 0 ? (realizedPnlUsd / closedCostUsd) * 100 : 0;

  const wins = closedPositions.filter((p) => p.realizedPnlUsd > 0).length;
  const winratePct = closedPositions.length > 0 ? (wins / closedPositions.length) * 100 : 0;

  const holds = closedPositions.map((p) => p.holdSec).sort((a, b) => a - b);
  const medianHoldSec =
    holds.length === 0
      ? 0
      : holds.length % 2 === 1
        ? holds[Math.floor(holds.length / 2)]
        : Math.round((holds[holds.length / 2 - 1] + holds[holds.length / 2]) / 2);

  // Max drawdown across cumulative realized equity curve
  let equity = 0;
  let peak = 0;
  let maxDd = 0;
  for (const pos of closedPositions) {
    equity += pos.realizedPnlUsd;
    if (equity > peak) peak = equity;
    if (peak > 0) {
      const dd = ((peak - equity) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }
  }

  const profitableTokensCount = [...tokenPnl.values()].filter((v) => v > 0).length;

  return {
    closedPositions,
    untrackedSellCount,
    totalBuyUsd,
    totalSellUsd,
    realizedPnlUsd,
    roiPct,
    winratePct,
    medianHoldSec,
    maxDrawdownPct: Math.min(100, maxDd),
    tokensTraded: uniqueTokens.size,
    profitableTokensCount,
  };
}
