import { eq } from 'drizzle-orm';
import { tokens, type KestrelDb } from '@kestrel/db';
import { ELYSIUM_CONTRACTS, normalizeAddress, PLATFORM_TOKEN_SYMBOLS } from '@kestrel/shared';

export interface DexScreenerPair {
  chainId?: string;
  baseToken?: { address?: string; name?: string; symbol?: string };
  priceUsd?: string;
  liquidity?: { usd?: number };
  volume?: { h24?: number };
  boosts?: { active?: number };
  info?: {
    websites?: Array<{ url: string }>;
    socials?: Array<{ type: string; url: string }>;
  };
}

export interface TokenEnrichmentResult {
  address: `0x${string}`;
  symbol: string;
  name: string;
  priceUsd: number;
  liquidityUsd: number;
  volume24hUsd: number;
  websiteUrl: string | null;
  hasLiveSite: boolean;
  socials: Array<{ type: string; url: string }>;
  dexBoosts: number;
  isCloneFlag: boolean;
}

const VERIFIED_PLATFORM_MAP: Record<string, string> = {
  USDC: ELYSIUM_CONTRACTS.USDC,
  KNTQ: ELYSIUM_CONTRACTS.KNTQ,
  KHYPE: ELYSIUM_CONTRACTS.KHYPE,
};

/**
 * Flags tokens imitating verified Elysium platform tickers (KNTQ, USDC, kHYPE) with a different CA.
 */
export function isPlatformTickerClone(symbol: string, address: string): boolean {
  const upper = symbol.trim().toUpperCase();
  if (!PLATFORM_TOKEN_SYMBOLS.has(upper)) return false;
  const official = VERIFIED_PLATFORM_MAP[upper];
  if (!official) return false;
  return normalizeAddress(address) !== official;
}

export async function checkLiveWebsite(url: string | null, timeoutMs = 4500): Promise<boolean> {
  if (!url) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.status >= 200 && res.status < 400;
  } catch {
    return false;
  }
}

/**
 * Stream B: batches up to 30 token addresses into DexScreener /tokens/v1/elysium/{addrs}
 */
export async function fetchDexScreenerBatch(
  addresses: string[],
  checkWebsites = true
): Promise<TokenEnrichmentResult[]> {
  if (addresses.length === 0) return [];
  const batch = addresses.slice(0, 30).map(normalizeAddress);
  const url = `https://api.dexscreener.com/tokens/v1/elysium/${batch.join(',')}`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`DexScreener HTTP ${res.status} for batch of ${batch.length}`);
  }

  const pairs = (await res.json()) as DexScreenerPair[];
  const bestByToken = new Map<string, DexScreenerPair>();

  for (const pair of pairs) {
    const addr = pair.baseToken?.address?.toLowerCase();
    if (!addr) continue;
    const prev = bestByToken.get(addr);
    const prevLp = prev?.liquidity?.usd ?? 0;
    const nextLp = pair.liquidity?.usd ?? 0;
    if (!prev || nextLp > prevLp) {
      bestByToken.set(addr, pair);
    }
  }

  const results: TokenEnrichmentResult[] = [];
  for (const [addr, pair] of bestByToken.entries()) {
    const symbol = pair.baseToken?.symbol ?? '';
    const name = pair.baseToken?.name ?? '';
    const websiteUrl = pair.info?.websites?.[0]?.url ?? null;
    const hasLiveSite = checkWebsites ? await checkLiveWebsite(websiteUrl) : Boolean(websiteUrl);

    results.push({
      address: addr as `0x${string}`,
      symbol,
      name,
      priceUsd: Number(pair.priceUsd ?? 0),
      liquidityUsd: Number(pair.liquidity?.usd ?? 0),
      volume24hUsd: Number(pair.volume?.h24 ?? 0),
      websiteUrl,
      hasLiveSite,
      socials: pair.info?.socials ?? [],
      dexBoosts: Number(pair.boosts?.active ?? 0),
      isCloneFlag: isPlatformTickerClone(symbol, addr),
    });
  }

  return results;
}

export async function enrichTokensInDb(db: KestrelDb, addresses: string[]): Promise<number> {
  let updated = 0;
  for (let i = 0; i < addresses.length; i += 30) {
    const slice = addresses.slice(i, i + 30);
    const enriched = await fetchDexScreenerBatch(slice, true);
    for (const item of enriched) {
      await db
        .update(tokens)
        .set({
          symbol: item.symbol || undefined,
          name: item.name || undefined,
          websiteUrl: item.websiteUrl,
          hasLiveSite: item.hasLiveSite,
          socialsJson: item.socials,
          dexBoosts: item.dexBoosts,
          isCloneFlag: item.isCloneFlag,
          currentPriceUsd: item.priceUsd.toFixed(18),
          currentLpUsd: item.liquidityUsd.toFixed(2),
          volume24hUsd: item.volume24hUsd.toFixed(2),
          updatedAt: new Date(),
        })
        .where(eq(tokens.address, item.address));
      updated += 1;
    }
  }
  return updated;
}
