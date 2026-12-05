import {
  bigint,
  bigserial,
  boolean,
  char,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const indexedBlocks = pgTable('indexed_blocks', {
  blockNumber: bigint('block_number', { mode: 'bigint' }).primaryKey(),
  blockHash: char('block_hash', { length: 66 }).notNull(),
  parentHash: char('parent_hash', { length: 66 }).notNull(),
  blockTimestamp: timestamp('block_timestamp', { withTimezone: true }).notNull(),
  indexedAt: timestamp('indexed_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tokens = pgTable(
  'tokens',
  {
    address: char('address', { length: 42 }).primaryKey(),
    symbol: varchar('symbol', { length: 32 }).notNull().default(''),
    name: varchar('name', { length: 128 }).notNull().default(''),
    decimals: smallint('decimals').notNull().default(18),
    totalSupply: numeric('total_supply', { precision: 78, scale: 0 }),
    bytecodeBytes: integer('bytecode_bytes').notNull().default(0),
    deployer: char('deployer', { length: 42 }),
    createdBlock: bigint('created_block', { mode: 'bigint' }),
    createdAt: timestamp('created_at', { withTimezone: true }),
    websiteUrl: text('website_url'),
    hasLiveSite: boolean('has_live_site').notNull().default(false),
    socialsJson: jsonb('socials_json').$type<Array<{ type: string; url: string }>>().notNull().default([]),
    dexBoosts: integer('dex_boosts').notNull().default(0),
    isPlatform: boolean('is_platform').notNull().default(false),
    isCloneFlag: boolean('is_clone_flag').notNull().default(false),
    isRugged: boolean('is_rugged').notNull().default(false),
    currentPriceUsd: numeric('current_price_usd', { precision: 38, scale: 18 }),
    currentLpUsd: numeric('current_lp_usd', { precision: 20, scale: 2 }),
    volume24hUsd: numeric('volume_24h_usd', { precision: 20, scale: 2 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_tokens_symbol').on(table.symbol),
    index('idx_tokens_deployer').on(table.deployer),
  ]
);

export const pools = pgTable(
  'pools',
  {
    poolId: char('pool_id', { length: 66 }).primaryKey(),
    tokenAddress: char('token_address', { length: 42 })
      .notNull()
      .references(() => tokens.address),
    quoteAddress: char('quote_address', { length: 42 }).notNull(),
    hookAddress: char('hook_address', { length: 42 }).notNull(),
    launchpadTag: varchar('launchpad_tag', { length: 32 }).notNull().default('unknown'),
    feeTier: integer('fee_tier').notNull(),
    tickSpacing: integer('tick_spacing').notNull(),
    initBlock: bigint('init_block', { mode: 'bigint' }).notNull(),
    initTimestamp: timestamp('init_timestamp', { withTimezone: true }).notNull(),
    initTxHash: char('init_tx_hash', { length: 66 }).notNull(),
    lpDrained: boolean('lp_drained').notNull().default(false),
    lpDrainedAt: timestamp('lp_drained_at', { withTimezone: true }),
    liquidityUsd: numeric('liquidity_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_pools_token').on(table.tokenAddress),
    index('idx_pools_hook').on(table.hookAddress),
    index('idx_pools_init_ts').on(table.initTimestamp),
  ]
);

export const swaps = pgTable(
  'swaps',
  {
    id: bigserial('id', { mode: 'bigint' }).notNull(),
    txHash: char('tx_hash', { length: 66 }).notNull(),
    logIndex: integer('log_index').notNull(),
    blockNumber: bigint('block_number', { mode: 'bigint' }).notNull(),
    blockTimestamp: timestamp('block_timestamp', { withTimezone: true }).notNull(),
    poolId: char('pool_id', { length: 66 })
      .notNull()
      .references(() => pools.poolId),
    tokenAddress: char('token_address', { length: 42 }).notNull(),
    traderAddress: char('trader_address', { length: 42 }).notNull(),
    side: varchar('side', { length: 4 }).notNull(),
    amountToken: numeric('amount_token', { precision: 38, scale: 18 }).notNull(),
    amountQuote: numeric('amount_quote', { precision: 38, scale: 18 }).notNull(),
    amountUsd: numeric('amount_usd', { precision: 20, scale: 4 }).notNull(),
    priceUsd: numeric('price_usd', { precision: 38, scale: 18 }).notNull(),
    poolLpUsd: numeric('pool_lp_usd', { precision: 20, scale: 2 }).notNull(),
    blocksSinceInit: integer('blocks_since_init').notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.blockTimestamp, table.id] }),
    uniqueIndex('uq_swaps_ts_tx_log').on(table.blockTimestamp, table.txHash, table.logIndex),
    index('idx_swaps_trader_ts').on(table.traderAddress, table.blockTimestamp),
    index('idx_swaps_token_ts').on(table.tokenAddress, table.blockTimestamp),
    index('idx_swaps_pool_ts').on(table.poolId, table.blockTimestamp),
  ]
);

export const wallets = pgTable(
  'wallets',
  {
    address: char('address', { length: 42 }).primaryKey(),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull(),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull(),
    classification: varchar('classification', { length: 24 }).notNull().default('UNRANKED'),
    isExcluded: boolean('is_excluded').notNull().default(false),
    excludeReasons: text('exclude_reasons')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    parentWallet: char('parent_wallet', { length: 42 }),
    clusterId: uuid('cluster_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_wallets_class').on(table.classification),
    index('idx_wallets_parent').on(table.parentWallet),
  ]
);

export const walletMetrics = pgTable(
  'wallet_metrics',
  {
    walletAddress: char('wallet_address', { length: 42 })
      .notNull()
      .references(() => wallets.address),
    windowKey: varchar('window_key', { length: 8 }).notNull(),
    tradesCount: integer('trades_count').notNull().default(0),
    tokensTraded: integer('tokens_traded').notNull().default(0),
    totalBuyUsd: numeric('total_buy_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    totalSellUsd: numeric('total_sell_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    realizedPnlUsd: numeric('realized_pnl_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    unrealizedPnlUsd: numeric('unrealized_pnl_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    roiPct: numeric('roi_pct', { precision: 12, scale: 2 }).notNull().default('0'),
    winratePct: numeric('winrate_pct', { precision: 6, scale: 2 }).notNull().default('0'),
    medianHoldSec: integer('median_hold_sec').notNull().default(0),
    maxDrawdownPct: numeric('max_drawdown_pct', { precision: 6, scale: 2 }).notNull().default('0'),
    copyPnl5sUsd: numeric('copy_pnl_5s_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    copyRoi5sPct: numeric('copy_roi_5s_pct', { precision: 12, scale: 2 }).notNull().default('0'),
    copyPnl15sUsd: numeric('copy_pnl_15s_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    copyRoi15sPct: numeric('copy_roi_15s_pct', { precision: 12, scale: 2 }).notNull().default('0'),
    copyPnl60sUsd: numeric('copy_pnl_60s_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    copyRoi60sPct: numeric('copy_roi_60s_pct', { precision: 12, scale: 2 }).notNull().default('0'),
    copyWinrate15sPct: numeric('copy_winrate_15s_pct', { precision: 6, scale: 2 }).notNull().default('0'),
    pctTradesLiveSite: numeric('pct_trades_live_site', { precision: 5, scale: 2 }).notNull().default('0'),
    pctTradesRugged: numeric('pct_trades_rugged', { precision: 5, scale: 2 }).notNull().default('0'),
    avgEntryLpUsd: numeric('avg_entry_lp_usd', { precision: 20, scale: 2 }).notNull().default('0'),
    zeroBlockBuyRatio: numeric('zero_block_buy_ratio', { precision: 5, scale: 2 }).notNull().default('0'),
    copyableAlphaScore: smallint('copyable_alpha_score').notNull().default(0),
    trustScore: smallint('trust_score').notNull().default(0),
    computedAt: timestamp('computed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.walletAddress, table.windowKey] }),
    index('idx_wm_leaderboard').on(table.windowKey, table.copyableAlphaScore, table.copyPnl15sUsd),
  ]
);

export const fundingEdges = pgTable(
  'funding_edges',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    funderAddress: char('funder_address', { length: 42 }).notNull(),
    fundedAddress: char('funded_address', { length: 42 }).notNull(),
    assetSymbol: varchar('asset_symbol', { length: 16 }).notNull().default('HYPE'),
    amountUsd: numeric('amount_usd', { precision: 20, scale: 2 }).notNull(),
    txHash: char('tx_hash', { length: 66 }).notNull().unique(),
    blockTimestamp: timestamp('block_timestamp', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('idx_funding_funder').on(table.funderAddress, table.blockTimestamp),
    index('idx_funding_funded').on(table.fundedAddress),
  ]
);

export const walletLlmDossiers = pgTable('wallet_llm_dossiers', {
  walletAddress: char('wallet_address', { length: 42 })
    .primaryKey()
    .references(() => wallets.address),
  modelUsed: varchar('model_used', { length: 64 }).notNull(),
  styleTag: varchar('style_tag', { length: 48 }).notNull(),
  summaryRu: text('summary_ru').notNull(),
  summaryEn: text('summary_en').notNull(),
  strengths: jsonb('strengths').$type<string[]>().notNull(),
  mistakesRisks: jsonb('mistakes_risks').$type<string[]>().notNull(),
  whenToCopy: text('when_to_copy').notNull(),
  whenNotToCopy: text('when_not_to_copy').notNull(),
  metricsHash: char('metrics_hash', { length: 64 }).notNull(),
  generatedAt: timestamp('generated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable('users', {
  walletAddress: char('wallet_address', { length: 42 }).primaryKey(),
  kstrBalance: numeric('kstr_balance', { precision: 38, scale: 18 }).notNull().default('0'),
  tier: varchar('tier', { length: 16 }).notNull().default('FREE'),
  tierCheckedAt: timestamp('tier_checked_at', { withTimezone: true }).notNull().defaultNow(),
  telegramChatId: varchar('telegram_chat_id', { length: 64 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const apiKeys = pgTable('api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  walletAddress: char('wallet_address', { length: 42 })
    .notNull()
    .references(() => users.walletAddress),
  keyHash: char('key_hash', { length: 64 }).notNull().unique(),
  keyPrefix: varchar('key_prefix', { length: 12 }).notNull(),
  label: varchar('label', { length: 64 }).notNull().default('Default'),
  isActive: boolean('is_active').notNull().default(true),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const alertSubscriptions = pgTable('alert_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  walletAddress: char('wallet_address', { length: 42 })
    .notNull()
    .references(() => users.walletAddress),
  channel: varchar('channel', { length: 16 }).notNull(),
  targetUrl: text('target_url').notNull(),
  ruleJson: jsonb('rule_json').$type<Record<string, unknown>>().notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
