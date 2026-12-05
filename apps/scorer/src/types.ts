import type { ExcludeReason, WalletClassification } from '@kestrel/shared';

export interface SwapRecord {
  txHash: string;
  logIndex: number;
  blockNumber: number;
  timestampSec: number;
  poolId: string;
  tokenAddress: string;
  traderAddress: string;
  side: 'BUY' | 'SELL';
  amountToken: number;
  amountUsd: number;
  priceUsd: number;
  poolLpUsd: number;
  blocksSinceInit: number;
  tokenHasLiveSite: boolean;
  tokenIsRugged: boolean;
}

export interface PoolPricePoint {
  poolId: string;
  timestampSec: number;
  priceUsd: number;
  poolLpUsd: number;
}

export interface FundingEdgeRecord {
  funderAddress: string;
  fundedAddress: string;
  amountUsd: number;
  timestampSec: number;
}

export interface ClosedPosition {
  tokenAddress: string;
  poolId: string;
  entryTs: number;
  exitTs: number;
  holdSec: number;
  qty: number;
  costUsd: number;
  proceedsUsd: number;
  realizedPnlUsd: number;
  entryPriceUsd: number;
  exitPriceUsd: number;
  entryPoolLpUsd: number;
  exitPoolLpUsd: number;
  tokenHasLiveSite: boolean;
  tokenIsRugged: boolean;
}

export interface FifoPnlSummary {
  closedPositions: ClosedPosition[];
  untrackedSellCount: number;
  totalBuyUsd: number;
  totalSellUsd: number;
  realizedPnlUsd: number;
  roiPct: number;
  winratePct: number;
  medianHoldSec: number;
  maxDrawdownPct: number;
  tokensTraded: number;
  profitableTokensCount: number;
}

export interface CopyableAlphaWindow {
  delaySec: 5 | 15 | 60;
  copyPnlUsd: number;
  copyRoiPct: number;
  copyWinratePct: number;
}

export interface AntiScamContext {
  walletAddress: string;
  swaps: SwapRecord[];
  closedPositionsCount: number;
  deployedRuggedPoolsCount: number;
  devFundedPoolDeployers: Map<string, { deployer: string; initTimestampSec: number }>;
  fundingEdges: FundingEdgeRecord[];
}

export interface AntiScamResult {
  isExcluded: boolean;
  reasons: ExcludeReason[];
  zeroBlockBuyRatio: number;
  avgEntryLpUsd: number;
}

export interface WalletScoreOutput {
  walletAddress: string;
  classification: WalletClassification;
  isExcluded: boolean;
  excludeReasons: ExcludeReason[];
  parentWallet: string | null;
  fifo: FifoPnlSummary;
  copy5s: CopyableAlphaWindow;
  copy15s: CopyableAlphaWindow;
  copy60s: CopyableAlphaWindow;
  pctTradesLiveSite: number;
  pctTradesRugged: number;
  avgEntryLpUsd: number;
  zeroBlockBuyRatio: number;
  copyableAlphaScore: number;
  trustScore: number;
}
