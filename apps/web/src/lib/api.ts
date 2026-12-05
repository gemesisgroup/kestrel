'use client';

import type { Tier, WalletClassification, WalletDossier, WalletFilterDSL } from '@kestrel/shared';

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
export const DEV_BYPASS_UI = process.env.NEXT_PUBLIC_DEV_BYPASS_TOKEN_GATE !== 'false';

export interface WalletRow {
  address: string;
  classification: WalletClassification;
  isExcluded: boolean;
  excludeReasons: string[];
  parentWallet: string | null;
  firstSeenAt: string;
  lastActiveAt: string;
  tradesCount: number;
  tokensTraded: number;
  realizedPnlUsd: number;
  roiPct: number;
  winratePct: number;
  medianHoldSec: number;
  maxDrawdownPct: number;
  copyPnl5sUsd: number;
  copyRoi5sPct: number;
  copyPnl15sUsd: number;
  copyRoi15sPct: number;
  copyPnl60sUsd: number;
  copyRoi60sPct: number;
  copyWinrate15sPct: number;
  pctTradesLiveSite: number;
  pctTradesRugged: number;
  avgEntryLpUsd: number;
  zeroBlockBuyRatio: number;
  copyableAlphaScore: number;
  trustScore: number;
  outflowFreshCount: number;
  styleTag: string;
}

export interface TradeRow {
  id: string;
  txHash: string;
  walletAddress: string;
  tokenAddress: string;
  tokenSymbol: string;
  side: 'BUY' | 'SELL';
  amountUsd: number;
  entryPriceUsd: number;
  pricePlus15sUsd: number;
  poolLpUsd: number;
  tokenHasSite: boolean;
  blocksSinceInit: number;
  copyRoi15sPct: number;
  timestamp: string;
}

export interface XRayResponse {
  wallet: WalletRow;
  dossier: WalletDossier;
  trades: TradeRow[];
  chainId: number;
}

export interface DevPoolRow {
  poolId: string;
  token: string;
  symbol: string;
  hook: string;
  launchpad: string;
  deployer: string;
  deployerRugHistory: number;
  bytecodeBytes: number;
  initialLpUsd: number;
  timestamp: string;
  smartBuyersFirst60s: Array<{
    wallet: string;
    copyableScore: number;
    buyUsd: number;
    blocksAfterInit: number;
  }>;
}

export interface GraphResponse {
  center: string;
  nodes: Array<{
    id: string;
    label: string;
    role: 'PARENT' | 'TARGET' | 'FRESH_CHILD' | 'DEV';
    score: number;
    ageLabel: string;
  }>;
  edges: Array<{
    source: string;
    target: string;
    asset: string;
    amountUsd: number;
    timestamp: string;
  }>;
}

export interface AiQueryResponse {
  modelUsed: string;
  dsl: WalletFilterDSL;
  explanation: string;
  wallets: WalletRow[];
}

