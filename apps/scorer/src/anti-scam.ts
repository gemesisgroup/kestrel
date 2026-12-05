import type { ExcludeReason } from '@kestrel/shared';
import type { AntiScamContext, AntiScamResult } from './types.js';

const HOURS_72_SEC = 72 * 3600;
const HOURS_24_SEC = 24 * 3600;

/**
 * Deterministic 7-rule Anti-Scam gate from docs/05-scoring-and-antiscam.md
 */
export function evaluateAntiScam(ctx: AntiScamContext): AntiScamResult {
  const reasons: ExcludeReason[] = [];
  const wallet = ctx.walletAddress.toLowerCase();
  const buys = ctx.swaps.filter((s) => s.side === 'BUY');

  // 1. RUG_DEPLOYER
  if (ctx.deployedRuggedPoolsCount > 0) {
    reasons.push('RUG_DEPLOYER');
  }

  // 2. DEV_LINKED: funded by deployer within ±72h of pool init and sold >3x buy amount
  let devLinked = false;
  for (const [tokenAddr, meta] of ctx.devFundedPoolDeployers.entries()) {
    const deployer = meta.deployer.toLowerCase();
    const fundedByDeployer = ctx.fundingEdges.some(
      (e) =>
        e.funderAddress.toLowerCase() === deployer &&
        e.fundedAddress.toLowerCase() === wallet &&
        Math.abs(e.timestampSec - meta.initTimestampSec) <= HOURS_72_SEC
    );
    if (!fundedByDeployer) continue;

    const tokenSwaps = ctx.swaps.filter((s) => s.tokenAddress.toLowerCase() === tokenAddr.toLowerCase());
    const buyUsd = tokenSwaps.filter((s) => s.side === 'BUY').reduce((a, b) => a + b.amountUsd, 0);
    const sellUsd = tokenSwaps.filter((s) => s.side === 'SELL').reduce((a, b) => a + b.amountUsd, 0);
    if (buyUsd > 0 && sellUsd > buyUsd * 3) {
      devLinked = true;
      break;
    }
  }
  if (devLinked) {
    reasons.push('DEV_LINKED');
  }

  // 3. ZERO_BLOCK_SNIPER: >35% of buys in blocks T+0..T+3
  const zeroBlockBuys = buys.filter((b) => b.blocksSinceInit <= 3).length;
  const zeroBlockBuyRatio = buys.length > 0 ? zeroBlockBuys / buys.length : 0;
  if (buys.length > 0 && zeroBlockBuyRatio > 0.35) {
    reasons.push('ZERO_BLOCK_SNIPER');
  }

  // 4. MEV_SANDWICH_BOT: >=3 cases of BUY + SELL of same token within <=2 blocks
  let sandwichHits = 0;
  const byToken = new Map<string, typeof ctx.swaps>();
  for (const s of ctx.swaps) {
    const key = s.tokenAddress.toLowerCase();
    const list = byToken.get(key) ?? [];
    list.push(s);
    byToken.set(key, list);
  }
  for (const list of byToken.values()) {
    const sorted = [...list].sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex);
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].side !== 'BUY') continue;
      for (let j = i + 1; j < sorted.length; j++) {
        if (sorted[j].blockNumber - sorted[i].blockNumber > 2) break;
        if (sorted[j].side === 'SELL') {
          sandwichHits += 1;
          break;
        }
      }
    }
  }
  if (sandwichHits >= 3) {
    reasons.push('MEV_SANDWICH_BOT');
  }

  // 5. WASH_CHURN_BOT: >50 swaps on single token within 24h with |netPnl| < 1% of turnover
  let washDetected = false;
  for (const list of byToken.values()) {
    if (list.length <= 50) continue;
    const sorted = [...list].sort((a, b) => a.timestampSec - b.timestampSec);
    for (let i = 0; i < sorted.length; i++) {
      let j = i;
      let buySum = 0;
      let sellSum = 0;
      while (j < sorted.length && sorted[j].timestampSec - sorted[i].timestampSec <= HOURS_24_SEC) {
        if (sorted[j].side === 'BUY') buySum += sorted[j].amountUsd;
        else sellSum += sorted[j].amountUsd;
        j++;
      }
      const count = j - i;
      const turnover = buySum + sellSum;
      const net = Math.abs(sellSum - buySum);
      if (count > 50 && turnover > 0 && net < turnover * 0.01) {
        washDetected = true;
        break;
      }
    }
    if (washDetected) break;
  }
  if (washDetected) {
    reasons.push('WASH_CHURN_BOT');
  }

  // 6. THIN_LP_GAMBLER: avg entry pool LP < $8,000
  const avgEntryLpUsd =
    buys.length > 0 ? buys.reduce((acc, b) => acc + b.poolLpUsd, 0) / buys.length : 0;
  if (buys.length > 0 && avgEntryLpUsd < 8000) {
    reasons.push('THIN_LP_GAMBLER');
  }

  // 7. INSUFFICIENT_SAMPLE: < 5 closed positions
  if (ctx.closedPositionsCount < 5) {
    reasons.push('INSUFFICIENT_SAMPLE');
  }

  return {
    isExcluded: reasons.length > 0,
    reasons,
    zeroBlockBuyRatio,
    avgEntryLpUsd,
  };
}
