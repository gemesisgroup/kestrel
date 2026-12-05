import type { WalletClassification } from '@kestrel/shared';
import { evaluateAntiScam } from './anti-scam.js';
import { simulateCopyableAlpha } from './copyable-alpha.js';
import { computeFifoPnl } from './fifo-pnl.js';
import type {
  FundingEdgeRecord,
  PoolPricePoint,
  SwapRecord,
  WalletScoreOutput,
} from './types.js';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Traverses funding_edges up to 2 hops backward to detect if this wallet
 * is a FRESH_SMART_CHILD funded by a proven top trader (score >= 70).
 */
export function findSmartParentWallet(
  walletAddress: string,
  fundingEdges: FundingEdgeRecord[],
  provenSmartScores: Map<string, number>
): string | null {
  const target = walletAddress.toLowerCase();
  const hop1Funders = fundingEdges
    .filter((e) => e.fundedAddress.toLowerCase() === target)
    .map((e) => e.funderAddress.toLowerCase());

  for (const f1 of hop1Funders) {
    if ((provenSmartScores.get(f1) ?? 0) >= 70) {
      return f1;
    }
  }

  // Hop 2 check (parent -> intermediary -> fresh child)
  for (const f1 of hop1Funders) {
    const hop2Funders = fundingEdges
      .filter((e) => e.fundedAddress.toLowerCase() === f1)
      .map((e) => e.funderAddress.toLowerCase());
    for (const f2 of hop2Funders) {
      if ((provenSmartScores.get(f2) ?? 0) >= 70) {
        return f2;
      }
    }
  }

  return null;
}

export interface ScoreWalletInput {
  walletAddress: string;
  swaps: SwapRecord[];
  poolTimeline: PoolPricePoint[];
  fundingEdges: FundingEdgeRecord[];
  provenSmartScores: Map<string, number>;
  deployedRuggedPoolsCount?: number;
  devFundedPoolDeployers?: Map<string, { deployer: string; initTimestampSec: number }>;
}

export function scoreWallet(input: ScoreWalletInput): WalletScoreOutput {
  const walletAddress = input.walletAddress.toLowerCase();
  const fifo = computeFifoPnl(input.swaps);
  const copy5s = simulateCopyableAlpha(fifo.closedPositions, input.poolTimeline, 5);
  const copy15s = simulateCopyableAlpha(fifo.closedPositions, input.poolTimeline, 15);
  const copy60s = simulateCopyableAlpha(fifo.closedPositions, input.poolTimeline, 60);

  const antiScam = evaluateAntiScam({
    walletAddress,
    swaps: input.swaps,
    closedPositionsCount: fifo.closedPositions.length,
    deployedRuggedPoolsCount: input.deployedRuggedPoolsCount ?? 0,
    devFundedPoolDeployers: input.devFundedPoolDeployers ?? new Map(),
    fundingEdges: input.fundingEdges,
  });

  const totalClosed = fifo.closedPositions.length;
  const pctTradesLiveSite =
    totalClosed > 0
      ? (fifo.closedPositions.filter((p) => p.tokenHasLiveSite).length / totalClosed) * 100
      : 0;
  const pctTradesRugged =
    totalClosed > 0
      ? (fifo.closedPositions.filter((p) => p.tokenIsRugged).length / totalClosed) * 100
      : 0;

  // Weighted Copyable Alpha Score (0..100) from docs/05-scoring-and-antiscam.md
  const sCopyRoi =
    copy15s.copyRoiPct <= 0
      ? 0
      : clamp(Math.log10(1 + copy15s.copyRoiPct) / Math.log10(1 + 250), 0, 1);
  const sCopyWr = clamp((copy15s.copyWinratePct - 25) / 60, 0, 1);
  const sConsistency = clamp(fifo.profitableTokensCount / 4, 0, 1);
  const lpFactor = clamp(antiScam.avgEntryLpUsd / 35000, 0, 1);
  const siteFactor = pctTradesLiveSite / 100;
  const sLpQuality = 0.5 * lpFactor + 0.5 * siteFactor;

  let sHoldTime = 0.5;
  if (fifo.medianHoldSec < 60) sHoldTime = 0.1;
  else if (fifo.medianHoldSec >= 300 && fifo.medianHoldSec <= 48 * 3600) sHoldTime = 1.0;
  else if (fifo.medianHoldSec > 48 * 3600) sHoldTime = 0.75;

  let pDrawdown = 0;
  if (fifo.maxDrawdownPct > 50) pDrawdown += 8;
  pDrawdown += Math.min(7, (pctTradesRugged / 100) * 15);

  const rawScore =
    35 * sCopyRoi +
    25 * sCopyWr +
    15 * sConsistency +
    15 * sLpQuality +
    10 * sHoldTime -
    pDrawdown;

  const copyableAlphaScore = antiScam.isExcluded
    ? Math.round(clamp(rawScore * 0.35, 0, 39))
    : Math.round(clamp(rawScore, 0, 100));

  const trustRaw =
    100 -
    (antiScam.reasons.includes('RUG_DEPLOYER') ? 90 : 0) -
    (antiScam.reasons.includes('DEV_LINKED') ? 70 : 0) -
    (antiScam.reasons.includes('ZERO_BLOCK_SNIPER') ? 55 : 0) -
    (antiScam.reasons.includes('MEV_SANDWICH_BOT') ? 60 : 0) -
    (antiScam.reasons.includes('WASH_CHURN_BOT') ? 65 : 0) -
    pctTradesRugged * 0.4;
  const trustScore = Math.round(clamp(trustRaw, 0, 100));

  const parentWallet = findSmartParentWallet(
    walletAddress,
    input.fundingEdges,
    input.provenSmartScores
  );

  let classification: WalletClassification = 'UNRANKED';
  if (antiScam.reasons.includes('RUG_DEPLOYER')) classification = 'RUG_DEPLOYER';
  else if (antiScam.reasons.includes('DEV_LINKED')) classification = 'DEV_LINKED';
  else if (antiScam.reasons.includes('MEV_SANDWICH_BOT')) classification = 'MEV_BOT';
  else if (antiScam.reasons.includes('ZERO_BLOCK_SNIPER')) classification = 'SNIPER_BOT';
  else if (antiScam.reasons.includes('WASH_CHURN_BOT')) classification = 'WASH_TRADER';
  else if (parentWallet && !antiScam.isExcluded) classification = 'FRESH_SMART_CHILD';
  else if (!antiScam.isExcluded && copyableAlphaScore >= 75) classification = 'COPYABLE_PRO';
  else if (!antiScam.isExcluded) classification = 'CLEAN_HUMAN';

  return {
    walletAddress,
    classification,
    isExcluded: antiScam.isExcluded,
    excludeReasons: antiScam.reasons,
    parentWallet,
    fifo,
    copy5s,
    copy15s,
    copy60s,
    pctTradesLiveSite,
    pctTradesRugged,
    avgEntryLpUsd: antiScam.avgEntryLpUsd,
    zeroBlockBuyRatio: antiScam.zeroBlockBuyRatio,
    copyableAlphaScore,
    trustScore,
  };
}
