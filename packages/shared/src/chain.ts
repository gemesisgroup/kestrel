import { defineChain, type Chain } from 'viem';

export const ELYSIUM_CHAIN_ID = 99901 as const;
export const ELYSIUM_CHAIN_HEX = '0x1863d' as const;
export const ELYSIUM_PRIMARY_RPC = 'https://rpc.elysium.kinetiq.xyz';

export const elysium99901: Chain = defineChain({
  id: ELYSIUM_CHAIN_ID,
  name: 'Kinetiq Elysium L2',
  nativeCurrency: {
    name: 'HYPE',
    symbol: 'HYPE',
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: [ELYSIUM_PRIMARY_RPC],
    },
  },
});

export const ELYSIUM_CONTRACTS = {
  POOL_MANAGER_DEFAULT: '0xe2e105d3f7209a9da11f83ccf3e7398a753823f1',
  USDC: '0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65',
  KNTQ: '0xe45a355d9e9cad2ad85f2d03e3ee3102a036acf0',
  KHYPE: '0x248888d396a546a69a188f3deb476964e581e9d0',
  WHYPE: '0xba876237b0f021a6c6d852d6c26e107997cc5e81',
  ZERO: '0x0000000000000000000000000000000000000000',
} as const;

export const PLATFORM_TOKEN_SYMBOLS = new Set(['USDC', 'KNTQ', 'KHYPE', 'WHYPE', 'HYPE']);

/**
 * Known public bridges / system relayers excluded from Fresh-Wallet Funding Graph
 * so bridge users are never collapsed into a single cluster.
 */
export const KNOWN_BRIDGES = new Set<string>([
  '0x0000000000000000000000000000000000000000',
  '0x000000000000000000000000000000000000dead',
  '0x0000000000000000000000000000000000000064', // ArbSys
  '0x000000000000000000000000000000000000006e', // ArbRetryableTx
]);

export const REDIS_CHANNELS = {
  CLEAN_SWAPS: 'kestrel:clean_swaps',
  FRESH_WALLETS: 'kestrel:fresh_wallets',
  DEV_MODE_POOLS: 'kestrel:dev_mode_pools',
} as const;

export const REDIS_KEYS = {
  DIRTY_WALLETS: 'kestrel:dirty_wallets',
  TIER_PREFIX: 'kestrel:tier:',
  NONCE_PREFIX: 'kestrel:nonce:',
  LLM_BUDGET_PREFIX: 'kestrel:llm_budget:',
  AI_RATE_PREFIX: 'kestrel:ai_rate:',
} as const;

export function normalizeAddress(addr: string): `0x${string}` {
  return addr.toLowerCase() as `0x${string}`;
}

export function isValidEvmAddress(addr: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(addr);
}
