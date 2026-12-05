import crypto from 'node:crypto';
import type {
  Tier,
  WalletClassification,
  WalletDossier,
  WalletFilterDSL,
  WindowKey,
} from '@kestrel/shared';

export interface WalletRecord {
  address: string;
  classification: WalletClassification;
  isExcluded: boolean;
  excludeReasons: string[];
  parentWallet: string | null;
  firstSeenAt: string;
  lastActiveAt: string;
  window: WindowKey;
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

export interface TradeRecord {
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

export interface DevPoolEvent {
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

export interface StoredApiKey {
  id: string;
  walletAddress: string;
  keyHash: string;
  keyPrefix: string;
  label: string;
  isActive: boolean;
  createdAt: string;
}

export interface StoredAlert {
  id: string;
  walletAddress: string;
  channel: 'TELEGRAM' | 'DISCORD' | 'WEBHOOK';
  targetUrl: string;
  ruleJson: Record<string, unknown>;
  isActive: boolean;
  createdAt: string;
}

export interface FundingGraphResponse {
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

const PRELAUNCH_SAMPLE_WALLETS: WalletRecord[] = [
  {
    address: '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
    classification: 'COPYABLE_PRO',
    isExcluded: false,
    excludeReasons: [],
    parentWallet: null,
    firstSeenAt: '2026-11-12T08:14:00.000Z',
    lastActiveAt: '2026-12-05T02:10:00.000Z',
    window: '7d',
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
    window: '7d',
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
    window: '7d',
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
    address: '0x54d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b78819',
    classification: 'CLEAN_HUMAN',
    isExcluded: false,
    excludeReasons: [],
    parentWallet: null,
    firstSeenAt: '2026-11-18T11:20:00.000Z',
    lastActiveAt: '2026-12-05T00:55:00.000Z',
    window: '7d',
    tradesCount: 19,
    tokensTraded: 7,
    realizedPnlUsd: 11250,
    roiPct: 68.4,
    winratePct: 63.2,
    medianHoldSec: 11400,
    maxDrawdownPct: 22.1,
    copyPnl5sUsd: 10400,
    copyRoi5sPct: 63.1,
    copyPnl15sUsd: 9650,
    copyRoi15sPct: 58.6,
    copyPnl60sUsd: 8200,
    copyRoi60sPct: 49.8,
    copyWinrate15sPct: 60.0,
    pctTradesLiveSite: 78.9,
    pctTradesRugged: 5.2,
    avgEntryLpUsd: 38900,
    zeroBlockBuyRatio: 0.05,
    copyableAlphaScore: 76,
    trustScore: 89,
    outflowFreshCount: 0,
    styleTag: 'MID_LP_ROTATOR',
  },
  {
    address: '0x00a918f0c2d3e4f5a6b7c8d9e0f1a2b3c4d54e10',
    classification: 'SNIPER_BOT',
    isExcluded: true,
    excludeReasons: ['ZERO_BLOCK_SNIPER', 'THIN_LP_GAMBLER'],
    parentWallet: null,
    firstSeenAt: '2026-11-28T04:01:00.000Z',
    lastActiveAt: '2026-12-05T02:35:00.000Z',
    window: '7d',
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

const PRELAUNCH_SAMPLE_TRADES: TradeRecord[] = [
  {
    id: 'tr_1',
    txHash: '0x9a11000000000000000000000000000000000000000000000000000000000001',
    walletAddress: '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
    tokenAddress: '0xe45a355d9e9cad2ad85f2d03e3ee3102a036acf0',
    tokenSymbol: 'KNTQ',
    side: 'BUY',
    amountUsd: 4200,
    entryPriceUsd: 0.421,
    pricePlus15sUsd: 0.424,
    poolLpUsd: 182000,
    tokenHasSite: true,
    blocksSinceInit: 14200,
    copyRoi15sPct: 64.2,
    timestamp: '2026-12-05T01:42:10.000Z',
  },
  {
    id: 'tr_2',
    txHash: '0x9a11000000000000000000000000000000000000000000000000000000000002',
    walletAddress: '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
    tokenAddress: '0x248888d396a546a69a188f3deb476964e581e9d0',
    tokenSymbol: 'kHYPE',
    side: 'BUY',
    amountUsd: 6800,
    entryPriceUsd: 24.8,
    pricePlus15sUsd: 24.85,
    poolLpUsd: 310000,
    tokenHasSite: true,
    blocksSinceInit: 98400,
    copyRoi15sPct: 41.5,
    timestamp: '2026-12-04T19:15:00.000Z',
  },
  {
    id: 'tr_3',
    txHash: '0x9a11000000000000000000000000000000000000000000000000000000000003',
    walletAddress: '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04',
    tokenAddress: '0xe45a355d9e9cad2ad85f2d03e3ee3102a036acf0',
    tokenSymbol: 'KNTQ',
    side: 'BUY',
    amountUsd: 1950,
    entryPriceUsd: 0.418,
    pricePlus15sUsd: 0.422,
    poolLpUsd: 179000,
    tokenHasSite: true,
    blocksSinceInit: 14190,
    copyRoi15sPct: 52.8,
    timestamp: '2026-12-05T01:12:40.000Z',
  },
  {
    id: 'tr_4',
    txHash: '0x9a11000000000000000000000000000000000000000000000000000000000004',
    walletAddress: '0x00a918f0c2d3e4f5a6b7c8d9e0f1a2b3c4d54e10',
    tokenAddress: '0xdeadbeef00000000000000000000000000000001',
    tokenSymbol: 'PQC',
    side: 'BUY',
    amountUsd: 900,
    entryPriceUsd: 0.0012,
    pricePlus15sUsd: 0.0031,
    poolLpUsd: 5200,
    tokenHasSite: false,
    blocksSinceInit: 0,
    copyRoi15sPct: -42.5,
    timestamp: '2026-12-04T15:02:01.000Z',
  },
];

const PRELAUNCH_DEV_POOLS: DevPoolEvent[] = [
  {
    poolId: '0x77aa000000000000000000000000000000000000000000000000000000000001',
    token: '0xa1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
    symbol: 'KINETIQX',
    hook: '0x0000000000000000000000000000000000000000',
    launchpad: 'montra',
    deployer: '0x4444000000000000000000000000000000001234',
    deployerRugHistory: 0,
    bytecodeBytes: 6420,
    initialLpUsd: 42800,
    timestamp: new Date(Date.now() - 42_000).toISOString(),
    smartBuyersFirst60s: [
      {
        wallet: '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a',
        copyableScore: 93,
        buyUsd: 1850,
        blocksAfterInit: 24,
      },
      {
        wallet: '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04',
        copyableScore: 87,
        buyUsd: 920,
        blocksAfterInit: 38,
      },
    ],
  },
  {
    poolId: '0x77aa000000000000000000000000000000000000000000000000000000000002',
    token: '0xb2c3d4e5f60718293a4b5c6d7e8f901234567890',
    symbol: 'ORBITAL',
    hook: '0x0000000000000000000000000000000000000000',
    launchpad: 'eleos',
    deployer: '0x5555000000000000000000000000000000009999',
    deployerRugHistory: 0,
    bytecodeBytes: 5180,
    initialLpUsd: 29400,
    timestamp: new Date(Date.now() - 125_000).toISOString(),
    smartBuyersFirst60s: [
      {
        wallet: '0x3f8a10c2d4e5f6a7b8c9d0e1f2a3b4c5d6e79102',
        copyableScore: 85,
        buyUsd: 1120,
        blocksAfterInit: 51,
      },
    ],
  },
];

export class KestrelMemoryStore {
  public readonly wallets = new Map<string, WalletRecord>();
  public readonly trades: TradeRecord[] = [...PRELAUNCH_SAMPLE_TRADES];
  public readonly devPools: DevPoolEvent[] = [...PRELAUNCH_DEV_POOLS];
  public readonly dossiers = new Map<string, { dossier: WalletDossier; metricsHash: string }>();
  public readonly nonces = new Map<string, { nonce: string; expiresAt: number }>();
  public readonly sessions = new Map<string, { wallet: string; tier: Tier; kstrBalance: string; expiresAt: number }>();
  public readonly apiKeys = new Map<string, StoredApiKey>();
  public readonly alerts = new Map<string, StoredAlert>();

  constructor() {
    for (const w of PRELAUNCH_SAMPLE_WALLETS) {
      this.wallets.set(w.address.toLowerCase(), w);
    }
  }

  getWallet(address: string): WalletRecord | null {
    const key = address.toLowerCase();
    return this.wallets.get(key) ?? null;
  }

  listWallets(filter: Partial<WalletFilterDSL>): WalletRecord[] {
    let rows = [...this.wallets.values()];
    if (filter.exclude_scammers !== false) {
      rows = rows.filter((r) => !r.isExcluded);
    }
    if (filter.min_copyable_score !== undefined) {
      rows = rows.filter((r) => r.copyableAlphaScore >= filter.min_copyable_score!);
    }
    if (filter.min_copy_roi_15s_pct !== undefined) {
      rows = rows.filter((r) => r.copyRoi15sPct >= filter.min_copy_roi_15s_pct!);
    }
    if (filter.min_copy_winrate_15s_pct !== undefined) {
      rows = rows.filter((r) => r.copyWinrate15sPct >= filter.min_copy_winrate_15s_pct!);
    }
    if (filter.min_median_hold_sec !== undefined) {
      rows = rows.filter((r) => r.medianHoldSec >= filter.min_median_hold_sec!);
    }
    if (filter.max_median_hold_sec !== undefined) {
      rows = rows.filter((r) => r.medianHoldSec <= filter.max_median_hold_sec!);
    }
    if (filter.min_avg_entry_lp_usd !== undefined) {
      rows = rows.filter((r) => r.avgEntryLpUsd >= filter.min_avg_entry_lp_usd!);
    }
    if (filter.min_pct_live_site !== undefined) {
      rows = rows.filter((r) => r.pctTradesLiveSite >= filter.min_pct_live_site!);
    }
    if (filter.max_pct_rugged !== undefined) {
      rows = rows.filter((r) => r.pctTradesRugged <= filter.max_pct_rugged!);
    }
    if (filter.min_tokens_traded !== undefined) {
      rows = rows.filter((r) => r.tokensTraded >= filter.min_tokens_traded!);
    }
    if (filter.classification) {
      rows = rows.filter((r) => r.classification === filter.classification);
    }

    const sortKey = filter.sort_by ?? 'copyable_alpha_score';
    rows.sort((a, b) => {
      switch (sortKey) {
        case 'copy_pnl_15s_usd':
          return b.copyPnl15sUsd - a.copyPnl15sUsd;
        case 'copy_roi_15s_pct':
          return b.copyRoi15sPct - a.copyRoi15sPct;
        case 'copy_winrate_15s_pct':
          return b.copyWinrate15sPct - a.copyWinrate15sPct;
        case 'realized_pnl_usd':
          return b.realizedPnlUsd - a.realizedPnlUsd;
        case 'trust_score':
          return b.trustScore - a.trustScore;
        default:
          return b.copyableAlphaScore - a.copyableAlphaScore;
      }
    });

    return rows.slice(0, filter.limit ?? 50);
  }

  getTrades(address?: string): TradeRecord[] {
    if (!address) return this.trades;
    const key = address.toLowerCase();
    return this.trades.filter((t) => t.walletAddress.toLowerCase() === key);
  }

  getFundingGraph(address: string): FundingGraphResponse {
    const target = address.toLowerCase();
    const w = this.getWallet(target);
    const parent = w?.parentWallet ?? '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a';
    const child1 = '0x9b2e55a1c4f0d8e2b3a6c7d8e9f0123456781c04';
    const child2 = '0x6a10f9e8d7c6b5a4938271605040302010abcdef';

    return {
      center: target,
      nodes: [
        { id: parent, label: `${parent.slice(0, 6)}…${parent.slice(-4)}`, role: 'PARENT', score: 93, ageLabel: '24d' },
        { id: child1, label: `${child1.slice(0, 6)}…${child1.slice(-4)}`, role: 'FRESH_CHILD', score: 87, ageLabel: 'NEW 2h ago' },
        { id: child2, label: `${child2.slice(0, 6)}…${child2.slice(-4)}`, role: 'FRESH_CHILD', score: 81, ageLabel: 'NEW 5h ago' },
      ],
      edges: [
        { source: parent, target: child1, asset: 'HYPE', amountUsd: 1180, timestamp: '2026-12-04T22:00:00.000Z' },
        { source: parent, target: child2, asset: 'KNTQ', amountUsd: 640, timestamp: '2026-12-04T19:10:00.000Z' },
      ],
    };
  }

  createApiKey(walletAddress: string, label: string): { rawKey: string; record: StoredApiKey } {
    const rawKey = `kstr_live_${crypto.randomBytes(24).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const record: StoredApiKey = {
      id: crypto.randomUUID(),
      walletAddress: walletAddress.toLowerCase(),
      keyHash,
      keyPrefix: rawKey.slice(0, 12),
      label: label || 'Default',
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    this.apiKeys.set(record.id, record);
    return { rawKey, record };
  }

  findApiKeyByRaw(rawKey: string): StoredApiKey | null {
    const hash = crypto.createHash('sha256').update(rawKey).digest('hex');
    for (const k of this.apiKeys.values()) {
      if (k.keyHash === hash && k.isActive) return k;
    }
    return null;
  }
}
