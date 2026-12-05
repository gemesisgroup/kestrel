import { describe, expect, it } from 'vitest';
import {
  applyCopySlippage,
  computeFifoPnl,
  evaluateAntiScam,
  findSmartParentWallet,
  scoreWallet,
  simulateCopyableAlpha,
  type PoolPricePoint,
  type SwapRecord,
} from '../index.js';

const WALLET = '0x71c49a20b3e7f8c1d4a5b6c7d8e9f01234568f2a';
const POOL_1 = '0x' + '11'.repeat(32);

function makeSwingTrades(count = 6, opts?: Partial<SwapRecord>): SwapRecord[] {
  const out: SwapRecord[] = [];
  for (let i = 0; i < count; i++) {
    const token = `0x${(i + 1).toString(16).padStart(40, '0')}`;
    const t0 = 1_700_000_000 + i * 10_000;
    const t1 = t0 + 3600; // 1h hold
    out.push({
      txHash: `0x${(i * 2 + 1).toString(16).padStart(64, '0')}`,
      logIndex: 0,
      blockNumber: 1000 + i * 100,
      timestampSec: t0,
      poolId: POOL_1,
      tokenAddress: token,
      traderAddress: WALLET,
      side: 'BUY',
      amountToken: 1000,
      amountUsd: 1000,
      priceUsd: 1.0,
      poolLpUsd: 80_000,
      blocksSinceInit: 120,
      tokenHasLiveSite: true,
      tokenIsRugged: false,
      ...opts,
    });
    out.push({
      txHash: `0x${(i * 2 + 2).toString(16).padStart(64, '0')}`,
      logIndex: 1,
      blockNumber: 1050 + i * 100,
      timestampSec: t1,
      poolId: POOL_1,
      tokenAddress: token,
      traderAddress: WALLET,
      side: 'SELL',
      amountToken: 1000,
      amountUsd: 1800,
      priceUsd: 1.8,
      poolLpUsd: 85_000,
      blocksSinceInit: 170,
      tokenHasLiveSite: true,
      tokenIsRugged: false,
      ...opts,
    });
  }
  return out;
}