export const FALLBACK_WALLETS: WalletRow[] = [
  {
    address: '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
    classification: 'COPYABLE_PRO',
    isExcluded: false,
    excludeReasons: [],
    parentWallet: null,
    firstSeenAt: '2026-11-12T08:14:00.000Z',
    lastActiveAt: '2026-12-05T02:10:00.000Z',
    tradesCount: 34,
    tokensTraded: 11,
    realizedPnlUsd: 48200,
    roiPct: 184.2,
    winratePct: 76.5,
    medianHoldSec: 51120,
    maxDrawdownPct: 14.2,
    copyPnl5sUsd: 45900,
    copyRoi5sPct: 175.8,
    copyPnl15sUsd: 43800,
    copyRoi15sPct: 168.1,
    copyPnl60sUsd: 38900,
    copyRoi60sPct: 149.4,
    copyWinrate15sPct: 73.5,
    pctTradesLiveSite: 91.2,
    pctTradesRugged: 0,
    avgEntryLpUsd: 84200,
    zeroBlockBuyRatio: 0.02,
    copyableAlphaScore: 93,
    trustScore: 98,
    outflowFreshCount: 2,
    styleTag: 'LIVE_APP_SWING',
  },
  {
    address: '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04',
    classification: 'FRESH_SMART_CHILD',
    isExcluded: false,
    excludeReasons: [],
    parentWallet: '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
    firstSeenAt: '2026-12-04T22:00:00.000Z',
    lastActiveAt: '2026-12-05T02:28:00.000Z',
    tradesCount: 12,
    tokensTraded: 6,
    realizedPnlUsd: 16400,
    roiPct: 132.4,
    winratePct: 75.0,
    medianHoldSec: 24480,
    maxDrawdownPct: 11.8,
    copyPnl5sUsd: 15500,
    copyRoi5sPct: 125.1,
    copyPnl15sUsd: 14600,
    copyRoi15sPct: 118.0,
    copyPnl60sUsd: 12900,
    copyRoi60sPct: 104.2,
    copyWinrate15sPct: 71.0,
    pctTradesLiveSite: 83.3,
    pctTradesRugged: 0,
    avgEntryLpUsd: 52600,
    zeroBlockBuyRatio: 0.0,
    copyableAlphaScore: 87,
    trustScore: 94,
    outflowFreshCount: 0,
    styleTag: 'FUNDED_BY_TOP_12',
  },
  {
    address: '0x3f8a10c2d4e5f6a7b8c9d0e1f2a3b4c5d6e79102',
    classification: 'COPYABLE_PRO',
    isExcluded: false,
    excludeReasons: [],
    parentWallet: null,
    firstSeenAt: '2026-10-29T14:30:00.000Z',
    lastActiveAt: '2026-12-05T01:44:00.000Z',
    tradesCount: 26,
    tokensTraded: 9,
    realizedPnlUsd: 31900,
    roiPct: 114.6,
    winratePct: 69.2,
    medianHoldSec: 18600,
    maxDrawdownPct: 19.4,
    copyPnl5sUsd: 30100,
    copyRoi5sPct: 108.2,
    copyPnl15sUsd: 28400,
    copyRoi15sPct: 102.0,
    copyPnl60sUsd: 24700,
    copyRoi60sPct: 88.7,
    copyWinrate15sPct: 66.7,
    pctTradesLiveSite: 88.9,
    pctTradesRugged: 0,
    avgEntryLpUsd: 63400,
    zeroBlockBuyRatio: 0.04,
    copyableAlphaScore: 85,
    trustScore: 95,
    outflowFreshCount: 1,
    styleTag: 'PULLBACK_ACCUMULATOR',
  },
  {
    address: '0x00a918f0c2d3e4f5a6b7c8d9e0f1a2b3c4d54e10',
    classification: 'SNIPER_BOT',
    isExcluded: true,
    excludeReasons: ['ZERO_BLOCK_SNIPER', 'THIN_LP_GAMBLER'],
    parentWallet: null,
    firstSeenAt: '2026-11-28T04:01:00.000Z',
    lastActiveAt: '2026-12-05T02:35:00.000Z',
    tradesCount: 148,
    tokensTraded: 62,
    realizedPnlUsd: 91400,
    roiPct: 412.0,
    winratePct: 81.4,
    medianHoldSec: 19,
    maxDrawdownPct: 38.0,
    copyPnl5sUsd: 4200,
    copyRoi5sPct: 38.0,
    copyPnl15sUsd: -11800,
    copyRoi15sPct: -24.2,
    copyPnl60sUsd: -24900,
    copyRoi60sPct: -51.0,
    copyWinrate15sPct: 21.6,
    pctTradesLiveSite: 14.5,
    pctTradesRugged: 46.8,
    avgEntryLpUsd: 6400,
    zeroBlockBuyRatio: 0.84,
    copyableAlphaScore: 14,
    trustScore: 22,
    outflowFreshCount: 0,
    styleTag: 'ZERO_BLOCK_MEV',
  },
];

export async function apiFetch<T>(
  path: string,
  tier: Tier,
  init?: RequestInit
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(DEV_BYPASS_UI ? { 'x-kestrel-dev-tier': tier } : {}),
    ...(init?.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || body.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export function shortAddr(addr: string): string {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function formatHold(sec: number): string {
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.round(sec / 60)}m`;
  return `${(sec / 3600).toFixed(1)}h`;
}
