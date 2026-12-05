import { z } from 'zod';

export const TierSchema = z.enum(['FREE', 'SCOUT', 'HUNTER', 'APEX']);
export type Tier = z.infer<typeof TierSchema>;

export const TIER_ORDER: Record<Tier, number> = {
  FREE: 0,
  SCOUT: 1,
  HUNTER: 2,
  APEX: 3,
};

export function hasMinTier(current: Tier, required: Tier): boolean {
  return TIER_ORDER[current] >= TIER_ORDER[required];
}

export const WindowKeySchema = z.enum(['24h', '7d', '30d', 'all']);
export type WindowKey = z.infer<typeof WindowKeySchema>;

export const ClassificationSchema = z.enum([
  'UNRANKED',
  'CLEAN_HUMAN',
  'COPYABLE_PRO',
  'SNIPER_BOT',
  'MEV_BOT',
  'DEV_LINKED',
  'WASH_TRADER',
  'RUG_DEPLOYER',
  'FRESH_SMART_CHILD',
]);
export type WalletClassification = z.infer<typeof ClassificationSchema>;

export const ExcludeReasonSchema = z.enum([
  'RUG_DEPLOYER',
  'DEV_LINKED',
  'ZERO_BLOCK_SNIPER',
  'MEV_SANDWICH_BOT',
  'WASH_CHURN_BOT',
  'THIN_LP_GAMBLER',
  'INSUFFICIENT_SAMPLE',
]);
export type ExcludeReason = z.infer<typeof ExcludeReasonSchema>;

export const WalletDossierSchema = z.object({
  style_tag: z.string().min(2).max(48),
  summary_ru: z.string().min(10).max(600),
  summary_en: z.string().min(10).max(600),
  strengths: z.array(z.string().min(3).max(240)).min(1).max(6),
  mistakes_risks: z.array(z.string().min(3).max(240)).min(1).max(6),
  when_to_copy: z.string().min(5).max(360),
  when_not_to_copy: z.string().min(5).max(360),
});
export type WalletDossier = z.infer<typeof WalletDossierSchema>;

export const WalletFilterDSLSchema = z.object({
  window: WindowKeySchema.default('7d'),
  exclude_scammers: z.boolean().default(true),
  min_copyable_score: z.number().min(0).max(100).optional(),
  min_copy_roi_15s_pct: z.number().min(-100).max(100000).optional(),
  min_copy_winrate_15s_pct: z.number().min(0).max(100).optional(),
  min_median_hold_sec: z.number().int().min(0).max(31536000).optional(),
  max_median_hold_sec: z.number().int().min(0).max(31536000).optional(),
  min_avg_entry_lp_usd: z.number().min(0).max(100000000).optional(),
  min_pct_live_site: z.number().min(0).max(100).optional(),
  max_pct_rugged: z.number().min(0).max(100).optional(),
  min_tokens_traded: z.number().int().min(0).max(10000).optional(),
  classification: ClassificationSchema.optional(),
  sort_by: z
    .enum([
      'copyable_alpha_score',
      'copy_pnl_15s_usd',
      'copy_roi_15s_pct',
      'copy_winrate_15s_pct',
      'realized_pnl_usd',
      'trust_score',
    ])
    .default('copyable_alpha_score'),
  limit: z.number().int().min(1).max(100).default(25),
  explanation_ru: z.string().min(3).max(500),
  explanation_en: z.string().min(3).max(500).optional(),
});
export type WalletFilterDSL = z.infer<typeof WalletFilterDSLSchema>;

export const AlertRuleSchema = z.object({
  type: z.enum(['wallet_buy', 'fresh_child', 'dev_pool_init']),
  targets: z.array(z.string().regex(/^0x[a-fA-F0-9]{40}$/)).max(100).default([]),
  min_usd: z.number().min(0).default(200),
  min_lp: z.number().min(0).default(15000),
  min_score: z.number().min(0).max(100).default(65),
});
export type AlertRule = z.infer<typeof AlertRuleSchema>;