describe('Phase 2: Copyable Alpha & Anti-Scam Engine (14 cases)', () => {
  it('1. flags ZERO_BLOCK_SNIPER when >35% of buys happen in T+0..T+3', () => {
    const swaps = makeSwingTrades(6, { blocksSinceInit: 1 });
    const res = evaluateAntiScam({
      walletAddress: WALLET,
      swaps,
      closedPositionsCount: 6,
      deployedRuggedPoolsCount: 0,
      devFundedPoolDeployers: new Map(),
      fundingEdges: [],
    });
    expect(res.isExcluded).toBe(true);
    expect(res.reasons).toContain('ZERO_BLOCK_SNIPER');
  });

  it('2. flags RUG_DEPLOYER when wallet deployed a drained pool', () => {
    const res = evaluateAntiScam({
      walletAddress: WALLET,
      swaps: makeSwingTrades(5),
      closedPositionsCount: 5,
      deployedRuggedPoolsCount: 1,
      devFundedPoolDeployers: new Map(),
      fundingEdges: [],
    });
    expect(res.reasons).toContain('RUG_DEPLOYER');
  });

  it('3. flags DEV_LINKED when funded by deployer within ±72h and sold >3x', () => {
    const token = '0x0000000000000000000000000000000000000001';
    const deployer = '0xdead000000000000000000000000000000000001';
    const swaps: SwapRecord[] = [
      {
        txHash: '0x' + 'a1'.repeat(32),
        logIndex: 0,
        blockNumber: 100,
        timestampSec: 1_700_000_100,
        poolId: POOL_1,
        tokenAddress: token,
        traderAddress: WALLET,
        side: 'BUY',
        amountToken: 1000,
        amountUsd: 500,
        priceUsd: 0.5,
        poolLpUsd: 25_000,
        blocksSinceInit: 10,
        tokenHasLiveSite: false,
        tokenIsRugged: false,
      },
      {
        txHash: '0x' + 'a2'.repeat(32),
        logIndex: 1,
        blockNumber: 200,
        timestampSec: 1_700_000_900,
        poolId: POOL_1,
        tokenAddress: token,
        traderAddress: WALLET,
        side: 'SELL',
        amountToken: 1000,
        amountUsd: 2200,
        priceUsd: 2.2,
        poolLpUsd: 25_000,
        blocksSinceInit: 110,
        tokenHasLiveSite: false,
        tokenIsRugged: false,
      },
    ];
    const res = evaluateAntiScam({
      walletAddress: WALLET,
      swaps,
      closedPositionsCount: 5,
      deployedRuggedPoolsCount: 0,
      devFundedPoolDeployers: new Map([[token, { deployer, initTimestampSec: 1_700_000_000 }]]),
      fundingEdges: [
        { funderAddress: deployer, fundedAddress: WALLET, amountUsd: 600, timestampSec: 1_699_990_000 },
      ],
    });
    expect(res.reasons).toContain('DEV_LINKED');
  });

  it('4. flags MEV_SANDWICH_BOT when >=3 buy+sell pairs occur within <=2 blocks', () => {
    const token = '0x00000000000000000000000000000000000000aa';
    const swaps: SwapRecord[] = [];
    for (let i = 0; i < 4; i++) {
      swaps.push(
        {
          txHash: `0x${(i * 2 + 1).toString(16).padStart(64, '0')}`,
          logIndex: 0,
          blockNumber: 500 + i * 20,
          timestampSec: 1_700_000_000 + i * 10,
          poolId: POOL_1,
          tokenAddress: token,
          traderAddress: WALLET,
          side: 'BUY',
          amountToken: 100,
          amountUsd: 1000,
          priceUsd: 10,
          poolLpUsd: 50_000,
          blocksSinceInit: 100,
          tokenHasLiveSite: true,
          tokenIsRugged: false,
        },
        {
          txHash: `0x${(i * 2 + 2).toString(16).padStart(64, '0')}`,
          logIndex: 1,
          blockNumber: 501 + i * 20, // 1 block later
          timestampSec: 1_700_000_001 + i * 10,
          poolId: POOL_1,
          tokenAddress: token,
          traderAddress: WALLET,
          side: 'SELL',
          amountToken: 100,
          amountUsd: 1030,
          priceUsd: 10.3,
          poolLpUsd: 50_000,
          blocksSinceInit: 101,
          tokenHasLiveSite: true,
          tokenIsRugged: false,
        }
      );
    }
    const res = evaluateAntiScam({
      walletAddress: WALLET,
      swaps,
      closedPositionsCount: 5,
      deployedRuggedPoolsCount: 0,
      devFundedPoolDeployers: new Map(),
      fundingEdges: [],
    });
    expect(res.reasons).toContain('MEV_SANDWICH_BOT');
  });

  it('5. flags WASH_CHURN_BOT for >50 swaps in 24h with <1% net PnL', () => {
    const token = '0x00000000000000000000000000000000000000bb';
    const swaps: SwapRecord[] = [];
    for (let i = 0; i < 54; i++) {
      swaps.push({
        txHash: `0x${(i + 1).toString(16).padStart(64, '0')}`,
        logIndex: 0,
        blockNumber: 1000 + i * 5,
        timestampSec: 1_700_000_000 + i * 60,
        poolId: POOL_1,
        tokenAddress: token,
        traderAddress: WALLET,
        side: i % 2 === 0 ? 'BUY' : 'SELL',
        amountToken: 100,
        amountUsd: 1000,
        priceUsd: 10,
        poolLpUsd: 30_000,
        blocksSinceInit: 500,
        tokenHasLiveSite: false,
        tokenIsRugged: false,
      });
    }
    const res = evaluateAntiScam({
      walletAddress: WALLET,
      swaps,
      closedPositionsCount: 27,
      deployedRuggedPoolsCount: 0,
      devFundedPoolDeployers: new Map(),
      fundingEdges: [],
    });
    expect(res.reasons).toContain('WASH_CHURN_BOT');
  });

  it('6. flags THIN_LP_GAMBLER when avg entry LP < $8,000', () => {
    const swaps = makeSwingTrades(6, { poolLpUsd: 3500 });
    const res = evaluateAntiScam({
      walletAddress: WALLET,
      swaps,
      closedPositionsCount: 6,
      deployedRuggedPoolsCount: 0,
      devFundedPoolDeployers: new Map(),
      fundingEdges: [],
    });
    expect(res.reasons).toContain('THIN_LP_GAMBLER');
  });

  it('7. flags INSUFFICIENT_SAMPLE when closed positions < 5', () => {
    const swaps = makeSwingTrades(3);
    const res = evaluateAntiScam({
      walletAddress: WALLET,
      swaps,
      closedPositionsCount: 3,
      deployedRuggedPoolsCount: 0,
      devFundedPoolDeployers: new Map(),
      fundingEdges: [],
    });
    expect(res.reasons).toContain('INSUFFICIENT_SAMPLE');
  });

  it('8. ignores UNTRACKED_INFLOW (free airdrop) so it never inflates FIFO PnL', () => {
    const swaps: SwapRecord[] = [
      {
        txHash: '0x' + '01'.repeat(32),
        logIndex: 0,
        blockNumber: 100,
        timestampSec: 1_700_000_000,
        poolId: POOL_1,
        tokenAddress: '0x00000000000000000000000000000000000000cc',
        traderAddress: WALLET,
        side: 'SELL',
        amountToken: 50000,
        amountUsd: 25000,
        priceUsd: 0.5,
        poolLpUsd: 50_000,
        blocksSinceInit: 50,
        tokenHasLiveSite: true,
        tokenIsRugged: false,
      },
    ];
    const fifo = computeFifoPnl(swaps);
    expect(fifo.realizedPnlUsd).toBe(0);
    expect(fifo.closedPositions.length).toBe(0);
    expect(fifo.untrackedSellCount).toBe(1);
  });

  it('9. computes multi-lot FIFO PnL and medianHoldSec accurately', () => {
    const token = '0x00000000000000000000000000000000000000dd';
    const swaps: SwapRecord[] = [
      {
        txHash: '0x' + '11'.repeat(32),
        logIndex: 0,
        blockNumber: 10,
        timestampSec: 1000,
        poolId: POOL_1,
        tokenAddress: token,
        traderAddress: WALLET,
        side: 'BUY',
        amountToken: 100,
        amountUsd: 100, // $1/token
        priceUsd: 1,
        poolLpUsd: 40_000,
        blocksSinceInit: 50,
        tokenHasLiveSite: true,
        tokenIsRugged: false,
      },
      {
        txHash: '0x' + '12'.repeat(32),
        logIndex: 0,
        blockNumber: 20,
        timestampSec: 1200,
        poolId: POOL_1,
        tokenAddress: token,
        traderAddress: WALLET,
        side: 'BUY',
        amountToken: 100,
        amountUsd: 200, // $2/token
        priceUsd: 2,
        poolLpUsd: 40_000,
        blocksSinceInit: 60,
        tokenHasLiveSite: true,
        tokenIsRugged: false,
      },
      {
        txHash: '0x' + '13'.repeat(32),
        logIndex: 0,
        blockNumber: 30,
        timestampSec: 2000,
        poolId: POOL_1,
        tokenAddress: token,
        traderAddress: WALLET,
        side: 'SELL',
        amountToken: 150, // consumes 100 @ $1 + 50 @ $2 = $200 cost, sells @ $3 = $450
        amountUsd: 450,
        priceUsd: 3,
        poolLpUsd: 40_000,
        blocksSinceInit: 70,
        tokenHasLiveSite: true,
        tokenIsRugged: false,
      },
    ];
    const fifo = computeFifoPnl(swaps);
    expect(fifo.realizedPnlUsd).toBeCloseTo(250, 4);
    expect(fifo.roiPct).toBeCloseTo(125, 4);
    expect(fifo.medianHoldSec).toBeGreaterThan(800);
  });

  it('10. applies exact pool slippage formula $500 / max(pool_lp_usd, 1000)', () => {
    expect(applyCopySlippage(1.0, 10_000, 'BUY')).toBeCloseTo(1.05, 6);
    expect(applyCopySlippage(1.0, 10_000, 'SELL')).toBeCloseTo(0.95, 6);
    expect(applyCopySlippage(1.0, 200, 'BUY')).toBeCloseTo(1.5, 6); // floored at $1000 LP
  });

  it('11. Copyable Alpha +15s turns deeply negative for a price-impact sniper', () => {
    const swaps = makeSwingTrades(1);
    const fifo = computeFifoPnl(swaps);
    const t0 = swaps[0].timestampSec;
    const t1 = swaps[1].timestampSec;
    const timeline: PoolPricePoint[] = [
      { poolId: POOL_1, timestampSec: t0 + 15, priceUsd: 2.6, poolLpUsd: 20_000 }, // pumped hard after sniper buy
      { poolId: POOL_1, timestampSec: t1 + 15, priceUsd: 1.5, poolLpUsd: 20_000 }, // dumped after sniper sell
    ];
    const copy15 = simulateCopyableAlpha(fifo.closedPositions, timeline, 15);
    expect(fifo.roiPct).toBeCloseTo(80, 1); // raw looks like +80%
    expect(copy15.copyRoiPct).toBeLessThan(-35); // copy follower loses >35%
  });

  it('12. Copyable Alpha +15s stays close to raw PnL for a calm liquid swinger', () => {
    const swaps = makeSwingTrades(6);
    const fifo = computeFifoPnl(swaps);
    const timeline: PoolPricePoint[] = swaps.map((s) => ({
      poolId: s.poolId,
      timestampSec: s.timestampSec + 15,
      priceUsd: s.priceUsd * (s.side === 'BUY' ? 1.01 : 0.99),
      poolLpUsd: 90_000,
    }));
    const copy15 = simulateCopyableAlpha(fifo.closedPositions, timeline, 15);
    expect(copy15.copyRoiPct).toBeGreaterThan(70);
    expect(copy15.copyWinratePct).toBe(100);
  });

  it('13. finds FRESH_SMART_CHILD parent across 1-hop and 2-hop funding_edges', () => {
    const parent = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const hop1 = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
    const child = '0xcccccccccccccccccccccccccccccccccccccccc';
    const scores = new Map([[parent, 88]]);
    const edges = [
      { funderAddress: parent, fundedAddress: hop1, amountUsd: 1000, timestampSec: 100 },
      { funderAddress: hop1, fundedAddress: child, amountUsd: 900, timestampSec: 200 },
    ];
    expect(findSmartParentWallet(hop1, edges, scores)).toBe(parent);
    expect(findSmartParentWallet(child, edges, scores)).toBe(parent);
  });

  it('14. end-to-end scoreWallet classifies clean swinger as COPYABLE_PRO (>=75)', () => {
    const swaps = makeSwingTrades(6);
    const result = scoreWallet({
      walletAddress: WALLET,
      swaps,
      poolTimeline: [],
      fundingEdges: [],
      provenSmartScores: new Map(),
    });
    expect(result.isExcluded).toBe(false);
    expect(result.classification).toBe('COPYABLE_PRO');
    expect(result.copyableAlphaScore).toBeGreaterThanOrEqual(75);
    expect(result.trustScore).toBe(100);
  });
});
