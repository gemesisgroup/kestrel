import crypto from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createPublicClient, formatUnits, http, verifyMessage } from 'viem';
import {
  ELYSIUM_CHAIN_ID,
  ELYSIUM_CONTRACTS,
  ELYSIUM_PRIMARY_RPC,
  ERC20_ABI,
  elysium99901,
  hasMinTier,
  TierSchema,
  type Tier,
} from '@kestrel/shared';
import type { KestrelMemoryStore } from '../data-store.js';

export interface AuthContext {
  wallet: string | null;
  tier: Tier;
  kstrBalance: string;
  isDevBypass: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthContext;
  }
}

export function isDevBypassEnabled(): boolean {
  return process.env.DEV_BYPASS_TOKEN_GATE === 'true';
}

export function buildSiweMessage(params: {
  wallet: string;
  nonce: string;
  issuedAt: string;
}): string {
  return [
    `Sign in to KESTREL (Elysium ${ELYSIUM_CHAIN_ID})`,
    `Wallet: ${params.wallet.toLowerCase()}`,
    `Chain ID: ${ELYSIUM_CHAIN_ID}`,
    `Nonce: ${params.nonce}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

export function computeTierFromBalance(kstrAmount: number): Tier {
  const scout = Number(process.env.TIER_SCOUT_MIN ?? 500_000);
  const hunter = Number(process.env.TIER_HUNTER_MIN ?? 2_000_000);
  const apex = Number(process.env.TIER_APEX_MIN ?? 5_000_000);
  if (kstrAmount >= apex) return 'APEX';
  if (kstrAmount >= hunter) return 'HUNTER';
  if (kstrAmount >= scout) return 'SCOUT';
  return 'FREE';
}

/**
 * Checks non-custodial ERC20.balanceOf($KSTR) on dedicated Elysium 99901 Auth RPC.
 */
export async function checkKstrBalanceOnChain(wallet: `0x${string}`): Promise<number> {
  const tokenAddress = (process.env.KSTR_TOKEN_ADDRESS ?? ELYSIUM_CONTRACTS.ZERO).toLowerCase() as `0x${string}`;
  if (tokenAddress === ELYSIUM_CONTRACTS.ZERO) {
    return 0;
  }

  const authRpcUrl = process.env.ELYSIUM_AUTH_RPC_URL || ELYSIUM_PRIMARY_RPC;
  const client = createPublicClient({
    chain: elysium99901,
    transport: http(authRpcUrl, { timeout: 8000 }),
  });

  const chainId = await client.getChainId();
  if (chainId !== ELYSIUM_CHAIN_ID) {
    throw new Error(`Auth RPC chainId mismatch: got ${chainId}, expected ${ELYSIUM_CHAIN_ID}`);
  }

  const raw = await client.readContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [wallet],
  });

  return Number(formatUnits(raw, 18));
}

export async function verifySiweSignature(params: {
  wallet: `0x${string}`;
  message: string;
  signature: `0x${string}`;
}): Promise<boolean> {
  return verifyMessage({
    address: params.wallet,
    message: params.message,
    signature: params.signature,
  });
}

export function generateNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function createSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function resolveRequestAuth(req: FastifyRequest, store: KestrelMemoryStore): AuthContext {
  // 1. Check API key header (X-Kestrel-Key)
  const rawApiKey = req.headers['x-kestrel-key'];
  if (typeof rawApiKey === 'string' && rawApiKey.startsWith('kstr_live_')) {
    const keyRecord = store.findApiKeyByRaw(rawApiKey);
    if (keyRecord) {
      return {
        wallet: keyRecord.walletAddress,
        tier: 'APEX',
        kstrBalance: '5000000',
        isDevBypass: false,
      };
    }
  }

  // 2. Check HttpOnly session cookie
  const sessionToken = req.cookies?.kestrel_session;
  if (sessionToken) {
    const sess = store.sessions.get(sessionToken);
    if (sess && sess.expiresAt > Date.now()) {
      return {
        wallet: sess.wallet,
        tier: sess.tier,
        kstrBalance: sess.kstrBalance,
        isDevBypass: false,
      };
    }
  }

  // 3. Dev-only tier switcher when DEV_BYPASS_TOKEN_GATE=true
  if (isDevBypassEnabled()) {
    const devHeader = req.headers['x-kestrel-dev-tier'];
    if (typeof devHeader === 'string') {
      const parsed = TierSchema.safeParse(devHeader.toUpperCase());
      if (parsed.success) {
        return {
          wallet: '0xdev00000000000000000000000000000000099901',
          tier: parsed.data,
          kstrBalance:
            parsed.data === 'APEX'
              ? '5000000'
              : parsed.data === 'HUNTER'
                ? '2000000'
                : parsed.data === 'SCOUT'
                  ? '500000'
                  : '0',
          isDevBypass: true,
        };
      }
    }
  }

  return {
    wallet: null,
    tier: 'FREE',
    kstrBalance: '0',
    isDevBypass: false,
  };
}

export function requireTier(minTier: Tier) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    if (!hasMinTier(req.auth.tier, minTier)) {
      return reply.code(403).send({
        error: 'INSUFFICIENT_KSTR_TIER',
        requiredTier: minTier,
        currentTier: req.auth.tier,
        message: `Requires ${minTier} tier ($KSTR holding on Elysium 99901).`,
      });
    }
  };
}
